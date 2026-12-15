/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, resolves, returns, useFakeTimers } from '#test/mock';
import { render, act } from '@testing-library/react';

mock.module('../../../util/util', { cache: true, exports: { fromQueryString: mock.fn() } });
mock.module('ol/layer/Group', { cache: true, exports: { default: mock.fn((opts) => opts) } });
mock.module('../../../modules/map/actions', {
  cache: true,
  exports: {
    fitToLeadingExtent: mock.fn(),
    updateMapUI: mock.fn(),
  },
});
mock.module('../../../modules/palettes/actions', {
  cache: true,
  exports: {
    requestPalette: mock.fn(),
  },
});
mock.module('../../../modules/layers/actions', {
  cache: true,
  exports: {
    addTEMPODateRanges: mock.fn(),
  },
});
/**
 * Replicate usePrevious so it works in the JSDOM/Jest environment without
 * real React batching concerns.
 */
mock.module('../../../util/customHooks', {
  cache: true,
  exports: {
    default: (val) => {
      const { useRef, useEffect } = require('react');
      const ref = useRef(val);
      const prev = ref.current;
      useEffect(() => {
        ref.current = val;
      });
      return prev;
    },
  },
});
mock.module('react-redux', {
  cache: true,
  exports: {
    default: {
      ...require('react-redux'),
      connect: () => (Component) => Component,
    },
  },
});

// Stand-ins for Jest's automocks of these modules.
mock.module('../../../modules/layers/selectors', {
  cache: true,
  exports: { getLayers: mock.fn(), getActiveLayers: mock.fn() },
});
mock.module('../../../modules/date/selectors', { cache: true, exports: { getSelectedDate: mock.fn() } });
mock.module('../../../modules/map/util', { cache: true, exports: { getLeadingExtent: mock.fn() } });
mock.module('../../../map/util', { cache: true, exports: { fly: mock.fn() } });
mock.module('../../util/util', { cache: true, exports: { loadLayersWithSlots: mock.fn() } });

const layerConstants = require('../../../modules/layers/constants');
const compareConstants = require('../../../modules/compare/constants');
const paletteConstants = require('../../../modules/palettes/constants');
const vectorStyleConstants = require('../../../modules/vector-styles/constants');
const { LOCATION_POP_ACTION } = require('../../../redux-location-state-customs');
const { EXIT_ANIMATION, STOP_ANIMATION } = require('../../../modules/animation/constants');
const { SET_SCREEN_INFO } = require('../../../modules/screen-size/constants');
const { getLayers, getActiveLayers } = require('../../../modules/layers/selectors');
const { getSelectedDate } = require('../../../modules/date/selectors');
const { getLeadingExtent } = require('../../../modules/map/util');
const { fly } = require('../../../map/util');
const { loadLayersWithSlots } = require('../../util/util');
const util = require('../../../util/util');

// Import the component AFTER all mocks are registered
const UpdateProjection = require('./updateProjection').default;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Flush all pending microtasks / resolved promises. */
const flushPromises = () => new Promise((resolve) => { Promise.resolve().then(resolve); });

/**
 * Build a minimal, fully-valid OpenLayers-like map object.
 * @param {string} targetId - unique DOM id returned by getTarget(), used by
 *   hideMap/showMap.  Give different maps different ids so the two calls
 *   don't stomp on each other.
 */
const makeMapObj = (targetId = 'map-target') => {
  const mockView = {
    fit: mock.fn(),
    setRotation: mock.fn(),
    getRotation: mock.fn(() => 0),
    calculateExtent: mock.fn(returns([0, 0, 10, 10])),
    getResolutionForExtent: mock.fn(() => 1),
    getZoomForResolution: mock.fn(() => 5),
  };
  return {
    setLayers: mock.fn(),
    getLayers: mock.fn(returns({ getArray: mock.fn(returns([])) })),
    getView: mock.fn(returns(mockView)),
    getTarget: mock.fn(returns(targetId)),
    getSize: mock.fn(returns([800, 600])),
    updateSize: mock.fn(),
    setCenter: mock.fn(),
    addControl: mock.fn(),
    removeControl: mock.fn(),
    center: null,
    wv: { scaleImperial: {}, scaleMetric: {} },
  };
};

