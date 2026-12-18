// Assertions that node:assert has no direct equivalent for: partial matchers
// inside expected values, and checks against the calls a mock function
// received. Everything else should use node:assert/strict directly.
import assert from 'node:assert/strict';
import { inspect } from 'node:util';

const MATCH = Symbol('match');

function matcher (description, test) {
  return {
    [MATCH]: test,
    toString: () => description,
    [inspect.custom]: () => description,
  };
}

const isMatcher = (value) => value !== null && typeof value === 'object' && MATCH in value;

const anyTypes = new Map([
  [String, 'string'],
  [Number, 'number'],
  [Boolean, 'boolean'],
  [Function, 'function'],
  [Symbol, 'symbol'],
  [BigInt, 'bigint'],
]);

/**
 * Partial matchers for use inside the expected value of `assertMatches()`
 * and the `assertCalledWith()` family.
 */
export const match = {
  /** Any value created by `Type` (or a primitive of that type). */
  any (Type) {
    return matcher(`Any<${Type.name}>`, (value) => {
      const type = typeof value;
      if (anyTypes.has(Type)) return type === anyTypes.get(Type) || value instanceof Type;
      if (Type === Object) return typeof value === 'object' && value !== null;
      return value instanceof Type;
    });
  },
  /** Anything except null and undefined. */
  anything () {
    return matcher('Anything', (value) => value !== null && value !== undefined);
  },
  /** An object that has at least these properties, each matching. */
  objectContaining (expected) {
    return matcher(`ObjectContaining ${inspect(expected)}`, (value) => (
      value !== null && typeof value === 'object' &&
        Object.keys(expected).every((key) => key in value && equals(value[key], expected[key]))
    ));
  },
  /** An array that includes a match for every element of `expected`. */
  arrayContaining (expected) {
    return matcher(`ArrayContaining ${inspect(expected)}`, (value) => (
      Array.isArray(value) && expected.every((item) => value.some((v) => equals(v, item)))
    ));
  },
  /** A string that includes `expected`. */
  stringContaining (expected) {
    return matcher(`StringContaining ${inspect(expected)}`, (value) => (
      typeof value === 'string' && value.includes(expected)
    ));
  },
  /** A string that matches the regular expression (or pattern string). */
  stringMatching (expected) {
    const pattern = new RegExp(expected);
    return matcher(`StringMatching ${pattern}`, (value) => (
      typeof value === 'string' && pattern.test(value)
    ));
  },
};

const tag = (value) => Object.prototype.toString.call(value);

/**
 * Recursive equality in which `match.*` matchers in `expected` stand in for
 * whatever they match. Properties that are undefined count as missing, and
 * object prototypes are not compared.
 */
export function equals (actual, expected, seen = new Map()) {
  if (isMatcher(expected)) return expected[MATCH](actual);
  if (isMatcher(actual)) return actual[MATCH](expected);
  if (Object.is(actual, expected)) return true;
  if (typeof actual !== 'object' || typeof expected !== 'object' || actual === null || expected === null) {
    return false;
  }
  if (tag(actual) !== tag(expected)) return false;
  if (seen.get(actual) === expected) return true;
  seen.set(actual, expected);

  if (actual instanceof Date) return actual.getTime() === expected.getTime();
  if (actual instanceof RegExp) return actual.source === expected.source && actual.flags === expected.flags;
  if (actual instanceof Error) return actual.message === expected.message;
  if (typeof actual.isEqualNode === 'function') return actual.isEqualNode(expected);
  if (Array.isArray(actual)) {
    return actual.length === expected.length &&
      actual.every((item, i) => equals(item, expected[i], seen));
  }
  if (actual instanceof Set) {
    return actual.size === expected.size &&
      [...actual].every((item) => [...expected].some((other) => equals(item, other, seen)));
  }
  if (actual instanceof Map) {
    return actual.size === expected.size &&
      [...actual].every(([key, value]) => expected.has(key) && equals(value, expected.get(key), seen));
  }
  const keys = (obj) => Object.keys(obj).filter((key) => obj[key] !== undefined);
  const actualKeys = keys(actual);
  const expectedKeys = keys(expected);
  return actualKeys.length === expectedKeys.length &&
    expectedKeys.every((key) => Object.hasOwn(actual, key) && equals(actual[key], expected[key], seen));
}

function fail (message, actual, expected, operator) {
  throw new assert.AssertionError({
    message, actual, expected, operator, stackStartFn: fail,
  });
}

/** `actual` equals `expected`, where `expected` may contain `match.*` matchers. */
export function assertMatches (actual, expected, message) {
  if (!equals(actual, expected)) {
    fail(message ?? `Expected values to match:\n${inspect(actual, { depth: 6 })}\nshould match\n${inspect(expected, { depth: 6 })}`, actual, expected, 'matches');
  }
}

/** Some element of `list` equals `item`. */
export function assertContainsEqual (list, item) {
  if (!Array.from(list).some((entry) => equals(entry, item))) {
    fail(`Expected ${inspect(list, { depth: 4 })} to contain an item equal to ${inspect(item, { depth: 4 })}`, list, item, 'containsEqual');
  }
}

/** No element of `list` equals `item`. */
export function assertNotContainsEqual (list, item) {
  if (Array.from(list).some((entry) => equals(entry, item))) {
    fail(`Expected ${inspect(list, { depth: 4 })} not to contain an item equal to ${inspect(item, { depth: 4 })}`, list, item, 'notContainsEqual');
  }
}

const callsOf = (fn) => {
  assert.ok(fn?.mock?.calls, 'Expected a mock function (from mock.fn() or mock.method())');
  return fn.mock.calls.map((call) => call.arguments);
};
const showCalls = (calls) => (calls.length
  ? calls.map((args, i) => `  ${i + 1}: ${inspect(args, { depth: 4 })}`).join('\n')
  : '  (no calls)');

/** At least one call to the mock `fn` had arguments matching `expected`. */
export function assertCalledWith (fn, ...expected) {
  const calls = callsOf(fn);
  if (!calls.some((args) => equals(args, expected))) {
    fail(`Expected a call with ${inspect(expected, { depth: 4 })}\nCalls:\n${showCalls(calls)}`, calls, expected, 'calledWith');
  }
}

/** No call to the mock `fn` had arguments matching `expected`. */
export function assertNotCalledWith (fn, ...expected) {
  const calls = callsOf(fn);
  if (calls.some((args) => equals(args, expected))) {
    fail(`Expected no call with ${inspect(expected, { depth: 4 })}\nCalls:\n${showCalls(calls)}`, calls, expected, 'notCalledWith');
  }
}

/** The `nth` call (counting from 1) to the mock `fn` had matching arguments. */
export function assertNthCalledWith (fn, nth, ...expected) {
  const calls = callsOf(fn);
  if (calls.length < nth || !equals(calls[nth - 1], expected)) {
    fail(`Expected call ${nth} to be with ${inspect(expected, { depth: 4 })}\nCalls:\n${showCalls(calls)}`, calls[nth - 1], expected, 'nthCalledWith');
  }
}

/** The most recent call to the mock `fn` had matching arguments. */
export function assertLastCalledWith (fn, ...expected) {
  const calls = callsOf(fn);
  if (!calls.length || !equals(calls.at(-1), expected)) {
    fail(`Expected the last call to be with ${inspect(expected, { depth: 4 })}\nCalls:\n${showCalls(calls)}`, calls.at(-1), expected, 'lastCalledWith');
  }
}
