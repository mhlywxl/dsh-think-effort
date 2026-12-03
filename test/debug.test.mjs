/**
 * Debug journal and route contract: the browser half's floating log depends on
 * these two answers being stable — the delta a client can append, and the
 * `enabled` flag that makes the switch authoritative on the Host side. Both
 * routes carry Session identity, so they must also stay behind the Host's own
 * browser authentication.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEBUG_CLEAR_HEADER,
  DEBUG_CLEAR_PATH,
  DEBUG_PATH,
  createDebugJournal,
  registerDebugRoutes,
} from '../src/host/debug.js';

/** A web server stand-in that records exact routes. */
function fakeWeb() {
  const routes = new Map();
  return {
    routes,
    webServer: {
      register(route) {
        if (routes.has(route.path)) throw new Error(`duplicate route ${route.path}`);
        routes.set(route.path, route);
        return () => routes.delete(route.path);
      },
    },
  };
}

/**
 * A Host authentication stand-in: `ctx.connection.requestRejection` answers the
 * refusal status, and remembers every request it judged.
 */
function fakeConnection(rejection) {
  const seen = [];
  return {
    seen,
    requestRejection(request) {
      seen.push(request);
      return rejection;
    },
  };
}

/** The live `ctx.connection` lookup the routes receive. */
function hostAuth(connection) {
  return () => connection;
}

/** Invoke one raw Node route handler and decode its JSON answer. */
function call(route, { method = 'GET', url = DEBUG_PATH, headers = {} } = {}) {
  const chunks = [];
  let status = 0;
  let responseHeaders = {};
  const response = {
    writeHead(nextStatus, nextHeaders) {
      status = nextStatus;
      responseHeaders = nextHeaders ?? {};
    },
    end(text) {
      if (typeof text === 'string' && text !== '') chunks.push(text);
    },
  };
  route.handler({ method, url, headers: { host: '127.0.0.1:55106', ...headers } }, response);
  return { status, headers: responseHeaders, body: chunks.length > 0 ? JSON.parse(chunks.join('')) : null };
}

test('the journal appends, pages by cursor, and keeps its sequence across a clear', () => {
  let clock = 1000;
  const journal = createDebugJournal({ limit: 3, now: () => (clock += 1) });
  assert.deepEqual(journal.snapshot(0), { latest: 0, oldest: null, reset: false, entries: [] });

  journal.record('request', { applied: 'high' });
  journal.record('config', { enabled: true });
  const delta = journal.snapshot(0);
  assert.equal(delta.latest, 2);
  assert.equal(delta.oldest, 1);
  assert.equal(delta.reset, false);
  assert.deepEqual(delta.entries.map((entry) => entry.kind), ['request', 'config']);
  assert.equal(delta.entries[0].at, 1001);

  // The cursor pages: only records after it.
  assert.deepEqual(journal.snapshot(1).entries.map((entry) => entry.seq), [2]);

  // A bounded ring drops the oldest record; a cursor that still names a
  // buffered record keeps appending, and one below the buffer is told to reset.
  journal.record('request', { applied: 'low' });
  journal.record('request', { applied: 'max' });
  assert.equal(journal.size, 3);
  const reachable = journal.snapshot(1);
  assert.equal(reachable.reset, false, 'record 2 is still buffered, so there is no gap');
  assert.deepEqual(reachable.entries.map((entry) => entry.seq), [2, 3, 4]);
  journal.record('request', { applied: 'high' });
  const stale = journal.snapshot(1);
  assert.equal(stale.reset, true);
  assert.equal(stale.oldest, 3);

  const cleared = journal.clear();
  assert.equal(cleared, 5);
  assert.equal(journal.snapshot(0).latest, 5, 'the sequence never rewinds, so a client cursor stays meaningful');
  assert.deepEqual(journal.snapshot(0).entries, []);
});

test('the read route answers enabled:false while the switch is off', () => {
  const web = fakeWeb();
  const journal = createDebugJournal();
  journal.record('request', { applied: 'high' });
  const dispose = registerDebugRoutes(web, {
    journal,
    enabled: () => false,
    hostAuth: hostAuth(fakeConnection(undefined)),
  });
  const answer = call(web.routes.get(DEBUG_PATH));
  assert.equal(answer.status, 200);
  assert.equal(answer.body.ok, true);
  assert.equal(answer.body.enabled, false);
  assert.deepEqual(answer.body.entries, [], 'an off switch exposes no history');
  assert.equal(answer.body.latest, 1);
  dispose();
  assert.equal(web.routes.size, 0, 'one disposer removes both routes');
});

