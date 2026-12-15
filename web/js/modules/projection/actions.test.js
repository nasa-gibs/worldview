import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';

mock.module('./constants', {
  cache: true,
  exports: {
    CHANGE_PROJECTION: 'CHANGE_PROJECTION',
  },
});
mock.module('../product-picker/actions', {
  cache: true,
  exports: {
    onProjectionSwitch: mock.fn((id) => ({ type: 'ON_PROJECTION_SWITCH', id })),
  },
});
mock.module('../animation/actions', {
  cache: true,
  exports: {
    stop: mock.fn(() => ({ type: 'STOP' })),
  },
});

const { default: changeProjection } = require('./actions');
const { CHANGE_PROJECTION } = require('./constants');
const { onProjectionSwitch } = require('../product-picker/actions');
const { stop } = require('../animation/actions');

describe('changeProjection', () => {
  let dispatch;

  beforeEach(() => {
    dispatch = mock.fn();
    clearAllMocks();
  });

  const buildGetState = (overrides = {}) => () => ({
    config: {
      projections: {
        arctic: { crs: 'EPSG:3413' },
      },
      ...overrides.config,
    },
    animation: {
      isPlaying: false,
      ...(overrides.animation || {}),
    },
  });

  it('returns a thunk function', () => {
    const thunk = changeProjection('arctic');
    assert.equal(typeof thunk, 'function');
  });

  it('dispatches onProjectionSwitch with the given id', () => {
    const getState = buildGetState();
    changeProjection('arctic')(dispatch, getState);
    assertCalledWith(onProjectionSwitch, 'arctic');
    assertCalledWith(dispatch, { type: 'ON_PROJECTION_SWITCH', id: 'arctic' });
  });

  it('dispatches CHANGE_PROJECTION with id and selected projection', () => {
    const getState = buildGetState();
    changeProjection('arctic')(dispatch, getState);
    assertCalledWith(dispatch, {
      type: CHANGE_PROJECTION,
      id: 'arctic',
      selected: { crs: 'EPSG:3413' },
    });
  });

  it('does not dispatch stop when animation is not playing', () => {
    const getState = buildGetState({ animation: { isPlaying: false } });
    changeProjection('arctic')(dispatch, getState);
    assert.equal(stop.mock.callCount(), 0);
  });

  it('dispatches stop when animation is playing', () => {
    const getState = buildGetState({ animation: { isPlaying: true } });
    changeProjection('arctic')(dispatch, getState);
    assert.ok(stop.mock.callCount() > 0);
    assertCalledWith(dispatch, { type: 'STOP' });
  });

  it('dispatches in correct order when animation is playing', () => {
    const getState = buildGetState({ animation: { isPlaying: true } });
    changeProjection('arctic')(dispatch, getState);
    const calls = dispatch.mock.calls.map((call) => call.arguments).map((c) => c[0]);
    assert.deepEqual(calls[0], { type: 'ON_PROJECTION_SWITCH', id: 'arctic' });
    assert.deepEqual(calls[1], { type: 'STOP' });
    assert.deepEqual(calls[2], { type: CHANGE_PROJECTION, id: 'arctic', selected: { crs: 'EPSG:3413' } });
  });

  it('dispatches in correct order when animation is not playing', () => {
    const getState = buildGetState({ animation: { isPlaying: false } });
    changeProjection('arctic')(dispatch, getState);
    const calls = dispatch.mock.calls.map((call) => call.arguments).map((c) => c[0]);
    assert.deepEqual(calls[0], { type: 'ON_PROJECTION_SWITCH', id: 'arctic' });
    assert.deepEqual(calls[1], { type: CHANGE_PROJECTION, id: 'arctic', selected: { crs: 'EPSG:3413' } });
    assert.equal(calls.length, 2);
  });

  it('throws an error when projection id is invalid', () => {
    const getState = buildGetState();
    assert.throws(() => changeProjection('invalid')(dispatch, getState), /Invalid projection: invalid/);
  });

  it('throws an error when projections config is empty', () => {
    const getState = () => ({
      config: { projections: {} },
      animation: { isPlaying: false },
    });
    assert.throws(() => changeProjection('arctic')(dispatch, getState), /Invalid projection: arctic/);
  });

  it('does not dispatch anything when projection is invalid', () => {
    const getState = buildGetState();
    try {
      changeProjection('invalid')(dispatch, getState);
    } catch {
    }
    assert.equal(dispatch.mock.callCount(), 0);
  });
});
