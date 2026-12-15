/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, resolves, returns } from '#test/mock';
import { render } from '@testing-library/react';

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
  exports: {
    getActiveLayers: mock.fn(),
    getAllActiveLayers: mock.fn(),
    getActiveLayerGroup: mock.fn(),
    getGranuleCount: mock.fn(),
  },
});
mock.module('../../../modules/vector-styles/selectors', { cache: true, exports: { setStyleFunction: mock.fn() } });
mock.module('../../../modules/date/selectors', { cache: true, exports: { getSelectedDate: mock.fn() } });

const dateConstants = require('../../../modules/date/constants');
const layerConstants = require('../../../modules/layers/constants');
const {
  getActiveLayers,
  getAllActiveLayers,
  getActiveLayerGroup,
  getGranuleCount,
} = require('../../../modules/layers/selectors');
const { setStyleFunction } = require('../../../modules/vector-styles/selectors');
const { getSelectedDate } = require('../../../modules/date/selectors');

const UpdateDate = require('./updateDate').default;

const flushPromises = () => new Promise((resolve) => { setTimeout(resolve, 0); });

const makeCollection = (arr = []) => {
  const items = [...arr];
  return {
    getArray: () => items,
    setAt: mock.fn((index, val) => { items[index] = val; }),
  };
};

const makeLayer = (id, type = 'tile', period = 'daily', extra = {}) => ({
  wv: {
    id,
    def: { id, type, period, ...(extra.def || {}) },
    ...(extra.wv || {}),
  },
  get: mock.fn((key) => (key === 'group' ? extra.group : undefined)),
  ...(extra.getLayers ? { getLayers: extra.getLayers } : {}),
});

const makeDef = (id, type = 'tile', period = 'daily', extra = {}) => ({
  id,
  type,
  period,
  visible: true,
  ...extra,
});

const buildProps = (overrides = {}) => {
  const createdLayer = { wv: { id: 'layer-1', def: { id: 'layer-1' } } };
  const createLayer = mock.fn(resolves(createdLayer));

  const ui = {
    createLayer,
    processingPromise: null,
    selected: null,
    dateUpdateSeq: 0,
    cmrRebuildSeq: 0,
  };

  return {
    action: { type: dateConstants.SELECT_DATE, outOfStep: false },
    activeLayers: [],
    activeString: 'active',
    compareMapUi: { update: mock.fn() },
    config: { vectorStyles: null },
    dateCompareState: { date: {}, compare: { activeString: 'active' } },
    getGranuleOptions: mock.fn(returns({})),
    granuleState: {},
    isCompareActive: false,
    layerState: {},
    preloadNextTiles: mock.fn(),
    allActiveLayersState: {},
    ui,
    updateLayerVisibilities: mock.fn(),
    vectorStyleState: {},
    ...overrides,
  };
};

const setupDefaultMocks = (layerId = 'layer-1', type = 'tile', period = 'daily') => {
  const mapLayer = makeLayer(layerId, type, period);
  const collection = makeCollection([mapLayer]);
  const layerGroup = { getLayers: () => collection };

  getActiveLayerGroup.mock.mockImplementation(returns(layerGroup));
  getAllActiveLayers.mock.mockImplementation(returns([makeDef(layerId, type, period)]));
  getActiveLayers.mock.mockImplementation(returns([]));
  getGranuleCount.mock.mockImplementation(() => 20);
  getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

  return { mapLayer, collection, layerGroup };
};

const renderComponent = (props) => render(<UpdateDate {...props} />);

