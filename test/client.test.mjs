/**
 * Browser-half integration test: load `client.js` through a fake module loader,
 * then drive `apply()` against fake Cordis services and assert what the page
 * registers — the Plugins row configuration, the Settings section that exposes
 * the same form, and the icon that must share the section's id.
 *
 * Rendering is out of scope (the component tree is plain hyperscript and its
 * behaviour is verified in a real Host); what matters here is the registration
 * contract, because a drifted key or id silently hides the page.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

const ROW_ID = 'think-effort';

/**
 * A minimal React stand-in: apply() never runs hooks, only the components do.
 *
 * Rendering is out of scope, but one gesture test calls a slot component
 * directly, so the hook store is just enough for a single render: a lazy
 * `useState` initializer is honored and every hook returns a usable value.
 */
const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useMemo: (factory) => factory(),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
  useRef: (value) => ({ current: value }),
};

/** Load the browser half once and return its plugin definition. */
let cachedDefinition;
async function loadClient() {
  if (cachedDefinition !== undefined) return cachedDefinition;
  let registration;
  // A gesture test may have installed a browser stand-in first; keep it, and
  // only add the loader the module body looks for at import time.
  const existingWindow = globalThis.window;
  globalThis.window = {
    ...(existingWindow !== null && typeof existingWindow === 'object' ? existingWindow : {}),
    __ModuleLoader__: { load: (module) => { registration = module; } },
  };
  // A query keeps the URL distinct from any other import of this file; the
  // module body runs once, so the definition is cached across tests.
  await import(`${new URL('../client.js', import.meta.url).href}?client-test`);
  assert.ok(registration, 'client.js must register itself with window.__ModuleLoader__');
  assert.equal(registration.id, 'dsh-think-effort');
  // The loader hands the factory a `require` for the module table; React is the
  // only entry this page asks for.
  cachedDefinition = registration.factory((name) => {
    assert.equal(name, 'react');
    return React;
  });
  return cachedDefinition;
}

/** Fake services that record every registration and its disposal. */
function fakeCordis(options = {}) {
  const calls = { inject: [], register: [], whileServed: [], get: [], effect: 0, locale: [] };
  const disposers = [];
  const registrations = [];
  const form = {
    getSnapshot: () => ({
      status: 'ready',
      value: { enabled: true, debugOverlay: true, ...options.value },
      revision: 1,
      user: {},
      base: undefined,
      writable: true,
    }),
    subscribe: () => () => {},
    mutate: async () => true,
  };
  const slots = {
    inject(name, callback) {
      calls.inject.push(name);
      const disposer = callback();
      return () => { if (typeof disposer === 'function') disposer(); };
    },
    register(options, component) {
      calls.register.push({ options, component });
      let disposed = false;
      const disposer = () => { disposed = true; };
      registrations.push({ options, get disposed() { return disposed; } });
      return disposer;
    },
  };
  const configForms = {
    whileServed(namespaces, register) {
      calls.whileServed.push(namespaces);
      const disposer = register(new Set(namespaces));
      return () => { if (typeof disposer === 'function') disposer(); };
    },
    get(id) {
      calls.get.push(id);
      return form;
    },
  };
  const locale = {
    register(namespace, language, dictionary) {
      calls.locale.push({ namespace, language, dictionary });
      return () => {};
    },
    bind: () => (key) => key,
  };
  const ctx = {
    // Cordis exposes injected services both as context properties and through
    // `ctx.get`; the page uses the property for configForms and `get` for the
    // optional locale/slots lookups.
    configForms,
    get(name) {
      calls.get.push(name);
      if (name === 'locale') return locale;
      if (name === 'slots') return slots;
      if (name === 'configForms') return configForms;
      return undefined;
    },
    effect(callback) {
      calls.effect += 1;
      const disposer = callback();
      disposers.push(disposer);
      return () => { if (typeof disposer === 'function') disposer(); };
    },
  };
  return { ctx, calls, registrations, form, disposeAll: () => { for (const dispose of disposers) dispose?.(); } };
}

