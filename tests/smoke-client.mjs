// Smoke test for the client bundle: loads the lazy factory the way the shell
// does, then runs apply() against a stub context to catch module-scope and
// registration-time errors. The React stub is never rendered.
// Run: node tests/smoke-client.mjs <path-to-client.js>
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const target = process.argv[2];
assert.ok(target, 'usage: node smoke-client.mjs <client.js>');

let captured;
globalThis.window = {
  __ModuleLoader__: {
    load(config) { captured = config; },
  },
};
globalThis.document = {
  createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
  head: { appendChild() {} },
};

const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useState: value => [typeof value === 'function' ? value() : value, () => {}],
  useEffect: () => {},
  useRef: value => ({ current: value }),
  useSyncExternalStore: () => ({}),
};
const requireStub = id => {
  if (id === 'react') return React;
  throw new Error('unexpected external import: ' + id);
};

const source = await readFile(target, 'utf8');
assert.ok(source.includes('window.__ModuleLoader__.load('), 'expected a loader call');
const code = source.replace('window.__ModuleLoader__.load(', 'globalThis.__dshLoad(');
globalThis.__dshLoad = config => { captured = config; };
try {
  await import('data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64'));
} catch (error) {
  console.error('module evaluation failed:', error.message);
  process.exit(1);
}

assert.ok(captured, 'the bundle never called the module loader');
assert.equal(captured.id, 'dsh-gemini-provider');

const exported = captured.factory(requireStub);
assert.deepEqual(exported.inject, ['slots', 'connection', 'configForms']);

const registrations = [];
const ctx = {
  effect(fn) {
    const cleanup = fn();
    assert.equal(typeof cleanup, 'function', 'effect must return a cleanup');
    cleanup();
  },
  slots: {
    inject(name, callback) {
      callback();
    },
    register(options, component) {
      assert.ok(['settings.section', 'settings.plugins.tab'].includes(options.name), 'unexpected slot ' + options.name);
      assert.equal(options.id, 'gemini');
      assert.equal(typeof options.label, 'function');
      assert.equal(options.label(), 'Google Gemini');
      assert.equal(typeof component, 'function');
      const injected = options.inject();
      assert.equal(typeof injected.rpc, 'function');
      registrations.push({ options, component });
      return { options, component };
    },
  },
  connection: { rpc: { call() {} } },
  configForms: { get: () => undefined },
};

exported.apply(ctx);
assert.equal(registrations.length, 2, 'the page must register into both slots');
const section = registrations.find(row => row.options.name === 'settings.section');
const tab = registrations.find(row => row.options.name === 'settings.plugins.tab');
assert.equal(section.options.order, 27);
assert.equal(tab.options.order, 40);
assert.equal(section.component, tab.component);
console.log('client bundle ok: settings.section + settings.plugins.tab register the same page');
