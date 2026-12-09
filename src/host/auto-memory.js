/**
 * Durable memory of the sessions whose reasoning effort was `auto` when the
 * bundle unloaded.
 *
 * DSH validates a Session's durable model selection against the exact model
 * vocabulary on every request, and `auto` exists only while this bundle is
 * mounted. Unloading therefore has to retire the mask from every live Session
 * (otherwise a Session keeps an effort the Host cannot resolve), but an
 * update/reload must not throw the user's intent away.
 *
 * This module keeps that intent outside the Session log: one small JSON file
 * per profile under the DSH data directory. The unload hook records the route,
 * the retirement sequence number, and the time; the next mount reads it and
 * puts `auto` back before the Session's next request. Entries expire so a
 * Session resumed weeks later follows whatever it recorded in the meantime.
 *
 * The file is advisory: a missing, corrupt, or unwritable file only disables
 * the restore, never a turn.
 *
 * @module dsh-think-effort/auto-memory
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

/** Schema version of the on-disk file; a different version starts empty. */
export const AUTO_MEMORY_VERSION = 1;

/** How long a retired Auto selection stays restorable after an unload. */
export const AUTO_MEMORY_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Tag used when the Host exposes no profile name. */
const DEFAULT_PROFILE = 'default';

/**
 * Read the DSH data root from the running Host environment.
 * @param {object} [env] environment to read (defaults to `process.env`).
 * @param {string} [home] home directory fallback (defaults to `os.homedir()`).
 * @returns {string} absolute directory holding this plugin's state files.
 */
export function autoMemoryDir(env = process.env, home = homedir()) {
  const root = typeof env?.DSH_HOME === 'string' && env.DSH_HOME !== ''
    ? env.DSH_HOME
    : join(home, '.dsh');
  return join(root, 'data', 'dsh-think-effort');
}

/**
 * Turn a profile name into a filename-safe tag.
 * @param {string} [profile] DSH profile name.
 * @returns {string} a tag that cannot escape the state directory.
 */
function profileTag(profile) {
  if (typeof profile !== 'string' || profile === '') return DEFAULT_PROFILE;
  const tag = profile.replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 64);
  return tag === '' ? DEFAULT_PROFILE : tag;
}

/**
 * Path of one profile's Auto memory file.
 * @param {object} [options] location inputs.
 * @param {string} [options.dir] state directory; defaults to {@link autoMemoryDir}.
 * @param {string} [options.profile] profile name; defaults to `DSH_PROFILE`.
 * @returns {string} absolute file path.
 */
export function autoMemoryPath({ dir = autoMemoryDir(), profile = process.env.DSH_PROFILE } = {}) {
  return join(dir, `auto-sessions.${profileTag(profile)}.json`);
}

/**
 * Read and validate one session entry.
 * @param {unknown} value raw JSON value.
 * @param {number} now current epoch milliseconds.
 * @param {number} ttlMs entry lifetime.
 * @returns {object | undefined} the normalized entry, or undefined when invalid or stale.
 */
function entryOf(value, now, ttlMs) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const { provider, model, seq, at } = value;
  if (typeof provider !== 'string' || provider === '') return undefined;
  if (typeof model !== 'string' || model === '') return undefined;
  if (typeof at !== 'number' || !Number.isFinite(at)) return undefined;
  if (now - at > ttlMs) return undefined;
  return {
    provider,
    model,
    ...typeof seq === 'number' && Number.isSafeInteger(seq) && seq >= 0 ? { seq } : {},
    at,
  };
}

/**
 * Read one profile's file into a Map, tolerating every failure mode.
 * @param {string} file state file path.
 * @param {number} now current epoch milliseconds.
 * @param {number} ttlMs entry lifetime.
 * @returns {Map<string, object>} valid, unexpired entries by Session id.
 */
function readEntries(file, now, ttlMs) {
  /** @type {Map<string, object>} */
  const sessions = new Map();
  let document;
  try {
    document = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return sessions;
  }
  if (document === null || typeof document !== 'object' || document.version !== AUTO_MEMORY_VERSION) return sessions;
  const stored = document.sessions;
  if (stored === null || typeof stored !== 'object' || Array.isArray(stored)) return sessions;
  for (const [sessionId, value] of Object.entries(stored)) {
    if (typeof sessionId !== 'string' || sessionId === '') continue;
    const entry = entryOf(value, now, ttlMs);
    if (entry !== undefined) sessions.set(sessionId, entry);
  }
  return sessions;
}

/**
 * One profile's in-memory view of the durable Auto memory.
 *
 * Constructing it reads the file once; every mutation writes the whole small
 * document back synchronously. Writes are atomic (temp file + rename) and fail
 * silently, because neither an unload nor a Session resume may break on a full
 * disk or a read-only profile.
 */