test('the module declares the browser half and injects the services it uses', async () => {
  const definition = await loadClient();
  assert.deepEqual(definition.inject, ['slots', 'locale', 'configForms']);
  assert.equal(typeof definition.apply, 'function');
});

test('the Plugins row configuration keeps its package#row key', async () => {
  const definition = await loadClient();
  const fake = fakeCordis();
  definition.apply(fake.ctx);
  const row = fake.registrations.find((entry) => entry.options.name === 'plugins.row.config');
  assert.ok(row, 'plugins.row.config must be registered');
  assert.equal(row.options.key, `dsh-think-effort#${ROW_ID}`);
});

test('the Settings section exposes the same form under the row namespace', async () => {
  const definition = await loadClient();
  const fake = fakeCordis();
  definition.apply(fake.ctx);
  assert.deepEqual(fake.calls.whileServed, [[ROW_ID]], 'the section follows the row settings namespace');
  assert.ok(fake.calls.get.includes(ROW_ID), 'the section reads the row form from configForms');
  const section = fake.registrations.find((entry) => entry.options.name === 'settings.section');
  assert.ok(section, 'settings.section must be registered');
  assert.equal(section.options.id, ROW_ID);
  assert.equal(section.options.order, 16);
  assert.equal(section.options.locale, 'think-effort');
  assert.equal(section.options.label(), 'nav');
});

test('the Settings icon is paired with the section id', async () => {
  const definition = await loadClient();
  const fake = fakeCordis();
  definition.apply(fake.ctx);
  const section = fake.registrations.find((entry) => entry.options.name === 'settings.section');
  const icon = fake.registrations.find((entry) => entry.options.name === 'settings.section.icon');
  assert.ok(icon, 'settings.section.icon must be registered');
  assert.equal(icon.options.id, section.options.id, 'an unmatched icon id never renders');
});

test('the floating debug log registers into the frame-wide overlay', async () => {
  const definition = await loadClient();
  const fake = fakeCordis();
  definition.apply(fake.ctx);
  assert.ok(fake.calls.inject.includes('shell.overlay'), 'the overlay seat must be declared as injected');
  const overlay = fake.calls.register.find((entry) => entry.options.name === 'shell.overlay');
  assert.ok(overlay, 'shell.overlay must be registered');
  assert.equal(overlay.options.id, 'think-effort-debug');
  assert.equal(typeof overlay.component, 'function');
});

test('both surfaces unregister when the Host stops serving the namespace', async () => {
  const definition = await loadClient();
  const fake = fakeCordis();
  definition.apply(fake.ctx);
  fake.disposeAll();
  const owned = fake.registrations.filter((entry) => entry.options.name.startsWith('settings.') || entry.options.name === 'shell.overlay');
  assert.equal(owned.length, 3);
  for (const entry of owned) assert.equal(entry.disposed, true, `${entry.options.name} must unregister`);
});

test('both locales carry the navigation and debug labels', async () => {
  const definition = await loadClient();
  const fake = fakeCordis();
  definition.apply(fake.ctx);
  const zh = fake.calls.locale.find((entry) => entry.language === 'zh');
  const en = fake.calls.locale.find((entry) => entry.language === 'en');
  assert.ok(zh?.dictionary.nav, 'zh dictionary needs the nav label');
  assert.ok(en?.dictionary.nav, 'en dictionary needs the nav label');
  for (const key of [
    'debugSection', 'debugOverlayRow', 'debugTitle', 'debugEmpty', 'debugFilterCurrent',
    'sectionAdaptive', 'adaptiveEnabledRow', 'adaptiveExplorationRow', 'adaptiveThresholdRow',
    'debugReasonExploration', 'debugReasonPlan', 'debugPillDrag', 'debugCardDrag',
  ]) {
    assert.ok(zh?.dictionary[key], `zh dictionary needs ${key}`);
    assert.ok(en?.dictionary[key], `en dictionary needs ${key}`);
  }
  // The collapsed pill is a log, not a debug toggle: the label is user-visible
  // and drifted once already, so pin it in both dictionaries.
  assert.equal(zh?.dictionary.debugPill, '档位日志');
  assert.ok(String(zh?.dictionary.debugPillDrag).startsWith('档位日志'));
  assert.equal(en?.dictionary.debugPill, 'Effort log');
  assert.ok(String(en?.dictionary.debugPillDrag).startsWith('Effort log'));
});


