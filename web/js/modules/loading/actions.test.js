import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { returns } from '#test/mock';

mock.module('./constants', {
  cache: true,
  exports: {
    LOADING_START: 'LOADING_START',
    LOADING_STOP: 'LOADING_STOP',
  },
});

const { LOADING_GRANULES, MAP_LOADING, startLoading, stopLoading } = require('./actions');
const { LOADING_START, LOADING_STOP } = require('./constants');

describe('action constants', () => {
  it('exports LOADING_GRANULES', () => {
    assert.equal(LOADING_GRANULES, 'LOADING/GRANULES');
  });

  it('exports MAP_LOADING', () => {
    assert.equal(MAP_LOADING, 'LOADING/MAP_LOADING');
  });
});

describe('startLoading', () => {
  it('dispatches LOADING_START when animation is not playing', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ animation: { isPlaying: false } }));

    startLoading('testKey', 'testMsg')(dispatch, getState);

    assertCalledWith(dispatch, {
      type: LOADING_START,
      key: 'testKey',
      msg: 'testMsg',
    });
  });

  it('does not dispatch when animation is playing', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ animation: { isPlaying: true } }));

    startLoading('testKey', 'testMsg')(dispatch, getState);

    assert.equal(dispatch.mock.callCount(), 0);
  });

  it('calls getState to retrieve animation state', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ animation: { isPlaying: false } }));

    startLoading('anyKey', 'anyMsg')(dispatch, getState);

    assert.equal(getState.mock.callCount(), 1);
  });
});

describe('stopLoading', () => {
  it('dispatches LOADING_STOP when animation is not playing', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ animation: { isPlaying: false } }));

    stopLoading('testKey')(dispatch, getState);

    assertCalledWith(dispatch, {
      type: LOADING_STOP,
      key: 'testKey',
    });
  });

  it('does not dispatch when animation is playing', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ animation: { isPlaying: true } }));

    stopLoading('testKey')(dispatch, getState);

    assert.equal(dispatch.mock.callCount(), 0);
  });

  it('calls getState to retrieve animation state', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ animation: { isPlaying: false } }));

    stopLoading('anyKey')(dispatch, getState);

    assert.equal(getState.mock.callCount(), 1);
  });
});
