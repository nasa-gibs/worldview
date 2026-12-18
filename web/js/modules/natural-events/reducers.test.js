import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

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
mock.module('../sidebar/constants', {
  cache: true,
  exports: {
    CHANGE_TAB: 'CHANGE_TAB',
  },
});

const {
  eventsReducer,
  eventsRequestReducer,
  eventRequestResponse,
  requestedEvents,
  requestedEventSources,
  getInitialEventsState,
  defaultRequestState,
} = require('./reducers');

const defaultEventsState = {
  selected: {
    id: '',
    date: null,
    eventObject: null,
    geometryForDate: null,
  },
  highlighted: {
    id: '',
    date: null,
  },
  active: false,
  showAll: true,
  showAllTracks: false,
  isAnimatingToEvent: false,
  selectedCategories: [],
  selectedDates: {
    start: null,
    end: null,
  },
};

describe('defaultRequestState', () => {
  it('has correct default shape', () => {
    assert.deepEqual(defaultRequestState, {
      isLoading: false,
      error: null,
      response: null,
      type: null,
      ignore: [],
    });
  });
});

describe('eventRequestResponse', () => {
  it('returns the default request state when called with no args', () => {
    assert.deepEqual(eventRequestResponse(), defaultRequestState);
  });

  it('merges provided props over defaults', () => {
    const result = eventRequestResponse({ isLoading: true, error: 'oops' });
    assert.equal(result.isLoading, true);
    assert.equal(result.error, 'oops');
    assert.equal(result.response, null);
  });
});

describe('eventsReducer', () => {
  it('returns the default state when no state is provided', () => {
    const state = eventsReducer(undefined, { type: '@@INIT' });
    assert.deepEqual(state, defaultEventsState);
  });

  it('returns the same state for an unknown action', () => {
    const state = eventsReducer(defaultEventsState, { type: 'UNKNOWN' });
    assert.equal(state, defaultEventsState);
  });

  describe('SELECT_EVENT', () => {
    it('sets selected id and date', () => {
      const action = { type: 'SELECT_EVENT', id: 'event-1', date: '2023-01-01' };
      const state = eventsReducer(defaultEventsState, action);
      assert.equal(state.selected.id, 'event-1');
      assert.equal(state.selected.date, '2023-01-01');
    });

    it('sets isAnimatingToEvent to true', () => {
      const action = { type: 'SELECT_EVENT', id: 'event-1', date: '2023-01-01' };
      const state = eventsReducer(defaultEventsState, action);
      assert.equal(state.isAnimatingToEvent, true);
    });
  });

  describe('DESELECT_EVENT', () => {
    it('resets selected to default', () => {
      const preState = {
        ...defaultEventsState,
        selected: { id: 'event-1', date: '2023-01-01' },
      };
      const state = eventsReducer(preState, { type: 'DESELECT_EVENT' });
      assert.deepEqual(state.selected, {
        id: '',
        date: null,
        eventObject: null,
        geometryForDate: null,
      });
    });
  });

  describe('SET_EVENTS_FILTER', () => {
    it('sets showAll, showAllTracks, selectedCategories, and selectedDates', () => {
      const action = {
        type: 'SET_EVENTS_FILTER',
        showAll: false,
        showAllTracks: true,
        categories: ['wildfires'],
        start: '2023-01-01',
        end: '2023-01-31',
      };
      const state = eventsReducer(defaultEventsState, action);
      assert.equal(state.showAll, false);
      assert.equal(state.showAllTracks, true);
      assert.deepEqual(state.selectedCategories, ['wildfires']);
      assert.deepEqual(state.selectedDates, { start: '2023-01-01', end: '2023-01-31' });
    });
  });

  describe('CHANGE_TAB', () => {
    it('sets active to true when activeTab is events', () => {
      const action = { type: 'CHANGE_TAB', activeTab: 'events' };
      const state = eventsReducer(defaultEventsState, action);
      assert.equal(state.active, true);
    });

    it('sets active to false when activeTab is not events', () => {
      const preState = { ...defaultEventsState, active: true };
      const action = { type: 'CHANGE_TAB', activeTab: 'layers' };
      const state = eventsReducer(preState, action);
      assert.equal(state.active, false);
    });

    it('returns the same state reference when active does not change', () => {
      const preState = { ...defaultEventsState, active: false };
      const action = { type: 'CHANGE_TAB', activeTab: 'layers' };
      const state = eventsReducer(preState, action);
      assert.equal(state, preState);
    });
  });

  describe('FINISHED_ANIMATING_TO_EVENT', () => {
    it('sets isAnimatingToEvent to false', () => {
      const preState = { ...defaultEventsState, isAnimatingToEvent: true };
      const state = eventsReducer(preState, { type: 'FINISHED_ANIMATING_TO_EVENT' });
      assert.equal(state.isAnimatingToEvent, false);
    });
  });

  describe('HIGHLIGHT_EVENT', () => {
    it('sets highlighted id and date', () => {
      const action = { type: 'HIGHLIGHT_EVENT', id: 'event-2', date: '2023-06-15' };
      const state = eventsReducer(defaultEventsState, action);
      assert.equal(state.highlighted.id, 'event-2');
      assert.equal(state.highlighted.date, '2023-06-15');
    });
  });

  describe('UNHIGHLIGHT_EVENT', () => {
    it('resets highlighted to default', () => {
      const preState = {
        ...defaultEventsState,
        highlighted: { id: 'event-2', date: '2023-06-15' },
      };
      const state = eventsReducer(preState, { type: 'UNHIGHLIGHT_EVENT' });
      assert.deepEqual(state.highlighted, { id: '', date: null });
    });
  });
});