test('the parallel-work section has bilingual copy for every new control', async () => {
  const definition = await loadClient();
  const fake = fakeCordis();
  definition.apply(fake.ctx);
  const zh = fake.calls.locale.find((entry) => entry.language === 'zh').dictionary;
  const en = fake.calls.locale.find((entry) => entry.language === 'en').dictionary;
  for (const key of [
    'sectionParallel', 'parallelSectionHint', 'parallelEnabledRow', 'parallelEnabledHint',
    'parallelWriteFanoutRow', 'parallelWriteFanoutHint',
    'parallelReadFanoutRow', 'parallelReadFanoutHint', 'parallelFanoutInvalid',
  ]) {
    assert.equal(typeof zh[key], 'string', `zh.${key} must exist`);
    assert.equal(typeof en[key], 'string', `en.${key} must exist`);
  }
});

/**
 * A browser stand-in for the one gesture test: a viewport, a listener table, a
 * writable localStorage and a `document.body` whose selection style the drag
 * helper suspends. No DOM is built, so the test drives element props directly.
 */
function fakeBrowser({ width = 1280, height = 800 } = {}) {
  const listeners = new Map();
  const stored = new Map();
  const add = (type, handler) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(handler);
  };
  const remove = (type, handler) => listeners.get(type)?.delete(handler);
  const emit = (type, event) => {
    for (const handler of [...(listeners.get(type) ?? [])]) handler(event);
  };
  const browserWindow = {
    innerWidth: width,
    innerHeight: height,
    addEventListener: add,
    removeEventListener: remove,
    localStorage: {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => { stored.set(key, String(value)); },
    },
  };
  globalThis.window = browserWindow;
  globalThis.document = { body: { style: { userSelect: '' } } };
  return {
    stored,
    listeners,
    emit,
    resize: (nextWidth, nextHeight) => {
      browserWindow.innerWidth = nextWidth;
      browserWindow.innerHeight = nextHeight;
    },
    restore: () => {
      for (const key of ['window', 'document']) delete globalThis[key];
    },
  };
}

/** Depth-first search of the hyperscript tree for the first renderable match. */
function findElement(node, predicate) {
  if (node === null || typeof node !== 'object') return null;
  if (predicate(node)) return node;
  for (const child of node.children ?? []) {
    const found = findElement(child, predicate);
    if (found !== null) return found;
  }
  return null;
}

/** The overlay component of a loaded definition, invoked once for one render. */
async function renderOverlay(value) {
  const definition = await loadClient();
  const fake = fakeCordis({ value });
  definition.apply(fake.ctx);
  const overlay = fake.calls.register.find((entry) => entry.options.name === 'shell.overlay');
  return overlay.component({});
}

/** A `pointerdown` event aimed at one surface. */
function pointerEvent(surface, { x = 100, y = 100, button = 0, target = null } = {}) {
  return {
    button,
    clientX: x,
    clientY: y,
    target,
    currentTarget: surface,
    preventDefault: () => {},
  };
}

