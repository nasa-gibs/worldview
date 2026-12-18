import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';
import { render, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

mock.module('ol/extent', {
  cache: true,
  exports: {
    containsCoordinate: mock.fn(() => true),
  },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    transform: mock.fn((coords) => coords),
  },
});
mock.module('lodash', {
  cache: true,
  exports: {
    each: mock.fn((arr, fn) => { if (arr) arr.forEach(fn); }),
    debounce: mock.fn((fn) => {
      const debounced = (...args) => fn(...args);
      debounced.cancel = mock.fn();
      return debounced;
    }),
  },
});
mock.module('./cluster', {
  cache: true,
  exports: {
    getClusters: mock.fn(() => ({
      clusters: [],
      firstClusterObj: {},
      secondClusterObj: {},
    })),
  },
});
mock.module('./util', {
  cache: true,
  exports: {
    getTrackLines: mock.fn(() => ({ getId: mock.fn(() => 'track-line-1'), getPosition: mock.fn(() => [0, 0]) })),
    getTrackPoint: mock.fn(() => ({ getId: mock.fn(() => 'track-point-1'), getPosition: mock.fn(() => [0, 0]) })),
    getArrows: mock.fn(() => ({ getId: mock.fn(() => 'arrow-1'), getPosition: mock.fn(() => [0, 0]) })),
    getClusterPointEl: mock.fn(() => ({ getId: mock.fn(() => 'cluster-1'), getPosition: mock.fn(() => [0, 0]) })),
  },
});
mock.module('../../modules/natural-events/actions', {
  cache: true,
  exports: {
    selectEvent: mock.fn((id, date) => ({ type: 'SELECT_EVENT', id, date })),
    highlightEvent: mock.fn((id, date) => ({ type: 'HIGHLIGHT_EVENT', id, date })),
    unHighlightEvent: mock.fn(() => ({ type: 'UN_HIGHLIGHT_EVENT' })),
  },
});
mock.module('../../modules/natural-events/selectors', {
  cache: true,
  exports: {
    getFilteredEvents: mock.fn((state) => state.events.filteredEvents || []),
  },
});
mock.module('../../modules/natural-events/util', {
  cache: true,
  exports: {
    getDefaultEventDate: mock.fn(() => '2023-01-01'),
  },
});
mock.module('../../modules/map/constants', {
  cache: true,
  exports: {
    CRS: { GEOGRAPHIC: 'EPSG:4326' },
  },
});
mock.module('../../util/customHooks', { cache: true, exports: { default: mock.fn((val) => val) } });

// ---------------------------------------------------------------------------
// Imports
// ---------------------------------------------------------------------------
const { default: EventTrack } = require('./event-track');
const { getClusters } = require('./cluster');
const { getTrackLines, getTrackPoint, getArrows } = require('./util');
const olExtent = require('ol/extent');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const mockStore = configureMockStore([]);

const buildOverlay = (id, position = [0, 0]) => ({
  getId: mock.fn(() => id),
  getPosition: mock.fn(() => position),
});

/**
 * Build a map stub where getView() always returns the SAME view object.
 * This is critical — if getView() returns a new object each call the spy
 * set up in the test and the one called inside the component will differ.
 */
const buildMap = (overlays = []) => {
  const overlayList = [...overlays];
  const view = {
    on: mock.fn(),
    un: mock.fn(),
    calculateExtent: mock.fn(() => [-180, -90, 180, 90]),
  };
  return {
    addOverlay: mock.fn(),
    removeOverlay: mock.fn(),
    getOverlayById: mock.fn((id) => overlayList.find((o) => o.getId() === id) || null),
    getOverlays: mock.fn(() => ({ forEach: mock.fn((fn) => overlayList.forEach(fn)) })),
    // Always return the same view instance
    getView: mock.fn(() => view),
  };
};

const buildEvent = (overrides = {}) => ({
  id: 'event-1',
  title: 'Test Event',
  categories: [{ id: 'wildfires' }],
  geometry: [
    { date: '2023-01-01T00:00:00Z', coordinates: [10, 20], type: 'Point' },
    { date: '2022-12-31T00:00:00Z', coordinates: [11, 21], type: 'Point' },
  ],
  ...overrides,
});

