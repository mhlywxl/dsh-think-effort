#!/usr/bin/env node
/**
 * Assemble `client.js` from the ordered source modules in `src/client/`.
 *
 * WHY ONE FILE: the DSH client loads exactly ONE module artifact per package
 * (`window.__ModuleLoader__.load`, id = package name), so the sources share one
 * module-loader closure and are concatenated in dependency order. Keeping the
 * artifact generated keeps the source reviewable without adding a bundler, a
 * build dependency, or a runtime dependency.
 *
 * WHERE: `client.js` sits at the package root because that is the artifact the
 * DSH loader reads for the `./client` export; `src/client/*` is authoring
 * source and must NOT be shipped to npm.
 *
 * USAGE:
 *   node scripts/build-client.mjs          write client.js
 *   node scripts/build-client.mjs --check  exit 1 when client.js is stale
 *   node scripts/build-client.mjs --watch  rebuild whenever src/client changes
 *
 * COPY THIS FILE, THEN EDIT:
 *   - PACKAGE: must equal package.json `name` (also the module-loader id)
 *   - MODULES:  `entry.js` first, `apply.js` last, the rest in dependency order
 *   - PREAMBLE/EPILOGUE: only when the modules do not open/close the loader
 *     themselves (coding-sound style); leave empty when entry.js/apply.js own
 *     the `window.__ModuleLoader__.load({ ... })` wrapper (split-workspace style)
 */
import { existsSync, readdirSync, readFileSync, watch, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_DIR = join(ROOT, "src", "client");
const OUTPUT = join(ROOT, "client.js");

/** TODO: package name — the module-loader id must match it. */
const PACKAGE = "dsh-think-effort";

/**
 * Load order. Every entry is one authoring module; later modules may use every
 * binding declared by earlier ones (single module-loader closure).
 * `entry.js` must be first and `apply.js` must be last.
 */
const MODULES = [
  "entry.js",
  "constants.js",
  "locale.js",
  "form-model.js",
  "styles.js",
  "ui.js",
  "page.js",
  "debug.js",
  "section.js",
  "apply.js",
];

/**
 * Optional wrapper for sources that are plain code rather than a loader call.
 * When set, every module is indented by INDENT inside the factory.
 */
const PREAMBLE = "";
const EPILOGUE = "";
const INDENT = PREAMBLE === "" ? "" : "      ";

const BANNER = `/**
 * GENERATED FILE — edit src/client/*.js and run \`node scripts/build-client.mjs\`.
 * The modules share one module-loader closure; their order matters.
 */
`;

function indent(source) {
  if (INDENT === "") return source;
  return source
    .split("\n")
    .map((line) => (line.length === 0 ? "" : `${INDENT}${line}`))
    .join("\n");
}

function assemble() {
  const parts = [BANNER];
  if (PREAMBLE !== "") parts.push(PREAMBLE);
  for (const name of MODULES) {
    const source = readFileSync(join(SOURCE_DIR, name), "utf8")
      .replace(/\r\n/g, "\n")
      .trimEnd();
    parts.push(`//#region src/client/${name}\n${indent(source)}\n//#endregion src/client/${name}\n\n`);
  }
  if (EPILOGUE !== "") parts.push(EPILOGUE);
  const artifact = parts.join("").trimEnd() + "\n";
  // A copy-paste leftover here means the Loader registers a package id that
  // does not match package.json, so the plugin silently never mounts.
  if (!artifact.includes(PACKAGE)) {
    throw new Error(
      `client.js never mentions the package id "${PACKAGE}"; set PACKAGE to package.json.name and register the same id in entry.js`,
    );
  }
  return artifact;
}

/**
 * Fail loudly when the manifest and `src/client/` disagree, or when the fixed
 * ends move: `entry.js` opens the shared closure and `apply.js` returns the
 * plugin object, so the order is part of the contract.
 */
function checkManifest() {
  const present = readdirSync(SOURCE_DIR)
    .filter((name) => name.endsWith(".js"))
    .sort();
  const listed = [...MODULES].sort();
  const missing = listed.filter((name) => present.indexOf(name) === -1);
  const unlisted = present.filter((name) => listed.indexOf(name) === -1);
  if (missing.length > 0) throw new Error(`build manifest names missing modules: ${missing.join(", ")}`);
  if (unlisted.length > 0) throw new Error(`src/client has modules missing from the build manifest: ${unlisted.join(", ")}`);
  if (new Set(MODULES).size !== MODULES.length) throw new Error("build manifest lists a module twice");
  if (MODULES[0] !== "entry.js") throw new Error("build manifest must start with entry.js");
  if (MODULES[MODULES.length - 1] !== "apply.js") throw new Error("build manifest must end with apply.js");
  checkTopLevelNames();
}

/**
 * A duplicate top-level `const`/`let`/`class` is a syntax error (`node --check`
 * catches it), but a duplicate top-level `function` declaration silently
 * shadows the earlier one because the deployed `client.js` has no "use strict".
 * Reject that here so a helper split across modules stays safe.
 */
function checkTopLevelNames() {
  const seen = new Map();
  const duplicates = [];
  for (const name of MODULES) {
    const source = readFileSync(join(SOURCE_DIR, name), "utf8").replace(/\r\n/g, "\n");
    for (const match of source.matchAll(/^function\s+([A-Za-z_$][\w$]*)\s*\(/gm)) {
      const declared = match[1];
      if (seen.has(declared)) duplicates.push(`${declared} (${seen.get(declared)} and ${name})`);
      else seen.set(declared, name);
    }
  }
  if (duplicates.length > 0) throw new Error(`duplicate top-level function names across modules: ${duplicates.join(", ")}`);
}

const invokedDirectly = process.argv[1] !== undefined
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  checkManifest();
  const write = () => {
    const next = assemble();
    writeFileSync(OUTPUT, next, "utf8");
    console.log(`built client.js from ${MODULES.length} modules (${next.length} bytes)`);
  };
  if (process.argv.includes("--check")) {
    const expected = assemble();
    const current = existsSync(OUTPUT) ? readFileSync(OUTPUT, "utf8").replace(/\r\n/g, "\n") : "";
    if (current !== expected) {
      console.error("client.js is stale — run `npm run build`.");
      process.exitCode = 1;
    } else {
      console.log(`client.js is current (${MODULES.length} modules, ${expected.length} bytes)`);
    }
  } else if (process.argv.includes("--watch")) {
    write();
    let timer = null;
    watch(SOURCE_DIR, { persistent: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          checkManifest();
          write();
          console.log("refresh the DSH page to pick up the rebuilt bundle");
        } catch (error) {
          console.error(`build: ${error instanceof Error ? error.message : error}`);
        }
      }, 100);
    });
    console.log("watching src/client/ — Ctrl+C stops");
  } else {
    write();
  }
}

// test.mjs imports these so manifest drift becomes a test failure, not a
// silent omission from the shipped bundle.
export { MODULES, assemble, OUTPUT as target };
