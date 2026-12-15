/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, match } from '#test/assert';
import { clearAllMocks, esModule, returns, useFakeTimers } from '#test/mock';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
mock.module('../../../util/util', {
  cache: true,
  exports: esModule({
    default: {
      events: {
        trigger: mock.fn(),
        on: mock.fn(),
        off: mock.fn(),
      },
    },
  }),
});
mock.module('../../../map/util', {
  cache: true,
  exports: {
    saveRotation: mock.fn(),
  },
});
mock.module('../../../map/granule/util', {
  cache: true,
  exports: {
    granuleFootprint: mock.fn(() => ({ mockFootprint: true })),
  },
});
mock.module('../../../modules/map/actions', {
  cache: true,
  exports: {
    refreshRotation: mock.fn((r) => ({ type: 'REFRESH_ROTATION', rotation: r })),
    updateRenderedState: mock.fn(() => ({ type: 'UPDATE_RENDERED_STATE' })),
    updateMapUI: mock.fn((ui, r) => ({ type: 'UPDATE_MAP_UI', ui, rotation: r })),
  },
});
mock.module('../../../modules/loading/actions', {
  cache: true,
  exports: {
    startLoading: mock.fn((key) => ({ type: 'START_LOADING', key })),
    stopLoading: mock.fn((key) => ({ type: 'STOP_LOADING', key })),
    MAP_LOADING: 'MAP_LOADING',
  },
});
mock.module('ol/interaction/DoubleClickZoom', {
  cache: true,
  exports: { default: mock.fn(() => ({ setActive: mock.fn() })) },
});
// Keep the rest of these modules: other ol modules import from them.
mock.module('ol/proj', { cache: true, exports: { ...require('ol/proj'), get: mock.fn((crs) => crs) } });
mock.module('ol/events/condition', {
  cache: true,
  exports: { ...require('ol/events/condition'), altKeyOnly: mock.fn() },
});

// ─── OlMap / OlView mock setup ────────────────────────────────────────────────

// Stand-ins for Jest's automocks of these classes.
for (const olClass of [
  'ol/Map',
  'ol/View',
  'ol/Kinetic',
  'ol/control/ScaleLine',
  'ol/interaction/PinchRotate',
  'ol/interaction/DragRotate',
  'ol/interaction/PinchZoom',
  'ol/interaction/DragPan',
  'ol/interaction/MouseWheelZoom',
  'ol/interaction/DragZoom',
]) {
  mock.module(olClass, { cache: true, exports: { default: mock.fn(function MockOlClass() {}) } });
}
const OlMap = require('ol/Map');
const OlView = require('ol/View');

const { default: ConnectedCreateMap } = require('./createMap');
const { saveRotation } = require('../../../map/util');
const { granuleFootprint } = require('../../../map/granule/util');
const {
  MAP_DISABLE_CLICK_ZOOM,
  MAP_ENABLE_CLICK_ZOOM,
  MAP_DRAG,
  MAP_MOVE_START,
  MAP_ZOOMING,
} = require('../../../util/constants');
const { MAP_LOADING } = require('../../../modules/loading/actions');
// Re-import util AFTER the mock so we can reference the mock's functions directly
const { default: util } = require('../../../util/util');

// ─── Mock Dependencies ────────────────────────────────────────────────────────

const eventHandlers = {};

function buildMockView() {
  const viewListeners = {};
  const allViewListeners = {};

  return {
    on: mock.fn((event, cb) => {
      // Store the latest handler (used by most tests)
      viewListeners[event] = cb;
      // Also accumulate all handlers (used for change:resolution which is registered twice)
      if (!allViewListeners[event]) allViewListeners[event] = [];
      allViewListeners[event].push(cb);
    }),
    getRotation: mock.fn(() => 0),
    changed: mock.fn(),
    listeners: viewListeners,
    allListeners: allViewListeners,
  };
}

function buildMockMap(mockView) {
  const mapListeners = {};
  return {
    on: mock.fn((event, cb) => { mapListeners[event] = cb; }),
    un: mock.fn(),
    getView: mock.fn(() => mockView),
    addInteraction: mock.fn(),
    wv: {},
    proj: null,
    listeners: mapListeners,
  };
}

// ─── Shared Fixtures ──────────────────────────────────────────────────────────

