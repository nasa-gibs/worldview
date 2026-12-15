import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

mock.module('redux-logger', {
  cache: true,
  exports: {
    createLogger: mock.fn(() => 'loggerMiddleware'),
  },
});
mock.module('redux-thunk', {
  cache: true,
  exports: {
    thunk: 'thunk',
  },
});

const { default: getMiddleware } = require('./combine-middleware');

describe('getMiddleware', () => {
  const locationMiddleware = 'locationMiddleware';

  it('includes thunk when enableDebugLogger is false', () => {
    const middleware = getMiddleware(false, locationMiddleware);
    assert.ok(middleware.includes('thunk'));
  });

  it('includes locationMiddleware when enableDebugLogger is false', () => {
    const middleware = getMiddleware(false, locationMiddleware);
    assert.ok(middleware.includes(locationMiddleware));
  });

  it('does not include loggerMiddleware when enableDebugLogger is false', () => {
    const middleware = getMiddleware(false, locationMiddleware);
    assert.ok(!middleware.includes('loggerMiddleware'));
  });

  it('includes thunk when enableDebugLogger is true', () => {
    const middleware = getMiddleware(true, locationMiddleware);
    assert.ok(middleware.includes('thunk'));
  });

  it('includes locationMiddleware when enableDebugLogger is true', () => {
    const middleware = getMiddleware(true, locationMiddleware);
    assert.ok(middleware.includes(locationMiddleware));
  });

  it('includes loggerMiddleware when enableDebugLogger is true', () => {
    const middleware = getMiddleware(true, locationMiddleware);
    assert.ok(middleware.includes('loggerMiddleware'));
  });

  it('returns array of length 2 when enableDebugLogger is false', () => {
    const middleware = getMiddleware(false, locationMiddleware);
    assert.equal(middleware.length, 2);
  });

  it('returns array of length 3 when enableDebugLogger is true', () => {
    const middleware = getMiddleware(true, locationMiddleware);
    assert.equal(middleware.length, 3);
  });

  it('compacts out falsy locationMiddleware when enableDebugLogger is false', () => {
    const middleware = getMiddleware(false, null);
    assert.equal(middleware.length, 1);
    assert.ok(middleware.includes('thunk'));
  });

  it('compacts out falsy locationMiddleware when enableDebugLogger is true', () => {
    const middleware = getMiddleware(true, null);
    assert.equal(middleware.length, 2);
    assert.ok(middleware.includes('thunk'));
    assert.ok(middleware.includes('loggerMiddleware'));
  });

  it('returns an array', () => {
    assert.equal(Array.isArray(getMiddleware(false, locationMiddleware)), true);
  });

  it('order is thunk, locationMiddleware when enableDebugLogger is false', () => {
    const middleware = getMiddleware(false, locationMiddleware);
    assert.equal(middleware[0], 'thunk');
    assert.equal(middleware[1], locationMiddleware);
  });

  it('order is thunk, locationMiddleware, loggerMiddleware when enableDebugLogger is true', () => {
    const middleware = getMiddleware(true, locationMiddleware);
    assert.equal(middleware[0], 'thunk');
    assert.equal(middleware[1], locationMiddleware);
    assert.equal(middleware[2], 'loggerMiddleware');
  });
});
