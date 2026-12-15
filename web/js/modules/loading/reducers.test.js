import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

mock.module('./constants', {
  cache: true,
  exports: {
    LOADING_START: 'LOADING_START',
    LOADING_STOP: 'LOADING_STOP',
  },
});

const { initialState, loadingReducer } = require('./reducers');

describe('initialState', () => {
  it('has an empty msg', () => {
    assert.equal(initialState.msg, '');
  });

  it('has isLoading set to false', () => {
    assert.equal(initialState.isLoading, false);
  });
});

describe('loadingReducer', () => {
  it('returns initial state when no state is provided', () => {
    const state = loadingReducer(undefined, {});
    assert.deepEqual(state, initialState);
  });

  it('returns current state for unknown action type', () => {
    const state = loadingReducer(initialState, { type: 'UNKNOWN' });
    assert.deepEqual(state, initialState);
  });

  describe('LOADING_START', () => {
    it('sets isLoading to true', () => {
      const state = loadingReducer(initialState, {
        type: 'LOADING_START',
        key: 'testKey',
        msg: 'loading...',
      });
      assert.equal(state.isLoading, true);
    });

    it('sets msg from action', () => {
      const state = loadingReducer(initialState, {
        type: 'LOADING_START',
        key: 'testKey',
        msg: 'loading...',
      });
      assert.equal(state.msg, 'loading...');
    });

    it('sets the key to true in loadingMap', () => {
      const state = loadingReducer(initialState, {
        type: 'LOADING_START',
        key: 'testKey',
        msg: 'loading...',
      });
      assert.equal(state.loadingMap.testKey, true);
    });

    it('merges new key into existing loadingMap', () => {
      const existingState = {
        ...initialState,
        loadingMap: { existingKey: true },
      };
      const state = loadingReducer(existingState, {
        type: 'LOADING_START',
        key: 'newKey',
        msg: 'loading...',
      });
      assert.deepEqual(state.loadingMap, { existingKey: true, newKey: true });
    });
  });

  describe('LOADING_STOP', () => {
    it('sets the key to false in loadingMap', () => {
      const existingState = {
        ...initialState,
        isLoading: true,
        loadingMap: { testKey: true },
      };
      const state = loadingReducer(existingState, {
        type: 'LOADING_STOP',
        key: 'testKey',
      });
      assert.equal(state.loadingMap.testKey, false);
    });

    it('sets isLoading to false when no keys remain true', () => {
      const existingState = {
        ...initialState,
        isLoading: true,
        loadingMap: { testKey: true },
      };
      const state = loadingReducer(existingState, {
        type: 'LOADING_STOP',
        key: 'testKey',
      });
      assert.equal(state.isLoading, false);
    });

    it('keeps isLoading true when other keys are still true', () => {
      const existingState = {
        ...initialState,
        isLoading: true,
        loadingMap: { keyOne: true, keyTwo: true },
      };
      const state = loadingReducer(existingState, {
        type: 'LOADING_STOP',
        key: 'keyOne',
      });
      assert.equal(state.isLoading, true);
    });

    it('merges updated key into existing loadingMap', () => {
      const existingState = {
        ...initialState,
        isLoading: true,
        loadingMap: { keyOne: true, keyTwo: true },
      };
      const state = loadingReducer(existingState, {
        type: 'LOADING_STOP',
        key: 'keyOne',
      });
      assert.deepEqual(state.loadingMap, { keyOne: false, keyTwo: true });
    });
  });
});