describe('eventsRequestReducer', () => {
  describe('REQUEST_EVENTS_START', () => {
    it('sets isLoading to true and clears response', () => {
      const state = eventsRequestReducer('REQUEST_EVENTS', {}, { type: 'REQUEST_EVENTS_START' });
      assert.equal(state.isLoading, true);
      assert.equal(state.response, null);
    });
  });

  describe('REQUEST_EVENTS_SUCCESS', () => {
    it('returns sorted events on success', () => {
      const events = [
        { id: 'e1', geometry: [{ date: '2023-01-01T00:00:00Z' }] },
        { id: 'e2', geometry: [{ date: '2023-06-01T00:00:00Z' }] },
      ];
      const action = { type: 'REQUEST_EVENTS_SUCCESS', response: { events } };
      const state = eventsRequestReducer('REQUEST_EVENTS', {}, action);
      assert.equal(state.isLoading, false);
      assert.equal(Array.isArray(state.response), true);
      assert.equal(state.response[0].id, 'e2');
      assert.equal(state.response[1].id, 'e1');
    });

    it('returns empty array when events payload is empty', () => {
      const action = { type: 'REQUEST_EVENTS_SUCCESS', response: { events: [] } };
      const state = eventsRequestReducer('REQUEST_EVENTS', {}, action);
      assert.deepEqual(state.response, []);
    });

    it('returns empty array when events payload is undefined', () => {
      const action = { type: 'REQUEST_EVENTS_SUCCESS', response: {} };
      const state = eventsRequestReducer('REQUEST_EVENTS', {}, action);
      assert.deepEqual(state.response, []);
    });

    it('deduplicates geometry entries with the same date', () => {
      const events = [
        {
          id: 'e1',
          geometry: [
            { date: '2023-01-01T00:00:00Z' },
            { date: '2023-01-01T12:00:00Z' },
          ],
        },
      ];
      const action = { type: 'REQUEST_EVENTS_SUCCESS', response: { events } };
      const state = eventsRequestReducer('REQUEST_EVENTS', {}, action);
      assert.equal(state.response[0].geometry.length, 1);
    });

    it('handles events with non-array geometry', () => {
      const events = [{ id: 'e1', geometry: null }];
      const action = { type: 'REQUEST_EVENTS_SUCCESS', response: { events } };
      const state = eventsRequestReducer('REQUEST_EVENTS', {}, action);
      assert.deepEqual(state.response[0].geometry, []);
    });
  });

  describe('REQUEST_EVENTS_FAILURE', () => {
    it('sets error and clears response', () => {
      const action = { type: 'REQUEST_EVENTS_FAILURE', error: 'fetch failed' };
      const state = eventsRequestReducer('REQUEST_EVENTS', {}, action);
      assert.equal(state.error, 'fetch failed');
      assert.equal(state.response, null);
      assert.equal(state.isLoading, false);
    });
  });

  describe('REQUEST_SOURCES_START', () => {
    it('sets isLoading to true and clears response', () => {
      const state = eventsRequestReducer('REQUEST_SOURCES', {}, { type: 'REQUEST_SOURCES_START' });
      assert.equal(state.isLoading, true);
      assert.equal(state.response, null);
    });
  });

  describe('REQUEST_SOURCES_SUCCESS', () => {
    it('returns sources payload on success', () => {
      const sources = [{ id: 's1' }, { id: 's2' }];
      const action = { type: 'REQUEST_SOURCES_SUCCESS', response: { sources } };
      const state = eventsRequestReducer('REQUEST_SOURCES', {}, action);
      assert.equal(state.isLoading, false);
      assert.deepEqual(state.response, sources);
    });

    it('returns null when sources payload is missing', () => {
      const action = { type: 'REQUEST_SOURCES_SUCCESS', response: {} };
      const state = eventsRequestReducer('REQUEST_SOURCES', {}, action);
      assert.equal(state.response, null);
    });
  });

  describe('REQUEST_SOURCES_FAILURE', () => {
    it('sets error and clears response', () => {
      const action = { type: 'REQUEST_SOURCES_FAILURE', error: 'sources failed' };
      const state = eventsRequestReducer('REQUEST_SOURCES', {}, action);
      assert.equal(state.error, 'sources failed');
      assert.equal(state.response, null);
      assert.equal(state.isLoading, false);
    });
  });

  describe('default case', () => {
    it('returns default request state for unknown action', () => {
      const state = eventsRequestReducer('REQUEST_EVENTS', {}, { type: 'UNKNOWN' });
      assert.deepEqual(state, defaultRequestState);
    });
  });
});

