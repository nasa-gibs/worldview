import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import parse from './util';

const config = {
  projections: {
    geographic: { id: 'geographic' },
    arctic: { id: 'arctic' },
  },
};

describe('parse (projection util)', () => {
  describe('permalink v1.0–1.1 switch migration', () => {
    it('copies switch value to p and removes switch', () => {
      const state = { switch: 'geographic' };
      const errors = [];
      const result = parse(state, errors, config);
      assert.equal(result.p, 'geographic');
      assert.equal(result.switch, undefined);
    });

    it('does not modify state when switch is absent', () => {
      const state = { p: 'arctic' };
      const errors = [];
      const result = parse(state, errors, config);
      assert.equal(result.p, 'arctic');
      assert.equal(result.switch, undefined);
    });

    it('migrates switch even when p is also present', () => {
      const state = { switch: 'arctic', p: 'geographic' };
      const errors = [];
      const result = parse(state, errors, config);
      assert.equal(result.p, 'arctic');
      assert.equal(result.switch, undefined);
    });
  });

  describe('projection validation', () => {
    it('keeps p when projId is valid', () => {
      const state = { p: 'geographic' };
      const errors = [];
      const result = parse(state, errors, config);
      assert.equal(result.p, 'geographic');
      assert.equal(errors.length, 0);
    });

    it('removes p and pushes an error when projId is not in config', () => {
      const state = { p: 'unknown' };
      const errors = [];
      const result = parse(state, errors, config);
      assert.equal(result.p, undefined);
      assert.equal(errors.length, 1);
      assert.equal(errors[0].message, 'Unsupported projection: unknown');
    });

    it('does not push an error when p is absent', () => {
      const state = {};
      const errors = [];
      const result = parse(state, errors, config);
      assert.equal(errors.length, 0);
      assert.equal(result.p, undefined);
    });
  });

  describe('state immutability', () => {
    it('does not mutate the original state object', () => {
      const state = { p: 'unknown', other: 'value' };
      const original = { ...state };
      const errors = [];
      parse(state, errors, config);
      assert.deepEqual(state, original);
    });

    it('preserves unrelated state keys', () => {
      const state = { p: 'geographic', t: '2024-01-01', z: 4 };
      const errors = [];
      const result = parse(state, errors, config);
      assert.equal(result.t, '2024-01-01');
      assert.equal(result.z, 4);
    });

    it('preserves unrelated keys even when projection is invalid', () => {
      const state = { p: 'bad', t: '2024-01-01' };
      const errors = [];
      const result = parse(state, errors, config);
      assert.equal(result.t, '2024-01-01');
    });
  });

  describe('combined migration + validation', () => {
    it('migrates switch then validates the resulting p', () => {
      const state = { switch: 'unknown' };
      const errors = [];
      const result = parse(state, errors, config);
      assert.equal(result.p, undefined);
      assert.equal(result.switch, undefined);
      assert.equal(errors[0].message, 'Unsupported projection: unknown');
    });

    it('migrates switch and keeps valid p', () => {
      const state = { switch: 'arctic' };
      const errors = [];
      const result = parse(state, errors, config);
      assert.equal(result.p, 'arctic');
      assert.equal(errors.length, 0);
    });
  });
});
