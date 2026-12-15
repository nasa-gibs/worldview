import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

mock.module('./constants', {
  cache: true,
  exports: {
    CLEAR_VECTORSTYLE: 'CLEAR_VECTORSTYLE',
    SET_VECTORSTYLE: 'SET_VECTORSTYLE',
    SET_FILTER_RANGE: 'SET_FILTER_RANGE',
    SET_SELECTED_VECTORS: 'SET_SELECTED_VECTORS',
  },
});

const {
  defaultVectorStyleState,
  getInitialVectorStyleState,
  vectorStyleReducer,
} = require('./reducers');
const {
  CLEAR_VECTORSTYLE,
  SET_VECTORSTYLE,
  SET_FILTER_RANGE,
  SET_SELECTED_VECTORS,
} = require('./constants');

describe('reducers.js', () => {
  describe('defaultVectorStyleState', () => {
    it('should have a custom property defaulting to an empty object', () => {
      assert.deepEqual(defaultVectorStyleState.custom, {});
    });

    it('should have an active property defaulting to an empty object', () => {
      assert.deepEqual(defaultVectorStyleState.active, {});
    });

    it('should have an activeB property defaulting to an empty object', () => {
      assert.deepEqual(defaultVectorStyleState.activeB, {});
    });

    it('should have a selected property defaulting to an empty object', () => {
      assert.deepEqual(defaultVectorStyleState.selected, {});
    });
  });

  describe('getInitialVectorStyleState', () => {
    it('should return default state merged with custom and customDefault when config has vectorStyles', () => {
      const config = { vectorStyles: { style1: { color: 'red' } } };
      const result = getInitialVectorStyleState(config);
      assert.deepEqual(result.custom, { style1: { color: 'red' } });
      assert.deepEqual(result.customDefault, { style1: { color: 'red' } });
    });

    it('should return empty custom and customDefault when config has no vectorStyles', () => {
      const result = getInitialVectorStyleState({});
      assert.deepEqual(result.custom, {});
      assert.deepEqual(result.customDefault, {});
    });

    it('should return empty custom and customDefault when config is undefined', () => {
      const result = getInitialVectorStyleState(undefined);
      assert.deepEqual(result.custom, {});
      assert.deepEqual(result.customDefault, {});
    });

    it('should include default state properties in the result', () => {
      const result = getInitialVectorStyleState({});
      assert.deepEqual(result.active, {});
      assert.deepEqual(result.activeB, {});
      assert.deepEqual(result.selected, {});
    });

    it('should deep clone custom into customDefault so they are not the same reference', () => {
      const config = { vectorStyles: { style1: { color: 'blue' } } };
      const result = getInitialVectorStyleState(config);
      assert.notEqual(result.custom, result.customDefault);
      assert.deepEqual(result.custom, result.customDefault);
    });

    it('should use vectorStyles from config as the custom property', () => {
      const vectorStyles = { styleA: { fill: 'green' } };
      const config = { vectorStyles };
      const result = getInitialVectorStyleState(config);
      assert.equal(result.custom, vectorStyles);
    });
  });

  describe('vectorStyleReducer', () => {
    const initialState = {
      custom: {},
      active: {},
      activeB: {},
      selected: {},
    };

    it('should return the default state when called with no arguments', () => {
      const result = vectorStyleReducer(undefined, { type: '@@INIT' });
      assert.deepEqual(result, defaultVectorStyleState);
    });

    it('should return the current state for an unknown action type', () => {
      const result = vectorStyleReducer(initialState, { type: 'UNKNOWN_ACTION' });
      assert.equal(result, initialState);
    });

    describe('SET_FILTER_RANGE', () => {
      it('should update the active group by default when no groupName is provided', () => {
        const vectorStyles = { rangeData: true };
        const action = { type: SET_FILTER_RANGE, vectorStyles };
        const result = vectorStyleReducer(initialState, action);
        assert.deepEqual(result.active, vectorStyles);
      });

      it('should update the specified groupName', () => {
        const vectorStyles = { rangeData: true };
        const action = { type: SET_FILTER_RANGE, groupName: 'activeB', vectorStyles };
        const result = vectorStyleReducer(initialState, action);
        assert.deepEqual(result.activeB, vectorStyles);
      });

      it('should not mutate other state properties', () => {
        const vectorStyles = { rangeData: true };
        const action = { type: SET_FILTER_RANGE, groupName: 'active', vectorStyles };
        const result = vectorStyleReducer(initialState, action);
        assert.deepEqual(result.custom, initialState.custom);
        assert.deepEqual(result.selected, initialState.selected);
        assert.deepEqual(result.activeB, initialState.activeB);
      });

      it('should return a new state object', () => {
        const action = { type: SET_FILTER_RANGE, vectorStyles: {} };
        const result = vectorStyleReducer(initialState, action);
        assert.notEqual(result, initialState);
      });
    });

    describe('SET_VECTORSTYLE', () => {
      it('should update the active group by default when no groupName is provided', () => {
        const vectorStyles = { styleId: 'style-1' };
        const action = { type: SET_VECTORSTYLE, vectorStyles };
        const result = vectorStyleReducer(initialState, action);
        assert.deepEqual(result.active, vectorStyles);
      });

      it('should update the specified groupName', () => {
        const vectorStyles = { styleId: 'style-2' };
        const action = { type: SET_VECTORSTYLE, groupName: 'activeB', vectorStyles };
        const result = vectorStyleReducer(initialState, action);
        assert.deepEqual(result.activeB, vectorStyles);
      });

      it('should not mutate other state properties', () => {
        const vectorStyles = { styleId: 'style-1' };
        const action = { type: SET_VECTORSTYLE, groupName: 'active', vectorStyles };
        const result = vectorStyleReducer(initialState, action);
        assert.deepEqual(result.custom, initialState.custom);
        assert.deepEqual(result.selected, initialState.selected);
        assert.deepEqual(result.activeB, initialState.activeB);
      });

      it('should return a new state object', () => {
        const action = { type: SET_VECTORSTYLE, vectorStyles: {} };
        const result = vectorStyleReducer(initialState, action);
        assert.notEqual(result, initialState);
      });
    });

    describe('CLEAR_VECTORSTYLE', () => {
      const populatedState = {
        ...initialState,
        active: { styleId: 'style-1' },
      };

      it('should set the active group to the provided vectorStyles', () => {
        const vectorStyles = { styleId: 'cleared-style' };
        const action = { type: CLEAR_VECTORSTYLE, vectorStyles };
        const result = vectorStyleReducer(populatedState, action);
        assert.deepEqual(result.active, vectorStyles);
      });

      it('should fall back to an empty object when vectorStyles is undefined', () => {
        const action = { type: CLEAR_VECTORSTYLE, groupName: 'active' };
        const result = vectorStyleReducer(populatedState, action);
        assert.deepEqual(result.active, {});
      });

      it('should fall back to an empty object when vectorStyles is null', () => {
        const action = { type: CLEAR_VECTORSTYLE, groupName: 'active', vectorStyles: null };
        const result = vectorStyleReducer(populatedState, action);
        assert.deepEqual(result.active, {});
      });

      it('should update the specified groupName', () => {
        const vectorStyles = { styleId: 'style-B' };
        const action = { type: CLEAR_VECTORSTYLE, groupName: 'activeB', vectorStyles };
        const result = vectorStyleReducer(populatedState, action);
        assert.deepEqual(result.activeB, vectorStyles);
      });

      it('should not mutate other state properties', () => {
        const action = { type: CLEAR_VECTORSTYLE, groupName: 'active', vectorStyles: {} };
        const result = vectorStyleReducer(populatedState, action);
        assert.deepEqual(result.custom, populatedState.custom);
        assert.deepEqual(result.selected, populatedState.selected);
        assert.deepEqual(result.activeB, populatedState.activeB);
      });

      it('should return a new state object', () => {
        const action = { type: CLEAR_VECTORSTYLE, vectorStyles: {} };
        const result = vectorStyleReducer(initialState, action);
        assert.notEqual(result, initialState);
      });
    });

    describe('SET_SELECTED_VECTORS', () => {
      it('should update the selected property with the action payload', () => {
        const payload = { 'layer-1': ['feature-1', 'feature-2'] };
        const action = { type: SET_SELECTED_VECTORS, payload };
        const result = vectorStyleReducer(initialState, action);
        assert.deepEqual(result.selected, payload);
      });

      it('should handle an empty payload', () => {
        const action = { type: SET_SELECTED_VECTORS, payload: {} };
        const result = vectorStyleReducer(initialState, action);
        assert.deepEqual(result.selected, {});
      });

      it('should handle a payload with multiple layers', () => {
        const payload = {
          'layer-1': ['feature-1'],
          'layer-2': ['feature-2', 'feature-3'],
        };
        const action = { type: SET_SELECTED_VECTORS, payload };
        const result = vectorStyleReducer(initialState, action);
        assert.deepEqual(result.selected, payload);
      });

      it('should not be affected by groupName in the action', () => {
        const payload = { 'layer-1': ['feature-1'] };
        const action = { type: SET_SELECTED_VECTORS, groupName: 'activeB', payload };
        const result = vectorStyleReducer(initialState, action);
        assert.deepEqual(result.selected, payload);
        assert.deepEqual(result.activeB, initialState.activeB);
      });

      it('should not mutate other state properties', () => {
        const payload = { 'layer-1': ['feature-1'] };
        const action = { type: SET_SELECTED_VECTORS, payload };
        const result = vectorStyleReducer(initialState, action);
        assert.deepEqual(result.custom, initialState.custom);
        assert.deepEqual(result.active, initialState.active);
        assert.deepEqual(result.activeB, initialState.activeB);
      });

      it('should return a new state object', () => {
        const action = { type: SET_SELECTED_VECTORS, payload: {} };
        const result = vectorStyleReducer(initialState, action);
        assert.notEqual(result, initialState);
      });
    });
  });
});