describe('requestedEvents', () => {
  it('returns default state for unknown action', () => {
    const state = requestedEvents(undefined, { type: 'UNKNOWN' });
    assert.deepEqual(state, defaultRequestState);
  });

  it('handles REQUEST_EVENTS_START', () => {
    const state = requestedEvents({}, { type: 'REQUEST_EVENTS_START' });
    assert.equal(state.isLoading, true);
  });

  it('handles REQUEST_EVENTS_SUCCESS', () => {
    const events = [{ id: 'e1', geometry: [{ date: '2023-01-01T00:00:00Z' }] }];
    const state = requestedEvents({}, { type: 'REQUEST_EVENTS_SUCCESS', response: { events } });
    assert.equal(state.isLoading, false);
    assert.equal(Array.isArray(state.response), true);
  });

  it('handles REQUEST_EVENTS_FAILURE', () => {
    const state = requestedEvents({}, { type: 'REQUEST_EVENTS_FAILURE', error: 'err' });
    assert.equal(state.error, 'err');
  });
});

describe('requestedEventSources', () => {
  it('returns default state for unknown action', () => {
    const state = requestedEventSources(undefined, { type: 'UNKNOWN' });
    assert.deepEqual(state, defaultRequestState);
  });

  it('handles REQUEST_SOURCES_START', () => {
    const state = requestedEventSources({}, { type: 'REQUEST_SOURCES_START' });
    assert.equal(state.isLoading, true);
  });

  it('handles REQUEST_SOURCES_SUCCESS', () => {
    const sources = [{ id: 's1' }];
    const state = requestedEventSources({}, { type: 'REQUEST_SOURCES_SUCCESS', response: { sources } });
    assert.equal(state.isLoading, false);
    assert.deepEqual(state.response, sources);
  });

  it('handles REQUEST_SOURCES_FAILURE', () => {
    const state = requestedEventSources({}, { type: 'REQUEST_SOURCES_FAILURE', error: 'src err' });
    assert.equal(state.error, 'src err');
  });
});

describe('getInitialEventsState', () => {
  const config = {
    initialDate: '2023-06-01',
    naturalEvents: {
      categories: ['wildfires', 'floods'],
    },
  };

  it('returns selectedCategories from config', () => {
    const state = getInitialEventsState(config);
    assert.deepEqual(state.selectedCategories, ['wildfires', 'floods']);
  });

  it('returns correct endDate based on initialDate', () => {
    const state = getInitialEventsState(config);
    assert.equal(state.selectedDates.end, '2023-06-01');
  });

  it('returns correct startDate 120 days before initialDate', () => {
    const state = getInitialEventsState(config);
    assert.equal(state.selectedDates.start, '2023-02-01');
  });

  it('spreads the default eventsReducerState properties', () => {
    const state = getInitialEventsState(config);
    assert.equal(state.active, false);
    assert.equal(state.showAll, true);
    assert.equal(state.isAnimatingToEvent, false);
    assert.deepEqual(state.highlighted, { id: '', date: null });
  });
});