export class AutoMemory {
  /** @type {string} */
  #file;

  /** @type {() => number} */
  #now;

  /** @type {number} */
  #ttlMs;

  /** @type {Map<string, object>} */
  #sessions;

  /**
   * @param {object} [options] location and clock.
   * @param {string} [options.dir] state directory.
   * @param {string} [options.profile] profile name.
   * @param {string} [options.file] exact file path, overriding dir/profile.
   * @param {() => number} [options.now] clock, for tests.
   * @param {number} [options.ttlMs] entry lifetime, for tests.
   */
  constructor({ dir, profile, file, now = Date.now, ttlMs = AUTO_MEMORY_TTL_MS } = {}) {
    this.#file = file ?? autoMemoryPath({ dir, profile });
    this.#now = now;
    this.#ttlMs = ttlMs;
    this.#sessions = readEntries(this.#file, now(), ttlMs);
  }

  /** @returns {string} the backing file path. */
  get path() {
    return this.#file;
  }

  /** @returns {number} remembered Session count. */
  get size() {
    return this.#sessions.size;
  }

  /**
   * Read one remembered selection.
   * @param {string} sessionId Session identity.
   * @returns {object | undefined} a detached entry, absent when not remembered.
   */
  recall(sessionId) {
    if (typeof sessionId !== 'string' || sessionId === '') return undefined;
    const entry = this.#sessions.get(sessionId);
    if (entry === undefined) return undefined;
    if (this.#now() - entry.at > this.#ttlMs) {
      this.#sessions.delete(sessionId);
      this.flush();
      return undefined;
    }
    return { ...entry };
  }

  /**
   * Remember one Session's Auto selection.
   * @param {string} sessionId Session identity.
   * @param {object} selection route plus optional retirement sequence.
   * @param {string} selection.provider provider route.
   * @param {string} selection.model provider-owned model id.
   * @param {number} [selection.seq] Session sequence after the retirement append.
   * @returns {boolean} whether the entry was accepted.
   */
  remember(sessionId, selection) {
    if (typeof sessionId !== 'string' || sessionId === '') return false;
    if (selection === null || typeof selection !== 'object') return false;
    const { provider, model, seq } = selection;
    if (typeof provider !== 'string' || provider === '') return false;
    if (typeof model !== 'string' || model === '') return false;
    this.#sessions.set(sessionId, {
      provider,
      model,
      ...typeof seq === 'number' && Number.isSafeInteger(seq) && seq >= 0 ? { seq } : {},
      at: this.#now(),
    });
    this.flush();
    return true;
  }

  /**
   * Remember several Sessions with one write.
   * @param {Array<object>} entries objects with `sessionId`, `provider`, `model`, and optional `seq`.
   * @returns {number} how many entries were accepted.
   */
  rememberMany(entries) {
    if (!Array.isArray(entries)) return 0;
    let accepted = 0;
    for (const entry of entries) {
      if (entry === null || typeof entry !== 'object') continue;
      const { sessionId, provider, model, seq } = entry;
      if (typeof sessionId !== 'string' || sessionId === '') continue;
      if (typeof provider !== 'string' || provider === '') continue;
      if (typeof model !== 'string' || model === '') continue;
      this.#sessions.set(sessionId, {
        provider,
        model,
        ...typeof seq === 'number' && Number.isSafeInteger(seq) && seq >= 0 ? { seq } : {},
        at: this.#now(),
      });
      accepted += 1;
    }
    if (accepted > 0) this.flush();
    return accepted;
  }

  /**
   * Drop one remembered Session.
   * @param {string} sessionId Session identity.
   * @returns {boolean} whether an entry was removed.
   */
  forget(sessionId) {
    if (typeof sessionId !== 'string' || sessionId === '') return false;
    if (!this.#sessions.delete(sessionId)) return false;
    this.flush();
    return true;
  }

  /** Drop every expired entry. @returns {number} how many were removed. */
  prune() {
    const now = this.#now();
    let removed = 0;
    for (const [sessionId, entry] of this.#sessions) {
      if (now - entry.at > this.#ttlMs) {
        this.#sessions.delete(sessionId);
        removed += 1;
      }
    }
    if (removed > 0) this.flush();
    return removed;
  }

  /** Write the current document back, atomically and without throwing. */
  flush() {
    try {
      mkdirSync(dirname(this.#file), { recursive: true });
      const document = {
        version: AUTO_MEMORY_VERSION,
        sessions: Object.fromEntries(this.#sessions),
      };
      const temporary = `${this.#file}.${process.pid}.tmp`;
      writeFileSync(temporary, `${JSON.stringify(document, null, 2)}\n`);
      renameSync(temporary, this.#file);
    } catch {
      /* state is advisory: a failed write must not break a turn or an unload */
    }
  }
}
