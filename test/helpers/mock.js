// Mock utilities for node:test that have no built-in equivalent.
import { mock } from 'node:test';

const registry = globalThis[Symbol.for('worldview.test.mocks')];
const onceCalls = new WeakMap();

/**
 * Implementations for mock.fn() / mock.method() that hand back one value,
 * evaluated once up front, so every call sees the same object:
 *
 *   mock.fn(returns([]));  mock.fn(resolves(data));  mock.fn(rejects(error));
 */
export const returns = (value) => () => value;
export const resolves = (value) => () => Promise.resolve(value);
export const rejects = (error) => () => Promise.reject(error);

/** Forget the recorded calls of every mock function and spy. */
export function clearAllMocks () {
  for (const fn of [...registry.functions, ...registry.spies]) fn.mock.resetCalls();
}

/** Put every spied-on method (mock.method/getter/setter) back to the original. */
export function restoreAllMocks () {
  for (const spy of registry.spies) spy.mock.restore();
}

/**
 * Forget recorded calls and make every mock function return undefined.
 * Spies are restored to the original method.
 */
export function resetAllMocks () {
  for (const fn of registry.functions) {
    fn.mock.resetCalls();
    fn.mock.mockImplementation(() => undefined);
  }
  restoreAllMocks();
}

/**
 * Use `implementation` for one upcoming call of `fn`. Unlike
 * `fn.mock.mockImplementationOnce()`, repeated calls queue up in order, one
 * per upcoming call, instead of replacing each other.
 */
export function mockImplementationOnce (fn, implementation) {
  const callCount = fn.mock.callCount();
  const resets = registry.resets.get(fn.mock) ?? 0;
  const previous = onceCalls.get(fn);
  // Queued slots from before the calls were last reset no longer count.
  const last = previous && previous.resets === resets ? previous.onCall : -1;
  const onCall = Math.max(callCount, last + 1);
  onceCalls.set(fn, { onCall, resets });
  fn.mock.mockImplementationOnce(implementation, onCall);
  return fn;
}

/**
 * Replace timers and Date with fakes driven by `mock.timers.tick()` /
 * `mock.timers.runAll()`. The clock starts at the current real time. Calling
 * it again restarts the fakes.
 *
 * setImmediate stays real: mock.timers would also fake it in the `timers`
 * module, which React's act() waits on, so every act() would hang.
 */
export function useFakeTimers ({ now = undefined } = {}) {
  mock.timers.reset();
  mock.timers.enable({
    apis: ['setTimeout', 'setInterval', 'Date'],
    now: now ?? Date.now(),
  });
}

/**
 * Exports for `mock.module()` that stand in for an ES module. The code under
 * test is compiled to CommonJS by Babel, which reads a default import from
 * `module.exports.default` only when `module.exports.__esModule` is set.
 *
 *   mock.module('./foo', { exports: esModule({ default: Foo, bar }) });
 */
export function esModule (exports) {
  return { default: { __esModule: true, ...exports } };
}
