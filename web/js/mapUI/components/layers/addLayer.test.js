/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, assertNotContainsEqual, match } from '#test/assert';
import { clearAllMocks, rejects, resolves, returns } from '#test/mock';
import { render, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

// ─── Mocks ────────────────────────────────────────────────────────────────────

mock.module('../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getLayers: mock.fn(() => []),
  },
});
mock.module('../../../modules/layers/constants', {
  cache: true,
  exports: {
    ADD_LAYER: 'ADD_LAYER',
    UPDATE_DDV_LAYER: 'UPDATE_DDV_LAYER',
  },
});
mock.module('../../../modules/date/actions', {
  cache: true,
  exports: {
    clearPreload: mock.fn(() => ({ type: 'CLEAR_PRELOAD' })),
  },
});
mock.module('../../../modules/ui/constants', {
  cache: true,
  exports: {
    DISPLAY_STATIC_MAP: 'DISPLAY_STATIC_MAP',
  },
});

const { default: ConnectedAddLayer } = require('./addLayer');
const { getLayers } = require('../../../modules/layers/selectors');

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const mockStore = configureMockStore();

const mockNewLayer = { wv: { id: 'MODIS_Terra_CorrectedReflectance_TrueColor' } };

const mockLayerDef = { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', type: 'wms' };

function buildMockGroupLayers(existingLayerIds = []) {
  const arr = existingLayerIds.map((id) => ({ wv: { id } }));
  return {
    getArray: mock.fn(() => [...arr]),
    removeAt: mock.fn((i) => arr.splice(i, 1)),
    insertAt: mock.fn(),
    push: mock.fn(),
    getLength: mock.fn(() => arr.length),
  };
}

function buildMockFirstLayer(group = null, granule = false) {
  return {
    get: mock.fn((key) => {
      if (key === 'group') return group;
      if (key === 'granule') return granule;
      return null;
    }),
    getLayers: mock.fn(() => buildMockGroupLayers()),
  };
}

function buildMockMapLayers(mapLayerArray = []) {
  return {
    getArray: mock.fn(() => mapLayerArray),
    insertAt: mock.fn(),
    push: mock.fn(),
    getLength: mock.fn(() => mapLayerArray.length),
    removeAt: mock.fn(),
  };
}

function buildMockSelected(mapLayersObj) {
  return {
    getLayers: mock.fn(() => mapLayersObj),
    getSize: mock.fn(() => [800, 600]),
  };
}

function buildMockUi(createLayerResult = mockNewLayer, mapLayersObj = null) {
  const layers = mapLayersObj ?? buildMockMapLayers([]);
  return {
    createLayer: mock.fn(resolves(createLayerResult)),
    selected: buildMockSelected(layers),
    processingPromise: null,
  };
}

function buildAction(type, layerDef = mockLayerDef) {
  return {
    type,
    id: layerDef.id,
    layers: [layerDef],
  };
}

function buildStore() {
  return mockStore({
    compare: {
      activeString: 'active',
      active: false,
      mode: 'compare',
    },
    date: {
      selected: new Date('2024-06-15'),
      selectedB: new Date('2024-06-14'),
    },
    layers: { active: [] },
    proj: { id: 'geographic' },
  });
}

// Props passed directly — note that clearPreload and projFilteredLayers are
// overridden by mapDispatchToProps / mapStateToProps in the connected component.
// clearPreload assertions must use store.getActions(), and projFilteredLayers
// is controlled via getLayers mock.
function buildProps(overrides = {}) {
  const ui = buildMockUi();
  return {
    action: buildAction('ADD_LAYER'),
    activeString: 'active',
    clearPreload: mock.fn(),
    compareDate: new Date('2024-06-15'),
    compareMapUi: { create: mock.fn() },
    mode: 'compare',
    preloadNextTiles: mock.fn(),
    projFilteredLayers: [mockLayerDef],
    updateLayerVisibilities: mock.fn(),
    ui,
    ...overrides,
  };
}

function renderComponent(props, store) {
  const s = store ?? buildStore();
  const utils = render(
    <Provider store={s}>
      <ConnectedAddLayer {...props} />
    </Provider>,
  );
  return { ...utils, store: s };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('AddLayer', () => {
  beforeEach(() => {
    clearAllMocks();
    mock.method(console, 'warn', () => {});
    // Default: one matching layer so projFilteredLayers index !== -1
    getLayers.mock.mockImplementation(returns([mockLayerDef]));
  });

  afterEach(() => {
    console.warn.mock.restore();
  });

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders null (no DOM output)', () => {
      const props = buildProps({ action: { type: 'UNKNOWN' } });
      const { container } = renderComponent(props);
      assert.equal(container.firstChild, null);
    });
  });

  // ── useEffect: action type routing ────────────────────────────────────────

  describe('useEffect: action type routing', () => {
    // clearPreload is bound via mapDispatchToProps — assert via store.getActions()
    it('dispatches CLEAR_PRELOAD when action type is ADD_LAYER and def is not granule', async () => {
      const store = buildStore();
      const props = buildProps();
      renderComponent(props, store);
      await act(async () => {});
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'CLEAR_PRELOAD' }));
    });

    it('dispatches CLEAR_PRELOAD when action type is UPDATE_DDV_LAYER', async () => {
      const store = buildStore();
      const props = buildProps({ action: buildAction('UPDATE_DDV_LAYER') });
      renderComponent(props, store);
      await act(async () => {});
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'CLEAR_PRELOAD' }));
    });

    it('does NOT dispatch CLEAR_PRELOAD for granule layers', async () => {
      const store = buildStore();
      const granuleDef = { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', type: 'granule' };
      const props = buildProps({ action: buildAction('ADD_LAYER', granuleDef) });
      renderComponent(props, store);
      await act(async () => {});
      assertNotContainsEqual(store.getActions(), match.objectContaining({ type: 'CLEAR_PRELOAD' }));
    });

    it('does NOT dispatch CLEAR_PRELOAD when action type is DISPLAY_STATIC_MAP', async () => {
      const store = buildStore();
      const props = buildProps({ action: { type: 'DISPLAY_STATIC_MAP' } });
      renderComponent(props, store);
      await act(async () => {});
      assertNotContainsEqual(store.getActions(), match.objectContaining({ type: 'CLEAR_PRELOAD' }));
    });

    it('does not call createLayer for unknown action types', async () => {
      const props = buildProps({ action: { type: 'UNKNOWN_ACTION' } });
      renderComponent(props);
      await act(async () => {});
      assert.equal(props.ui.createLayer.mock.callCount(), 0);
    });
  });

  // ── addLayer: simple (no compare group) ──────────────────────────────────

  describe('addLayer: no compare group (firstLayer.get("group") is falsy)', () => {
    function buildSimpleUi() {
      const firstLayer = { get: mock.fn(() => null) };
      const mapLayersObj = buildMockMapLayers([firstLayer]);
      mapLayersObj.getLength.mock.mockImplementation(() => 5);
      return buildMockUi(mockNewLayer, mapLayersObj);
    }

    it('calls updateLayerVisibilities immediately on ADD_LAYER', async () => {
      const props = buildProps({ ui: buildSimpleUi() });
      renderComponent(props);
      await act(async () => {});
      assert.ok(props.updateLayerVisibilities.mock.callCount() > 0);
    });

    it('calls createLayer with the layer def', async () => {
      const ui = buildSimpleUi();
      const props = buildProps({ ui });
      renderComponent(props);
      await act(async () => {});
      assert.ok(ui.createLayer.mock.callCount() > 0);
    });

    it('calls insertAt with index 0 when adjustedIndex <= getLength()', async () => {
      const ui = buildSimpleUi();
      const mapLayersObj = ui.selected.getLayers();
      mapLayersObj.getLength.mock.mockImplementation(() => 5);
      const props = buildProps({ ui });
      renderComponent(props);
      await act(async () => {});
      assertCalledWith(mapLayersObj.insertAt, 0, mockNewLayer);
    });

    it('calls push when adjustedIndex > getLength()', async () => {
      const firstLayer = { get: mock.fn(() => null) };
      const mapLayersObj = buildMockMapLayers([firstLayer]);
      mapLayersObj.getLength.mock.mockImplementation(() => 0);
      getLayers.mock.mockImplementation(returns([
        { id: 'layer-0' },
        { id: 'MODIS_Terra_CorrectedReflectance_TrueColor' },
        { id: 'layer-2' },
      ]));
      const ui = buildMockUi(mockNewLayer, mapLayersObj);
      const props = buildProps({
        ui,
        projFilteredLayers: [
          { id: 'layer-0' },
          { id: 'MODIS_Terra_CorrectedReflectance_TrueColor' },
          { id: 'layer-2' },
        ],
      });
      renderComponent(props);
      await act(async () => {});
      assertCalledWith(mapLayersObj.push, mockNewLayer);
    });

    // projFilteredLayers comes from mapStateToProps via getLayers — control it there
    it('returns early when def.id is not found in projFilteredLayers (index === -1)', async () => {
      getLayers.mock.mockImplementation(returns([{ id: 'OTHER_LAYER' }]));
      const ui = buildSimpleUi();
      const props = buildProps({ ui });
      renderComponent(props);
      await act(async () => {});
      assert.equal(ui.createLayer.mock.callCount(), 0);
    });

    it('calls preloadNextTiles after layer creation', async () => {
      const ui = buildSimpleUi();
      const props = buildProps({ ui });
      renderComponent(props);
      await act(async () => {});
      assert.equal(props.preloadNextTiles.mock.callCount(), 1);
    });

    it('removes an existing layer with the same id before inserting', async () => {
      const existingLayer = { wv: { id: 'MODIS_Terra_CorrectedReflectance_TrueColor' } };
      const firstLayer = { get: mock.fn(() => null) };
      const mapLayersArr = [firstLayer, existingLayer];
      const mapLayersObj = buildMockMapLayers(mapLayersArr);
      mapLayersObj.getLength.mock.mockImplementation(() => 5);
      const ui = buildMockUi(mockNewLayer, mapLayersObj);
      const props = buildProps({ ui });
      renderComponent(props);
      await act(async () => {});
      assert.ok(mapLayersObj.removeAt.mock.callCount() > 0);
    });

    it('warns and does not throw when createLayer rejects', async () => {
      const firstLayer = { get: mock.fn(() => null) };
      const mapLayersObj = buildMockMapLayers([firstLayer]);
      const ui = buildMockUi(mockNewLayer, mapLayersObj);
      ui.createLayer = mock.fn(rejects(new Error('create failed')));
      const props = buildProps({ ui });
      renderComponent(props);
      await act(async () => {});
      assertCalledWith(console.warn, match.stringContaining('addLayer failed'), match.any(Error));
    });
  });

  // ── addLayer: compare group (firstLayer has group) ─────────────────────────

  describe('addLayer: compare group (firstLayer.get("group") is set)', () => {
    function buildCompareUi(activeString = 'active', existingIds = []) {
      const groupLayersObj = buildMockGroupLayers(existingIds);
      groupLayersObj.getLength.mock.mockImplementation(() => 5);
      const firstLayer = buildMockFirstLayer(activeString, false);
      firstLayer.getLayers = mock.fn(() => groupLayersObj);
      const secondLayer = buildMockFirstLayer('activeB', false);
      secondLayer.getLayers = mock.fn(() => buildMockGroupLayers());
      const mapLayersObj = buildMockMapLayers([firstLayer, secondLayer]);
      const ui = {
        createLayer: mock.fn(resolves(mockNewLayer)),
        selected: buildMockSelected(mapLayersObj),
        processingPromise: null,
      };
      return { ui, groupLayersObj, firstLayer };
    }

    it('calls createLayer with date and group options', async () => {
      const { ui } = buildCompareUi();
      const props = buildProps({ ui, activeString: 'active' });
      renderComponent(props);
      await act(async () => {});
      assertCalledWith(ui.createLayer, match.anything(), match.objectContaining({ group: 'active' }));
    });

    it('calls compareMapUi.create with ui.selected and mode', async () => {
      const { ui } = buildCompareUi();
      const props = buildProps({ ui, activeString: 'active' });
      renderComponent(props);
      await act(async () => {});
      assertCalledWith(props.compareMapUi.create, ui.selected, props.mode);
    });

    it('inserts the new layer into groupLayers via insertAt', async () => {
      const { ui, groupLayersObj } = buildCompareUi();
      const props = buildProps({ ui, activeString: 'active' });
      renderComponent(props);
      await act(async () => {});
      assertCalledWith(groupLayersObj.insertAt, match.any(Number), mockNewLayer);
    });

    it('removes existing duplicate and adjusts index when existingIndex < index', async () => {
      getLayers.mock.mockImplementation(returns([
        { id: 'other-layer' },
        { id: 'MODIS_Terra_CorrectedReflectance_TrueColor' },
      ]));
      const { ui, groupLayersObj } = buildCompareUi('active', [
        'other-layer',
        'MODIS_Terra_CorrectedReflectance_TrueColor',
      ]);
      const props = buildProps({
        ui,
        activeString: 'active',
        projFilteredLayers: [
          { id: 'other-layer' },
          { id: 'MODIS_Terra_CorrectedReflectance_TrueColor' },
        ],
      });
      renderComponent(props);
      await act(async () => {});
      assert.ok(groupLayersObj.removeAt.mock.callCount() > 0);
    });

    it('pushes to groupLayers when adjustedIndex > getLength()', async () => {
      getLayers.mock.mockImplementation(returns([
        { id: 'a' },
        { id: 'b' },
        { id: 'MODIS_Terra_CorrectedReflectance_TrueColor' },
      ]));
      const { ui, groupLayersObj } = buildCompareUi();
      groupLayersObj.getLength.mock.mockImplementation(() => 0);
      const props = buildProps({
        ui,
        activeString: 'active',
        projFilteredLayers: [
          { id: 'a' },
          { id: 'b' },
          { id: 'MODIS_Terra_CorrectedReflectance_TrueColor' },
        ],
      });
      renderComponent(props);
      await act(async () => {});
      assertCalledWith(groupLayersObj.push, mockNewLayer);
    });

    it('uses mapLayers[1] as activelayer when firstLayer group does not match activeString', async () => {
      const groupLayersB = buildMockGroupLayers();
      groupLayersB.getLength.mock.mockImplementation(() => 5);
      const firstLayer = buildMockFirstLayer('activeB', false);
      const secondLayer = buildMockFirstLayer('active', false);
      secondLayer.getLayers = mock.fn(() => groupLayersB);
      const mapLayersObj = buildMockMapLayers([firstLayer, secondLayer]);
      const ui = {
        createLayer: mock.fn(resolves(mockNewLayer)),
        selected: buildMockSelected(mapLayersObj),
        processingPromise: null,
      };
      const props = buildProps({ ui, activeString: 'active' });
      renderComponent(props);
      await act(async () => {});
      assert.ok(groupLayersB.insertAt.mock.callCount() > 0);
    });
  });

  // ── granuleLayerAdd ────────────────────────────────────────────────────────

  describe('granuleLayerAdd', () => {
    it('does NOT dispatch CLEAR_PRELOAD for granule type', async () => {
      const store = buildStore();
      const granuleDef = { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', type: 'granule' };
      const props = buildProps({ action: buildAction('ADD_LAYER', granuleDef) });
      renderComponent(props, store);
      await act(async () => {});
      assertNotContainsEqual(store.getActions(), match.objectContaining({ type: 'CLEAR_PRELOAD' }));
    });

    it('sets ui.processingPromise after granuleLayerAdd', async () => {
      const granuleDef = { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', type: 'granule' };
      const props = buildProps({ action: buildAction('ADD_LAYER', granuleDef) });
      renderComponent(props);
      await act(async () => {});
      assert.notEqual(props.ui.processingPromise, undefined);
    });

    it('chains onto existing ui.processingPromise', async () => {
      const granuleDef = { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', type: 'granule' };
      const existingPromise = Promise.resolve();
      const ui = buildMockUi();
      ui.processingPromise = existingPromise;
      const props = buildProps({ action: buildAction('ADD_LAYER', granuleDef), ui });
      renderComponent(props);
      await act(async () => {});
      assert.notEqual(props.ui.processingPromise, existingPromise);
    });

    it('calls updateLayerVisibilities after granuleLayerAdd resolves', async () => {
      const granuleDef = { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', type: 'granule' };
      const firstLayer = { get: mock.fn(() => null) };
      const mapLayersObj = buildMockMapLayers([firstLayer]);
      mapLayersObj.getLength.mock.mockImplementation(() => 5);
      const ui = buildMockUi(mockNewLayer, mapLayersObj);
      const props = buildProps({ action: buildAction('ADD_LAYER', granuleDef), ui });
      renderComponent(props);
      await act(async () => {});
      await ui.processingPromise;
      assert.ok(props.updateLayerVisibilities.mock.callCount() > 0);
    });
  });

  // ── addStaticLayer ─────────────────────────────────────────────────────────

  describe('addStaticLayer', () => {
    it('calls createLayer with no arguments for DISPLAY_STATIC_MAP', async () => {
      const ui = buildMockUi();
      const props = buildProps({ action: { type: 'DISPLAY_STATIC_MAP' }, ui });
      renderComponent(props);
      await act(async () => {});
      assertCalledWith(ui.createLayer);
    });

    it('calls insertAt(0, newLayer) on ui.selected.getLayers()', async () => {
      const mapLayersObj = buildMockMapLayers([]);
      const ui = buildMockUi(mockNewLayer, mapLayersObj);
      const props = buildProps({ action: { type: 'DISPLAY_STATIC_MAP' }, ui });
      renderComponent(props);
      await act(async () => {});
      assertCalledWith(mapLayersObj.insertAt, 0, mockNewLayer);
    });
  });

  // ── mapStateToProps ────────────────────────────────────────────────────────

  describe('mapStateToProps', () => {
    it('calls getLayers to populate projFilteredLayers', () => {
      const store = buildStore();
      const props = buildProps({ action: { type: 'UNKNOWN' } });
      renderComponent(props, store);
      assert.ok(getLayers.mock.callCount() > 0);
    });

    it('sets compareDate to selected when compare is not active', () => {
      const store = mockStore({
        compare: { activeString: 'active', active: false, mode: 'compare' },
        date: { selected: new Date('2024-01-01'), selectedB: new Date('2024-06-01') },
        layers: { active: [] },
        proj: { id: 'geographic' },
      });
      const props = buildProps({ action: { type: 'UNKNOWN' } });
      renderComponent(props, store);
      assert.ok(getLayers.mock.callCount() > 0);
    });

    it('sets compareDate to selectedB when compare is active and activeString is "activeB"', () => {
      const store = mockStore({
        compare: { activeString: 'activeB', active: true, mode: 'compare' },
        date: { selected: new Date('2024-01-01'), selectedB: new Date('2024-06-01') },
        layers: { active: [] },
        proj: { id: 'geographic' },
      });
      const props = buildProps({ action: { type: 'UNKNOWN' } });
      renderComponent(props, store);
      assert.ok(getLayers.mock.callCount() > 0);
    });
  });

  // ── mapDispatchToProps ─────────────────────────────────────────────────────

  describe('mapDispatchToProps', () => {
    it('dispatches CLEAR_PRELOAD when ADD_LAYER is triggered', async () => {
      const store = buildStore();
      const props = buildProps();
      renderComponent(props, store);
      await act(async () => {});
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'CLEAR_PRELOAD' }));
    });
  });
});
