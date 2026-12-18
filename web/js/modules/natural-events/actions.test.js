import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { mockImplementationOnce, restoreAllMocks } from '#test/mock';

mock.module('./constants', {
  cache: true,
  exports: {
    REQUEST_EVENTS: 'REQUEST_EVENTS',
    REQUEST_SOURCES: 'REQUEST_SOURCES',
    SELECT_EVENT: 'SELECT_EVENT',
    DESELECT_EVENT: 'DESELECT_EVENT',
    SET_EVENTS_FILTER: 'SET_EVENTS_FILTER',
    FINISHED_ANIMATING_TO_EVENT: 'FINISHED_ANIMATING_TO_EVENT',
    HIGHLIGHT_EVENT: 'HIGHLIGHT_EVENT',
    UNHIGHLIGHT_EVENT: 'UNHIGHLIGHT_EVENT',
  },
});
mock.module('./util', {
  cache: true,
  exports: {
    getEventsRequestURL: mock.fn(() => 'http://mock-url/events'),
  },
});
mock.module('../core/actions', {
  cache: true,
  exports: {
    requestAction: mock.fn(),
  },
});

const {
  requestEvents,
  requestSources,
  selectEvent,
  deselectEvent,
  setEventsFilter,
  highlightEvent,
  unHighlightEvent,
  selected,
} = require('./actions');
const { getEventsRequestURL, safeParseEonet } = require('./util');
const { requestAction } = require('../core/actions');

describe('requestEvents', () => {
  it('returns a thunk', () => {
    const thunk = requestEvents();
    assert.equal(typeof thunk, 'function');
  });

  it('calls getEventsRequestURL with state', () => {
    const mockState = { events: {} };
    const dispatch = mock.fn();
    const getState = mock.fn(() => mockState);
    requestEvents()(dispatch, getState);
    assertCalledWith(getEventsRequestURL, mockState);
  });

  it('calls requestAction with correct arguments', () => {
    const mockState = { events: {} };
    const dispatch = mock.fn();
    const getState = mock.fn(() => mockState);
    requestEvents()(dispatch, getState);
    assertCalledWith(requestAction, dispatch, 'REQUEST_EVENTS', 'http://mock-url/events', 'application/json', null, { parser: safeParseEonet});
  });
});

describe('requestSources', () => {
  beforeEach(() => {
    mock.method(console, 'warn', () => {});
    mock.method(console, 'error', () => {});
  });

  afterEach(() => {
    restoreAllMocks();
  });

  it('returns a thunk', () => {
    const thunk = requestSources();
    assert.equal(typeof thunk, 'function');
  });

  it('calls requestAction with the correct sources URL when no mock', () => {
    const mockState = {
      config: {
        features: { naturalEvents: { host: 'http://mock-host' } },
        parameters: {},
      },
    };
    const dispatch = mock.fn();
    const getState = mock.fn(() => mockState);
    requestSources()(dispatch, getState);
    assertCalledWith(requestAction, dispatch, 'REQUEST_SOURCES', 'http://mock-host/sources', 'application/json');
  });

  it('uses mock sources URL and warns when mockSources is set', () => {
    const mockState = {
      config: {
        features: { naturalEvents: { host: 'http://mock-host' } },
        parameters: { mockSources: 'test-mock' },
      },
    };
    const dispatch = mock.fn();
    const getState = mock.fn(() => mockState);
    requestSources()(dispatch, getState);
    assertCalledWith(console.warn, 'Using mock sources data: test-mock');
    assertCalledWith(requestAction, dispatch, 'REQUEST_SOURCES', 'mock/sources_data.json-test-mock', 'application/json');
  });

  it('catches and logs errors thrown by requestAction', () => {
    mockImplementationOnce(requestAction, () => {
      throw new Error('network error');
    });
    const mockState = {
      config: {
        features: { naturalEvents: { host: 'http://mock-host' } },
        parameters: {},
      },
    };
    const dispatch = mock.fn();
    const getState = mock.fn(() => mockState);
    assert.doesNotThrow(() => requestSources()(dispatch, getState));
    assert.ok(console.error.mock.callCount() > 0);
  });
});

describe('selectEvent', () => {
  it('returns the correct type', () => {
    const result = selectEvent('event-1', '2023-01-01');
    assert.equal(result.type, 'SELECT_EVENT');
  });

  it('returns the correct id', () => {
    const result = selectEvent('event-1', '2023-01-01');
    assert.equal(result.id, 'event-1');
  });

  it('returns the correct date', () => {
    const result = selectEvent('event-1', '2023-01-01');
    assert.equal(result.date, '2023-01-01');
  });

  it('returns undefined id and date when no args passed', () => {
    const result = selectEvent();
    assert.equal(result.id, undefined);
    assert.equal(result.date, undefined);
  });
});