const mockGeographicProj = {
  id: 'geographic',
  crs: 'EPSG:4326',
  resolutions: [0.5625],
  startCenter: [0, 0],
  startZoom: 2,
  numZoomLevels: 8,
  maxExtent: [-180, -90, 180, 90],
};

const mockPolarProj = {
  id: 'arctic',
  crs: 'EPSG:3413',
  resolutions: [8192],
  startCenter: [0, 0],
  startZoom: 1,
  numZoomLevels: 6,
  maxExtent: [-4194304, -4194304, 4194304, 4194304],
};

const mockWebmercProj = {
  id: 'webmerc',
  crs: 'EPSG:3857',
  resolutions: [156543],
  startCenter: [0, 0],
  startZoom: 2,
  numZoomLevels: 10,
  maxExtent: [-20037508, -20037508, 20037508, 20037508],
};

function buildDefaultProps(projections = { geographic: mockGeographicProj }) {
  const mockView = buildMockView();
  const mockMap = buildMockMap(mockView);

  OlMap.mock.mockImplementation(() => mockMap);
  OlView.mock.mockImplementation(() => mockView);

  const mockSelectedMap = { getView: mock.fn(() => mockView) };

  const ui = {
    proj: {},
    selected: mockSelectedMap,
    mapIsbeingDragged: false,
    mapIsbeingZoomed: false,
  };

  return {
    mockMap,
    mockView,
    props: {
      config: {
        initialIsMobile: false,
        projections,
      },
      isMapSet: false,
      preloadForCompareMode: mock.fn(),
      setGranuleFootprints: mock.fn(),
      setMap: mock.fn(),
      setUI: mock.fn(),
      // These are overridden by mapDispatchToProps in the connected component,
      // so they will never be called directly — kept here only to satisfy propTypes
      startLoading: mock.fn(),
      stopLoading: mock.fn(),
      updateMapUI: mock.fn(),
      updateRenderedState: mock.fn(),
      updateRotation: mock.fn(),
      ui,
      updateExtent: mock.fn(),
    },
  };
}

const mockStore = configureMockStore();

