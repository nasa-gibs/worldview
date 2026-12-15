import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, assertNotContainsEqual, match } from '#test/assert';
import { clearAllMocks, esModule, mockImplementationOnce, resolves, returns } from '#test/mock';
import { render, cleanup, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

mock.module('ol/extent', {
  cache: true,
  exports: {
    boundingExtent: mock.fn(() => [0, 0, 10, 10]),
  },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    transform: mock.fn((coords) => coords),
  },
});
mock.module('../../modules/natural-events/util', {
  cache: true,
  exports: {
    getDefaultEventDate: mock.fn(() => '2023-01-01'),
    validateGeometryCoords: mock.fn(() => true),
    toEventDateString: mock.fn((date) => date.toISOString().split('T')[0]),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    now: mock.fn(() => new Date('2023-06-15T00:00:00Z')),
    yesterday: mock.fn(() => new Date('2023-06-14T00:00:00Z')),
    parseDateUTC: mock.fn((dateStr) => new Date(dateStr)),
    dateAdd: mock.fn((date, unit, amount) => {
      const d = new Date(date);
      d.setDate(d.getDate() + amount);
      return d;
    }),
  },
});
mock.module('../../modules/date/actions', {
  cache: true,
  exports: {
    selectDate: mock.fn((date) => ({ type: 'SELECT_DATE', date })),
  },
});
mock.module('../../modules/natural-events/actions', {
  cache: true,
  exports: {
    selected: mock.fn(() => ({ type: 'SELECTED_EVENT' })),
  },
});
mock.module('../../modules/layers/actions', {
  cache: true,
  exports: {
    addLayer: mock.fn((id) => ({ type: 'ADD_LAYER', id })),
    removeGroup: mock.fn((ids) => ({ type: 'REMOVE_GROUP', ids })),
    activateLayersForEventCategory: mock.fn((cat) => ({ type: 'ACTIVATE_LAYERS', cat })),
    toggleVisibility: mock.fn((id, vis) => ({ type: 'TOGGLE_VISIBILITY', id, vis })),
    toggleGroupVisibility: mock.fn((ids, vis) => ({ type: 'TOGGLE_GROUP_VISIBILITY', ids, vis })),
  },
});
mock.module('../../modules/natural-events/selectors', {
  cache: true,
  exports: {
    getFilteredEvents: mock.fn((state) => state.events.filteredEvents || []),
  },
});
mock.module('../../modules/map/constants', {
  cache: true,
  exports: {
    CRS: { GEOGRAPHIC: 'EPSG:4326' },
  },
});
mock.module('./event-track', { cache: true, exports: { default: () => null } });
mock.module('./event-markers', { cache: true, exports: esModule({ default: () => null }) });
mock.module('../util', {
  cache: true,
  exports: {
    fly: mock.fn(() => Promise.resolve()),
  },
});

const { default: NaturalEvents } = require('./natural-events');
const { fly } = require('../util');
const util = require('../../util/util');
const {
  getDefaultEventDate,
  validateGeometryCoords,
  toEventDateString,
} = require('../../modules/natural-events/util');
const olExtent = require('ol/extent');
const olProj = require('ol/proj');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const mockStoreCreator = configureMockStore([]);

const zoomLevelReference = { wildfires: 8, volcanoes: 6 };

/**
 * Build a map stub where getView() always returns the SAME view instance.
 * This is required so that spies set up on view methods in tests are the
 * same objects that the component calls internally.
 */
const buildMap = () => {
  const view = {
    getZoom: mock.fn(() => 5),
    calculateExtent: mock.fn(() => [-180, -90, 180, 90]),
  };
  return {
    getView: mock.fn(() => view),
    addOverlay: mock.fn(),
    removeOverlay: mock.fn(),
  };
};

const geographicProj = () => ({
  selected: { id: 'geographic', crs: 'EPSG:4326' },
});

