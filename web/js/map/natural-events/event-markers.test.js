// event-markers.test.js

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, assertNotContainsEqual, match } from '#test/assert';
import { clearAllMocks } from '#test/mock';

// ---------------------------------------------------------------------------
// Imports
// ---------------------------------------------------------------------------
import { render, cleanup, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

mock.module('ol/Overlay', {
  cache: true,
  exports: {
    default: mock.fn((opts) => ({
      element: null,
      setPosition: mock.fn(),
      setMap: mock.fn(),
      ...opts,
    })),
  },
});
mock.module('ol/Feature', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol/style/Style', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol/style/Stroke', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol/layer/Vector', {
  cache: true,
  exports: {
    default: mock.fn(() => ({
      setMap: mock.fn(),
    })),
  },
});
mock.module('ol/source/Vector', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol/geom/Polygon', {
  cache: true,
  exports: {
    default: mock.fn(() => ({
      transform: mock.fn(function () { return this; }),
    })),
  },
});
mock.module('ol/extent', {
  cache: true,
  exports: {
    boundingExtent: mock.fn(() => [0, 0, 10, 10]),
    getCenter: mock.fn(() => [5, 5]),
  },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    transform: mock.fn((coords) => coords),
  },
});
mock.module('googleTagManager', { cache: true, exports: { pushEvent: mock.fn() } });
mock.module('../../components/sidebar/event-icon', {
  cache: true,
  exports: { default: () => null },
});
mock.module('../../modules/natural-events/actions', {
  cache: true,
  exports: {
    selectEvent: mock.fn((id, date) => ({ type: 'SELECT_EVENT', id, date })),
    highlightEvent: mock.fn((id, date) => ({ type: 'HIGHLIGHT_EVENT', id, date })),
    unHighlightEvent: mock.fn(() => ({ type: 'UNHIGHLIGHT_EVENT' })),
  },
});
mock.module('../../modules/natural-events/util', {
  cache: true,
  exports: {
    getDefaultEventDate: mock.fn(() => '2023-01-01'),
  },
});
mock.module('../../modules/natural-events/selectors', {
  cache: true,
  exports: {
    getFilteredEvents: mock.fn((state) => state.filteredEvents || []),
  },
});
mock.module('../../modules/map/constants', {
  cache: true,
  exports: {
    CRS: {
      GEOGRAPHIC: 'EPSG:4326',
      ARCTIC: 'EPSG:3413',
      ANTARCTIC: 'EPSG:3031',
    },
  },
});
mock.module('react-dom/client', {
  cache: true,
  exports: {
    default: (() => {
      const actual = require('react-dom/client');
      return {
        ...actual,
        createRoot: mock.fn((container) => {
          // Use the real createRoot for @testing-library/react containers,
          // mock it for EventIcon pin overlays created via document.createElement
          if (container?.parentNode) {
            return actual.createRoot(container);
          }
          return { render: mock.fn(), unmount: mock.fn() };
        }),
      };
    })(),
  },
});

const googleTagManager = require('googleTagManager');
const { getDefaultEventDate } = require('../../modules/natural-events/util');
const olExtent = require('ol/extent');
const olProj = require('ol/proj');
const { default: EventMarkers } = require('./event-markers');

const mockStoreCreator = configureMockStore([]);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const buildMap = () => ({
  addOverlay: mock.fn(),
  removeOverlay: mock.fn(),
  addLayer: mock.fn(),
  removeLayer: mock.fn(),
  getView: mock.fn(() => ({ changed: mock.fn() })),
  renderSync: mock.fn(),
});

const buildMapUi = (supportsPassive = false) => ({ supportsPassive });

const geographicProj = () => ({ selected: { id: 'geographic', crs: 'EPSG:4326' } });

const polarProj = () => ({ selected: { id: 'arctic', crs: 'EPSG:3413' } });

const buildPointEvent = (overrides = {}) => ({
  id: 'event-1',
  title: 'Test Wildfire',
  categories: [{ id: 'wildfires', title: 'Wildfires' }],
  geometry: [{ type: 'Point', date: '2023-01-01T00:00:00Z', coordinates: [10, 20] }],
  ...overrides,
});

const buildPolygonEvent = (overrides = {}) => ({
  id: 'event-2',
  title: 'Test Flood',
  categories: [{ id: 'floods', title: 'Floods' }],
  geometry: [
    {
      type: 'Polygon',
      date: '2023-01-01T00:00:00Z',
      coordinates: [[[0, 0], [0, 10], [10, 10], [10, 0], [0, 0]]],
    },
  ],
  ...overrides,
});