test('the read route serves the journal delta while the switch is on', () => {
  const web = fakeWeb();
  const journal = createDebugJournal();
  journal.record('request', { applied: 'high', sessionId: 'root-1' });
  journal.record('request', { applied: 'low', subagent: true, parentSession: 'root-1' });
  const connection = fakeConnection(undefined);
  registerDebugRoutes(web, { journal, enabled: () => true, hostAuth: hostAuth(connection) });
  const route = web.routes.get(DEBUG_PATH);

  const first = call(route, { url: `${DEBUG_PATH}?since=0` });
  assert.equal(first.status, 200);
  assert.equal(first.headers['cache-control'], 'no-store');
  assert.equal(first.body.enabled, true);
  assert.equal(first.body.entries.length, 2);
  assert.equal(first.body.entries[1].subagent, true);
  assert.equal(connection.seen.length, 1, 'the Host authentication seam judged the request');
  assert.equal(connection.seen[0].headers.host, '127.0.0.1:55106');

  const second = call(route, { url: `${DEBUG_PATH}?since=2` });
  assert.deepEqual(second.body.entries, []);
  assert.equal(second.body.latest, 2);

  const wrongMethod = call(route, { method: 'POST' });
  assert.equal(wrongMethod.status, 405);
  assert.equal(connection.seen.length, 2, 'an unsupported method is settled before authentication');
});

test('the clear route needs authentication, the header, and keeps the sequence monotone', () => {
  const web = fakeWeb();
  const journal = createDebugJournal();
  journal.record('request', { applied: 'high' });
  const connection = fakeConnection(undefined);
  registerDebugRoutes(web, { journal, enabled: () => true, hostAuth: hostAuth(connection) });
  const clearRoute = web.routes.get(DEBUG_CLEAR_PATH);

  assert.equal(call(clearRoute, { method: 'GET' }).status, 405);
  assert.equal(call(clearRoute, { method: 'POST' }).status, 403, 'a cross-site form post cannot clear the journal');
  const cleared = call(clearRoute, { method: 'POST', headers: { [DEBUG_CLEAR_HEADER]: '1' } });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.latest, 1);
  assert.equal(journal.size, 0);
  assert.equal(connection.seen.length, 2, 'both POSTs passed the Host authentication seam');
});

test('without the Host authentication service both routes refuse and expose nothing', () => {
  for (const hostAuth of [
    undefined,
    () => undefined,
    () => { throw new Error('connection unloaded'); },
    () => ({ requestRejection: null }),
  ]) {
    const web = fakeWeb();
    const journal = createDebugJournal();
    journal.record('request', { applied: 'high', sessionId: 'root-1', title: 'private title' });
    registerDebugRoutes(web, { journal, enabled: () => true, hostAuth });

    const read = call(web.routes.get(DEBUG_PATH));
    assert.equal(read.status, 401, 'a missing authentication seam must not serve the journal');
    assert.equal(read.body.ok, false);
    assert.equal(read.body.error, 'unauthorized');
    assert.equal(read.body.entries, undefined, 'no record, title, or Session id is returned');

    const clear = call(web.routes.get(DEBUG_CLEAR_PATH), {
      method: 'POST',
      headers: { [DEBUG_CLEAR_HEADER]: '1' },
    });
    assert.equal(clear.status, 401);
    assert.equal(journal.size, 1, 'a refused clear leaves the journal intact');
  }
});

test('the Host authentication decision is final for both routes', () => {
  const web = fakeWeb();
  const journal = createDebugJournal();
  journal.record('request', { applied: 'high', sessionId: 'root-1', title: 'private title' });
  const connection = fakeConnection(401);
  registerDebugRoutes(web, { journal, enabled: () => true, hostAuth: hostAuth(connection) });

  const read = call(web.routes.get(DEBUG_PATH));
  assert.equal(read.status, 401);
  assert.equal(read.body.entries, undefined);

  connection.requestRejection = () => 403;
  const clear = call(web.routes.get(DEBUG_CLEAR_PATH), {
    method: 'POST',
    headers: { [DEBUG_CLEAR_HEADER]: '1' },
  });
  assert.equal(clear.status, 403);
  assert.equal(clear.body.error, 'forbidden');
  assert.equal(journal.size, 1);

  // A throwing seam fails closed, not open.
  connection.requestRejection = () => { throw new Error('authentication unavailable'); };
  assert.equal(call(web.routes.get(DEBUG_PATH)).status, 401);
});

test('a duplicate route registration is reported, not half-installed', () => {
  const web = fakeWeb();
  const auth = hostAuth(fakeConnection(undefined));
  registerDebugRoutes(web, { journal: createDebugJournal(), enabled: () => true, hostAuth: auth });
  assert.throws(() => registerDebugRoutes(web, { journal: createDebugJournal(), enabled: () => true, hostAuth: auth }));
  // The first registration still owns the path.
  assert.equal(call(web.routes.get(DEBUG_PATH)).status, 200);
});