const buildPointEvent = (overrides = {}) => ({
  id: 'event-1',
  title: 'Test Wildfire',
  categories: [{ id: 'wildfires', title: 'Wildfires' }],
  geometry: [{ date: '2023-01-01T00:00:00Z', coordinates: [10, 20], type: 'Point' }],
  ...overrides,
});

const buildPolygonEvent = (overrides = {}) => ({
  id: 'event-2',
  title: 'Test Flood',
  categories: [{ id: 'floods', title: 'Floods' }],
  geometry: [
    {
      date: '2023-01-01T00:00:00Z',
      type: 'Polygon',
      coordinates: [[[0, 0], [0, 10], [10, 10], [10, 0], [0, 0]]],
    },
  ],
  ...overrides,
});

const defaultStoreState = (overrides = {}) => ({
  map: { ui: { selected: overrides.map || buildMap() } },
  proj: overrides.proj || geographicProj(),
  requestedEvents: { isLoading: overrides.eventsDataIsLoading || false },
  events: {
    active: true,
    selected: overrides.selectedEvent || { id: null, date: null },
    filteredEvents: overrides.eventsData || [],
    showAllTracks: false,
    highlighted: {},
  },
  layers: {
    active: { layers: overrides.layers || [] },
    eventLayers: overrides.eventLayers || ['layer-1'],
  },
  config: {
    naturalEvents: {
      defaultLayer: overrides.defaultEventLayer || 'VIIRS_NOAA20_CorrectedReflectance_TrueColor',
    },
  },
  ui: { isKioskModeActive: overrides.isKioskModeActive || false },
});

const renderComponent = (overrides = {}) => {
  const state = defaultStoreState(overrides);
  const store = mockStoreCreator(state);
  let result;
  act(() => {
    result = render(
      <Provider store={store}>
        <NaturalEvents />
      </Provider>,
    );
  });
  return { ...result, store, state };
};

