import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import embedReducers, { embedState } from './reducers';

describe('embedState', () => {
  test('has isEmbedModeActive set to false by default [embed-state-default]', () => {
    assert.equal(embedState.isEmbedModeActive, false);
  });

  test('has exactly one key [embed-state-shape]', () => {
    assert.deepEqual(Object.keys(embedState), ['isEmbedModeActive']);
  });
});

describe('embedReducers', () => {
  test('returns the initial embedState when called with no state [embed-reducer-initial]', () => {
    const result = embedReducers(undefined, {});
    assert.deepEqual(result, embedState);
  });

  test('returns the initial embedState when called with an empty action [embed-reducer-empty-action]', () => {
    const result = embedReducers(embedState, {});
    assert.deepEqual(result, embedState);
  });

  test('returns existing state unchanged for unknown action type [embed-reducer-unknown-action]', () => {
    const result = embedReducers(embedState, { type: 'UNKNOWN_ACTION' });
    assert.deepEqual(result, embedState);
  });

  test('returns existing state unchanged for any action [embed-reducer-any-action]', () => {
    const result = embedReducers(embedState, { type: 'SOME_OTHER_ACTION', payload: 123 });
    assert.equal(result, embedState);
  });

  test('preserves a custom state passed in [embed-reducer-custom-state]', () => {
    const customState = { isEmbedModeActive: true };
    const result = embedReducers(customState, { type: 'UNKNOWN' });
    assert.deepEqual(result, customState);
    assert.equal(result.isEmbedModeActive, true);
  });

  test('does not mutate the state object [embed-reducer-no-mutation]', () => {
    const customState = { isEmbedModeActive: true };
    const result = embedReducers(customState, { type: 'UNKNOWN' });
    assert.equal(result, customState);
  });

  test('isEmbedModeActive is false in initial state [embed-reducer-initial-false]', () => {
    const result = embedReducers(undefined, {});
    assert.equal(result.isEmbedModeActive, false);
  });
});