const buildProps = (overrides = {}) => {
  const geographicMap = makeMapObj('map-geographic');
  const arcticMap = makeMapObj('map-arctic');
  const webmercMap = makeMapObj('map-webmerc');

  const ui = {
    selected: geographicMap,
    proj: {
      geographic: geographicMap,
      arctic: arcticMap,
      webmerc: webmercMap,
    },
    createLayer: mock.fn(resolves({ wv: {} })),
    cache: { clear: mock.fn() },
    processingPromise: null,
  };

  return {
    action: { type: 'UNKNOWN_ACTION' },
    activeLayers: [],
    compare: {
      active: false,
      activeString: 'active',
      isCompareA: true,
      mode: 'swipe',
    },
    compareMode: 'swipe',
    compareMapUi: {
      active: false,
      destroy: mock.fn(),
      create: mock.fn(),
      update: mock.fn(),
    },
    config: {
      features: { compare: true },
      pageLoadTime: new Date(),
    },
    dateCompareState: {},
    fitToLeadingExtent: mock.fn(),
    getGranuleOptions: mock.fn(returns({})),
    layerCreationQueue: {},
    isKioskModeActive: false,
    isMobile: false,
    layerState: {},
    map: {},
    models: { map: {} },
    preloadForCompareMode: mock.fn(),
    // Both shapes used by the component:
    //   updateProjection()  → proj.id
    //   start branch        → proj.selected.id
    proj: { id: 'geographic', selected: { id: 'geographic' } },
    projectionTrigger: 0,
    updateExtent: mock.fn(),
    updateLayerVisibilities: mock.fn(),
    updateMapUI: mock.fn(),
    ui,
    renderedPalettes: {},
    requestPalette: mock.fn(),
    addTEMPODateRanges: mock.fn(),
    ...overrides,
  };
};

const renderComponent = (props) => render(<UpdateProjection {...props} />);

// ---------------------------------------------------------------------------
// Test suites
// ---------------------------------------------------------------------------