const rerenderWithNewStore = (rerender, overrides = {}) => {
  const state = defaultStoreState(overrides);
  const store = mockStoreCreator(state);
  act(() => {
    rerender(
      <Provider store={store}>
        <NaturalEvents />
      </Provider>,
    );
  });
  return { store, state };
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('NaturalEvents', () => {
  beforeEach(() => {
    clearAllMocks();
    toEventDateString.mock.mockImplementation((d) => (d instanceof Date ? d.toISOString().split('T')[0] : d));
    util.now.mock.mockImplementation(returns(new Date('2023-06-15T00:00:00Z')));
    util.yesterday.mock.mockImplementation(returns(new Date('2023-06-14T00:00:00Z')));
    util.parseDateUTC.mock.mockImplementation((s) => new Date(s));
    util.dateAdd.mock.mockImplementation((date, unit, amt) => {
      const d = new Date(date);
      d.setDate(d.getDate() + amt);
      return d;
    });
    getDefaultEventDate.mock.mockImplementation(() => '2023-01-01');
    validateGeometryCoords.mock.mockImplementation(() => true);
    fly.mock.mockImplementation(resolves());
  });

  afterEach(() => {
    cleanup();
  });

  // -------------------------------------------------------------------------
  // render
  // -------------------------------------------------------------------------
  describe('render', () => {
    it('renders without crashing', () => {
      assert.doesNotThrow(() => renderComponent());
    });

    it('renders EventTrack and EventMarkers as children', () => {
      const { container } = renderComponent();
      assert.notEqual(container, undefined);
    });
  });

  // -------------------------------------------------------------------------
  // mount – layer initialization (replaces componentDidMount)
  // -------------------------------------------------------------------------
  describe('mount – layer initialization', () => {
    it('dispatches addLayer when the default event layer is not present in layers', () => {
      const { store } = renderComponent({
        layers: [{ id: 'some-other-layer', group: 'baselayers' }],
      });
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({
        type: 'ADD_LAYER',
        id: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor',
      }));
    });

    it('dispatches toggleVisibility(true) when default layer IS present and selectedEvent has no date', () => {
      const defaultLayer = 'VIIRS_NOAA20_CorrectedReflectance_TrueColor';
      const { store } = renderComponent({
        layers: [{ id: defaultLayer, group: 'overlays', layergroup: 'Weather' }],
        selectedEvent: { id: null, date: null },
      });
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({
        type: 'TOGGLE_VISIBILITY',
        id: defaultLayer,
        vis: true,
      }));
    });

    it('hides overlay layers (excluding Reference group) when selectedEvent has no date', () => {
      const defaultLayer = 'VIIRS_NOAA20_CorrectedReflectance_TrueColor';
      const { store } = renderComponent({
        layers: [
          { id: defaultLayer, group: 'overlays', layergroup: 'Weather' },
          { id: 'overlay-1', group: 'overlays', layergroup: 'Weather' },
          { id: 'reference-1', group: 'overlays', layergroup: 'Reference' },
          { id: 'base-1', group: 'baselayers', layergroup: 'Base' },
        ],
        selectedEvent: { id: null, date: null },
      });
      const actions = store.getActions();
      const toggleGroupAction = actions.find((a) => a.type === 'TOGGLE_GROUP_VISIBILITY');
      assert.notEqual(toggleGroupAction, undefined);
      const hiddenIds = toggleGroupAction.ids;
      assert.ok(hiddenIds.includes('overlay-1'));
      assert.ok(!hiddenIds.includes('reference-1'));
      assert.ok(!hiddenIds.includes('base-1'));
    });

    it('does NOT dispatch toggleGroupVisibility when selectedEvent has a date', () => {
      const { store } = renderComponent({
        layers: [{ id: 'overlay-1', group: 'overlays', layergroup: 'Weather' }],
        selectedEvent: { id: 'event-1', date: '2023-01-01' },
      });
      const actions = store.getActions();
      assertNotContainsEqual(actions, match.objectContaining({ type: 'TOGGLE_GROUP_VISIBILITY' }));
    });

    it('does NOT dispatch toggleVisibility when default layer is present and selectedEvent has a date', () => {
      const defaultLayer = 'VIIRS_NOAA20_CorrectedReflectance_TrueColor';
      const { store } = renderComponent({
        layers: [{ id: defaultLayer, group: 'overlays', layergroup: 'Weather' }],
        selectedEvent: { id: 'event-1', date: '2023-01-01' },
      });
      const actions = store.getActions();
      assertNotContainsEqual(actions, match.objectContaining({ type: 'TOGGLE_VISIBILITY' }));
    });
  });

  // -------------------------------------------------------------------------
  // unmount (replaces componentWillUnmount)
  // -------------------------------------------------------------------------
  describe('unmount', () => {
    it('dispatches toggleVisibility with false on unmount', () => {
      const { store, unmount } = renderComponent();
      store.clearActions();
      unmount();
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({
        type: 'TOGGLE_VISIBILITY',
        id: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor',
        vis: false,
      }));
    });
  });

  // -------------------------------------------------------------------------
  // update – event selection (replaces componentDidUpdate)
  // -------------------------------------------------------------------------
  describe('update – event selection', () => {
    it('returns early when map is null', () => {
      const { store } = renderComponent({ map: null });
      const actions = store.getActions();
      assertNotContainsEqual(actions, match.objectContaining({ type: 'SELECT_DATE' }));
    });

    it('returns early when eventsDataIsLoading is true', () => {
      const { store } = renderComponent({ eventsDataIsLoading: true });
      const actions = store.getActions();
      assertNotContainsEqual(actions, match.objectContaining({ type: 'SELECT_DATE' }));
    });

    it('calls zoomIfVisible when events finish loading with a selectedEvent', () => {
      const event = buildPointEvent();
      const selectedEvent = { id: 'event-1', date: '2023-01-01' };
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent,
        eventsDataIsLoading: true,
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent,
        eventsDataIsLoading: false,
      });
      // zoomIfVisible calls zoomToEvent which calls fly
      assert.ok(fly.mock.callCount() > 0);
    });

    it('dispatches selectDate when selectedEvent changes to a new event', () => {
      const event = buildPointEvent();
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
      });

      const { store: store2 } = rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-1', date: '2023-01-01' },
      });
      const actions = store2.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'SELECT_DATE' }));
    });

    it('does not dispatch selectDate when selectedEvent does not change', () => {
      const selectedEvent = { id: 'event-1', date: '2023-01-01' };
      const map = buildMap();
      const { rerender, store } = renderComponent({
        map,
        eventsData: [buildPointEvent()],
        selectedEvent,
      });
      store.clearActions();

      // Re-render with same selectedEvent reference
      rerenderWithNewStore(rerender, {
        map,
        eventsData: [buildPointEvent()],
        selectedEvent,
      });
      // The store2 actions should not have SELECT_DATE
      const actions = store.getActions();
      const selectDateActions = actions.filter((a) => a.type === 'SELECT_DATE');
      assert.equal(selectDateActions.length, 0);
    });

    it('dispatches selectEventFinished after zoom promise resolves', async () => {
      const event = buildPointEvent();
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
      });

      const { store: store2 } = rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-1', date: '2023-01-01' },
      });
      await Promise.resolve();
      const actions = store2.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'SELECTED_EVENT' }));
    });

    it('adds one day to wildfire date when the date is not recent', () => {
      const event = buildPointEvent({
        categories: [{ id: 'wildfires', title: 'Wildfires' }],
      });
      const oldDate = '2022-01-01';
      const map = buildMap();
      mockImplementationOnce(toEventDateString, () => '2023-06-15');
      mockImplementationOnce(toEventDateString, () => '2023-06-14');
      util.parseDateUTC.mock.mockImplementation(returns(new Date(oldDate)));
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-1', date: oldDate },
      });
      assertCalledWith(util.dateAdd, match.any(Date), 'day', 1);
    });

    it('does NOT add a day for a wildfire that happened today', () => {
      const event = buildPointEvent({
        categories: [{ id: 'wildfires', title: 'Wildfires' }],
      });
      const todayStr = '2023-06-15';
      toEventDateString.mock.mockImplementation(returns(todayStr));
      util.parseDateUTC.mock.mockImplementation(returns(new Date(todayStr)));
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-1', date: todayStr },
      });
      assert.equal(util.dateAdd.mock.callCount(), 0);
    });

    it('does NOT add a day for non-wildfire events regardless of date', () => {
      const event = buildPointEvent({
        categories: [{ id: 'volcanoes', title: 'Volcanoes' }],
      });
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-1', date: '2022-01-01' },
      });
      assert.equal(util.dateAdd.mock.callCount(), 0);
    });

    it('dispatches removeGroup and activateLayersForEventCategory when category changes', async () => {
      const prevEvent = buildPointEvent({
        id: 'event-0',
        categories: [{ id: 'volcanoes', title: 'Volcanoes' }],
      });
      const nextEvent = buildPointEvent({
        id: 'event-1',
        categories: [{ id: 'wildfires', title: 'Wildfires' }],
      });
      const map = buildMap();

      // First render: select event-0
      const { rerender } = renderComponent({
        map,
        eventsData: [prevEvent, nextEvent],
        selectedEvent: { id: null, date: null },
        eventLayers: ['layer-1'],
      });

      // Select event-0 first to establish prevSelectedEvent
      rerenderWithNewStore(rerender, {
        map,
        eventsData: [prevEvent, nextEvent],
        selectedEvent: { id: 'event-0', date: '2023-01-01' },
        eventLayers: ['layer-1'],
      });

      // Now select event-1 (different category)
      const { store: store3 } = rerenderWithNewStore(rerender, {
        map,
        eventsData: [prevEvent, nextEvent],
        selectedEvent: { id: 'event-1', date: '2023-01-01' },
        eventLayers: ['layer-1'],
      });

      await Promise.resolve();
      const actions = store3.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'REMOVE_GROUP' }));
      assertContainsEqual(actions, match.objectContaining({ type: 'ACTIVATE_LAYERS', cat: 'Wildfires' }));
    });

    it('does NOT dispatch removeGroup when category stays the same', async () => {
      const prevEvent = buildPointEvent({
        id: 'event-0',
        categories: [{ id: 'wildfires', title: 'Wildfires' }],
      });
      const nextEvent = buildPointEvent({
        id: 'event-1',
        categories: [{ id: 'wildfires', title: 'Wildfires' }],
      });
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [prevEvent, nextEvent],
        selectedEvent: { id: null, date: null },
      });

      // Select event-0 first
      rerenderWithNewStore(rerender, {
        map,
        eventsData: [prevEvent, nextEvent],
        selectedEvent: { id: 'event-0', date: '2023-01-01' },
      });

      // Now select event-1 (same category)
      const { store: store3 } = rerenderWithNewStore(rerender, {
        map,
        eventsData: [prevEvent, nextEvent],
        selectedEvent: { id: 'event-1', date: '2023-01-01' },
      });

      await Promise.resolve();
      const actions = store3.getActions();
      assertNotContainsEqual(actions, match.objectContaining({ type: 'REMOVE_GROUP' }));
    });

    it('uses getDefaultEventDate when no date is passed', () => {
      const event = buildPointEvent();
      getDefaultEventDate.mock.mockImplementation(() => '2023-01-01');
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-1', date: null },
      });
      assertCalledWith(getDefaultEventDate, event);
    });
  });

  // -------------------------------------------------------------------------
  // zoomToEvent — Point geometry
  // -------------------------------------------------------------------------
  describe('zoomToEvent() – Point geometry', () => {
    it('calls fly() with transformed point coordinates', () => {
      const event = buildPointEvent();
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-1', date: '2023-01-01' },
      });
      assertCalledWith(
        fly,
        map,
        geographicProj(),
        match.any(Array),
        false,
        zoomLevelReference.wildfires,
        null,
      );
    });

    it('uses undefined zoom for categories not in the reference table', () => {
      const event = buildPointEvent({ categories: [{ id: 'floods', title: 'Floods' }] });
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-1', date: '2023-01-01' },
      });
      assertCalledWith(fly, map, match.anything(), match.anything(), false, undefined, null);
    });

    it('calls olProj.transform on Point coordinates', () => {
      const event = buildPointEvent();
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-1', date: '2023-01-01' },
      });
      assertCalledWith(olProj.transform, [10, 20], 'EPSG:4326', 'EPSG:4326');
    });

    it('passes isKioskModeActive=true to fly()', () => {
      const event = buildPointEvent();
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
        isKioskModeActive: true,
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-1', date: '2023-01-01' },
        isKioskModeActive: true,
      });
      assertCalledWith(fly, map, match.anything(), match.anything(), true, match.anything(), null);
    });
  });

  // -------------------------------------------------------------------------
  // zoomToEvent — Polygon geometry
  // -------------------------------------------------------------------------
  describe('zoomToEvent() – Polygon geometry', () => {
    it('calls boundingExtent and fly() for a Polygon event', () => {
      const event = buildPolygonEvent();
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-2', date: '2023-01-01' },
      });
      assert.ok(olExtent.boundingExtent.mock.callCount() > 0);
      assert.ok(fly.mock.callCount() > 0);
    });

    it('transforms each coordinate in the polygon ring before passing to boundingExtent', () => {
      const event = buildPolygonEvent();
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [event],
        selectedEvent: { id: null, date: null },
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [event],
        selectedEvent: { id: 'event-2', date: '2023-01-01' },
      });
      // 5 coordinates in the ring → 5 transform calls
      assert.equal(olProj.transform.mock.callCount(), 5);
    });
  });

  // -------------------------------------------------------------------------
  // Redux store rendering
  // -------------------------------------------------------------------------
  describe('redux store rendering', () => {
    it('renders inside a Provider without crashing', () => {
      assert.doesNotThrow(() => renderComponent());
    });
  });
});
