import { test, before, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import brand from './brand';

const unmocked = {};

before(() => {
  unmocked.VERSION = brand.VERSION;
});

afterEach(() => {
  brand.VERSION = unmocked.VERSION;
});

test('is development build', () => {
  assert.ok(!brand.release());
});

test('is release build', () => {
  brand.VERSION = '0.0.0';
  assert.ok(brand.release());
});

test('URL with build nonce', () => {
  assert.equal(brand.url('foo'), 'foo?v=@BUILD_NONCE@');
});

test('URL build build nonce, existing query string', () => {
  assert.equal(brand.url('foo?bar=1'), 'foo?bar=1&v=@BUILD_NONCE@');
});