describe('deselectEvent', () => {
  it('returns the correct type', () => {
    const result = deselectEvent('event-1', '2023-01-01');
    assert.equal(result.type, 'DESELECT_EVENT');
  });

  it('does not include id or date in the returned object', () => {
    const result = deselectEvent('event-1', '2023-01-01');
    assert.equal(result.id, undefined);
    assert.equal(result.date, undefined);
  });
});

describe('setEventsFilter', () => {
  const baseState = {
    events: {
      selectedCategories: ['wildfires'],
      selectedDates: { start: '2023-01-01', end: '2023-01-31' },
      showAll: false,
    },
  };

  it('returns a thunk', () => {
    const thunk = setEventsFilter([], '2023-01-01', '2023-01-31', false, false);
    assert.equal(typeof thunk, 'function');
  });

  it('dispatches SET_EVENTS_FILTER with correct payload', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(() => baseState);
    setEventsFilter(['wildfires'], '2023-01-01', '2023-01-31', false, true)(dispatch, getState);
    assertCalledWith(dispatch, {
      type: 'SET_EVENTS_FILTER',
      categories: ['wildfires'],
      start: '2023-01-01',
      end: '2023-01-31',
      showAll: false,
      showAllTracks: true,
    });
  });

  it('dispatches requestEvents when showAll is false', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(() => baseState);
    setEventsFilter(['wildfires'], '2023-01-01', '2023-01-31', false, false)(dispatch, getState);
    assert.equal(dispatch.mock.callCount(), 2);
  });

  it('dispatches requestEvents when categories have changed', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(() => baseState);
    setEventsFilter(['floods'], '2023-01-01', '2023-01-31', true, false)(dispatch, getState);
    assert.equal(dispatch.mock.callCount(), 2);
  });

  it('dispatches requestEvents when dates have changed', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(() => baseState);
    setEventsFilter(['wildfires'], '2023-02-01', '2023-02-28', true, false)(dispatch, getState);
    assert.equal(dispatch.mock.callCount(), 2);
  });

  it('dispatches requestEvents when showAll changes from false to true', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(() => baseState);
    setEventsFilter(['wildfires'], '2023-01-01', '2023-01-31', true, false)(dispatch, getState);
    assert.equal(dispatch.mock.callCount(), 2);
  });

  it('does not dispatch requestEvents when showAll is true and nothing has changed', () => {
    const unchangedState = {
      events: {
        selectedCategories: ['wildfires'],
        selectedDates: { start: '2023-01-01', end: '2023-01-31' },
        showAll: true,
      },
    };
    const dispatch = mock.fn();
    const getState = mock.fn(() => unchangedState);
    setEventsFilter(['wildfires'], '2023-01-01', '2023-01-31', true, false)(dispatch, getState);
    assert.equal(dispatch.mock.callCount(), 1);
  });
});

describe('highlightEvent', () => {
  it('returns the correct type', () => {
    const result = highlightEvent('event-1', '2023-01-01');
    assert.equal(result.type, 'HIGHLIGHT_EVENT');
  });

  it('returns the correct id', () => {
    const result = highlightEvent('event-1', '2023-01-01');
    assert.equal(result.id, 'event-1');
  });

  it('returns the correct date', () => {
    const result = highlightEvent('event-1', '2023-01-01');
    assert.equal(result.date, '2023-01-01');
  });

  it('returns undefined id and date when no args passed', () => {
    const result = highlightEvent();
    assert.equal(result.id, undefined);
    assert.equal(result.date, undefined);
  });
});

describe('unHighlightEvent', () => {
  it('returns the correct type', () => {
    const result = unHighlightEvent('event-1', '2023-01-01');
    assert.equal(result.type, 'UNHIGHLIGHT_EVENT');
  });

  it('does not include id or date in the returned object', () => {
    const result = unHighlightEvent('event-1', '2023-01-01');
    assert.equal(result.id, undefined);
    assert.equal(result.date, undefined);
  });
});

describe('selected', () => {
  it('returns the correct type', () => {
    const result = selected();
    assert.equal(result.type, 'FINISHED_ANIMATING_TO_EVENT');
  });

  it('returns only the type property', () => {
    const result = selected();
    assert.deepEqual(Object.keys(result), ['type']);
  });
});