test('the collapsed pill drags to a persisted spot instead of only opening', async () => {
  const browser = fakeBrowser();
  browser.stored.set('dte.debug.open', '0');
  try {
    const tree = await renderOverlay({ debugOverlay: true });
    const pill = findElement(tree, (node) => node?.props?.className === 'dte-dbg-pill');
    assert.ok(pill, 'the collapsed debug pill must render');
    assert.equal(typeof pill.props.onPointerDown, 'function', 'the pill must own a pointer gesture');
    // The pill keeps its own handle even though it is itself a button.
    const surface = { getBoundingClientRect: () => ({ left: 1200, top: 700, width: 84, height: 28 }) };
    pill.props.onPointerDown(pointerEvent(surface, { x: 1240, y: 710 }));
    assert.ok(browser.listeners.get('pointermove')?.size > 0, 'a press must start tracking the pointer');
    browser.emit('pointermove', { clientX: 1240 - 500, clientY: 710 - 400 });
    browser.emit('pointerup', {});
    assert.equal(browser.listeners.get('pointermove')?.size, 0, 'the gesture must release its listeners');
    const saved = JSON.parse(browser.stored.get('dte.debug.pill') ?? 'null');
    assert.ok(saved !== null, 'a real drag must persist the pill spot');
    assert.equal(saved.left, 1200 - 500, 'the spot follows the pointer delta');
    assert.equal(saved.top, 700 - 400);
    assert.equal(browser.stored.get('dte.debug.open'), '0', 'dragging must not open the window');
    assert.equal(browser.stored.get('dte.debug.pos'), undefined, 'the collapsed pill never moves the expanded card');
  } finally {
    browser.restore();
  }
});

test('a press without travel still opens the window', async () => {
  const browser = fakeBrowser();
  browser.stored.set('dte.debug.open', '0');
  try {
    const tree = await renderOverlay({ debugOverlay: true });
    const pill = findElement(tree, (node) => node?.props?.className === 'dte-dbg-pill');
    assert.ok(pill, 'the collapsed debug pill must render');
    const surface = { getBoundingClientRect: () => ({ left: 1200, top: 700, width: 84, height: 28 }) };
    pill.props.onPointerDown(pointerEvent(surface, { x: 1240, y: 710 }));
    // Two pixels is inside the slop threshold: this is a tap, not a drag.
    browser.emit('pointermove', { clientX: 1242, clientY: 711 });
    browser.emit('pointerup', {});
    assert.equal(browser.stored.get('dte.debug.open'), '1', 'a tap must still open the window');
    assert.equal(browser.stored.get('dte.debug.pill'), undefined, 'a tap must not record a drag position');
  } finally {
    browser.restore();
  }
});

test('a drag whose trailing click fires does not also open the window', async () => {
  const browser = fakeBrowser();
  browser.stored.set('dte.debug.open', '0');
  try {
    const tree = await renderOverlay({ debugOverlay: true });
    const pill = findElement(tree, (node) => node?.props?.className === 'dte-dbg-pill');
    assert.ok(pill, 'the collapsed debug pill must render');
    const surface = { getBoundingClientRect: () => ({ left: 1200, top: 700, width: 84, height: 28 }) };
    pill.props.onPointerDown(pointerEvent(surface, { x: 1240, y: 710 }));
    browser.emit('pointermove', { clientX: 1000, clientY: 400 });
    browser.emit('pointerup', {});
    // Browsers still deliver the click after a drag on the pressed button.
    pill.props.onClick({ detail: 1 });
    assert.equal(browser.stored.get('dte.debug.open'), '0', 'the drag click must be swallowed');
    // A keyboard activation afterwards is a real open request again.
    pill.props.onClick({ detail: 0 });
    assert.equal(browser.stored.get('dte.debug.open'), '1', 'a keyboard activation still opens the window');
  } finally {
    browser.restore();
  }
});

test('a pill spot saved on a wider viewport is clamped back on screen', async () => {
  const browser = fakeBrowser({ width: 400, height: 300 });
  browser.stored.set('dte.debug.open', '0');
  browser.stored.set('dte.debug.pill', JSON.stringify({ left: 2000, top: 1500 }));
  try {
    const tree = await renderOverlay({ debugOverlay: true });
    const pill = findElement(tree, (node) => node?.props?.className === 'dte-dbg-pill');
    assert.ok(pill, 'the collapsed debug pill must render');
    const style = pill.props.style;
    assert.ok(style, 'a saved spot must render as inline placement');
    const left = Number.parseFloat(style.left);
    const top = Number.parseFloat(style.top);
    assert.ok(left <= 400 - 8, `left ${style.left} must stay inside the viewport`);
    assert.ok(top <= 300 - 8, `top ${style.top} must stay inside the viewport`);
    assert.equal(style.right, 'auto');
    assert.equal(style.bottom, 'auto');
  } finally {
    browser.restore();
  }
});
