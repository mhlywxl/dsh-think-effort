/**
 * Engineering-convention checks for the bundle layout.
 *
 * These pin the shape the DSH loaders depend on, so a later change cannot drift
 * silently: the package root keeps only the Host entry and the generated client
 * artifact, the client sources are covered by the `MODULES` manifest, the npm
 * package carries runtime files only, and the localized detail documents exist
 * where `meta.detail` points.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MODULES, assemble, target } from '../scripts/build-client.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const here = (relative) => join(ROOT, relative);
const pkg = JSON.parse(readFileSync(here('package.json'), 'utf8'));

test('client.js is the current build output', () => {
  assert.ok(existsSync(target), 'client.js must exist at the package root');
  const artifact = readFileSync(target, 'utf8');
  assert.equal(artifact, assemble(), 'client.js is stale; run `npm run build`');
  assert.ok(artifact.startsWith('/**\n * GENERATED FILE'), 'client.js must start with the GENERATED banner');
  assert.ok(
    artifact.includes('window.__ModuleLoader__.load({\n  id: \'dsh-think-effort\''),
    'client.js must register the package id',
  );
  // Every authoring module reaches the bundle under its own region marker, and
  // no module is folded in twice.
  assert.equal((artifact.match(/\/\/#region src\/client\//g) ?? []).length, MODULES.length);
  for (const name of MODULES) assert.ok(artifact.includes(`//#region src/client/${name}`), `missing region: ${name}`);
});

test('the build manifest covers every source module', () => {
  const present = readdirSync(here('src/client')).filter((name) => name.endsWith('.js')).sort();
  assert.deepEqual(present, [...MODULES].sort(), 'src/client and the MODULES manifest must agree');
  assert.equal(MODULES[0], 'entry.js', 'entry.js must open the factory');
  assert.equal(MODULES.at(-1), 'apply.js', 'apply.js must close the factory');
});

test('the retired layout stays gone', () => {
  for (const retired of [
    'build.mjs',
    'lib',
    'src/client.js',
    'src/policy.js',
    'src/adaptive.js',
    'src/parallel.js',
    'src/debug.js',
    'docs/DETAIL.en.md',
  ]) {
    assert.equal(existsSync(here(retired)), false, `${retired} must not come back`);
  }
});

test('package manifest matches the bundle convention', () => {
  assert.equal(pkg.name, 'dsh-think-effort');
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.private, undefined, 'private:true blocks npm publish');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.equal(pkg.dsh.client.immediately, true);
  assert.ok(Array.isArray(pkg.dsh.client.inject), 'dsh.client.inject must be an array');
  assert.equal(pkg.engines.dsh, '>=0.3.0-rc.1', 'the bundle declares the minimum DSH line without an upper bound');
  for (const dependency of [
    '@deepseek-ai/dsh-client-locale',
    '@deepseek-ai/dsh-client-ui-layout',
    '@deepseek-ai/dsh-client-ui-plugin-manager',
    '@deepseek-ai/dsh-client-ui-settings',
  ]) {
    assert.ok(pkg.dsh.client.inject.includes(dependency), `missing injected client package: ${dependency}`);
  }
  assert.equal(pkg.exports['.'], './index.js');
  assert.equal(pkg.exports['./client'], './client.js');
  assert.equal(pkg.exports['./locale/*.json'], './locale/*.json');
  assert.equal(pkg.exports['./icon'], './icon.svg');
  assert.equal(pkg.exports['./src/*'], undefined, 'authoring sources are not a public export');

  for (const file of [
    'index.js',
    'src/host/**',
    'client.js',
    'cordis.patch.yml',
    'locale/*.json',
    'icon.svg',
    'docs/DETAIL.md',
    'docs/DETAIL.zh.md',
    'docs/settings-section.png',
    'README.md',
    'CHANGELOG.md',
    'LICENSE',
  ]) {
    assert.ok(pkg.files.includes(file), `${file} must stay in files`);
  }
  for (const file of ['src/client/', 'scripts/', 'test/']) {
    assert.equal(pkg.files.some((entry) => entry.startsWith(file)), false, `${file} must not ship`);
  }

  const patch = readFileSync(here('cordis.patch.yml'), 'utf8');
  assert.ok(patch.includes("id: think-effort"));
  assert.ok(patch.includes("name: 'dsh-think-effort'"));

  for (const locale of ['en', 'zh']) {
    const dictionary = JSON.parse(readFileSync(here(`locale/${locale}.json`), 'utf8'));
    assert.ok(dictionary.meta.title.length > 0);
    assert.ok(dictionary.meta.description.length > 0);
    assert.match(
      dictionary.meta.detail,
      /^docs\/DETAIL(\.[a-z]+)?\.md$/,
      'meta.detail must point at a package-relative document',
    );
    assert.ok(existsSync(here(dictionary.meta.detail)), `missing detail document: ${dictionary.meta.detail}`);
  }
  assert.ok(existsSync(here('docs/DETAIL.md')), 'the English detail page must exist');
  assert.ok(existsSync(here('docs/DETAIL.zh.md')), 'the Chinese detail page must exist');
  assert.ok(existsSync(here('docs/settings-section.png')), 'the detail page image must ship');
  assert.ok(statSync(here('docs/settings-section.png')).size < 1024 * 1024);
  assert.ok(statSync(here('icon.svg')).size < 256 * 1024);
});

test('npm tarball contains the release payload only', () => {
  const output = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const files = JSON.parse(output)[0].files.map((file) => file.path);
  for (const file of [
    'package.json',
    'README.md',
    'LICENSE',
    'index.js',
    'src/host/plugin.js',
    'src/host/policy.js',
    'client.js',
    'cordis.patch.yml',
    'docs/DETAIL.md',
    'docs/DETAIL.zh.md',
    'docs/settings-section.png',
  ]) {
    assert.ok(files.includes(file), `tarball is missing ${file}`);
  }
  const forbidden = files.filter((file) =>
    file.startsWith('src/client/') ||
    file.startsWith('scripts/') ||
    file.startsWith('test/') ||
    file.startsWith('.github/') ||
    file.startsWith('.idea/') ||
    file.endsWith('.tgz') ||
    file.includes('.DS_Store') ||
    file.includes('node_modules/'));
  assert.equal(forbidden.length, 0, `tarball contains development leftovers: ${forbidden.join(', ')}`);
});