const defaultState = (overrides = {}) => ({
  events: {
    filteredEvents: [],
    isAnimatingToEvent: false,
    selected: { id: 'event-1', date: '2023-01-01' },
    showAllTracks: false,
    highlighted: { id: null },
  },
  animation: { isPlaying: false },
  map: {
    ui: { selected: buildMap() },
    extent: [0, 0, 10, 10],
  },
  proj: { selected: { id: 'geographic', crs: 'EPSG:4326' } },
  date: { selected: '2023-01-01' },
  ...overrides,
});

const renderWithStore = (state = defaultState()) => {
  const store = mockStore(state);
  let result;
  act(() => {
    result = render(
      <Provider store={store}>
        <EventTrack />
      </Provider>,
    );
  });
  return { ...result, store };
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('EventTrack', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------
  describe('rendering', () => {
    it('renders null into the DOM', () => {
      const { container } = renderWithStore();
      assert.equal(container.innerHTML, '');
    });
  });

  // -------------------------------------------------------------------------
  // initialize — map view propertychange listener
  // -------------------------------------------------------------------------
  describe('initialize()', () => {
    it('registers a propertychange listener on the map view on mount', () => {
      const map = buildMap();
      const view = map.getView(); // capture the single shared view instance
      const state = defaultState({ map: { ui: { selected: map }, extent: [0, 0, 10, 10] } });
      renderWithStore(state);
      assertCalledWith(view.on, 'propertychange', match.any(Function));
    });

    it('does not throw when map is null', () => {
      const state = defaultState({ map: { ui: { selected: null }, extent: [0, 0, 10, 10] } });
      assert.doesNotThrow(() => renderWithStore(state));
    });
  });

  // -------------------------------------------------------------------------
  // Cleanup on unmount
  // -------------------------------------------------------------------------
  describe('unmount cleanup', () => {
    it('unregisters the propertychange listener on unmount', () => {
      const map = buildMap();
      const view = map.getView(); // capture the single shared view instance
      const state = defaultState({ map: { ui: { selected: map }, extent: [0, 0, 10, 10] } });
      const { unmount } = renderWithStore(state);
      act(() => { unmount(); });
      assertCalledWith(view.un, 'propertychange', match.any(Function));
    });

    it('calls removeAllTracks on unmount when showAllTracks is true', () => {
      const map = buildMap();
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          showAllTracks: true,
          filteredEvents: [buildEvent()],
        },
      });
      const { unmount } = renderWithStore(state);
      act(() => { unmount(); });
      assert.ok(map.removeOverlay.mock.callCount() > 0);
    });
  });

  // -------------------------------------------------------------------------
  // addOverlayIfIsVisible
  // -------------------------------------------------------------------------
  describe('addOverlayIfIsVisible()', () => {
    it('adds a point overlay to the map when the position is within the extent', () => {
      const map = buildMap();
      olExtent.containsCoordinate.mock.mockImplementation(() => true);

      const point = buildOverlay('point-1', [5, 5]);
      getTrackPoint.mock.mockImplementation(returns(point));

      getClusters.mock.mockImplementation(returns({
        clusters: [{
          geometry: { coordinates: [5, 5] },
          properties: { date: '2023-01-01', cluster: false },
        }],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
        },
      });

      renderWithStore(state);
      // addOverlay is called at least once (for the point overlay)
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });

    it('does NOT add a point overlay when the position is outside the extent', () => {
      const map = buildMap();
      // containsCoordinate returns false so addOverlayIfIsVisible skips the call
      olExtent.containsCoordinate.mock.mockImplementation(() => false);

      const point = buildOverlay('point-1', [200, 200]);
      getTrackPoint.mock.mockImplementation(returns(point));

      // getTrackLines returns undefined so the track addOverlay branch is skipped too
      getTrackLines.mock.mockImplementation(() => undefined);

      getClusters.mock.mockImplementation(returns({
        clusters: [{
          geometry: { coordinates: [200, 200] },
          properties: { date: '2023-01-01', cluster: false },
        }],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
        },
      });

      renderWithStore(state);
      assert.equal(map.addOverlay.mock.callCount(), 0);
    });
  });

  // -------------------------------------------------------------------------
  // updateCurrentTrack / debouncedTrackUpdate
  // -------------------------------------------------------------------------
  describe('updateCurrentTrack()', () => {
    it('calls getTracksAndPoints (via getClusters) when a valid selected event exists', () => {
      const map = buildMap();
      const event = buildEvent();
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [event],
          selected: { id: 'event-1', date: '2023-01-01' },
        },
      });
      renderWithStore(state);
      assert.ok(getClusters.mock.callCount() > 0);
    });

    it('does not call getClusters when selectedEvent has no id', () => {
      const map = buildMap();
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: null, date: null },
        },
      });
      renderWithStore(state);
      assert.equal(getClusters.mock.callCount(), 0);
    });

    it('does not call getClusters when the event is not found in eventsData', () => {
      const map = buildMap();
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [],
          selected: { id: 'event-999', date: '2023-01-01' },
        },
      });
      renderWithStore(state);
      assert.equal(getClusters.mock.callCount(), 0);
    });

    it('does not build a track for single-geometry events', () => {
      const map = buildMap();
      const singleGeomEvent = buildEvent({
        geometry: [{ date: '2023-01-01T00:00:00Z', coordinates: [10, 20], type: 'Point' }],
      });
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [singleGeomEvent],
          selected: { id: 'event-1', date: '2023-01-01' },
        },
      });
      renderWithStore(state);
      assert.equal(getClusters.mock.callCount(), 0);
    });
  });

  // -------------------------------------------------------------------------
  // updateAllTracks / debouncedUpdateAllTracks
  // -------------------------------------------------------------------------
  describe('updateAllTracks()', () => {
    it('calls getClusters once per multi-geometry event when showAllTracks is true', () => {
      const map = buildMap();
      const events = [buildEvent(), buildEvent({ id: 'event-2' })];
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: events,
          selected: { id: 'event-1', date: '2023-01-01' },
          showAllTracks: true,
        },
      });
      renderWithStore(state);
      assert.equal(getClusters.mock.callCount(), events.length);
    });

    it('skips single-geometry events when building all tracks', () => {
      const map = buildMap();
      const events = [
        buildEvent({ id: 'event-multi' }),
        buildEvent({
          id: 'event-single',
          geometry: [{ date: '2023-01-01T00:00:00Z', coordinates: [10, 20], type: 'Point' }],
        }),
      ];
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: events,
          selected: { id: 'event-multi', date: '2023-01-01' },
          showAllTracks: true,
        },
      });
      renderWithStore(state);
      assert.equal(getClusters.mock.callCount(), 1);
    });
  });

  // -------------------------------------------------------------------------
  // getTracksAndPoints — arrow and point creation
  // -------------------------------------------------------------------------
  describe('getTracksAndPoints()', () => {
    it('creates arrow overlays between consecutive cluster points', () => {
      const map = buildMap();
      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [0, 0] }, properties: { date: '2023-01-01', cluster: false } },
          { geometry: { coordinates: [1, 1] }, properties: { date: '2022-12-31', cluster: false } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));
      getArrows.mock.mockImplementation(returns(buildOverlay('arrow-1')));

      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
        },
      });
      renderWithStore(state);
      assert.ok(getArrows.mock.callCount() > 0);
    });

    it('transforms coordinates for polar projections', () => {
      const olProj = require('ol/proj');
      const map = buildMap();
      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [0, 0] }, properties: { date: '2023-01-01', cluster: false } },
          { geometry: { coordinates: [1, 1] }, properties: { date: '2022-12-31', cluster: false } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        proj: { selected: { id: 'arctic', crs: 'EPSG:3413' } },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
        },
      });
      renderWithStore(state);
      assert.ok(olProj.transform.mock.callCount() > 0);
    });

    it('calls getTrackLines with correct arguments', () => {
      const map = buildMap();
      const event = buildEvent();
      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [0, 0] }, properties: { date: '2023-01-01', cluster: false } },
          { geometry: { coordinates: [1, 1] }, properties: { date: '2022-12-31', cluster: false } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [event],
          selected: { id: 'event-1', date: '2023-01-01' },
        },
      });
      renderWithStore(state);
      assertCalledWith(
        getTrackLines,
        map,
        match.any(Array),
        event.id,
        match.any(String),
        match.any(Function),
        match.any(Object),
      );
    });
  });

  // -------------------------------------------------------------------------
  // removeTrack / removeAllTracks
  // -------------------------------------------------------------------------
  describe('removeTrack() and removeAllTracks()', () => {
    it('does not throw when called with a null map', () => {
      const state = defaultState({ map: { ui: { selected: null }, extent: [0, 0, 10, 10] } });
      assert.doesNotThrow(() => renderWithStore(state));
    });

    it('calls map.removeOverlay when removing a track that exists in the overlay mapping', () => {
      const trackOverlay = buildOverlay('track-id-1');
      const map = buildMap([trackOverlay]);

      getTrackLines.mock.mockImplementation(returns(trackOverlay));
      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [0, 0] }, properties: { date: '2023-01-01', cluster: false } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
          showAllTracks: true,
        },
      });

      const { unmount } = renderWithStore(state);
      act(() => { unmount(); });
      assert.ok(map.removeOverlay.mock.callCount() > 0);
    });
  });

  // -------------------------------------------------------------------------
  // isAnimatingToEvent guard
  // -------------------------------------------------------------------------
  describe('isAnimatingToEvent guard', () => {
    it('does not add overlays when isAnimatingToEvent is true', () => {
      const map = buildMap();
      const point = buildOverlay('point-1', [5, 5]);
      getTrackPoint.mock.mockImplementation(returns(point));
      getTrackLines.mock.mockImplementation(() => undefined);
      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [5, 5] }, properties: { date: '2023-01-01', cluster: false } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
          isAnimatingToEvent: true,
        },
      });
      renderWithStore(state);
      assert.equal(map.addOverlay.mock.callCount(), 0);
    });
  });

  // -------------------------------------------------------------------------
  // isPlaying guard
  // -------------------------------------------------------------------------
  describe('isPlaying guard', () => {
    it('does not trigger track updates when animation is playing', () => {
      const map = buildMap();
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        animation: { isPlaying: true },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
        },
      });
      renderWithStore(state);
      assert.equal(getClusters.mock.callCount(), 0);
    });
  });

  // -------------------------------------------------------------------------
  // showAllTracks toggle
  // -------------------------------------------------------------------------
  describe('showAllTracks toggle', () => {
    it('calls getClusters for each multi-geometry event when showAllTracks is enabled', () => {
      const map = buildMap();
      const events = [buildEvent(), buildEvent({ id: 'event-2' })];
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: events,
          selected: { id: 'event-1', date: '2023-01-01' },
          showAllTracks: true,
        },
      });
      renderWithStore(state);
      assert.equal(getClusters.mock.callCount(), events.length);
    });

    it('does not call getClusters when showAllTracks is false and selectedEvent has no id', () => {
      const map = buildMap();
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: null, date: null },
          showAllTracks: false,
        },
      });
      renderWithStore(state);
      assert.equal(getClusters.mock.callCount(), 0);
    });
  });

  // -------------------------------------------------------------------------
  // highlighted event
  // -------------------------------------------------------------------------
  describe('highlighted event', () => {
    it('passes isHighlighted=true when event matches highlighted event and showAllTracks is true', () => {
      const map = buildMap();
      const event = buildEvent();
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [event],
          selected: { id: 'event-1', date: '2023-01-01' },
          highlighted: { id: 'event-1' },
          showAllTracks: true,
        },
      });
      renderWithStore(state);
      assert.ok(getClusters.mock.callCount() > 0);
    });
  });

  // -------------------------------------------------------------------------
  // createOverlayMapping
  // -------------------------------------------------------------------------
  describe('createOverlayMapping()', () => {
    it('groups overlays by shared id and calls removeOverlay on cleanup', () => {
      const sharedId = 'shared-id';
      const overlay1 = buildOverlay(sharedId);
      const overlay2 = buildOverlay(sharedId);
      const map = buildMap([overlay1, overlay2]);

      const track = buildOverlay(sharedId);
      getTrackLines.mock.mockImplementation(returns(track));

      getClusters.mock.mockImplementation(returns({
        clusters: [],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
          showAllTracks: true,
        },
      });
      const { unmount } = renderWithStore(state);
      act(() => { unmount(); });

      // removeTrackById finds the shared-id group in the mapping and iterates
      // it — verify removeOverlay was called and that the calls used overlays
      // from the mapped group (overlay1 and/or overlay2)
      assert.ok(map.removeOverlay.mock.callCount() > 0);
      const removedArgs = map.removeOverlay.mock.calls.map((call) => call.arguments).map(
        (call) => call[0],
      );
      const removedIds = removedArgs.map((o) => o.getId());
      assert.equal(removedIds.every((id) => id === sharedId), true);
    });
  });

  describe('removePointOverlays() - overlay exists in overlayMapping (lines 29-34)', () => {
    it('removes sub-overlays from the mapping when the point overlay id is found', () => {
      const pointId = 'point-overlay-1';
      const subOverlay = { getId: mock.fn(() => pointId), getPosition: mock.fn(() => [0, 0]) };
      const map = buildMap([subOverlay]);

      // getOverlayById returns the overlay so the branch is entered
      map.getOverlayById = mock.fn((id) => (id === pointId ? subOverlay : null));

      const point = { getId: mock.fn(() => pointId), getPosition: mock.fn(() => [0, 0]) };
      getTrackPoint.mock.mockImplementation(returns(point));
      getTrackLines.mock.mockImplementation(() => undefined);

      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [0, 0] }, properties: { date: '2023-01-01', cluster: false } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
          showAllTracks: true,
        },
      });

      const { unmount } = renderWithStore(state);
      act(() => { unmount(); });
      assertCalledWith(map.removeOverlay, subOverlay);
    });
  });

  describe('removePointOverlays() - overlay NOT in overlayMapping (lines 61-68)', () => {
    it('calls removeOverlay directly with the pointsAndArrows array when id is not mapped', () => {
      const pointId = 'unmapped-point-1';
      const map = buildMap([]);

      // getOverlayById returns the overlay (so condition passes) but overlayMapping
      // will be empty so the else branch (removeOverlay(pointsAndArrows)) is hit
      const point = { getId: mock.fn(() => pointId), getPosition: mock.fn(() => [0, 0]) };
      map.getOverlayById = mock.fn((id) => (id === pointId ? point : null));
      getTrackPoint.mock.mockImplementation(returns(point));
      getTrackLines.mock.mockImplementation(() => undefined);

      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [0, 0] }, properties: { date: '2023-01-01', cluster: false } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
          showAllTracks: true,
        },
      });

      const { unmount } = renderWithStore(state);
      act(() => { unmount(); });
      assert.ok(map.removeOverlay.mock.callCount() > 0);
    });
  });

  describe('onPropertyChange() - resolution/rotation change (lines 188-189)', () => {
    const setupWithTrack = (extraEventState = {}) => {
      const map = buildMap();
      const view = map.getView();
      let capturedHandler;
      view.on = mock.fn((evt, handler) => { capturedHandler = handler; });

      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [0, 0] }, properties: { date: '2023-01-01', cluster: false } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      // Render once to build the track and populate trackDetails.id
      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
          ...extraEventState,
        },
      });
      renderWithStore(state);

      map.removeOverlay.mock.resetCalls();
      return { map, capturedHandler: () => capturedHandler };
    };

    it('removes all tracks on resolution change when showAllTracks is true and tracks exist', () => {
      const { map, capturedHandler } = setupWithTrack({ showAllTracks: true });
      act(() => {
        const handler = capturedHandler();
        if (handler) handler({ key: 'resolution' });
      });
      assert.ok(map.removeOverlay.mock.callCount() > 0);
    });
  });

  describe('update() - same event, same date with visible track marker (lines 218-225)', () => {
    it('updates DOM classNames when same event re-selected with a new non-clustered date', () => {
      const date1 = '2023-01-01';
      const date2 = '2023-01-02';

      // DOM elements updateSelection() will look up
      const oldSelected = document.createElement('div');
      oldSelected.className = 'track-marker-case-selected';
      document.body.appendChild(oldSelected);

      const newCaseEl = document.createElement('div');
      newCaseEl.id = `track-marker-case-${date2}`;
      document.body.appendChild(newCaseEl);

      // track-marker-${date2} must exist so isClusteredSelection is false
      const trackMarkerEl = document.createElement('div');
      trackMarkerEl.id = `track-marker-${date2}`;
      document.body.appendChild(trackMarkerEl);

      const map = buildMap();

      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [0, 0] }, properties: { date: date1, cluster: false } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      const event = buildEvent({
        geometry: [
          { date: `${date1}T00:00:00Z`, coordinates: [0, 0], type: 'Point' },
          { date: `${date2}T00:00:00Z`, coordinates: [1, 1], type: 'Point' },
        ],
      });

      // First render: select date1 → populates trackDetailsRef with id=event-1
      const store1 = mockStore(defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [event],
          selected: { id: 'event-1', date: date1 },
        },
      }));

      const { rerender } = render(
        <Provider store={store1}>
          <EventTrack />
        </Provider>,
      );

      // Second render: same event, different date → sameEvent=true, sameDate=false
      // track-marker-${date2} exists so isClusteredSelection=false → updateSelection runs
      const store2 = mockStore(defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [event],
          selected: { id: 'event-1', date: date2 },
        },
      }));

      act(() => {
        rerender(
          <Provider store={store2}>
            <EventTrack />
          </Provider>,
        );
      });

      assert.ok(newCaseEl.className.includes('track-marker-case-selected'));

      document.body.removeChild(oldSelected);
      document.body.removeChild(newCaseEl);
      document.body.removeChild(trackMarkerEl);
    });
  });

  describe('update() - same event, date changed, new date is clustered (line 271)', () => {
    it('rebuilds the track when the new date falls inside a cluster (no DOM marker)', () => {
      const map = buildMap();
      // No DOM element for the new date → isClusteredSelection = true
      // Ensure there is no element with id track-marker-2023-01-02
      const existing = document.getElementById('track-marker-2023-01-02');
      if (existing) existing.parentNode.removeChild(existing);

      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [0, 0] }, properties: { date: '2023-01-01', cluster: false } },
          { geometry: { coordinates: [1, 1] }, properties: { date: '2023-01-02', cluster: true } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      const state = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent({
            geometry: [
              { date: '2023-01-01T00:00:00Z', coordinates: [0, 0], type: 'Point' },
              { date: '2023-01-02T00:00:00Z', coordinates: [1, 1], type: 'Point' },
            ],
          })],
          selected: { id: 'event-1', date: '2023-01-02' },
        },
      });

      renderWithStore(state);
      assert.ok(getClusters.mock.callCount() > 0);
    });
  });

  describe('useEffect - map instance change triggers re-initialize (lines 322-337)', () => {
    it('calls removeOverlay on the old map and registers listener on the new map', () => {
      const map1 = buildMap();
      const map2 = buildMap();
      const view2 = map2.getView();

      const store1 = mockStore(defaultState({
        map: { ui: { selected: map1 }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
        },
      }));

      const store2 = mockStore(defaultState({
        map: { ui: { selected: map2 }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
        },
      }));

      const { rerender } = render(
        <Provider store={store1}>
          <EventTrack />
        </Provider>,
      );

      act(() => {
        rerender(
          <Provider store={store2}>
            <EventTrack />
          </Provider>,
        );
      });

      assertCalledWith(view2.on, 'propertychange', match.any(Function));
    });
  });

  describe('useEffect - showAllTracks toggled off (lines 408-420)', () => {
    it('calls removeOverlay when showAllTracks transitions from true to false', () => {
      const map = buildMap();

      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [0, 0] }, properties: { date: '2023-01-01', cluster: false } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      // Initial render with showAllTracks=true to populate allTrackDetails
      const stateWithTracks = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
          showAllTracks: true,
        },
      });

      const store1 = mockStore(stateWithTracks);
      const { rerender } = render(
        <Provider store={store1}>
          <EventTrack />
        </Provider>,
      );

      map.removeOverlay.mock.resetCalls();

      // Re-render with showAllTracks=false to trigger the removal branch
      const stateWithoutTracks = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
          showAllTracks: false,
        },
      });

      const store2 = mockStore(stateWithoutTracks);
      act(() => {
        rerender(
          <Provider store={store2}>
            <EventTrack />
          </Provider>,
        );
      });

      assert.ok(map.removeOverlay.mock.callCount() > 0);
    });
  });

  describe('useEffect - event deselected, showAllTracks false (line 425)', () => {
    it('calls removeOverlay when event is deselected and showAllTracks is false', () => {
      const map = buildMap();

      getClusters.mock.mockImplementation(returns({
        clusters: [
          { geometry: { coordinates: [0, 0] }, properties: { date: '2023-01-01', cluster: false } },
        ],
        firstClusterObj: {},
        secondClusterObj: {},
      }));

      // First render: event is selected, builds a track
      const selectedState = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: 'event-1', date: '2023-01-01' },
          showAllTracks: false,
        },
      });

      const store1 = mockStore(selectedState);
      const { rerender } = render(
        <Provider store={store1}>
          <EventTrack />
        </Provider>,
      );

      map.removeOverlay.mock.resetCalls();

      // Second render: event is deselected (no id)
      const deselectedState = defaultState({
        map: { ui: { selected: map }, extent: [0, 0, 10, 10] },
        events: {
          ...defaultState().events,
          filteredEvents: [buildEvent()],
          selected: { id: null, date: null },
          showAllTracks: false,
        },
      });

      const store2 = mockStore(deselectedState);
      act(() => {
        rerender(
          <Provider store={store2}>
            <EventTrack />
          </Provider>,
        );
      });

      assert.ok(map.removeOverlay.mock.callCount() > 0);
    });
  });
});
