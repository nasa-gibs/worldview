import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertNthCalledWith } from '#test/assert';
import { rejects, resetAllMocks, resolves } from '#test/mock';
import {
  startRequest,
  fetchSuccess,
  fetchFailure,
  requestAction,
} from './actions';

beforeEach(() => {
  resetAllMocks();
});

test('startRequest returns correct type without id [actions-start-no-id]', () => {
  const result = startRequest('FETCH_DATA');
  assert.deepEqual(result, { type: 'FETCH_DATA_START' });
  assert.equal(result.id, undefined);
});

test('startRequest returns correct type with id [actions-start-with-id]', () => {
  const result = startRequest('FETCH_DATA', 'abc123');
  assert.deepEqual(result, { type: 'FETCH_DATA_START', id: 'abc123' });
});

test('startRequest does not include id when id is falsy [actions-start-falsy-id]', () => {
  const result = startRequest('FETCH_DATA', 0);
  assert.equal(result.id, undefined);
});

test('fetchSuccess returns correct type and response without id [actions-success-no-id]', () => {
  const result = fetchSuccess('FETCH_DATA', { key: 'value' });
  assert.deepEqual(result, { type: 'FETCH_DATA_SUCCESS', response: { key: 'value' } });
  assert.equal(result.id, undefined);
});

test('fetchSuccess returns correct type, response, and id [actions-success-with-id]', () => {
  const result = fetchSuccess('FETCH_DATA', { key: 'value' }, 'abc123');
  assert.deepEqual(result, { type: 'FETCH_DATA_SUCCESS', response: { key: 'value' }, id: 'abc123' });
});

test('fetchFailure returns correct type and error without id [actions-failure-no-id]', () => {
  const error = new Error('something went wrong');
  const result = fetchFailure('FETCH_DATA', error);
  assert.deepEqual(result, { type: 'FETCH_DATA_FAILURE', error });
  assert.equal(result.id, undefined);
});

test('fetchFailure returns correct type, error, and id [actions-failure-with-id]', () => {
  const error = new Error('something went wrong');
  const result = fetchFailure('FETCH_DATA', error, 'abc123');
  assert.deepEqual(result, { type: 'FETCH_DATA_FAILURE', error, id: 'abc123' });
});

test('requestAction dispatches start and success, returns json data [actions-request-json]', async () => {
  const mockData = { result: 'ok' };
  global.fetch = mock.fn(resolves({
    json: mock.fn(resolves(mockData)),
    text: mock.fn(),
  }));
  const dispatch = mock.fn();

  const result = await requestAction(dispatch, 'FETCH_DATA', '/api/data', 'application/json', undefined, {});

  assertNthCalledWith(dispatch, 1, { type: 'FETCH_DATA_START' });
  assertNthCalledWith(dispatch, 2, { type: 'FETCH_DATA_SUCCESS', response: mockData });
  assert.deepEqual(result, mockData);
});

test('requestAction dispatches start and success, returns text data [actions-request-text]', async () => {
  const mockText = '<xml>data</xml>';
  global.fetch = mock.fn(resolves({
    json: mock.fn(),
    text: mock.fn(resolves(mockText)),
  }));
  const dispatch = mock.fn();

  const result = await requestAction(dispatch, 'FETCH_DATA', '/api/data', 'text/xml', undefined, {});

  assertNthCalledWith(dispatch, 1, { type: 'FETCH_DATA_START' });
  assertNthCalledWith(dispatch, 2, { type: 'FETCH_DATA_SUCCESS', response: mockText });
  assert.deepEqual(result, mockText);
});

test('requestAction includes id in dispatched actions when provided [actions-request-with-id]', async () => {
  const mockData = { result: 'ok' };
  global.fetch = mock.fn(resolves({
    json: mock.fn(resolves(mockData)),
    text: mock.fn(),
  }));
  const dispatch = mock.fn();

  await requestAction(dispatch, 'FETCH_DATA', '/api/data', 'application/json', 'myId', {});

  assertNthCalledWith(dispatch, 1, { type: 'FETCH_DATA_START', id: 'myId' });
  assertNthCalledWith(dispatch, 2, { type: 'FETCH_DATA_SUCCESS', response: mockData, id: 'myId' });
});

test('requestAction dispatches failure and calls console.error on fetch error [actions-request-failure]', async () => {
  const mockError = new Error('network failure');
  global.fetch = mock.fn(rejects(mockError));
  const dispatch = mock.fn();
  const consoleSpy = mock.method(console, 'error', () => {});

  await requestAction(dispatch, 'FETCH_DATA', '/api/data', 'application/json', undefined, {});

  assertNthCalledWith(dispatch, 1, { type: 'FETCH_DATA_START' });
  assertNthCalledWith(dispatch, 2, { type: 'FETCH_DATA_FAILURE', error: mockError });
  assertCalledWith(consoleSpy, mockError);

  consoleSpy.mock.restore();
});

test('requestAction dispatches failure with id on fetch error [actions-request-failure-with-id]', async () => {
  const mockError = new Error('network failure');
  global.fetch = mock.fn(rejects(mockError));
  const dispatch = mock.fn();
  mock.method(console, 'error', () => {});

  await requestAction(dispatch, 'FETCH_DATA', '/api/data', 'application/json', 'errId', {});

  assertNthCalledWith(dispatch, 1, { type: 'FETCH_DATA_START', id: 'errId' });
  assertNthCalledWith(dispatch, 2, { type: 'FETCH_DATA_FAILURE', error: mockError, id: 'errId' });
});
