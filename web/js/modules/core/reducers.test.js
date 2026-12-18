import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultRequestState,
  requestResponse,
  requestReducer,
} from './reducers';

test('defaultRequestState has correct initial shape [reducers-default-state]', () => {
  assert.deepEqual(defaultRequestState, {
    isLoading: false,
    error: null,
    response: null,
    type: null,
  });
});

test('requestResponse returns defaultRequestState when called with no args [reducers-response-no-args]', () => {
  const result = requestResponse();
  assert.deepEqual(result, defaultRequestState);
});

test('requestResponse merges provided props over defaultRequestState [reducers-response-with-props]', () => {
  const result = requestResponse({ isLoading: true, response: { data: 1 } });
  assert.equal(result.isLoading, true);
  assert.deepEqual(result.response, { data: 1 });
  assert.equal(result.error, null);
  assert.equal(result.type, null);
});

test('requestResponse does not mutate defaultRequestState [reducers-response-no-mutation]', () => {
  requestResponse({ isLoading: true });
  assert.equal(defaultRequestState.isLoading, false);
});

test('requestReducer handles START action [reducers-reducer-start]', () => {
  const result = requestReducer('FETCH_DATA', {}, { type: 'FETCH_DATA_START' });
  assert.equal(result.isLoading, true);
  assert.equal(result.response, null);
  assert.equal(result.error, null);
});

test('requestReducer handles SUCCESS action with response [reducers-reducer-success]', () => {
  const mockResponse = { items: [1, 2, 3] };
  const result = requestReducer('FETCH_DATA', {}, { type: 'FETCH_DATA_SUCCESS', response: mockResponse });
  assert.equal(result.isLoading, false);
  assert.deepEqual(result.response, mockResponse);
  assert.equal(result.error, null);
});

test('requestReducer handles FAILURE action with error [reducers-reducer-failure]', () => {
  const mockError = new Error('failed');
  const result = requestReducer('FETCH_DATA', {}, { type: 'FETCH_DATA_FAILURE', error: mockError });
  assert.equal(result.isLoading, false);
  assert.equal(result.response, null);
  assert.deepEqual(result.error, mockError);
});

test('requestReducer returns current state on unknown action type [reducers-reducer-default]', () => {
  const currentState = { isLoading: false, error: null, response: { data: 'cached' }, type: null };
  const result = requestReducer('FETCH_DATA', currentState, { type: 'UNRELATED_ACTION' });
  assert.deepEqual(result.response, { data: 'cached' });
  assert.equal(result.isLoading, false);
});

test('requestReducer does not match START of a different actionName [reducers-reducer-no-cross-match]', () => {
  const currentState = { isLoading: false, error: null, response: { data: 'cached' }, type: null };
  const result = requestReducer('FETCH_DATA', currentState, { type: 'OTHER_ACTION_START' });
  assert.equal(result.isLoading, false);
  assert.deepEqual(result.response, { data: 'cached' });
});

test('requestReducer SUCCESS sets isLoading to false [reducers-reducer-success-not-loading]', () => {
  const loadingState = { isLoading: true, error: null, response: null, type: null };
  const result = requestReducer('MY_ACTION', loadingState, { type: 'MY_ACTION_SUCCESS', response: 'ok' });
  assert.equal(result.isLoading, false);
  assert.equal(result.response, 'ok');
});

test('requestReducer FAILURE sets isLoading to false [reducers-reducer-failure-not-loading]', () => {
  const loadingState = { isLoading: true, error: null, response: null, type: null };
  const mockError = new Error('oops');
  const result = requestReducer('MY_ACTION', loadingState, { type: 'MY_ACTION_FAILURE', error: mockError });
  assert.equal(result.isLoading, false);
  assert.deepEqual(result.error, mockError);
  assert.equal(result.response, null);
});
