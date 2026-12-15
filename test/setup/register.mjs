// Preloaded into every test process with `node --import`.
import { createRequire } from 'node:module';
import './hooks.mjs';
import { clearPendingTimers, spyTarget } from './dom.mjs';

// Loaded only after hooks.mjs has patched module resolution (see there).
const {
  after, afterEach, beforeEach, mock,
} = await import('node:test');

const require = createRequire(import.meta.url);
const rtlPath = require.resolve('@testing-library/react');

// node:test can restore mocks but has no way to reach every mock function to
// reset its recorded calls. Record each mock the shared `mock` tracker creates
// so `clearAllMocks()` / `restoreAllMocks()` from #test/mock can.
const registry = { functions: new Set(), spies: new Set(), resets: new WeakMap() };
globalThis[Symbol.for('worldview.test.mocks')] = registry;

// A mock function can only be called with `new` when its implementation is
// constructible, which arrow functions aren't. Wrap them so code under test
// can `new` a mocked class, as it could with Jest.
const constructible = (impl) => (typeof impl === 'function' && !impl.prototype
  ? function mockImplementation (...args) { return impl.apply(this, args); }
  : impl);
const contextProto = Object.getPrototypeOf(mock.fn().mock);
for (const name of ['mockImplementation', 'mockImplementationOnce']) {
  const set = contextProto[name];
  contextProto[name] = function setImplementation (impl, ...rest) {
    return set.call(this, constructible(impl), ...rest);
  };
}

// Count every resetCalls() per mock, so #test/mock's mockImplementationOnce()
// can tell that the call count restarted even when it is back to the value it
// had before.
const resetCalls = contextProto.resetCalls;
contextProto.resetCalls = function countedResetCalls () {
  registry.resets.set(this, (registry.resets.get(this) ?? 0) + 1);
  return resetCalls.call(this);
};

for (const [name, kind] of [['fn', 'functions'], ['method', 'spies'], ['getter', 'spies'], ['setter', 'spies']]) {
  const create = mock[name].bind(mock);
  mock[name] = (...args) => {
    if (name === 'fn') args = args.map(constructible);
    else {
      args[0] = spyTarget(args[0], args[1]);
      if (name === 'method') args[2] = constructible(args[2]);
    }
    const created = create(...args);
    registry[kind].add(created);
    return created;
  };
}

// @testing-library/react only cleans up automatically when a global
// `afterEach` exists, which node:test doesn't provide. Unmount whatever a
// test rendered so the next test starts from an empty document. Only touches
// the copy the test file itself loaded (the tests are compiled to CommonJS).
afterEach(() => {
  require.cache[rtlPath]?.exports.cleanup();
});

// After every waitFor()/findBy*(), @testing-library/react waits on a 0ms
// setTimeout, which it advances only for Jest's fake timers. With node:test's
// fake timers it never fires and the test hangs. Same wrapper, but it also
// advances node:test's fake timers by 0ms (tick() throws when they're off).
async function asyncWrapper (callback) {
  const previous = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    const result = await callback();
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
      try {
        mock.timers.tick(0);
      } catch {
        // real timers: the setTimeout above fires by itself
      }
    });
    return result;
  } finally {
    globalThis.IS_REACT_ACT_ENVIRONMENT = previous;
  }
}
let configuredRtl;
beforeEach(() => {
  const rtl = require.cache[rtlPath]?.exports;
  if (rtl && rtl !== configuredRtl) {
    rtl.configure({ asyncWrapper });
    configuredRtl = rtl;
  }
});

// Stop whatever timers the file's tests left running, so the process can exit
// (see clearPendingTimers()).
after(clearPendingTimers);
