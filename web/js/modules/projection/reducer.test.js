import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

mock.module('./constants', {
  cache: true,
  exports: {
    CHANGE_PROJECTION: 'CHANGE_PROJECTION',
  },
});

const { default: projectionReducer, projectionState } = require('./reducer');
const { CHANGE_PROJECTION } = require('./constants');

describe('projectionState', () => {
  it('has a default id of geographic', () => {
    assert.equal(projectionState.id, 'geographic');
  });

  it('has a default selected of empty object', () => {
    assert.deepEqual(projectionState.selected, {});
  });
});

describe('projectionReducer', () => {
  it('returns the default state when called with no arguments', () => {
    const state = projectionReducer(undefined, {});
    assert.deepEqual(state, projectionState);
  });

  it('returns the existing state for an unknown action type', () => {
    const existingState = { id: 'arctic', selected: { crs: 'EPSG:3413' } };
    const state = projectionReducer(existingState, { type: 'UNKNOWN_ACTION' });
    assert.deepEqual(state, existingState);
  });

  it('returns the default state for an unknown action type when state is undefined', () => {
    const state = projectionReducer(undefined, { type: 'UNKNOWN_ACTION' });
    assert.deepEqual(state, projectionState);
  });

  it('handles CHANGE_PROJECTION and updates id', () => {
    const action = {
      type: CHANGE_PROJECTION,
      id: 'arctic',
      selected: { crs: 'EPSG:3413' },
    };
    const state = projectionReducer(undefined, action);
    assert.equal(state.id, 'arctic');
  });

  it('handles CHANGE_PROJECTION and updates selected', () => {
    const action = {
      type: CHANGE_PROJECTION,
      id: 'arctic',
      selected: { crs: 'EPSG:3413' },
    };
    const state = projectionReducer(undefined, action);
    assert.deepEqual(state.selected, { crs: 'EPSG:3413' });
  });

  it('handles CHANGE_PROJECTION and preserves other state properties', () => {
    const existingState = { id: 'geographic', selected: {}, extraProp: 'value' };
    const action = {
      type: CHANGE_PROJECTION,
      id: 'antarctic',
      selected: { crs: 'EPSG:3031' },
    };
    const state = projectionReducer(existingState, action);
    assert.equal(state.extraProp, 'value');
  });

  it('handles CHANGE_PROJECTION from a non-default initial state', () => {
    const existingState = { id: 'arctic', selected: { crs: 'EPSG:3413' } };
    const action = {
      type: CHANGE_PROJECTION,
      id: 'antarctic',
      selected: { crs: 'EPSG:3031' },
    };
    const state = projectionReducer(existingState, action);
    assert.deepEqual(state, { id: 'antarctic', selected: { crs: 'EPSG:3031' } });
  });

  it('does not mutate the existing state on CHANGE_PROJECTION', () => {
    const existingState = { id: 'geographic', selected: {} };
    const action = {
      type: CHANGE_PROJECTION,
      id: 'arctic',
      selected: { crs: 'EPSG:3413' },
    };
    projectionReducer(existingState, action);
    assert.deepEqual(existingState, { id: 'geographic', selected: {} });
  });

  it('handles CHANGE_PROJECTION with an empty selected object', () => {
    const action = {
      type: CHANGE_PROJECTION,
      id: 'geographic',
      selected: {},
    };
    const state = projectionReducer(undefined, action);
    assert.deepEqual(state, { id: 'geographic', selected: {} });
  });
});
