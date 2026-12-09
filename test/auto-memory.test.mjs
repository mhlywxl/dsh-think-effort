/**
 * Unit tests for the durable Auto memory: the file the unload hook writes and
 * the next mount reads. The plugin-level behavior is covered in apply.test.mjs;
 * this file pins the storage contract, expiry, and failure tolerance.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';

import {
  AUTO_MEMORY_VERSION, AUTO_MEMORY_TTL_MS, AutoMemory, autoMemoryDir, autoMemoryPath,
} from '../src/host/auto-memory.js';

const ROOT = mkdtempSync(join(tmpdir(), 'dsh-think-effort-memory-'));
after(() => { rmSync(ROOT, { recursive: true, force: true }); });

test('a remembered selection survives a reload of the same profile', () => {
  const dir = join(ROOT, 'reload');
  const first = new AutoMemory({ dir, profile: 'desktop', now: () => 1000 });
  assert.equal(first.remember('session-1', { provider: 'aigw-coding', model: 'deepseek', seq: 7 }), true);
  first.remember('session-2', { provider: 'aigw-coding', model: 'deepseek' });

  const second = new AutoMemory({ dir, profile: 'desktop', now: () => 2000 });
  assert.deepEqual(second.recall('session-1'), {
    provider: 'aigw-coding', model: 'deepseek', seq: 7, at: 1000,
  });
  assert.deepEqual(second.recall('session-2'), {
    provider: 'aigw-coding', model: 'deepseek', at: 1000,
  });
  assert.equal(second.recall('session-3'), undefined);

  const document = JSON.parse(readFileSync(autoMemoryPath({ dir, profile: 'desktop' }), 'utf8'));
  assert.equal(document.version, AUTO_MEMORY_VERSION);
  assert.deepEqual(Object.keys(document.sessions), ['session-1', 'session-2']);
});

test('entries are scoped to one profile and cannot escape the directory', () => {
  const dir = join(ROOT, 'profiles');
  new AutoMemory({ dir, profile: 'web', now: () => 1 }).remember('session-1', { provider: 'p', model: 'm' });
  assert.equal(new AutoMemory({ dir, profile: 'desktop', now: () => 1 }).recall('session-1'), undefined);
  const escaped = autoMemoryPath({ dir, profile: '../../etc/passwd' });
  assert.equal(dirname(escaped), dir, 'the profile is reduced to a safe filename tag');
});

test('an expired entry is not restored and a write prunes it', () => {
  const dir = join(ROOT, 'expiry');
  const start = 10_000;
  const first = new AutoMemory({ dir, profile: 'desktop', now: () => start });
  first.remember('old', { provider: 'p', model: 'm' });

  const later = start + AUTO_MEMORY_TTL_MS + 1;
  const second = new AutoMemory({ dir, profile: 'desktop', now: () => later });
  assert.equal(second.recall('old'), undefined);
  second.remember('fresh', { provider: 'p', model: 'm' });
  const document = JSON.parse(readFileSync(autoMemoryPath({ dir, profile: 'desktop' }), 'utf8'));
  assert.deepEqual(Object.keys(document.sessions), ['fresh'], 'expired entries are not serialized');
});

test('a corrupt or foreign document starts empty instead of failing', () => {
  const dir = join(ROOT, 'corrupt');
  const file = autoMemoryPath({ dir, profile: 'desktop' });
  mkdirSync(dirname(file), { recursive: true });

  for (const text of ['{', '[]', '{"version":99,"sessions":{"s":{"provider":"p","model":"m","at":1}}}']) {
    writeFileSync(file, text);
    const memory = new AutoMemory({ dir, profile: 'desktop', now: () => 1 });
    assert.equal(memory.size, 0);
    assert.equal(memory.remember('valid', { provider: 'p', model: 'm' }), true);
    assert.equal(memory.recall('valid')?.model, 'm');
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).version, AUTO_MEMORY_VERSION);
  }
});

test('forget removes one entry without touching the others', () => {
  const dir = join(ROOT, 'forget');
  const memory = new AutoMemory({ dir, profile: 'desktop', now: () => 1 });
  memory.remember('a', { provider: 'p', model: 'm' });
  memory.remember('b', { provider: 'p', model: 'm' });
  assert.equal(memory.forget('a'), true);
  assert.equal(memory.forget('a'), false);
  assert.equal(memory.recall('a'), undefined);
  assert.equal(memory.recall('b')?.model, 'm');
});

test('the default root follows DSH_HOME and falls back to ~/.dsh', () => {
  assert.equal(autoMemoryDir({ DSH_HOME: '/tmp/custom-dsh' }, '/home/user'), '/tmp/custom-dsh/data/dsh-think-effort');
  assert.equal(autoMemoryDir({}, '/home/user'), '/home/user/.dsh/data/dsh-think-effort');
});