const buildStoreState = (overrides = {}) => {
  const map = overrides.map || buildMap();
  const mapUi = overrides.mapUi || buildMapUi();
  return {
    map: { ui: { selected: map, ...mapUi } },
    proj: overrides.proj || geographicProj(),
    events: {
      selected: overrides.selectedEvent || null,
      isAnimatingToEvent: overrides.isAnimatingToEvent || false,
    },
    screenSize: { isMobileDevice: overrides.isMobile || false },
    filteredEvents: overrides.eventsData || [],
    requestedEvents: { isLoading: overrides.eventsDataIsLoading || false },
    date: { selected: overrides.selectedDate || '2023-01-01' },
    sidebar: { activeTab: 'events' },
  };
};

const renderComponent = (storeOverrides = {}) => {
  const state = buildStoreState(storeOverrides);
  const store = mockStoreCreator(state);
  let result;
  act(() => {
    result = render(
      <Provider store={store}>
        <EventMarkers />
      </Provider>,
    );
  });
  return { ...result, store, state };
};

const rerenderWithNewStore = (rerender, storeOverrides = {}) => {
  const state = buildStoreState(storeOverrides);
  const store = mockStoreCreator(state);
  act(() => {
    rerender(
      <Provider store={store}>
        <EventMarkers />
      </Provider>,
    );
  });
  return { store, state };
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('EventMarkers', () => {
  beforeEach(() => {
    clearAllMocks();
    getDefaultEventDate.mock.mockImplementation(() => '2023-01-01');
  });

  afterEach(() => {
    cleanup();
  });

  // -------------------------------------------------------------------------
  // Mount behavior (replaces componentDidMount)
  // -------------------------------------------------------------------------
  describe('mount behavior', () => {
    it('calls draw when eventsDataIsLoading is false', () => {
      const map = buildMap();
      renderComponent({
        map,
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'other-event' },
      });
      assert.equal(map.addOverlay.mock.callCount(), 1);
    });

    it('does NOT call draw when eventsDataIsLoading is true', () => {
      const map = buildMap();
      renderComponent({
        map,
        eventsData: [buildPointEvent()],
        eventsDataIsLoading: true,
        selectedEvent: { id: 'other-event' },
      });
      assert.equal(map.addOverlay.mock.callCount(), 0);
    });
  });

  // -------------------------------------------------------------------------
  // Update behavior (replaces componentDidUpdate)
  // -------------------------------------------------------------------------
  describe('update behavior', () => {
    it('redraws when loading transitions from true → false', () => {
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [buildPointEvent()],
        eventsDataIsLoading: true,
        selectedEvent: { id: 'other-event' },
      });
      assert.equal(map.addOverlay.mock.callCount(), 0);

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [buildPointEvent()],
        eventsDataIsLoading: false,
        selectedEvent: { id: 'other-event' },
      });
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });

    it('redraws when the projection changes', () => {
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [buildPointEvent()],
        proj: geographicProj(),
        selectedEvent: { id: 'other-event' },
      });
      map.addOverlay.mock.resetCalls();
      map.removeOverlay.mock.resetCalls();

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [buildPointEvent()],
        proj: polarProj(),
        selectedEvent: { id: 'other-event' },
      });
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });

    it('redraws when animation finishes (true → false)', () => {
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [buildPointEvent()],
        isAnimatingToEvent: true,
        selectedEvent: { id: 'other-event' },
      });

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [buildPointEvent()],
        isAnimatingToEvent: false,
        selectedEvent: { id: 'other-event' },
      });
      // Should have drawn at least once after animation finished
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });

    it('redraws when selectedEvent changes', () => {
      const map = buildMap();
      const { rerender } = renderComponent({
        map,
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'event-old' },
      });
      map.addOverlay.mock.resetCalls();

      rerenderWithNewStore(rerender, {
        map,
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'event-new' },
      });
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });

    it('does NOT redraw when nothing relevant changes', () => {
      const map = buildMap();
      const sharedProj = geographicProj();
      const sharedSelected = { id: 'event-1' };
      const { rerender } = renderComponent({
        map,
        eventsData: [buildPointEvent()],
        proj: sharedProj,
        selectedEvent: sharedSelected,
      });
      map.addOverlay.mock.resetCalls();

      // Re-render with same references
      rerenderWithNewStore(rerender, {
        map,
        eventsData: [buildPointEvent()],
        proj: sharedProj,
        selectedEvent: sharedSelected,
      });
      assert.equal(map.addOverlay.mock.callCount(), 0);
    });
  });

  // -------------------------------------------------------------------------
  // Unmount behavior (replaces componentWillUnmount)
  // -------------------------------------------------------------------------
  describe('unmount behavior', () => {
    it('calls remove when the component unmounts', () => {
      const map = buildMap();
      const { unmount } = renderComponent({
        map,
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'other-event' },
      });
      assert.ok(map.addOverlay.mock.callCount() > 0);
      unmount();
      assert.ok(map.removeOverlay.mock.callCount() > 0);
    });
  });

  // -------------------------------------------------------------------------
  // render
  // -------------------------------------------------------------------------
  describe('render', () => {
    it('returns null', () => {
      const { container } = renderComponent();
      assert.equal(container.innerHTML, '');
    });
  });

  // -------------------------------------------------------------------------
  // draw() – guard clauses
  // -------------------------------------------------------------------------
  describe('draw() – guard clauses', () => {
    it('does not add overlays when eventsData is null', () => {
      const map = buildMap();
      renderComponent({ map, eventsData: null });
      assert.equal(map.addOverlay.mock.callCount(), 0);
    });

    it('does not add overlays when eventsData is an empty array', () => {
      const map = buildMap();
      renderComponent({ map, eventsData: [] });
      assert.equal(map.addOverlay.mock.callCount(), 0);
    });
  });

  // -------------------------------------------------------------------------
  // draw() – geographic projection, Point geometry
  // -------------------------------------------------------------------------
  describe('draw() – geographic projection, Point geometry', () => {
    it('adds a pin overlay to the map', () => {
      const map = buildMap();
      renderComponent({
        map,
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'other-event' },
      });
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });

    it('sets the correct pin position from Point coordinates', () => {
      const map = buildMap();
      renderComponent({
        map,
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'other-event' },
      });
      const overlay = map.addOverlay.mock.calls[0].arguments[0];
      assertCalledWith(overlay.setPosition, [10, 20]);
    });

    it('falls back to a default category when the category id is not in the icons list', () => {
      const map = buildMap();
      assert.doesNotThrow(() => renderComponent({
        map,
        eventsData: [buildPointEvent({ categories: [{ id: 'unknown', title: 'Unknown' }] })],
        selectedEvent: { id: 'other-event' },
      }));
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });

    it('uses selectedEvent.date for geometry lookup when the event is selected', () => {
      const map = buildMap();
      renderComponent({
        map,
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'event-1', date: '2023-02-15' },
      });
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });

    it('calls map.getView().changed() and map.renderSync() after drawing', () => {
      const mockChanged = mock.fn();
      const map = {
        ...buildMap(),
        getView: mock.fn(() => ({ changed: mockChanged })),
      };
      renderComponent({
        map,
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'other-event' },
      });
      assert.ok(mockChanged.mock.callCount() > 0);
      assert.ok(map.renderSync.mock.callCount() > 0);
    });

    it('hides tooltips when isMobile is true', () => {
      const map = buildMap();
      assert.doesNotThrow(() => renderComponent({
        map,
        isMobile: true,
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'other-event' },
      }));
    });

    it('hides tooltips when isAnimatingToEvent is true', () => {
      const map = buildMap();
      assert.doesNotThrow(() => renderComponent({
        map,
        isAnimatingToEvent: true,
        eventsData: [buildPointEvent()],
        eventsDataIsLoading: false,
        selectedEvent: { id: 'other-event' },
      }));
    });
  });

  // -------------------------------------------------------------------------
  // draw() – geographic projection, Polygon geometry
  // -------------------------------------------------------------------------
  describe('draw() – geographic projection, Polygon geometry', () => {
    it('computes the bounding-box centre for a Polygon event', () => {
      const map = buildMap();
      renderComponent({
        map,
        eventsData: [buildPolygonEvent()],
        selectedEvent: { id: 'other-event' },
      });
      assert.ok(olExtent.boundingExtent.mock.callCount() > 0);
      assert.ok(olExtent.getCenter.mock.callCount() > 0);
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });

    it('adds a bounding-box layer when the Polygon event IS selected', () => {
      const map = buildMap();
      renderComponent({
        map,
        eventsData: [buildPolygonEvent()],
        selectedEvent: { id: 'event-2' },
      });
      assert.ok(map.addLayer.mock.callCount() > 0);
    });

    it('does NOT add a bounding-box layer when the Polygon event is NOT selected', () => {
      const map = buildMap();
      renderComponent({
        map,
        eventsData: [buildPolygonEvent()],
        selectedEvent: { id: 'other-event' },
      });
      assert.equal(map.addLayer.mock.callCount(), 0);
    });
  });

  // -------------------------------------------------------------------------
  // draw() – polar projection
  // -------------------------------------------------------------------------
  describe('draw() – polar projection', () => {
    it('transforms Point coordinates for a polar projection', () => {
      const map = buildMap();
      renderComponent({
        map,
        proj: polarProj(),
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'other-event' },
      });
      assert.ok(olProj.transform.mock.callCount() > 0);
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });

    it('handles a Polygon in polar projection and adds bounding-box when selected', () => {
      const map = buildMap();
      renderComponent({
        map,
        proj: polarProj(),
        eventsData: [buildPolygonEvent()],
        selectedEvent: { id: 'event-2' },
      });
      assert.ok(map.addLayer.mock.callCount() > 0);
      assert.ok(olExtent.getCenter.mock.callCount() > 0);
    });

    it('handles a Polygon in polar projection WITHOUT bounding-box when not selected', () => {
      const map = buildMap();
      renderComponent({
        map,
        proj: polarProj(),
        eventsData: [buildPolygonEvent()],
        selectedEvent: { id: 'other-event' },
      });
      assert.equal(map.addLayer.mock.callCount(), 0);
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });
  });

  // -------------------------------------------------------------------------
  // draw() – geometry edge cases
  // -------------------------------------------------------------------------
  describe('draw() – geometry edge cases', () => {
    it('skips adding an overlay when the event has no geometry entries', () => {
      const map = buildMap();
      renderComponent({
        map,
        eventsData: [buildPointEvent({ geometry: [] })],
        selectedEvent: { id: 'other-event' },
      });
      assert.equal(map.addOverlay.mock.callCount(), 0);
    });

    it('falls back to geometry[0] when no geometry matches the resolved date', () => {
      const map = buildMap();
      renderComponent({
        map,
        eventsData: [buildPointEvent({
          geometry: [{ type: 'Point', date: '2022-06-15T00:00:00Z', coordinates: [5, 15] }],
        })],
        selectedEvent: { id: 'other-event' },
      });
      assert.ok(map.addOverlay.mock.callCount() > 0);
    });

    it('creates a marker overlay for each event in eventsData', () => {
      const map = buildMap();
      renderComponent({
        map,
        eventsData: [
          buildPointEvent({ id: 'event-1' }),
          buildPointEvent({ id: 'event-2', categories: [{ id: 'volcanoes', title: 'Volcanoes' }] }),
          buildPolygonEvent({ id: 'event-3' }),
        ],
        selectedEvent: { id: 'event-1' },
      });
      assert.equal(map.addOverlay.mock.callCount(), 3);
    });
  });

  // -------------------------------------------------------------------------
  // remove()
  // -------------------------------------------------------------------------
  describe('remove()', () => {
    it('is a no-op when the markers array is empty', () => {
      const map = buildMap();
      const { unmount } = renderComponent({ map });
      unmount();
      assert.equal(map.removeOverlay.mock.callCount(), 0);
      assert.equal(map.removeLayer.mock.callCount(), 0);
    });

    it('calls setMap(null) and removeOverlay for a marker pin on unmount', () => {
      const map = buildMap();
      const { unmount } = renderComponent({
        map,
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'other-event' },
      });
      assert.ok(map.addOverlay.mock.callCount() > 0);
      const pin = map.addOverlay.mock.calls[0].arguments[0];
      unmount();
      assertCalledWith(pin.setMap, null);
      assertCalledWith(map.removeOverlay, pin);
    });

    it('calls setMap(null) and removeLayer for a marker boundingBox on unmount', () => {
      const map = buildMap();
      const { unmount } = renderComponent({
        map,
        eventsData: [buildPolygonEvent()],
        selectedEvent: { id: 'event-2' },
      });
      assert.ok(map.addLayer.mock.callCount() > 0);
      const boundingBox = map.addLayer.mock.calls[0].arguments[0];
      unmount();
      assertCalledWith(boundingBox.setMap, null);
      assertCalledWith(map.removeLayer, boundingBox);
    });

    it('removes tooltip DOM elements with class event-icon-tooltip', () => {
      const map = buildMap();
      const tooltip = document.createElement('div');
      tooltip.className = 'event-icon-tooltip';
      document.body.appendChild(tooltip);
      const tooltipRemoveSpy = mock.method(tooltip, 'remove');

      const { unmount } = renderComponent({
        map,
        eventsData: [buildPointEvent()],
        selectedEvent: { id: 'other-event' },
      });
      unmount();

      assert.ok(tooltipRemoveSpy.mock.callCount() > 0);
      tooltip.parentNode?.removeChild(tooltip);
    });
  });

  // -------------------------------------------------------------------------
  // addInteractions()
  // -------------------------------------------------------------------------
  describe('addInteractions()', () => {
    const setup = (overrides = {}) => {
      const map = buildMap();
      const { store } = renderComponent({
        map,
        eventsData: [buildPointEvent()],
        selectedEvent: overrides.isSelected ? { id: 'event-1' } : { id: 'other-event' },
        mapUi: buildMapUi(overrides.supportsPassive || false),
      });
      const overlay = map.addOverlay.mock.calls[0].arguments?.[0];
      const pinEl = overlay?.element;
      return { pinEl, store };
    };

    afterEach(() => {
      document.body.innerHTML = '';
    });

    it('dispatches highlightEvent on mouseenter', () => {
      const { pinEl, store } = setup();
      pinEl.dispatchEvent(new MouseEvent('mouseenter'));
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'HIGHLIGHT_EVENT' }));
    });

    it('dispatches unHighlightEvent on mouseleave', () => {
      const { pinEl, store } = setup();
      pinEl.dispatchEvent(new MouseEvent('mouseleave'));
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'UNHIGHLIGHT_EVENT' }));
    });

    it('dispatches selectEvent on click when not selected and not dragged', () => {
      const { pinEl, store } = setup();
      pinEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      pinEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'SELECT_EVENT' }));
    });

    it('does NOT dispatch selectEvent when the event is already selected', () => {
      const { pinEl, store } = setup({ isSelected: true });
      pinEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      pinEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const actions = store.getActions();
      assertNotContainsEqual(actions, match.objectContaining({ type: 'SELECT_EVENT' }));
    });

    it('does NOT dispatch selectEvent after more than 2 mousemove events (drag)', () => {
      const { pinEl, store } = setup();
      pinEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      pinEl.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      pinEl.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      pinEl.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      pinEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const actions = store.getActions();
      assertNotContainsEqual(actions, match.objectContaining({ type: 'SELECT_EVENT' }));
    });

    it('pushes a Google Tag Manager event on successful selection', () => {
      const { pinEl } = setup();
      pinEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      pinEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      assertCalledWith(googleTagManager.pushEvent, match.objectContaining({ event: 'natural_event_selected' }));
    });

    it('resets willSelect and moveCount on a new mousedown after a drag', () => {
      const { pinEl, store } = setup();
      pinEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      pinEl.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      pinEl.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      pinEl.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      // A fresh mousedown resets willSelect and moveCount
      pinEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      pinEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'SELECT_EVENT' }));
    });

    it('fires selectEvent on touchend when not selected and not dragged', () => {
      const { pinEl, store } = setup();
      pinEl.dispatchEvent(new TouchEvent('touchstart', { bubbles: true }));
      pinEl.dispatchEvent(new TouchEvent('touchend', { bubbles: true }));
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'SELECT_EVENT' }));
    });

    it('uses { passive: true } listener option when supportsPassive is true', () => {
      const spy = mock.method(HTMLElement.prototype, 'addEventListener');
      setup({ supportsPassive: true });
      const passiveCalls = spy.mock.calls.map((call) => call.arguments).filter(
        ([, , opts]) => opts?.passive === true,
      );
      assert.ok(passiveCalls.length > 0);
      spy.mock.restore();
    });

    it('uses false as the listener option when supportsPassive is false', () => {
      const spy = mock.method(HTMLElement.prototype, 'addEventListener');
      setup({ supportsPassive: false });
      const falseCalls = spy.mock.calls.map((call) => call.arguments).filter(
        ([, , opts]) => opts === false,
      );
      assert.ok(falseCalls.length > 0);
      spy.mock.restore();
    });
  });
});
