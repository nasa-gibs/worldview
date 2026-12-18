import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startTour, selectStory, endTour } from './actions';
import { START, UPDATE_SELECTED, END_TOUR } from './constants';

describe('startTour', () => {
  it('returns an action with type START', () => {
    const result = startTour();
    assert.deepEqual(result, { type: START });
  });

  it('returns an object', () => {
    assert.equal(typeof startTour(), 'object');
  });
});

describe('selectStory', () => {
  it('returns an action with type UPDATE_SELECTED and the given id', () => {
    const result = selectStory(42);
    assert.deepEqual(result, { type: UPDATE_SELECTED, id: 42 });
  });

  it('handles string ids', () => {
    const result = selectStory('story-1');
    assert.deepEqual(result, { type: UPDATE_SELECTED, id: 'story-1' });
  });

  it('handles undefined id', () => {
    const result = selectStory(undefined);
    assert.deepEqual(result, { type: UPDATE_SELECTED, id: undefined });
  });

  it('handles null id', () => {
    const result = selectStory(null);
    assert.deepEqual(result, { type: UPDATE_SELECTED, id: null });
  });
});

describe('endTour', () => {
  it('returns an action with type END_TOUR', () => {
    const result = endTour();
    assert.deepEqual(result, { type: END_TOUR });
  });

  it('returns an object', () => {
    assert.equal(typeof endTour(), 'object');
  });
});