describe('UpdateProjection', () => {
  beforeEach(() => {
    clearAllMocks();
    getLayers.mock.mockImplementation(returns([]));
    getActiveLayers.mock.mockImplementation(returns([]));
    getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));
    getLeadingExtent.mock.mockImplementation(() => null);
    fly.mock.mockImplementation(() => undefined);
    loadLayersWithSlots.mock.mockImplementation(resolves(undefined));
    util.fromQueryString.mock.mockImplementation(returns({}));
  });

  // ── Rendering ─────────────────────────────────────────────────────────────

  describe('renders null', () => {
    it('returns null — component mounts without visible DOM output', () => {
      const { container } = renderComponent(buildProps());
      assert.equal(container.firstChild, null);
    });
  });

  // ── actionSwitch — unknown / default ──────────────────────────────────────

  describe('actionSwitch — default / unknown action', () => {
    it('does not call any side-effect functions for an unknown action', () => {
      const props = buildProps({ action: { type: 'UNKNOWN' } });
      renderComponent(props);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 0);
      assert.equal(props.preloadForCompareMode.mock.callCount(), 0);
    });
  });

  // ── actionSwitch — STOP_ANIMATION / EXIT_ANIMATION ────────────────────────

  describe('actionSwitch — STOP_ANIMATION / EXIT_ANIMATION', () => {
    it('does not call reloadLayers when there are no vector layers', async () => {
      const props = buildProps({
        action: { type: STOP_ANIMATION },
        activeLayers: [{ type: 'tile', id: 'tile-1' }],
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.equal(loadLayersWithSlots.mock.callCount(), 0);
    });

    it('calls reloadLayers when vector layers are present (STOP_ANIMATION)', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'vec-1' }]));
      const props = buildProps({
        action: { type: STOP_ANIMATION },
        activeLayers: [{ type: 'vector', id: 'vec-1' }],
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(loadLayersWithSlots.mock.callCount() > 0);
    });

    it('handles EXIT_ANIMATION the same as STOP_ANIMATION with vector layers', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'vec-1' }]));
      const props = buildProps({
        action: { type: EXIT_ANIMATION },
        activeLayers: [{ type: 'vector', id: 'vec-1' }],
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(loadLayersWithSlots.mock.callCount() > 0);
    });

    it('waits for an existing processingPromise before reloading', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'vec-1' }]));
      let resolveFn;
      const processingPromise = new Promise((resolve) => { resolveFn = resolve; });
      const props = buildProps({
        action: { type: STOP_ANIMATION },
        activeLayers: [{ type: 'vector', id: 'vec-1' }],
      });
      props.ui.processingPromise = processingPromise;
      renderComponent(props);
      assert.equal(loadLayersWithSlots.mock.callCount(), 0);
      resolveFn();
      await act(async () => { await flushPromises(); });
      assert.ok(loadLayersWithSlots.mock.callCount() > 0);
    });

    it('still reloads even when the existing processingPromise rejects', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'vec-1' }]));
      const props = buildProps({
        action: { type: STOP_ANIMATION },
        activeLayers: [{ type: 'vector', id: 'vec-1' }],
      });
      props.ui.processingPromise = Promise.reject(new Error('boom'));
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(loadLayersWithSlots.mock.callCount() > 0);
    });
  });

  // ── actionSwitch — LOCATION_POP_ACTION ────────────────────────────────────

  describe('actionSwitch — LOCATION_POP_ACTION', () => {
    beforeEach(() => { useFakeTimers(); });
    afterEach(() => { mock.timers.reset(); });

    it('calls updateExtent after the 200 ms timeout', async () => {
      util.fromQueryString.mock.mockImplementation(returns({}));
      const props = buildProps({
        action: { type: LOCATION_POP_ACTION, payload: { search: '' } },
        map: {},
      });
      renderComponent(props);
      mock.timers.tick(200);
      await act(async () => { await flushPromises(); });
      assert.ok(props.updateExtent.mock.callCount() > 0);
    });

    it('calls flyToNewExtent when state has v, no e, and an extent exists', async () => {
      util.fromQueryString.mock.mockImplementation(returns({ v: '0,0,10,10' }));
      const props = buildProps({
        action: { type: LOCATION_POP_ACTION, payload: { search: '' } },
        map: { extent: [0, 0, 10, 10] },
      });
      renderComponent(props);
      mock.timers.tick(200);
      await act(async () => { await flushPromises(); });
      assert.ok(fly.mock.callCount() > 0);
    });

    it('does NOT call flyToNewExtent when e is present in parsed state', async () => {
      util.fromQueryString.mock.mockImplementation(returns({ v: '0,0,10,10', e: 'event-id' }));
      const props = buildProps({
        action: { type: LOCATION_POP_ACTION, payload: { search: '' } },
        map: { extent: [0, 0, 10, 10] },
      });
      renderComponent(props);
      mock.timers.tick(200);
      await act(async () => { await flushPromises(); });
      assert.equal(fly.mock.callCount(), 0);
    });

    it('does NOT call flyToNewExtent when no extent is in map state', async () => {
      util.fromQueryString.mock.mockImplementation(returns({ v: '0,0,10,10' }));
      const props = buildProps({
        action: { type: LOCATION_POP_ACTION, payload: { search: '' } },
        map: {},
      });
      renderComponent(props);
      mock.timers.tick(200);
      await act(async () => { await flushPromises(); });
      assert.equal(fly.mock.callCount(), 0);
    });

    it('uses map.rotation as the rotate argument when set', async () => {
      util.fromQueryString.mock.mockImplementation(returns({ v: '0,0,10,10' }));
      const props = buildProps({
        action: { type: LOCATION_POP_ACTION, payload: { search: '' } },
        map: { extent: [0, 0, 10, 10], rotation: 1.5 },
      });
      renderComponent(props);
      mock.timers.tick(200);
      await act(async () => { await flushPromises(); });
      assertCalledWith(
        fly,
        match.anything(),
        match.anything(),
        match.anything(),
        match.anything(),
        match.anything(),
        1.5,
      );
    });
  });

  // ── actionSwitch — UPDATE_GRANULE_LAYER_OPTIONS ───────────────────────────

  describe('actionSwitch — UPDATE_GRANULE_LAYER_OPTIONS', () => {
    it('calls reloadLayers (loadLayersWithSlots) with granule options', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'granule-1' }]));
      const props = buildProps({
        action: { type: layerConstants.UPDATE_GRANULE_LAYER_OPTIONS, id: 'granule-1' },
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(loadLayersWithSlots.mock.callCount() > 0);
    });
  });

  // ── actionSwitch — RESET_GRANULE_LAYER_OPTIONS ────────────────────────────

  describe('actionSwitch — RESET_GRANULE_LAYER_OPTIONS', () => {
    it('calls reloadLayers with reset granule options', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'granule-1' }]));
      const props = buildProps({
        action: { type: layerConstants.RESET_GRANULE_LAYER_OPTIONS, id: 'granule-1' },
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(loadLayersWithSlots.mock.callCount() > 0);
    });
  });

  // ── actionSwitch — compareConstants.CHANGE_STATE ─────────────────────────

  describe('actionSwitch — CHANGE_STATE (compare)', () => {
    it('calls reloadLayers when compareMode is spy', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
      const props = buildProps({
        action: { type: compareConstants.CHANGE_STATE },
        compareMode: 'spy',
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(loadLayersWithSlots.mock.callCount() > 0);
    });

    it('does NOT call reloadLayers when compareMode is not spy', async () => {
      const props = buildProps({
        action: { type: compareConstants.CHANGE_STATE },
        compareMode: 'swipe',
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.equal(loadLayersWithSlots.mock.callCount(), 0);
    });
  });

  // ── actionSwitch — REORDER / TOGGLE_ON_OFF / CHANGE_MODE ─────────────────

  describe('actionSwitch — REORDER_LAYERS / REORDER_OVERLAY_GROUPS / TOGGLE_ON_OFF / CHANGE_MODE', () => {
    [
      layerConstants.REORDER_LAYERS,
      layerConstants.REORDER_OVERLAY_GROUPS,
      compareConstants.TOGGLE_ON_OFF,
      compareConstants.CHANGE_MODE,
    ].forEach((type) => {
      it(`calls reloadLayers AND preloadForCompareMode for ${type}`, async () => {
        getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
        const props = buildProps({ action: { type } });
        renderComponent(props);
        await act(async () => { await flushPromises(); });
        assert.ok(loadLayersWithSlots.mock.callCount() > 0);
        assert.ok(props.preloadForCompareMode.mock.callCount() > 0);
      });
    });
  });

  // ── actionSwitch — TOGGLE_OVERLAY_GROUPS ─────────────────────────────────

  describe('actionSwitch — TOGGLE_OVERLAY_GROUPS', () => {
    it('calls reloadLayers', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
      const props = buildProps({ action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS } });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(loadLayersWithSlots.mock.callCount() > 0);
    });
  });

  // ── actionSwitch — palette / event actions (setTimeout 100 ms) ────────────

  describe('actionSwitch — palette and layer-event actions (setTimeout 100 ms)', () => {
    beforeEach(() => { useFakeTimers(); });
    afterEach(() => { mock.timers.reset(); });

    [
      paletteConstants.SET_THRESHOLD_RANGE_SQUASH_AND_NOCLIP,
      paletteConstants.SET_CUSTOM,
      paletteConstants.SET_DISABLED_CLASSIFICATION,
      paletteConstants.CLEAR_CUSTOM,
      layerConstants.ADD_LAYERS_FOR_EVENT,
    ].forEach((type) => {
      it(`does not fire immediately, fires after 100 ms for ${type}`, async () => {
        getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
        const props = buildProps({ action: { type } });
        renderComponent(props);
        assert.equal(loadLayersWithSlots.mock.callCount(), 0);
        mock.timers.tick(100);
        await act(async () => { await flushPromises(); });
        assert.ok(loadLayersWithSlots.mock.callCount() > 0);
      });
    });
  });

  // ── actionSwitch — vector-style / screen-info actions (onResize) ──────────

  describe('actionSwitch — vector style and screen-info actions (onResize)', () => {
    [
      vectorStyleConstants.SET_FILTER_RANGE,
      vectorStyleConstants.SET_VECTORSTYLE,
      vectorStyleConstants.CLEAR_VECTORSTYLE,
      SET_SCREEN_INFO,
    ].forEach((type) => {
      it(`calls addControl on non-mobile for ${type}`, () => {
        const props = buildProps({ action: { type }, isMobile: false });
        renderComponent(props);
        assert.ok(props.ui.selected.addControl.mock.callCount() > 0);
      });

      it(`calls removeControl on mobile for ${type}`, () => {
        const props = buildProps({ action: { type }, isMobile: true });
        renderComponent(props);
        assert.ok(props.ui.selected.removeControl.mock.callCount() > 0);
      });
    });
  });

  // ── reloadLayers — non-compare mode ──────────────────────────────────────

  describe('reloadLayers — non-compare mode', () => {
    it('destroys compareMapUi when it was active but compare is now inactive', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
      const props = buildProps({
        action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS },
        compare: {
          active: false, activeString: 'active', isCompareA: true, mode: 'swipe',
        },
        compareMapUi: { active: true, destroy: mock.fn(), create: mock.fn() },
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(props.compareMapUi.destroy.mock.callCount() > 0);
    });

    it('does NOT destroy compareMapUi when it is already inactive', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
      const props = buildProps({
        action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS },
        compareMapUi: { active: false, destroy: mock.fn(), create: mock.fn() },
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.equal(props.compareMapUi.destroy.mock.callCount(), 0);
    });

    it('clears the cache when saveCache is falsy (TOGGLE_OVERLAY_GROUPS)', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
      const props = buildProps({ action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS } });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(props.ui.cache.clear.mock.callCount() > 0);
    });

    it('calls setLayers([]) on ui.selected (clearLayers)', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
      const props = buildProps({ action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS } });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assertCalledWith(props.ui.selected.setLayers, []);
    });

    it('passes updateLayerVisibilities into loadLayersWithSlots', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
      const props = buildProps({ action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS } });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      const callArgs = loadLayersWithSlots.mock.calls[0].arguments[0];
      assert.equal(callArgs.updateLayerVisibilities, props.updateLayerVisibilities);
    });

    it('passes TEMPO tempoCallback when layer id includes TEMPO', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'TEMPO_NO2_Vertical-Column_Daily_v03' }]));
      const props = buildProps({ action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS } });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      const callArgs = loadLayersWithSlots.mock.calls[0].arguments[0];
      const options = callArgs.getLayerOptions({ id: 'TEMPO_NO2_Vertical-Column_Daily_v03' });
      assert.equal(options.tempoCallback, props.addTEMPODateRanges);
    });

    it('does NOT attach tempoCallback for non-TEMPO layers', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'regular-layer' }]));
      const props = buildProps({ action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS } });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      const callArgs = loadLayersWithSlots.mock.calls[0].arguments[0];
      const options = callArgs.getLayerOptions({ id: 'regular-layer' });
      assert.equal(options.tempoCallback, undefined);
    });

    it('passes the layerCreationQueue when saveCache is false (TOGGLE_OVERLAY_GROUPS)', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
      const queue = { push: mock.fn() };
      const props = buildProps({
        action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS },
        layerCreationQueue: queue,
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      const callArgs = loadLayersWithSlots.mock.calls[0].arguments[0];
      assert.equal(callArgs.queue, queue);
    });

    it('passes queue as null when called from updateProjection with start=true (saveCache=false → queue used; saveCache=true → null)', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
      const queue = { push: mock.fn() };
      const initialLayers = [{ id: 'layer-1', type: 'tile' }];
      const props = buildProps({
        activeLayers: initialLayers,
        action: { type: 'UNKNOWN' },
        layerCreationQueue: queue,
      });
      const { rerender } = renderComponent(props);
      await act(async () => { await flushPromises(); });
      clearAllMocks();
      loadLayersWithSlots.mock.mockImplementation(resolves(undefined));
      const updatedLayers = [
        { id: 'layer-1', type: 'tile' },
        { id: 'layer-2', type: 'tile' },
      ];
      rerender(<UpdateProjection {...props} activeLayers={updatedLayers} />);
      await act(async () => { await flushPromises(); });
      const callArgs = loadLayersWithSlots.mock.calls[0].arguments[0];
      assert.equal(callArgs.queue, null);
    });
  });

  // ── reloadLayers — compare mode ───────────────────────────────────────────

  describe('reloadLayers — compare mode', () => {
    it('calls compareMapUi.create when compare is active', async () => {
      getActiveLayers.mock.mockImplementation(returns([]));
      getLayers.mock.mockImplementation(returns([]));
      const props = buildProps({
        action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS },
        compare: {
          active: true, activeString: 'active', isCompareA: true, mode: 'swipe',
        },
        config: { features: { compare: true } },
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(props.compareMapUi.create.mock.callCount() > 0);
    });

    it('reverses stateArray when compare is not A and mode is spy', async () => {
      getActiveLayers.mock.mockImplementation(returns([]));
      getLayers.mock.mockImplementation(returns([]));
      const props = buildProps({
        action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS },
        compare: {
          active: true, activeString: 'activeB', isCompareA: false, mode: 'spy',
        },
        config: { features: { compare: true } },
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(props.compareMapUi.create.mock.callCount() > 0);
    });

    it('calls requestPalette for compare-group layers that have a palette', async () => {
      getActiveLayers.mock.mockImplementation(returns([]));
      getLayers.mock.mockImplementation(returns([{ id: 'pal-layer', palette: true }]));
      const props = buildProps({
        action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS },
        compare: {
          active: true, activeString: 'active', isCompareA: true, mode: 'swipe',
        },
        config: { features: { compare: true } },
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assertCalledWith(props.requestPalette, 'pal-layer');
    });

    it('attaches tempoCallback for TEMPO layers in compare mode', async () => {
      getActiveLayers.mock.mockImplementation(returns([]));
      getLayers.mock.mockImplementation(returns([{ id: 'TEMPO_NO2_Daily_v03' }]));
      const props = buildProps({
        action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS },
        compare: {
          active: true, activeString: 'active', isCompareA: true, mode: 'swipe',
        },
        config: { features: { compare: true } },
      });
      renderComponent(props);
      await act(async () => { await flushPromises(); });
      assert.ok(props.compareMapUi.create.mock.callCount() > 0);
    });

    it('chains onto an in-flight processingPromise in compare mode', async () => {
      getActiveLayers.mock.mockImplementation(returns([]));
      getLayers.mock.mockImplementation(returns([]));
      let resolvePrev;
      const prevPromise = new Promise((resolve) => { resolvePrev = resolve; });
      const props = buildProps({
        action: { type: layerConstants.TOGGLE_OVERLAY_GROUPS },
        compare: {
          active: true, activeString: 'active', isCompareA: true, mode: 'swipe',
        },
        config: { features: { compare: true } },
      });
      props.ui.processingPromise = prevPromise;
      renderComponent(props);
      assert.equal(props.compareMapUi.create.mock.callCount(), 0);
      resolvePrev();
      await act(async () => { await flushPromises(); });
      assert.ok(props.compareMapUi.create.mock.callCount() > 0);
    });
  });

  // ── updateProjection — projectionTrigger === 0 (no-op) ───────────────────

  describe('projectionTrigger — no-op when 0', () => {
    it('does not call updateMapUI when projectionTrigger is 0', () => {
      const props = buildProps({ projectionTrigger: 0 });
      renderComponent(props);
      assert.equal(props.updateMapUI.mock.callCount(), 0);
    });
  });

  // ── updateProjection — with start=true (projectionTrigger === 1) ──────────

  describe('updateProjection — start=true (projectionTrigger === 1)', () => {
    it('sets ui.selected from ui.proj[proj.id]', () => {
      const props = buildProps({ projectionTrigger: 1 });
      renderComponent(props);
      assert.equal(props.ui.selected, props.ui.proj.geographic);
    });

    it('calls updateMapUI with the ui object', () => {
      const props = buildProps({ projectionTrigger: 1 });
      renderComponent(props);
      assertCalledWith(props.updateMapUI, props.ui, match.any(Number));
    });

    it('calls mapObj.updateSize()', () => {
      const props = buildProps({ projectionTrigger: 1 });
      renderComponent(props);
      assert.ok(props.ui.selected.updateSize.mock.callCount() > 0);
    });

    it('calls updateExtent and onResize (addControl) after projection update', () => {
      const props = buildProps({ projectionTrigger: 1 });
      renderComponent(props);
      assert.ok(props.updateExtent.mock.callCount() > 0);
      assert.ok(props.ui.selected.addControl.mock.callCount() > 0);
    });

    it('fits to models.map.extent when it is set', () => {
      const props = buildProps({
        projectionTrigger: 1,
        models: { map: { extent: [0, 0, 10, 10] } },
      });
      renderComponent(props);
      assertCalledWith(
        props.ui.selected.getView().fit,
        [0, 0, 10, 10],
        match.objectContaining({ constrainResolution: false }),
      );
    });

    it('uses getLeadingExtent for geographic projection when no models.map.extent', () => {
      getLeadingExtent.mock.mockImplementation(returns([0, 0, 20, 20]));
      const props = buildProps({
        projectionTrigger: 1,
        models: { map: {} },
        proj: { id: 'geographic', selected: { id: 'geographic' } },
      });
      renderComponent(props);
      assert.ok(props.ui.selected.getView().fit.mock.callCount() > 0);
    });

    it('calls fitToLeadingExtent callback after fit for geographic projection', () => {
      getLeadingExtent.mock.mockImplementation(returns([0, 0, 20, 20]));
      const props = buildProps({
        projectionTrigger: 1,
        models: { map: {} },
        proj: { id: 'geographic', selected: { id: 'geographic' } },
      });
      renderComponent(props);
      const fitCall = props.ui.selected.getView().fit.mock.calls[0].arguments[1];
      fitCall.callback();
      assert.ok(props.fitToLeadingExtent.mock.callCount() > 0);
    });

    it('calls setRotation callback for non-geographic projection when extent exists', () => {
      const props = buildProps({
        projectionTrigger: 1,
        models: { map: { extent: [0, 0, 10, 10], rotation: 0.5 } },
        proj: { id: 'arctic', selected: { id: 'arctic' } },
      });
      renderComponent(props);
      const arcticMap = props.ui.proj.arctic;
      const fitCall = arcticMap.getView().fit.mock.calls[0].arguments[1];
      fitCall.callback();
      assertCalledWith(arcticMap.getView().setRotation, 0.5);
    });

    it('calls setRotation directly (no fit) for non-geographic when no extent but rotation exists', () => {
      getLeadingExtent.mock.mockImplementation(() => null);
      const props = buildProps({
        projectionTrigger: 1,
        models: { map: { rotation: 0.5 } },
        proj: { id: 'arctic', selected: { id: 'arctic' } },
      });
      renderComponent(props);
      assertCalledWith(props.ui.proj.arctic.getView().setRotation, 0.5);
    });

    it('does NOT call setRotation for geographic projection', () => {
      getLeadingExtent.mock.mockImplementation(() => null);
      const props = buildProps({
        projectionTrigger: 1,
        models: { map: { rotation: 0.5 } },
        proj: { id: 'geographic', selected: { id: 'geographic' } },
      });
      renderComponent(props);
      assert.equal(props.ui.selected.getView().setRotation.mock.callCount(), 0);
    });

    it('restores previousCenter on the map when it is set', () => {
      const props = buildProps({ projectionTrigger: 1 });
      props.ui.proj.geographic.center = [10, 20];
      renderComponent(props);
      assertCalledWith(props.ui.selected.setCenter, [10, 20]);
    });

    it('hides the OLD map element before switching (hideMap)', () => {
      const oldEl = document.createElement('div');
      oldEl.id = 'map-geographic';
      document.body.appendChild(oldEl);

      const newEl = document.createElement('div');
      newEl.id = 'map-arctic';
      document.body.appendChild(newEl);

      const props = buildProps({
        projectionTrigger: 1,
        proj: { id: 'arctic', selected: { id: 'arctic' } },
      });

      renderComponent(props);

      assert.equal(oldEl.style.display, 'none');

      document.body.removeChild(oldEl);
      document.body.removeChild(newEl);
    });

    it('shows the NEW map element after switching (showMap)', () => {
      const oldEl = document.createElement('div');
      oldEl.id = 'map-geographic';
      document.body.appendChild(oldEl);

      const newEl = document.createElement('div');
      newEl.id = 'map-arctic';
      newEl.style.display = 'none';
      document.body.appendChild(newEl);

      const props = buildProps({
        projectionTrigger: 1,
        proj: { id: 'arctic', selected: { id: 'arctic' } },
      });

      renderComponent(props);

      assert.equal(newEl.style.display, 'block');

      document.body.removeChild(oldEl);
      document.body.removeChild(newEl);
    });
  });

  // ── updateProjection — without start (projectionTrigger > 1) ─────────────

  describe('updateProjection — start=false (projectionTrigger > 1)', () => {
    it('calls updateExtent and onResize but does NOT call fit', () => {
      const props = buildProps({ projectionTrigger: 2 });
      renderComponent(props);
      assert.ok(props.updateExtent.mock.callCount() > 0);
      assert.equal(props.ui.selected.getView().fit.mock.callCount(), 0);
    });

    it('uses current view rotation (not models.map.rotation) when start is false', () => {
      const props = buildProps({
        projectionTrigger: 2,
        proj: { id: 'arctic', selected: { id: 'arctic' } },
        models: { map: { rotation: 99 } },
      });
      props.ui.proj.arctic.getView().getRotation.mock.mockImplementation(() => 0.3);
      renderComponent(props);
      assertCalledWith(props.updateMapUI, props.ui, 0.3);
    });
  });

  // ── renderedPalettes useEffect ────────────────────────────────────────────

  describe('renderedPalettes useEffect', () => {
    it('does NOT reload when palette count stays the same', async () => {
      const props = buildProps({
        renderedPalettes: { palette1: {} },
        action: { type: 'UNKNOWN' },
      });
      const { rerender } = renderComponent(props);
      await act(async () => { await flushPromises(); });
      clearAllMocks();
      loadLayersWithSlots.mock.mockImplementation(resolves(undefined));
      rerender(<UpdateProjection {...props} renderedPalettes={{ palette1: { updated: true } }} />);
      await act(async () => { await flushPromises(); });
      assert.equal(loadLayersWithSlots.mock.callCount(), 0);
    });

    it('reloads when a new palette is added', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
      const props = buildProps({
        renderedPalettes: {},
        action: { type: 'UNKNOWN' },
      });
      const { rerender } = renderComponent(props);
      await act(async () => { await flushPromises(); });
      clearAllMocks();
      loadLayersWithSlots.mock.mockImplementation(resolves(undefined));
      rerender(<UpdateProjection {...props} renderedPalettes={{ palette1: {} }} />);
      await act(async () => { await flushPromises(); });
      assert.ok(loadLayersWithSlots.mock.callCount() > 0);
    });

    it('skips reload when ui.selected is falsy', async () => {
      const props = buildProps({
        renderedPalettes: {},
        action: { type: 'UNKNOWN' },
      });
      props.ui.selected = null;
      const { rerender } = renderComponent(props);
      await act(async () => { await flushPromises(); });
      clearAllMocks();
      loadLayersWithSlots.mock.mockImplementation(resolves(undefined));
      rerender(<UpdateProjection {...props} renderedPalettes={{ palette1: {} }} />);
      await act(async () => { await flushPromises(); });
      assert.equal(loadLayersWithSlots.mock.callCount(), 0);
    });
  });

  // ── activeLayers useEffect ────────────────────────────────────────────────

  describe('activeLayers useEffect', () => {
    it('reloads when a new layer is added (length change)', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }, { id: 'layer-2' }]));
      const initialLayers = [{ id: 'layer-1', type: 'tile' }];
      const props = buildProps({ activeLayers: initialLayers, action: { type: 'UNKNOWN' } });
      const { rerender } = renderComponent(props);
      await act(async () => { await flushPromises(); });
      clearAllMocks();
      loadLayersWithSlots.mock.mockImplementation(resolves(undefined));
      const updatedLayers = [
        { id: 'layer-1', type: 'tile' },
        { id: 'layer-2', type: 'tile' },
      ];
      rerender(<UpdateProjection {...props} activeLayers={updatedLayers} />);
      await act(async () => { await flushPromises(); });
      assert.ok(loadLayersWithSlots.mock.callCount() > 0);
    });

    it('does NOT reload when layer count is unchanged and no new L2 date ranges', async () => {
      const layers = [{ id: 'layer-1', type: 'tile' }];
      const props = buildProps({ activeLayers: layers, action: { type: 'UNKNOWN' } });
      const { rerender } = renderComponent(props);
      await act(async () => { await flushPromises(); });
      clearAllMocks();
      loadLayersWithSlots.mock.mockImplementation(resolves(undefined));
      rerender(<UpdateProjection {...props} activeLayers={[...layers]} />);
      await act(async () => { await flushPromises(); });
      assert.equal(loadLayersWithSlots.mock.callCount(), 0);
    });

    it('reloads when an L2 layer gains new date ranges (and prev was undefined)', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'L2-layer' }]));
      const initialLayers = [{ id: 'L2-layer', granuleDateRanges: undefined }];
      const props = buildProps({ activeLayers: initialLayers, action: { type: 'UNKNOWN' } });
      const { rerender } = renderComponent(props);
      await act(async () => { await flushPromises(); });
      clearAllMocks();
      loadLayersWithSlots.mock.mockImplementation(resolves(undefined));
      const updatedLayers = [{ id: 'L2-layer', granuleDateRanges: ['2023-01-01'] }];
      rerender(<UpdateProjection {...props} activeLayers={updatedLayers} />);
      await act(async () => { await flushPromises(); });
      assert.ok(loadLayersWithSlots.mock.callCount() > 0);
    });

    it('skips reload when ui.selected is falsy', async () => {
      const props = buildProps({ activeLayers: [], action: { type: 'UNKNOWN' } });
      props.ui.selected = null;
      const { rerender } = renderComponent(props);
      await act(async () => { await flushPromises(); });
      clearAllMocks();
      loadLayersWithSlots.mock.mockImplementation(resolves(undefined));
      rerender(<UpdateProjection {...props} activeLayers={[{ id: 'new-layer', type: 'tile' }]} />);
      await act(async () => { await flushPromises(); });
      assert.equal(loadLayersWithSlots.mock.callCount(), 0);
    });

    it('skips reload on A↔B tab switch (activeString change while compare is active)', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'layer-1' }]));
      const initialLayers = [{ id: 'layer-1', type: 'tile' }];
      const compare = {
        active: true, activeString: 'active', isCompareA: true, mode: 'swipe',
      };
      const props = buildProps({
        activeLayers: initialLayers,
        compare,
        action: { type: 'UNKNOWN' },
      });
      const { rerender } = renderComponent(props);
      await act(async () => { await flushPromises(); });
      clearAllMocks();
      loadLayersWithSlots.mock.mockImplementation(resolves(undefined));
      const updatedCompare = { ...compare, activeString: 'activeB' };
      rerender(<UpdateProjection {...props} compare={updatedCompare} />);
      await act(async () => { await flushPromises(); });
      assert.equal(loadLayersWithSlots.mock.callCount(), 0);
    });
  });

  // ── flyToNewExtent ────────────────────────────────────────────────────────

  describe('flyToNewExtent (via LOCATION_POP_ACTION)', () => {
    beforeEach(() => { useFakeTimers(); });
    afterEach(() => { mock.timers.reset(); });

    it('computes the midpoint coordinate correctly and calls fly', async () => {
      util.fromQueryString.mock.mockImplementation(returns({ v: '0,0,10,10' }));
      const props = buildProps({
        action: { type: LOCATION_POP_ACTION, payload: { search: '' } },
        map: { extent: [0, 0, 10, 10] },
      });
      renderComponent(props);
      mock.timers.tick(200);
      await act(async () => { await flushPromises(); });
      assertCalledWith(
        fly,
        match.anything(),
        props.proj,
        [5, 5],
        props.isKioskModeActive,
        match.any(Number),
        0,
      );
    });
  });
});
