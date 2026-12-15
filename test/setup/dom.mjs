// Browser-like globals for the unit tests, standing in for what
// jest-environment-jsdom used to provide.
//
// jsdom's window properties are exposed on globalThis, and a handful of
// Node-native APIs (timers, fetch, encoding, crypto, ...) are exposed on the
// window, so `window.x` and bare `x` always refer to the same thing. Timers
// stay Node's own so `mock.timers` from node:test controls them everywhere.
import vm from 'node:vm';
import { promisify } from 'node:util';
import { JSDOM } from 'jsdom';
import { installCanvasStub } from './canvas-stub.mjs';

const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
  runScripts: 'dangerously',
});
const { window } = dom;

// jsdom runs animation frames on its own clock, out of reach of node:test's
// fake timers. Run them on the global timers instead (one 16ms frame), so
// mock.timers drives them as Jest's fake timers did.
window.requestAnimationFrame = (callback) => globalThis.setTimeout(() => callback(window.performance.now()), 16);
window.cancelAnimationFrame = (handle) => globalThis.clearTimeout(handle);

// Node globals that win over jsdom's versions (or that jsdom doesn't have).
const nodeOwned = new Set([
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
  'setImmediate', 'clearImmediate', 'queueMicrotask', 'structuredClone',
  'fetch', 'Request', 'Response', 'Headers',
  'TextEncoder', 'TextDecoder', 'crypto', 'performance', 'console',
  'atob', 'btoa', 'MessageChannel', 'MessagePort', 'BroadcastChannel',
  'ReadableStream', 'WritableStream', 'TransformStream',
  // Reading jsdom's lazy DOMException accessor crashes Node; use Node's own.
  'DOMException',
]);
// Window self-references, plus the window realm's own JS intrinsics (Object,
// Array, Date, Promise, ...): the tests keep using Node's, so values never
// cross realms and `instanceof Array` etc. keep working.
const skip = new Set([
  'window', 'self', 'globalThis', 'top', 'parent', 'frames',
  ...Object.getOwnPropertyNames(vm.runInNewContext('globalThis')),
]);

// Which object really holds each forwarded property (see spyTarget()).
const owners = new Map([[window, new Map()], [globalThis, new Map()]]);

const forward = (target, key, source) => {
  owners.get(target).set(key, source);
  Object.defineProperty(target, key, {
    configurable: true,
    enumerable: false,
    get: () => source[key],
    set: (value) => { source[key] = value; },
  });
};

for (const key of nodeOwned) {
  if (key in globalThis) forward(window, key, globalThis);
}

// Own properties of the window plus the EventTarget/Window prototype methods
// (addEventListener, dispatchEvent, ...).
const windowKeys = new Set();
for (let obj = window; obj && obj !== Object.prototype; obj = Object.getPrototypeOf(obj)) {
  for (const key of Object.getOwnPropertyNames(obj)) windowKeys.add(key);
}

const boundMethods = new Map();
for (const key of windowKeys) {
  if (key.startsWith('_') || nodeOwned.has(key) || skip.has(key) || key === 'constructor') continue;
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
  if (descriptor && !descriptor.configurable) continue;
  owners.get(globalThis).set(key, window);
  Object.defineProperty(globalThis, key, {
    configurable: true,
    enumerable: false,
    get () {
      const value = window[key];
      // Methods like getComputedStyle must be called with the window as
      // `this`. Classes start with an uppercase letter and are left alone.
      if (typeof value === 'function' && /^[a-z]/.test(key) && !Object.hasOwn(window, key)) {
        if (!boundMethods.has(value)) boundMethods.set(value, value.bind(window));
        return boundMethods.get(value);
      }
      return value;
    },
    set (value) { window[key] = value; },
  });
}

// Properties added to the window later (`window.dataLayer = []` in app code
// or tests) are also visible as bare globals, as they are in a browser: a
// global lookup that misses falls through to the window.
const globalProto = Object.getPrototypeOf(globalThis);
Object.setPrototypeOf(globalThis, new Proxy(Object.create(globalProto), {
  get: (target, key, receiver) => (key in window ? window[key] : Reflect.get(target, key, receiver)),
  has: (target, key) => key in window || Reflect.has(target, key),
}));

/**
 * The object that actually holds `key` when `object` is the window or
 * globalThis and only forwards it. mock.method() can't spy on the forwarding
 * accessor, but spying on the owner is seen through both names.
 */
export function spyTarget (object, key) {
  return owners.get(object)?.get(key) ?? object;
}

// Jest tore the environment down after each file, which also stopped timers
// the code under test left running (an interval a component never clears,
// say). Node's runner waits for them instead, so the process would never
// exit. Record pending timers so register.mjs can clear them once a file's
// tests are done.
const pendingTimers = new Map();
const track = (create, clear, kind, repeats) => {
  const tracked = function trackedTimer (callback, ...rest) {
    // A one-off timer stops being pending once it has fired.
    const run = typeof callback === 'function' && !repeats
      ? function runTimer (...args) {
        pendingTimers.delete(handle);
        return callback.apply(this, args);
      }
      : callback;
    const handle = create(run, ...rest);
    pendingTimers.set(handle, clear);
    return handle;
  };
  // Keep util.promisify(setTimeout) etc. working.
  if (create[promisify.custom]) tracked[promisify.custom] = create[promisify.custom];
  const untrack = function untrackedClear (handle) {
    pendingTimers.delete(handle);
    return clear(handle);
  };
  return { [kind]: tracked, untrack };
};
const timeout = track(globalThis.setTimeout, globalThis.clearTimeout, 'setTimeout', false);
const interval = track(globalThis.setInterval, globalThis.clearInterval, 'setInterval', true);
const immediate = track(globalThis.setImmediate, globalThis.clearImmediate, 'setImmediate', false);
globalThis.setTimeout = timeout.setTimeout;
globalThis.clearTimeout = timeout.untrack;
globalThis.setInterval = interval.setInterval;
globalThis.clearInterval = interval.untrack;
globalThis.setImmediate = immediate.setImmediate;
globalThis.clearImmediate = immediate.untrack;

/** Clear every timer still pending, as Jest's environment teardown did. */
export function clearPendingTimers () {
  for (const [handle, clear] of pendingTimers) clear(handle);
  pendingTimers.clear();
}

globalThis.window = window;
globalThis.self = window;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

installCanvasStub(window);

// Worker and URL.createObjectURL, which jsdom lacks (Jest loaded this as a
// setup file too).
await import('jsdom-worker');