function renderComponent(props) {
  const store = mockStore({});
  render(
    <Provider store={store}>
      <ConnectedCreateMap {...props} />
    </Provider>,
  );
  return { store };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('CreateMap', () => {
  beforeEach(() => {
    clearAllMocks();

    // Restore the events mock fns so the per-test `util.events.on` spy works
    util.events.trigger = mock.fn();
    util.events.on = mock.fn((event, cb) => {
      eventHandlers[event] = cb;
    });

    document.body.innerHTML = `
      <div id="wv-map">
        <div class="wv-map-scale-metric"></div>
        <div class="wv-map-scale-imperial"></div>
      </div>
    `;
  });

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders null (no DOM output)', () => {
      const { props } = buildDefaultProps();
      const { container } = render(
        <Provider store={mockStore({})}>
          <ConnectedCreateMap {...props} />
        </Provider>,
      );
      assert.equal(container.firstChild, null);
    });
  });

  // ── useEffect / isMapSet guard ─────────────────────────────────────────────

  describe('useEffect / isMapSet guard', () => {
    it('calls setMap(true) on mount when isMapSet is false', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      assertCalledWith(props.setMap, true);
    });

    it('does NOT call setMap when isMapSet is true', () => {
      const { props } = buildDefaultProps();
      props.isMapSet = true;
      renderComponent(props);
      assert.equal(props.setMap.mock.callCount(), 0);
    });

    it('calls setUI with the updated uiCopy after map creation', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      assertCalledWith(props.setUI, props.ui);
    });

    it('calls setGranuleFootprints after iterating over projections', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      assert.equal(props.setGranuleFootprints.mock.callCount(), 1);
      assertCalledWith(
        props.setGranuleFootprints,
        match.objectContaining({ [mockGeographicProj.crs]: match.anything() }),
      );
    });

    it('creates a map for each projection in config', () => {
      const { props } = buildDefaultProps({
        geographic: mockGeographicProj,
        arctic: mockPolarProj,
      });
      renderComponent(props);
      assert.equal(OlMap.mock.callCount(), 2);
    });

    it('stores each created map on ui.proj keyed by projection id', () => {
      const { props, mockMap } = buildDefaultProps();
      renderComponent(props);
      assert.equal(props.ui.proj[mockGeographicProj.id], mockMap);
    });
  });

  // ── mapCreation: DOM element setup ────────────────────────────────────────

  describe('mapCreation: DOM element setup', () => {
    it('creates a map div with the correct id', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      assert.notEqual(document.getElementById(`wv-map-${mockGeographicProj.id}`), null);
    });

    it('sets the data-proj attribute on the map element', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      const el = document.getElementById(`wv-map-${mockGeographicProj.id}`);
      assert.equal(el.getAttribute('data-proj'), mockGeographicProj.id);
    });

    it('adds the wv-map class to the map element', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      const el = document.getElementById(`wv-map-${mockGeographicProj.id}`);
      assert.equal(el.classList.contains('wv-map'), true);
    });

    it('sets display:none on the map element initially', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      const el = document.getElementById(`wv-map-${mockGeographicProj.id}`);
      assert.equal(el.style.display, 'none');
    });
  });

  // ── mapCreation: OlMap configuration ─────────────────────────────────────

  describe('mapCreation: OlMap configuration', () => {
    it('uses a fixed geographic extent [-250, -90, 250, 90] for the geographic projection', () => {
      const { props } = buildDefaultProps({ geographic: mockGeographicProj });
      renderComponent(props);
      const viewConfig = OlView.mock.calls[0].arguments[0];
      assert.deepEqual(viewConfig.extent, [-250, -90, 250, 90]);
    });

    it('uses proj.maxExtent for non-geographic projections', () => {
      const { props } = buildDefaultProps({ arctic: mockPolarProj });
      renderComponent(props);
      const viewConfig = OlView.mock.calls[0].arguments[0];
      assert.deepEqual(viewConfig.extent, mockPolarProj.maxExtent);
    });

    it('uses proj.maxExtent for the webmerc projection', () => {
      const { props } = buildDefaultProps({ webmerc: mockWebmercProj });
      renderComponent(props);
      const viewConfig = OlView.mock.calls[0].arguments[0];
      assert.deepEqual(viewConfig.extent, mockWebmercProj.maxExtent);
    });

    it('sets loadTilesWhileAnimating and loadTilesWhileInteracting to true', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      const mapConfig = OlMap.mock.calls[0].arguments[0];
      assert.equal(mapConfig.loadTilesWhileAnimating, true);
      assert.equal(mapConfig.loadTilesWhileInteracting, true);
    });

    it('sets maxTilesLoading to Number.MAX_SAFE_INTEGER', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      const mapConfig = OlMap.mock.calls[0].arguments[0];
      assert.equal(mapConfig.maxTilesLoading, Number.MAX_SAFE_INTEGER);
    });

    it('sets map.wv with scaleMetric and scaleImperial', () => {
      const { props, mockMap } = buildDefaultProps();
      renderComponent(props);
      assert.ok('scaleMetric' in mockMap.wv);
      assert.ok('scaleImperial' in mockMap.wv);
    });

    it('sets map.proj to the projection id', () => {
      const { props, mockMap } = buildDefaultProps();
      renderComponent(props);
      assert.equal(mockMap.proj, mockGeographicProj.id);
    });
  });

  // ── mapCreation: rotation interactions ───────────────────────────────────

  describe('mapCreation: rotation interactions', () => {
    it('does NOT add rotation interactions for the geographic projection', () => {
      const { props, mockMap } = buildDefaultProps({ geographic: mockGeographicProj });
      renderComponent(props);
      assert.equal(mockMap.addInteraction.mock.callCount(), 0);
    });

    it('does NOT add rotation interactions for the webmerc projection', () => {
      const { props, mockMap } = buildDefaultProps({ webmerc: mockWebmercProj });
      renderComponent(props);
      assert.equal(mockMap.addInteraction.mock.callCount(), 0);
    });

    it('adds DragRotate and PinchRotate interactions for polar projections', () => {
      const { props, mockMap } = buildDefaultProps({ arctic: mockPolarProj });
      renderComponent(props);
      assert.equal(mockMap.addInteraction.mock.callCount(), 2);
    });
  });

  // ── mapCreation: granuleFootprint ─────────────────────────────────────────

  describe('mapCreation: granuleFootprint', () => {
    it('calls granuleFootprint with the map and initialIsMobile', () => {
      const { props, mockMap } = buildDefaultProps();
      renderComponent(props);
      assertCalledWith(granuleFootprint, mockMap, false);
    });

    it('passes initialIsMobile: true when config sets it', () => {
      const { props, mockMap } = buildDefaultProps();
      props.config.initialIsMobile = true;
      renderComponent(props);
      assertCalledWith(granuleFootprint, mockMap, true);
    });

    it('stores the granuleFootprint result keyed by proj.crs', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      assertCalledWith(props.setGranuleFootprints, match.objectContaining({
        [mockGeographicProj.crs]: { mockFootprint: true },
      }));
    });
  });

  // ── Map event listeners ───────────────────────────────────────────────────

  describe('Map event listeners', () => {
    it('sets mapIsbeingDragged to true and triggers MAP_DRAG on pointerdrag', () => {
      const { props, mockMap } = buildDefaultProps();
      renderComponent(props);
      mockMap.listeners.pointerdrag();
      assert.equal(props.ui.mapIsbeingDragged, true);
      assertCalledWith(util.events.trigger, MAP_DRAG);
    });

    it('sets mapIsbeingZoomed to true and triggers MAP_ZOOMING on resolution propertychange', () => {
      const { props, mockView } = buildDefaultProps();
      renderComponent(props);
      mockView.listeners.propertychange({ key: 'resolution' });
      assert.equal(props.ui.mapIsbeingZoomed, true);
      assertCalledWith(util.events.trigger, MAP_ZOOMING);
    });

    it('does nothing for non-resolution propertychange events', () => {
      const { props, mockView } = buildDefaultProps();
      renderComponent(props);
      mockView.listeners.propertychange({ key: 'center' });
      assert.equal(props.ui.mapIsbeingZoomed, false);
    });

    it('resets drag and zoom flags after moveend + timeout', () => {
      useFakeTimers();
      const { props, mockMap } = buildDefaultProps();
      renderComponent(props);
      props.ui.mapIsbeingDragged = true;
      props.ui.mapIsbeingZoomed = true;
      mockMap.listeners.moveend({});
      mock.timers.tick(200);
      assert.equal(props.ui.mapIsbeingDragged, false);
      assert.equal(props.ui.mapIsbeingZoomed, false);
      mock.timers.reset();
    });

    // startLoading/stopLoading are bound via mapDispatchToProps, so assert
    // via dispatched actions rather than prop spies
    it('dispatches startLoading(MAP_LOADING) on loadstart', () => {
      const { props, mockMap } = buildDefaultProps();
      const { store: renderedStore } = renderComponent(props);
      mockMap.listeners.loadstart();
      assertContainsEqual(renderedStore.getActions(), match.objectContaining({ type: 'START_LOADING', key: MAP_LOADING }));
    });

    it('dispatches stopLoading(MAP_LOADING) on loadend', () => {
      const { props, mockMap } = buildDefaultProps();
      const { store } = renderComponent(props);
      mockMap.listeners.loadend();
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'STOP_LOADING', key: MAP_LOADING }));
    });

    // change:resolution registers two listeners: MAP_MOVE_START trigger and
    // debouncedUpdateExtent. Use allListeners to capture and invoke both.
    it('triggers MAP_MOVE_START on view change:resolution', () => {
      const { props, mockView } = buildDefaultProps();
      renderComponent(props);
      mockView.allListeners['change:resolution'].forEach((cb) => cb());
      assertCalledWith(util.events.trigger, MAP_MOVE_START);
    });

    it('calls debouncedUpdateExtent on view change:center', () => {
      useFakeTimers();
      const { props, mockView } = buildDefaultProps();
      renderComponent(props);
      mockView.listeners['change:center']();
      mock.timers.tick(300);
      assert.ok(props.updateExtent.mock.callCount() > 0);
      mock.timers.reset();
    });

    it('calls debouncedUpdateExtent on view change:resolution', () => {
      useFakeTimers();
      const { props, mockView } = buildDefaultProps();
      renderComponent(props);
      mockView.allListeners['change:resolution'].forEach((cb) => cb());
      mock.timers.tick(300);
      assert.ok(props.updateExtent.mock.callCount() > 0);
      mock.timers.reset();
    });
  });

  // ── rendercomplete handler ────────────────────────────────────────────────

  describe('rendercomplete handler', () => {
    // updateRenderedState/updateMapUI are bound via mapDispatchToProps, so assert
    // via dispatched actions rather than prop spies
    it('dispatches UPDATE_RENDERED_STATE on rendercomplete', () => {
      const { props, mockMap } = buildDefaultProps();
      const { store } = renderComponent(props);
      mockMap.listeners.rendercomplete();
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'UPDATE_RENDERED_STATE' }));
    });

    it('dispatches UPDATE_MAP_UI with uiCopy and current rotation on rendercomplete', () => {
      const { props, mockMap, mockView } = buildDefaultProps();
      mockView.getRotation.mock.mockImplementation(() => 1.5);
      const { store } = renderComponent(props);
      mockMap.listeners.rendercomplete();
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'UPDATE_MAP_UI', rotation: 1.5 }));
    });

    it('schedules preloadForCompareMode via setTimeout on rendercomplete', () => {
      useFakeTimers();
      const { props, mockMap } = buildDefaultProps();
      renderComponent(props);
      mockMap.listeners.rendercomplete();
      mock.timers.tick(250);
      assert.equal(props.preloadForCompareMode.mock.callCount(), 1);
      mock.timers.reset();
    });

    it('unregisters the rendercomplete listener after it fires', () => {
      const { props, mockMap } = buildDefaultProps();
      renderComponent(props);
      mockMap.listeners.rendercomplete();
      assertCalledWith(mockMap.un, 'rendercomplete', match.any(Function));
    });
  });

  // ── onRotate / view change:rotation ──────────────────────────────────────

  describe('onRotate handler', () => {
    // updateRotation is bound via mapDispatchToProps as refreshRotation, so assert
    // via dispatched actions rather than prop spies
    it('dispatches REFRESH_ROTATION with the current rotation in radians', () => {
      useFakeTimers();
      const { props, mockView } = buildDefaultProps();
      mockView.getRotation.mock.mockImplementation(returns(Math.PI));
      const { store } = renderComponent(props);
      mockView.listeners['change:rotation']();
      mock.timers.tick(300);
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'REFRESH_ROTATION', rotation: Math.PI }));
      mock.timers.reset();
    });

    it('calls saveRotation with converted degrees and the view', () => {
      useFakeTimers();
      const { props, mockView } = buildDefaultProps();
      mockView.getRotation.mock.mockImplementation(returns(Math.PI));
      renderComponent(props);
      mockView.listeners['change:rotation']();
      mock.timers.tick(300);
      assertCalledWith(saveRotation, Math.PI * (Math.PI / 180), mockView);
      mock.timers.reset();
    });

    it('calls updateExtent after rotation', () => {
      useFakeTimers();
      const { props, mockView } = buildDefaultProps();
      renderComponent(props);
      mockView.listeners['change:rotation']();
      mock.timers.tick(300);
      assert.ok(props.updateExtent.mock.callCount() > 0);
      mock.timers.reset();
    });
  });

  // ── util.events listeners ─────────────────────────────────────────────────

  describe('util.events listeners', () => {
    it('registers a MAP_DISABLE_CLICK_ZOOM handler', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      assertCalledWith(util.events.on, MAP_DISABLE_CLICK_ZOOM, match.any(Function));
    });

    it('registers a MAP_ENABLE_CLICK_ZOOM handler', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      assertCalledWith(util.events.on, MAP_ENABLE_CLICK_ZOOM, match.any(Function));
    });
  });

  // ── window resize ─────────────────────────────────────────────────────────

  describe('window resize listener', () => {
    it('calls map.getView().changed() when window is resized', () => {
      const { props, mockView } = buildDefaultProps();
      renderComponent(props);
      window.dispatchEvent(new Event('resize'));
      assert.ok(mockView.changed.mock.callCount() > 0);
    });
  });

  // ── scale bar mousemove ───────────────────────────────────────────────────

  describe('Scale bar mousemove suppression', () => {
    it('stops mousemove propagation on the metric scale bar', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      const el = document.querySelector('.wv-map-scale-metric');
      const event = new MouseEvent('mousemove', { bubbles: true });
      const stopPropagation = mock.method(event, 'stopPropagation');
      el.dispatchEvent(event);
      assert.ok(stopPropagation.mock.callCount() > 0);
    });

    it('stops mousemove propagation on the imperial scale bar', () => {
      const { props } = buildDefaultProps();
      renderComponent(props);
      const el = document.querySelector('.wv-map-scale-imperial');
      const event = new MouseEvent('mousemove', { bubbles: true });
      const stopPropagation = mock.method(event, 'stopPropagation');
      el.dispatchEvent(event);
      assert.ok(stopPropagation.mock.callCount() > 0);
    });
  });
});