describe('UpdateDate', () => {
  beforeEach(() => {
    clearAllMocks();
    mock.method(console, 'warn', () => {});
  });

  afterEach(() => {
    console.warn.mockRestore?.();
  });

  describe('renders null', () => {
    it('returns null from render', () => {
      setupDefaultMocks();
      const props = buildProps();
      const { container } = renderComponent(props);
      assert.equal(container.firstChild, null);
    });
  });

  describe('actionSwitch — unknown action type', () => {
    it('returns undefined and does not call updateLayerVisibilities', () => {
      setupDefaultMocks();
      const props = buildProps({ action: { type: 'UNKNOWN_ACTION' } });
      renderComponent(props);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 0);
    });
  });

  describe('actionSwitch — SELECT_DATE', () => {
    it('calls updateLayerVisibilities immediately', () => {
      setupDefaultMocks();
      const props = buildProps();
      renderComponent(props);
      assert.ok(props.updateLayerVisibilities.mock.callCount() > 0);
    });

    it('calls createLayer for a visible temporal layer', async () => {
      setupDefaultMocks();
      const props = buildProps();
      renderComponent(props);
      await flushPromises();
      assert.ok(props.ui.createLayer.mock.callCount() > 0);
    });

    it('calls preloadNextTiles when outOfStep is false', async () => {
      setupDefaultMocks();
      const props = buildProps({ action: { type: dateConstants.SELECT_DATE, outOfStep: false } });
      renderComponent(props);
      await flushPromises();
      assert.ok(props.preloadNextTiles.mock.callCount() > 0);
    });

    it('does not call preloadNextTiles when outOfStep is true', async () => {
      setupDefaultMocks();
      const props = buildProps({ action: { type: dateConstants.SELECT_DATE, outOfStep: true } });
      renderComponent(props);
      await flushPromises();
      assert.equal(props.preloadNextTiles.mock.callCount(), 0);
    });

    it('waits for processingPromise before calling updateDate', async () => {
      setupDefaultMocks();
      let resolveFn;
      const processingPromise = new Promise((resolve) => { resolveFn = resolve; });
      const props = buildProps();
      props.ui.processingPromise = processingPromise;
      renderComponent(props);
      assert.equal(props.ui.createLayer.mock.callCount(), 0);
      resolveFn();
      await flushPromises();
      assert.ok(props.ui.createLayer.mock.callCount() > 0);
    });

    it('clears processingPromise when it is still the same promise after resolution', async () => {
      setupDefaultMocks();
      let resolveFn;
      const processingPromise = new Promise((resolve) => { resolveFn = resolve; });
      const props = buildProps();
      props.ui.processingPromise = processingPromise;
      renderComponent(props);
      resolveFn();
      await flushPromises();
      assert.equal(props.ui.processingPromise, null);
    });

    it('does not clear processingPromise when it changed during await', async () => {
      setupDefaultMocks();
      let resolveFn;
      const processingPromise = new Promise((resolve) => { resolveFn = resolve; });
      const props = buildProps();
      props.ui.processingPromise = processingPromise;
      renderComponent(props);
      const newPromise = Promise.resolve();
      props.ui.processingPromise = newPromise;
      resolveFn();
      await flushPromises();
      assert.equal(props.ui.processingPromise, newPromise);
    });

    it('skips non-visible layers', async () => {
      const mapLayer = makeLayer('layer-1', 'tile', 'daily');
      const collection = makeCollection([mapLayer]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));
      getAllActiveLayers.mock.mockImplementation(returns([makeDef('layer-1', 'tile', 'daily', { visible: false })]));

      const props = buildProps();
      renderComponent(props);
      await flushPromises();
      assert.equal(props.ui.createLayer.mock.callCount(), 0);
    });

    it('skips layers not found in the map layer collection', async () => {
      const collection = makeCollection([]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));
      getAllActiveLayers.mock.mockImplementation(returns([makeDef('missing-layer', 'tile', 'daily')]));

      const props = buildProps();
      renderComponent(props);
      await flushPromises();
      assert.equal(props.ui.createLayer.mock.callCount(), 0);
    });

    it('skips setAt if a newer appliedSeq already exists on the layer', async () => {
      // dateUpdateSeq starts at 0, increments to 1 inside updateDate (mySeq=1).
      // appliedSeq must be strictly greater than mySeq to trigger the skip, so use 9999.
      const mapLayer = {
        wv: { id: 'layer-1', def: { id: 'layer-1', type: 'tile', period: 'daily' }, appliedSeq: 9999 },
      };
      const collection = makeCollection([mapLayer]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getAllActiveLayers.mock.mockImplementation(returns([makeDef('layer-1', 'tile', 'daily')]));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const props = buildProps();
      renderComponent(props);
      await flushPromises();
      assert.equal(collection.setAt.mock.callCount(), 0);
    });

    it('handles granule-type layers using getGranuleCount', async () => {
      const granuleLayer = makeLayer('granule-1', 'granule', 'daily');
      const collection = makeCollection([granuleLayer]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getAllActiveLayers.mock.mockImplementation(returns([makeDef('granule-1', 'granule', 'daily')]));
      getActiveLayers.mock.mockImplementation(returns([]));
      getGranuleCount.mock.mockImplementation(() => 20);
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const props = buildProps();
      renderComponent(props);
      await flushPromises();
      assertCalledWith(getGranuleCount, props.granuleState, 'granule-1');
    });

    it('uses previousLayer option for non-granule temporal layers', async () => {
      setupDefaultMocks();
      const props = buildProps();
      renderComponent(props);
      await flushPromises();
      assertCalledWith(
        props.ui.createLayer,
        match.anything(),
        match.objectContaining({ previousLayer: match.anything() }),
      );
    });

    it('calls setStyleFunction for layers with vectorStyles config', async () => {
      const def = { ...makeDef('layer-1', 'tile', 'daily'), vectorStyle: { id: 'vs-1' } };
      const mapLayer = makeLayer('layer-1', 'tile', 'daily');
      const collection = makeCollection([mapLayer]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getAllActiveLayers.mock.mockImplementation(returns([def]));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const props = buildProps();
      props.config = { vectorStyles: { 'vs-1': {} } };

      renderComponent(props);
      await flushPromises();
      assert.ok(setStyleFunction.mock.callCount() > 0);
    });

    it('does not call setStyleFunction when config has no vectorStyles', async () => {
      const def = { ...makeDef('layer-1', 'tile', 'daily'), vectorStyle: { id: 'vs-1' } };
      const mapLayer = makeLayer('layer-1', 'tile', 'daily');
      const collection = makeCollection([mapLayer]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getAllActiveLayers.mock.mockImplementation(returns([def]));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const props = buildProps();
      props.config = { vectorStyles: null };

      renderComponent(props);
      await flushPromises();
      assert.equal(setStyleFunction.mock.callCount(), 0);
    });

    it('increments dateUpdateSeq on each updateDate call', async () => {
      setupDefaultMocks();
      const props = buildProps();
      props.ui.dateUpdateSeq = 0;
      renderComponent(props);
      await flushPromises();
      assert.equal(props.ui.dateUpdateSeq, 1);
    });

    it('does not call updateLayerVisibilities a second time when stale after createLayer', async () => {
      setupDefaultMocks();
      const props = buildProps();
      let called = false;
      props.ui.createLayer = mock.fn(async () => {
        props.ui.dateUpdateSeq += 1;
        called = true;
        return { wv: {} };
      });

      renderComponent(props);
      await flushPromises();
      assert.equal(called, true);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
    });

    it('skips freshIndex update when freshIndex is -1 after await in non-compare mode', async () => {
      const layer = makeLayer('layer-1', 'tile', 'daily');
      let items = [layer];
      const collection = {
        getArray: () => items,
        setAt: mock.fn(),
      };
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getAllActiveLayers.mock.mockImplementation(returns([makeDef('layer-1', 'tile', 'daily')]));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const props = buildProps();
      props.ui.createLayer = mock.fn(async () => {
        items = [];
        return { wv: {} };
      });

      renderComponent(props);
      await flushPromises();
      assert.equal(collection.setAt.mock.callCount(), 0);
    });
  });

  describe('actionSwitch — TOGGLE_LAYER_VISIBILITY', () => {
    it('calls updateDate with outOfStep=false', async () => {
      setupDefaultMocks();
      const props = buildProps({ action: { type: layerConstants.TOGGLE_LAYER_VISIBILITY } });
      renderComponent(props);
      await flushPromises();
      assert.ok(props.ui.createLayer.mock.callCount() > 0);
    });
  });

  describe('actionSwitch — TOGGLE_OVERLAY_GROUP_VISIBILITY', () => {
    it('calls updateDate with outOfStep=false', async () => {
      setupDefaultMocks();
      const props = buildProps({
        action: { type: layerConstants.TOGGLE_OVERLAY_GROUP_VISIBILITY },
      });
      renderComponent(props);
      await flushPromises();
      assert.ok(props.ui.createLayer.mock.callCount() > 0);
    });
  });

  describe('actionSwitch — ADD_GRANULE_DATE_RANGES', () => {
    it('calls updateLayerVisibilities immediately', () => {
      setupDefaultMocks();
      const props = buildProps({ action: { type: layerConstants.ADD_GRANULE_DATE_RANGES } });
      renderComponent(props);
      assert.ok(props.updateLayerVisibilities.mock.callCount() > 0);
    });

    it('increments cmrRebuildSeq', () => {
      setupDefaultMocks();
      const props = buildProps({ action: { type: layerConstants.ADD_GRANULE_DATE_RANGES } });
      props.ui.cmrRebuildSeq = 0;
      renderComponent(props);
      assert.equal(props.ui.cmrRebuildSeq, 1);
    });

    it('calls updateLayerVisibilities a second time after rebuild when not stale', async () => {
      setupDefaultMocks();
      const props = buildProps({ action: { type: layerConstants.ADD_GRANULE_DATE_RANGES } });
      renderComponent(props);
      await flushPromises();
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 2);
    });

    it('does not call updateLayerVisibilities a second time when stale', async () => {
      setupDefaultMocks();
      const props = buildProps({ action: { type: layerConstants.ADD_GRANULE_DATE_RANGES } });
      props.ui.cmrRebuildSeq = 0;
      renderComponent(props);
      props.ui.cmrRebuildSeq = 99;
      await flushPromises();
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
    });

    it('calls rebuildEmptyNonCompareGranules and rebuilds a pending granule', async () => {
      const granuleLayerWv = {
        id: 'g-1',
        def: { id: 'g-1', type: 'granule' },
        pendingCmrRebuild: true,
        cmrRebuildAttempts: 0,
      };
      const olLayer = { wv: granuleLayerWv };
      const collection = makeCollection([olLayer]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getActiveLayers.mock.mockImplementation(returns([]));
      getGranuleCount.mock.mockImplementation(() => 20);
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const props = buildProps({
        action: { type: layerConstants.ADD_GRANULE_DATE_RANGES },
        isCompareActive: false,
      });
      const createdLayer = { wv: { id: 'g-1', def: { id: 'g-1' } } };
      props.ui.createLayer = mock.fn(resolves(createdLayer));
      props.ui.selected = {};

      renderComponent(props);
      await flushPromises();
      assert.ok(props.ui.createLayer.mock.callCount() > 0);
    });

    it('skips non-compare granule rebuild when ui.selected is null', async () => {
      const granuleLayerWv = {
        id: 'g-1',
        def: { id: 'g-1', type: 'granule' },
        pendingCmrRebuild: true,
        cmrRebuildAttempts: 0,
      };
      const collection = makeCollection([{ wv: granuleLayerWv }]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const props = buildProps({
        action: { type: layerConstants.ADD_GRANULE_DATE_RANGES },
        isCompareActive: false,
      });
      props.ui.selected = null;

      renderComponent(props);
      await flushPromises();
      assert.equal(props.ui.createLayer.mock.callCount(), 0);
    });

    it('skips granule rebuild when cmrRebuildAttempts >= MAX_CMR_REBUILD_ATTEMPTS (3)', async () => {
      const granuleLayerWv = {
        id: 'g-1',
        def: { id: 'g-1', type: 'granule' },
        pendingCmrRebuild: true,
        cmrRebuildAttempts: 3,
      };
      const collection = makeCollection([{ wv: granuleLayerWv }]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const props = buildProps({
        action: { type: layerConstants.ADD_GRANULE_DATE_RANGES },
        isCompareActive: false,
      });
      props.ui.selected = {};

      renderComponent(props);
      await flushPromises();
      assert.equal(props.ui.createLayer.mock.callCount(), 0);
    });

    it('skips non-compare granule rebuild when layer is not a granule type', async () => {
      const layerWv = {
        id: 'tile-1',
        def: { id: 'tile-1', type: 'tile' },
        pendingCmrRebuild: true,
        cmrRebuildAttempts: 0,
      };
      const collection = makeCollection([{ wv: layerWv }]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const props = buildProps({
        action: { type: layerConstants.ADD_GRANULE_DATE_RANGES },
        isCompareActive: false,
      });
      props.ui.selected = {};

      renderComponent(props);
      await flushPromises();
      assert.equal(props.ui.createLayer.mock.callCount(), 0);
    });

    it('calls rebuildAllEmptyCompareGranules when compare is active', async () => {
      const granuleLayerWv = {
        id: 'g-1',
        def: { id: 'g-1', type: 'granule' },
        pendingCmrRebuild: true,
        cmrRebuildAttempts: 0,
      };
      const olLayer = { wv: granuleLayerWv, get: mock.fn() };
      const groupCollection = makeCollection([olLayer]);
      const groupLayer = {
        get: mock.fn((k) => (k === 'group' ? 'active' : undefined)),
        getLayers: () => groupCollection,
      };
      const allGroupsCollection = makeCollection([groupLayer]);

      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const createdLayer = { wv: { id: 'g-1', def: { id: 'g-1' } } };
      const createLayer = mock.fn(resolves(createdLayer));

      const props = buildProps({
        action: { type: layerConstants.ADD_GRANULE_DATE_RANGES },
        isCompareActive: true,
        activeString: 'active',
      });
      props.ui.createLayer = createLayer;
      props.ui.selected = { getLayers: () => allGroupsCollection };

      renderComponent(props);
      await flushPromises();
      assert.ok(createLayer.mock.callCount() > 0);
    });

    it('rebuilds both active and activeB compare granule groups', async () => {
      const makeGranuleGroup = (groupName) => {
        const olLayer = {
          wv: {
            id: `g-${groupName}`,
            def: { id: `g-${groupName}`, type: 'granule' },
            pendingCmrRebuild: true,
            cmrRebuildAttempts: 0,
          },
          get: mock.fn(),
        };
        const groupCollection = makeCollection([olLayer]);
        return {
          get: mock.fn((k) => (k === 'group' ? groupName : undefined)),
          getLayers: () => groupCollection,
        };
      };

      const activeGroup = makeGranuleGroup('active');
      const activeBGroup = makeGranuleGroup('activeB');
      const allGroupsCollection = makeCollection([activeGroup, activeBGroup]);

      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const createLayer = mock.fn(resolves({ wv: { id: 'g', def: { id: 'g' } } }));

      const props = buildProps({
        action: { type: layerConstants.ADD_GRANULE_DATE_RANGES },
        isCompareActive: true,
        activeString: 'active',
      });
      props.ui.createLayer = createLayer;
      props.ui.selected = { getLayers: () => allGroupsCollection };

      renderComponent(props);
      await flushPromises();
      assert.equal(createLayer.mock.callCount(), 2);
    });

    it('skips compare group not found in allGroups', async () => {
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const createLayer = mock.fn(resolves({ wv: {} }));
      const props = buildProps({
        action: { type: layerConstants.ADD_GRANULE_DATE_RANGES },
        isCompareActive: true,
        activeString: 'active',
      });
      props.ui.createLayer = createLayer;
      props.ui.selected = { getLayers: () => makeCollection([]) };

      renderComponent(props);
      await flushPromises();
      assert.equal(createLayer.mock.callCount(), 0);
    });

    it('waits for processingPromise before rebuilding compare granules', async () => {
      let resolveFn;
      const processingPromise = new Promise((resolve) => { resolveFn = resolve; });

      const olLayer = {
        wv: {
          id: 'g-1',
          def: { id: 'g-1', type: 'granule' },
          pendingCmrRebuild: true,
          cmrRebuildAttempts: 0,
        },
        get: mock.fn(),
      };
      const groupCollection = makeCollection([olLayer]);
      const groupLayer = {
        get: mock.fn((k) => (k === 'group' ? 'active' : undefined)),
        getLayers: () => groupCollection,
      };
      const allGroupsCollection = makeCollection([groupLayer]);

      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const createLayer = mock.fn(resolves({ wv: { id: 'g-1', def: { id: 'g-1' } } }));

      const props = buildProps({
        action: { type: layerConstants.ADD_GRANULE_DATE_RANGES },
        isCompareActive: true,
        activeString: 'active',
      });
      props.ui.processingPromise = processingPromise;
      props.ui.createLayer = createLayer;
      props.ui.selected = { getLayers: () => allGroupsCollection };

      renderComponent(props);
      assert.equal(createLayer.mock.callCount(), 0);
      resolveFn();
      await flushPromises();
      assert.ok(createLayer.mock.callCount() > 0);
    });

    it('skips compare rebuild when stale after processingPromise resolves', async () => {
      let resolveFn;
      const processingPromise = new Promise((resolve) => { resolveFn = resolve; });

      const olLayer = {
        wv: {
          id: 'g-1',
          def: { id: 'g-1', type: 'granule' },
          pendingCmrRebuild: true,
          cmrRebuildAttempts: 0,
        },
        get: mock.fn(),
      };
      const groupCollection = makeCollection([olLayer]);
      const groupLayer = {
        get: mock.fn((k) => (k === 'group' ? 'active' : undefined)),
        getLayers: () => groupCollection,
      };
      const allGroupsCollection = makeCollection([groupLayer]);

      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const createLayer = mock.fn(resolves({ wv: {} }));
      const props = buildProps({
        action: { type: layerConstants.ADD_GRANULE_DATE_RANGES },
        isCompareActive: true,
        activeString: 'active',
      });
      props.ui.processingPromise = processingPromise;
      props.ui.cmrRebuildSeq = 0;
      props.ui.createLayer = createLayer;
      props.ui.selected = { getLayers: () => allGroupsCollection };

      renderComponent(props);
      props.ui.cmrRebuildSeq = 99;
      resolveFn();
      await flushPromises();
      assert.equal(createLayer.mock.callCount(), 0);
    });
  });

  describe('compare mode — updateCompareLayer', () => {
    const buildCompareProps = (layerDef) => {
      const mapLayer = makeLayer(layerDef.id, layerDef.type, layerDef.period);
      const collection = makeCollection([mapLayer]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getAllActiveLayers.mock.mockImplementation(returns([layerDef]));
      getActiveLayers.mock.mockImplementation(returns([]));
      getGranuleCount.mock.mockImplementation(() => 20);
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const freshOlLayer = { wv: { id: layerDef.id, def: { id: layerDef.id } }, get: mock.fn() };
      const activeGroupCollection = makeCollection([freshOlLayer]);
      const activeGroupLayer = {
        get: mock.fn((k) => (k === 'group' ? 'active' : undefined)),
        getLayers: () => activeGroupCollection,
      };
      const allGroupsCollection = makeCollection([activeGroupLayer]);

      const createdLayer = { wv: { id: layerDef.id, def: { id: layerDef.id } } };
      const createLayer = mock.fn(resolves(createdLayer));

      const props = buildProps({
        action: { type: dateConstants.SELECT_DATE, outOfStep: false },
        isCompareActive: true,
        activeString: 'active',
      });
      props.ui.createLayer = createLayer;
      props.ui.selected = { getLayers: () => allGroupsCollection };

      return {
        props, createdLayer, createLayer, activeGroupCollection,
      };
    };

    it('calls createLayer for a temporal tile compare layer', async () => {
      const { props, createLayer } = buildCompareProps(makeDef('layer-1', 'tile', 'daily'));
      renderComponent(props);
      await flushPromises();
      assert.ok(createLayer.mock.callCount() > 0);
    });

    it('calls createLayer for a granule compare layer', async () => {
      const { props, createLayer } = buildCompareProps(makeDef('granule-1', 'granule', 'daily'));
      renderComponent(props);
      await flushPromises();
      assert.ok(createLayer.mock.callCount() > 0);
    });

    it('calls compareMapUi.update after successfully setting the layer', async () => {
      const { props } = buildCompareProps(makeDef('layer-1', 'tile', 'daily'));
      renderComponent(props);
      await flushPromises();
      assertCalledWith(props.compareMapUi.update, 'active');
    });

    it('uses selectedB date key when group is activeB', async () => {
      const layerDef = makeDef('layer-1', 'tile', 'daily');
      const mapLayer = makeLayer('layer-1', 'tile', 'daily');
      const collection = makeCollection([mapLayer]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getAllActiveLayers.mock.mockImplementation(returns([layerDef]));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const freshOlLayer = { wv: { id: 'layer-1', def: { id: 'layer-1' } }, get: mock.fn() };
      const activeBGroupCollection = makeCollection([freshOlLayer]);
      const activeBGroupLayer = {
        get: mock.fn((k) => (k === 'group' ? 'activeB' : undefined)),
        getLayers: () => activeBGroupCollection,
      };
      const allGroupsCollection = makeCollection([activeBGroupLayer]);

      const createLayer = mock.fn(resolves({ wv: { id: 'layer-1', def: { id: 'layer-1' } } }));

      const props = buildProps({
        action: { type: dateConstants.SELECT_DATE, outOfStep: false },
        isCompareActive: true,
        activeString: 'activeB',
      });
      props.ui.createLayer = createLayer;
      props.ui.selected = { getLayers: () => allGroupsCollection };

      renderComponent(props);
      await flushPromises();
      assertCalledWith(getSelectedDate, props.dateCompareState, 'selectedB');
    });

    it('skips setAt when freshIndex is -1 after await', async () => {
      const layerDef = makeDef('layer-1', 'tile', 'daily');
      const mapLayer = makeLayer('layer-1', 'tile', 'daily');
      const collection = makeCollection([mapLayer]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getAllActiveLayers.mock.mockImplementation(returns([layerDef]));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const emptyGroupCollection = makeCollection([]);
      const activeGroupLayer = {
        get: mock.fn((k) => (k === 'group' ? 'active' : undefined)),
        getLayers: () => emptyGroupCollection,
      };
      const allGroupsCollection = makeCollection([activeGroupLayer]);

      const createLayer = mock.fn(resolves({ wv: { id: 'layer-1', def: { id: 'layer-1' } } }));

      const props = buildProps({
        action: { type: dateConstants.SELECT_DATE, outOfStep: false },
        isCompareActive: true,
        activeString: 'active',
      });
      props.ui.createLayer = createLayer;
      props.ui.selected = { getLayers: () => allGroupsCollection };

      renderComponent(props);
      await flushPromises();
      assert.equal(emptyGroupCollection.setAt.mock.callCount(), 0);
    });

    it('skips setAt when existing layer has a higher appliedSeq', async () => {
      const { props, activeGroupCollection } = buildCompareProps(makeDef('layer-1', 'tile', 'daily'));
      const existingLayer = activeGroupCollection.getArray()[0];
      existingLayer.wv = { ...existingLayer.wv, appliedSeq: 9999 };

      renderComponent(props);
      await flushPromises();
      assert.equal(activeGroupCollection.setAt.mock.callCount(), 0);
    });

    it('does not call compareMapUi.update when ui.selected is null and layers collection is empty', async () => {
      const layerDef = makeDef('layer-1', 'tile', 'daily');
      const collection = makeCollection([]);
      getActiveLayerGroup.mock.mockImplementation(returns({ getLayers: () => collection }));
      getAllActiveLayers.mock.mockImplementation(returns([layerDef]));
      getActiveLayers.mock.mockImplementation(returns([]));
      getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));

      const props = buildProps({
        action: { type: dateConstants.SELECT_DATE, outOfStep: false },
        isCompareActive: true,
        activeString: 'active',
      });
      props.ui.selected = null;

      renderComponent(props);
      await flushPromises();
      assert.equal(props.compareMapUi.update.mock.callCount(), 0);
    });
  });
});
