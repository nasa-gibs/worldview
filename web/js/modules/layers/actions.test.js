import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';
import configureMockStore from 'redux-mock-store';
import { thunk } from 'redux-thunk';

mock.module('../../map/granule/util', {
  cache: true,
  exports: {
    getGranuleFootprints: mock.fn(),
  },
});
mock.module('./selectors', {
  cache: true,
  exports: {
    default: {
      ...require('./selectors'),
      activateLayersForEventCategory: mock.fn(),
      findEventLayers: mock.fn(),
      getGranuleLayer: mock.fn(),
    },
  },
});
mock.module('./util', {
  cache: true,
  exports: {
    default: {
      ...require('./util'),
      getOverlayGroups: mock.fn(),
      getLayersFromGroups: mock.fn(),
    },
  },
});

const { default: fixtures } = require('../../fixtures');
const {
  removeLayer,
  removeGroup,
  toggleOverlayGroups,
  reorderLayers,
  reorderOverlayGroups,
  toggleVisibility,
  toggleGroupVisibility,
  toggleGroupCollapsed,
  setOpacity,
  hideLayers,
  showLayers,
  addLayer: addLayerAction,
  initSecondLayerGroup,
  syncSecondLayerGroup,
  addTEMPODateRanges,
  addGranuleDateRanges,
  updateCollection,
  activateLayersForEventCategory,
  updateGranuleLayerState,
  updateGranuleLayerOptions,
  resetGranuleLayerDates,
  changeGranuleSatelliteInstrumentGroup,
  updateBandCombination,
} = require('./actions');
const LAYER_CONSTANTS = require('./constants');
const { getOverlayGroups, getLayersFromGroups } = require('./util');
const {
  addLayer,
  activateLayersForEventCategory: activateLayersForEventCategorySelector,
  findEventLayers,
  getLayers,
  getGranuleLayer,
} = require('./selectors');
const { getGranuleFootprints } = require('../../map/granule/util');

const mockStore = configureMockStore([thunk]);

const config = fixtures.config();

function getState(layers, overrides = {}) {
  return {
    config,
    proj: { id: 'geographic', selected: config.projections.geographic },
    layers: {
      active: {
        prevLayers: [],
        groupOverlays: true,
        layers,
        overlayGroups: [
          {
            groupName: 'AOD',
            layers: ['aqua-aod', 'terra-aod'],
            collapsed: false,
          },
        ],
        granuleFootprints: {},
        granuleLayers: {},
        granulePlatform: '',
      },
      activeB: {
        layers,
        granuleLayers: {},
      },
      granuleFootprints: {},
      layerConfig: config.layers,
    },
    compare: {
      activeString: 'active',
      active: false,
      ...overrides.compare,
    },
    ...overrides,
  };
}

function addMockLayer(layerId, layerArray) {
  return addLayer(
    layerId,
    layerArray,
    config.layers,
    {},
    getLayers(getState(layerArray), { group: 'all' }, layerArray).overlays.length,
  );
}

describe('Layer actions', () => {
  let layers;
  let store;

  beforeEach(() => {
    clearAllMocks();
    layers = [];
    layers = addLayer('terra-cr', [], config.layers, {}, 0);
    layers = addMockLayer('aqua-cr', layers);
    layers = addMockLayer('terra-aod', layers);
    layers = addMockLayer('aqua-aod', layers);
    store = mockStore(getState(layers));
  });

  test('initSecondLayerGroup returns correct action object [layers-action-init-second-group]', () => {
    const action = initSecondLayerGroup();
    assert.deepEqual(action, { type: LAYER_CONSTANTS.INIT_SECOND_LAYER_GROUP });
  });

  test('syncSecondLayerGroup returns correct action object [layers-action-sync-second-group]', () => {
    const ids = ['terra-cr', 'aqua-cr'];
    const action = syncSecondLayerGroup(ids);
    assert.deepEqual(action, {
      type: LAYER_CONSTANTS.SYNC_SECOND_LAYER_GROUP,
      lastExitALayerIds: ids,
    });
  });

  test('updateCollection returns correct action object [layers-action-update-collection]', () => {
    const collection = { id: 'C1234', title: 'Test Collection' };
    const action = updateCollection(collection);
    assert.deepEqual(action, {
      type: LAYER_CONSTANTS.UPDATE_COLLECTION,
      payload: collection,
    });
  });

  test('REMOVE_LAYER removes layer by id [layers-action-remove-layer-by-id]', () => {
    const def = layers[0];
    store.dispatch(removeLayer('aqua-aod'));
    const actionResponse = store.getActions()[0];
    assert.deepEqual(actionResponse, {
      type: LAYER_CONSTANTS.REMOVE_LAYER,
      activeString: 'active',
      layersToRemove: [def],
      layers: [layers[1], layers[2], layers[3]],
      granuleLayers: {},
    });
  });

  test('REMOVE_LAYER does nothing on non-existent id [layers-action-remove-layer-no-id]', () => {
    store.dispatch(removeLayer('INVALID TEST LAYER ID'));
    assert.equal(store.getActions()[0], undefined);
  });

  test('REMOVE_GROUP removes each layer in group [layers-action-remove-group]', () => {
    store.dispatch(removeGroup(['terra-aod', 'aqua-aod']));
    assert.deepEqual(store.getActions()[0], {
      type: LAYER_CONSTANTS.REMOVE_GROUP,
      activeString: 'active',
      layersToRemove: [layers[0], layers[1]],
      layers: [layers[2], layers[3]],
      granuleLayers: {},
    });
  });

  test('REORDER_LAYERS dispatches correct action [layers-action-reorder-layers]', () => {
    const reordered = [layers[3], layers[2], layers[1], layers[0]];
    store.dispatch(reorderLayers(reordered));
    assert.deepEqual(store.getActions()[0], {
      type: LAYER_CONSTANTS.REORDER_LAYERS,
      activeString: 'active',
      layers: reordered,
    });
  });

  test('REORDER_OVERLAY_GROUPS dispatches correct action [layers-action-reorder-overlay-groups]', () => {
    const groups = [{ groupName: 'AOD', layers: ['aqua-aod', 'terra-aod'], collapsed: false }];
    store.dispatch(reorderOverlayGroups(layers, groups));
    assert.deepEqual(store.getActions()[0], {
      type: LAYER_CONSTANTS.REORDER_OVERLAY_GROUPS,
      activeString: 'active',
      layers,
      overlayGroups: groups,
    });
  });

  test('TOGGLE_LAYER_VISIBILITY dispatches correct action [layers-action-toggle-visibility]', () => {
    store.dispatch(toggleVisibility('aqua-aod', false));
    assert.deepEqual(store.getActions()[0], {
      type: LAYER_CONSTANTS.TOGGLE_LAYER_VISIBILITY,
      id: 'aqua-aod',
      visible: false,
      activeString: 'active',
    });
  });

  test('TOGGLE_LAYER_VISIBILITY dispatches correct action when setting visible true [layers-action-toggle-visibility-true]', () => {
    store.dispatch(toggleVisibility('terra-cr', true));
    assert.deepEqual(store.getActions()[0], {
      type: LAYER_CONSTANTS.TOGGLE_LAYER_VISIBILITY,
      id: 'terra-cr',
      visible: true,
      activeString: 'active',
    });
  });

  test('TOGGLE_OVERLAY_GROUP_VISIBILITY dispatches correct action [layers-action-toggle-group-visibility]', () => {
    store.dispatch(toggleGroupVisibility(['aqua-aod', 'terra-aod'], false));
    const actionResponse = store.getActions()[0];
    assert.equal(actionResponse.type, LAYER_CONSTANTS.TOGGLE_OVERLAY_GROUP_VISIBILITY);
    assert.equal(actionResponse.activeString, 'active');
    const updatedAqua = actionResponse.layers.find((l) => l.id === 'aqua-aod');
    const updatedTerra = actionResponse.layers.find((l) => l.id === 'terra-aod');
    assert.equal(updatedAqua.visible, false);
    assert.equal(updatedTerra.visible, false);
  });

  test('TOGGLE_OVERLAY_GROUP_VISIBILITY only modifies layers in the given ids [layers-action-toggle-group-visibility-partial]', () => {
    store.dispatch(toggleGroupVisibility(['aqua-aod'], true));
    const actionResponse = store.getActions()[0];
    const untouched = actionResponse.layers.find((l) => l.id === 'terra-aod');
    assert.equal(untouched.visible, true);
  });

  test('TOGGLE_COLLAPSE_OVERLAY_GROUP dispatches correct action [layers-action-toggle-group-collapsed]', () => {
    store.dispatch(toggleGroupCollapsed('AOD', true));
    assert.deepEqual(store.getActions()[0], {
      type: LAYER_CONSTANTS.TOGGLE_COLLAPSE_OVERLAY_GROUP,
      groupName: 'AOD',
      activeString: 'active',
      collapsed: true,
    });
  });

  test('TOGGLE_COLLAPSE_OVERLAY_GROUP dispatches correct action when expanding [layers-action-toggle-group-collapsed-false]', () => {
    store.dispatch(toggleGroupCollapsed('AOD', false));
    assert.deepEqual(store.getActions()[0], {
      type: LAYER_CONSTANTS.TOGGLE_COLLAPSE_OVERLAY_GROUP,
      groupName: 'AOD',
      activeString: 'active',
      collapsed: false,
    });
  });

  test('UPDATE_OPACITY dispatches correct action [layers-action-set-opacity]', () => {
    store.dispatch(setOpacity('aqua-aod', 0.5));
    assert.deepEqual(store.getActions()[0], {
      type: LAYER_CONSTANTS.UPDATE_OPACITY,
      id: 'aqua-aod',
      opacity: 0.5,
      activeString: 'active',
    });
  });

  test('setOpacity coerces opacity to number [layers-action-set-opacity-coerce]', () => {
    store.dispatch(setOpacity('aqua-aod', '0.3'));
    assert.equal(store.getActions()[0].opacity, 0.3);
  });

  test('setOpacity does nothing on non-existent id [layers-action-set-opacity-no-id]', () => {
    store.dispatch(setOpacity('INVALID LAYER ID', 0.5));
    assert.equal(store.getActions()[0], undefined);
  });

  test('hideLayers dispatches TOGGLE_LAYER_VISIBILITY false for each layer [layers-action-hide-layers]', () => {
    store.dispatch(hideLayers([layers[0], layers[1]]));
    const actions = store.getActions();
    assert.equal(actions.length, 2);
    assert.equal(actions[0].type, LAYER_CONSTANTS.TOGGLE_LAYER_VISIBILITY);
    assert.equal(actions[0].visible, false);
    assert.equal(actions[1].visible, false);
  });

  test('hideLayers sets the correct layer ids [layers-action-hide-layers-ids]', () => {
    store.dispatch(hideLayers([layers[0], layers[1]]));
    const actions = store.getActions();
    assert.equal(actions[0].id, layers[0].id);
    assert.equal(actions[1].id, layers[1].id);
  });

  test('showLayers dispatches TOGGLE_LAYER_VISIBILITY true for each layer [layers-action-show-layers]', () => {
    store.dispatch(showLayers([layers[0], layers[1]]));
    const actions = store.getActions();
    assert.equal(actions.length, 2);
    assert.equal(actions[0].type, LAYER_CONSTANTS.TOGGLE_LAYER_VISIBILITY);
    assert.equal(actions[0].visible, true);
    assert.equal(actions[1].visible, true);
  });

  test('showLayers sets the correct layer ids [layers-action-show-layers-ids]', () => {
    store.dispatch(showLayers([layers[0], layers[1]]));
    const actions = store.getActions();
    assert.equal(actions[0].id, layers[0].id);
    assert.equal(actions[1].id, layers[1].id);
  });

  test('ADD_LAYER dispatches correct action [layers-action-add-layer]', () => {
    store.dispatch(addLayerAction('terra-cr'));
    const actionResponse = store.getActions()[0];
    assert.equal(actionResponse.type, LAYER_CONSTANTS.ADD_LAYER);
    assert.equal(actionResponse.id, 'terra-cr');
    assert.equal(actionResponse.activeString, 'active');
  });

  test('ADD_LAYER dispatches with a layers array [layers-action-add-layer-has-layers]', () => {
    store.dispatch(addLayerAction('terra-cr'));
    const actionResponse = store.getActions()[0];
    assert.equal(Array.isArray(actionResponse.layers), true);
  });

  test('TOGGLE_OVERLAY_GROUPS when grouped uses getLayersFromGroups when prevLayers is empty [layers-action-toggle-group]', () => {
    getLayersFromGroups.mock.mockImplementation(returns(layers));
    store.dispatch(toggleOverlayGroups());
    const actionResponse = store.getActions()[0];
    assert.deepEqual(actionResponse, {
      type: LAYER_CONSTANTS.TOGGLE_OVERLAY_GROUPS,
      activeString: 'active',
      groupOverlays: false,
      layers,
      overlayGroups: [],
    });
  });

  test('TOGGLE_OVERLAY_GROUPS when grouped uses prevLayers when non-empty [layers-action-toggle-group-prev-layers]', () => {
    const prevLayerState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: {
          ...getState(layers).layers.active,
          groupOverlays: true,
          prevLayers: layers,
        },
      },
    };
    const prevLayerStore = mockStore(prevLayerState);
    prevLayerStore.dispatch(toggleOverlayGroups());
    const actionResponse = prevLayerStore.getActions()[0];
    assert.equal(actionResponse.type, LAYER_CONSTANTS.TOGGLE_OVERLAY_GROUPS);
    assert.equal(actionResponse.groupOverlays, false);
    assert.deepEqual(actionResponse.layers, layers);
  });

  test('TOGGLE_OVERLAY_GROUPS when ungrouped re-groups layers [layers-action-toggle-group-enable]', () => {
    const regroupedLayers = [layers[0], layers[1]];
    const groups = [{ groupName: 'AOD', layers: ['aqua-aod', 'terra-aod'], collapsed: false }];
    getOverlayGroups.mock.mockImplementation(returns(groups));
    getLayersFromGroups.mock.mockImplementation(returns(regroupedLayers));
    const ungroupedState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: {
          ...getState(layers).layers.active,
          groupOverlays: false,
          prevLayers: [],
          overlayGroups: [],
        },
      },
    };
    const ungroupedStore = mockStore(ungroupedState);
    ungroupedStore.dispatch(toggleOverlayGroups());
    const actionResponse = ungroupedStore.getActions()[0];
    assert.equal(actionResponse.type, LAYER_CONSTANTS.TOGGLE_OVERLAY_GROUPS);
    assert.equal(actionResponse.groupOverlays, true);
    assert.deepEqual(actionResponse.layers, regroupedLayers);
    assert.deepEqual(actionResponse.overlayGroups, groups);
    assert.deepEqual(actionResponse.prevLayers, layers);
  });

  test('activateLayersForEventCategory dispatches ADD_LAYERS_FOR_EVENT [layers-action-activate-layers-for-event-category]', () => {
    const originalLayer = { id: 'terra-cr', group: 'baselayers' };
    const eventLayer = { id: 'MODIS_Terra_Thermal_Anomalies_All', group: 'overlays', eventLayer: true };
    activateLayersForEventCategorySelector.mock.mockImplementation(
      returns([originalLayer, eventLayer]),
    );
    findEventLayers.mock.mockImplementation(returns([eventLayer]));
    getOverlayGroups.mock.mockImplementation(returns([]));
    store.dispatch(activateLayersForEventCategory('fires'));
    const [action] = store.getActions();
    assert.equal(action.type, LAYER_CONSTANTS.ADD_LAYERS_FOR_EVENT);
    assert.equal(action.activeString, 'active');
    assert.deepEqual(action.layers, [originalLayer, eventLayer]);
    assert.deepEqual(action.eventLayers, [eventLayer]);
  });

  test('activateLayersForEventCategory sets overlayGroups collapsed true [layers-action-activate-layers-for-event-category-collapsed]', () => {
    const eventLayer = { id: 'MODIS_Terra_Thermal_Anomalies_All', group: 'overlays', eventLayer: true };
    const group = { groupName: 'Fires', layers: [eventLayer.id], collapsed: false };
    activateLayersForEventCategorySelector.mock.mockImplementation(returns([eventLayer]));
    findEventLayers.mock.mockImplementation(returns([eventLayer]));
    getOverlayGroups.mock.mockImplementation(returns([group]));
    store.dispatch(activateLayersForEventCategory('fires'));
    const [action] = store.getActions();
    assert.equal(action.overlayGroups[0].collapsed, true);
  });

  test('ADD_TEMPO_DATE_RANGES dispatches correct action [layers-action-add-tempo-date-ranges]', () => {
    const layer = { id: 'TEMPO_NO2' };
    const ranges = [['2021-01-01', '2021-01-02']];
    store.dispatch(addTEMPODateRanges(layer, ranges, 'active'));
    assert.deepEqual(store.getActions()[0], {
      type: LAYER_CONSTANTS.ADD_TEMPO_DATE_RANGES,
      activeString: 'active',
      id: 'TEMPO_NO2',
      tempoDateRanges: ranges,
    });
  });

  test('ADD_TEMPO_DATE_RANGES dispatches with activeB string [layers-action-add-tempo-date-ranges-active-b]', () => {
    const layer = { id: 'TEMPO_NO2' };
    const ranges = [['2021-01-01', '2021-01-02']];
    store.dispatch(addTEMPODateRanges(layer, ranges, 'activeB'));
    assert.equal(store.getActions()[0].activeString, 'activeB');
  });

  test('addGranuleDateRanges dispatches ADD_GRANULE_DATE_RANGES for active side [layers-action-add-granule-date-ranges]', () => {
    const layerWithGranule = { ...layers[0], granuleDateRanges: null };
    const stateWithGranule = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: {
          ...getState(layers).layers.active,
          layers: [layerWithGranule, ...layers.slice(1)],
        },
        activeB: {
          layers: [layerWithGranule, ...layers.slice(1)],
          granuleLayers: {},
        },
      },
    };
    const granuleStore = mockStore(stateWithGranule);
    const ranges = [['2021-01-01T00:00:00Z', '2021-01-02T00:00:00Z']];
    granuleStore.dispatch(addGranuleDateRanges({ id: layerWithGranule.id }, ranges));
    const actions = granuleStore.getActions();
    assert.equal(actions[0].type, LAYER_CONSTANTS.ADD_GRANULE_DATE_RANGES);
    assert.equal(actions[0].id, layerWithGranule.id);
    assert.equal(actions[0].activeString, 'active');
    assert.deepEqual(actions[0].granuleDateRanges, ranges);
  });

  test('addGranuleDateRanges skips dispatch when layer not found [layers-action-add-granule-date-ranges-no-layer]', () => {
    store.dispatch(addGranuleDateRanges({ id: 'NONEXISTENT_LAYER' }, []));
    assert.equal(store.getActions().length, 0);
  });

  test('addGranuleDateRanges skips dispatch when ranges are equal [layers-action-add-granule-date-ranges-dedup]', () => {
    const ranges = [['2021-01-01T00:00:00Z', '2021-01-02T00:00:00Z']];
    const layerWithRanges = { ...layers[0], granuleDateRanges: ranges };
    const stateWithRanges = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: {
          ...getState(layers).layers.active,
          layers: [layerWithRanges, ...layers.slice(1)],
        },
      },
    };
    const dedupStore = mockStore(stateWithRanges);
    dedupStore.dispatch(addGranuleDateRanges({ id: layerWithRanges.id }, ranges));
    assert.equal(dedupStore.getActions().length, 0);
  });

  test('addGranuleDateRanges syncs to activeB in compare mode [layers-action-add-granule-date-ranges-compare]', () => {
    const ranges = [['2021-01-01T00:00:00Z', '2021-01-02T00:00:00Z']];
    const layerWithGranule = { ...layers[0], granuleDateRanges: null };
    const compareState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: {
          ...getState(layers).layers.active,
          layers: [layerWithGranule, ...layers.slice(1)],
        },
        activeB: {
          layers: [layerWithGranule, ...layers.slice(1)],
          granuleLayers: {},
        },
      },
      compare: { activeString: 'active', active: true },
    };
    const compareStore = mockStore(compareState);
    compareStore.dispatch(addGranuleDateRanges({ id: layerWithGranule.id }, ranges));
    const actions = compareStore.getActions();
    assert.ok(actions.length >= 2);
    assert.equal(actions[0].activeString, 'active');
    assert.equal(actions[1].activeString, 'activeB');
  });

  test('addGranuleDateRanges syncs from activeB to active in compare mode [layers-action-add-granule-date-ranges-compare-b-side]', () => {
    const ranges = [['2021-01-01T00:00:00Z', '2021-01-02T00:00:00Z']];
    const layerWithGranule = { ...layers[0], granuleDateRanges: null };
    const compareState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: {
          ...getState(layers).layers.active,
          layers: [layerWithGranule, ...layers.slice(1)],
        },
        activeB: {
          layers: [layerWithGranule, ...layers.slice(1)],
          granuleLayers: {},
        },
      },
      compare: { activeString: 'activeB', active: true },
    };
    const compareStore = mockStore(compareState);
    compareStore.dispatch(addGranuleDateRanges({ id: layerWithGranule.id }, ranges));
    const actions = compareStore.getActions();
    assert.ok(actions.length >= 2);
    assert.equal(actions[0].activeString, 'activeB');
    assert.equal(actions[1].activeString, 'active');
  });

  test('addGranuleDateRanges skips other side when layer absent from it [layers-action-add-granule-date-ranges-missing-side]', () => {
    const ranges = [['2021-01-01T00:00:00Z', '2021-01-02T00:00:00Z']];
    const layerWithGranule = { ...layers[0], granuleDateRanges: null };
    const compareState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: {
          ...getState(layers).layers.active,
          layers: [layerWithGranule, ...layers.slice(1)],
        },
        activeB: {
          layers: layers.slice(1),
          granuleLayers: {},
        },
      },
      compare: { activeString: 'active', active: true },
    };
    const compareStore = mockStore(compareState);
    compareStore.dispatch(addGranuleDateRanges({ id: layerWithGranule.id }, ranges));
    assert.equal(compareStore.getActions().length, 1);
    assert.equal(compareStore.getActions()[0].activeString, 'active');
  });

  test('RESET_GRANULE_LAYER_OPTIONS dispatches correct action [layers-action-reset-granule-layer-dates]', () => {
    store.dispatch(resetGranuleLayerDates('aqua-aod'));
    assert.deepEqual(store.getActions()[0], {
      type: LAYER_CONSTANTS.RESET_GRANULE_LAYER_OPTIONS,
      id: 'aqua-aod',
      activeKey: 'active',
    });
  });

  test('CHANGE_GRANULE_SATELLITE_INSTRUMENT_GROUP dispatches correct action [layers-action-change-granule-satellite-group]', () => {
    const mockGeometry = { type: 'FeatureCollection', features: [] };
    const granuleState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: {
          ...getState(layers).layers.active,
          granuleLayers: { 'aqua-aod': { geometry: mockGeometry } },
        },
      },
    };
    getGranuleLayer.mock.mockImplementation(returns({ geometry: mockGeometry }));
    const granuleStore = mockStore(granuleState);
    granuleStore.dispatch(changeGranuleSatelliteInstrumentGroup('aqua-aod', 'Aqua / MODIS'));
    assert.deepEqual(granuleStore.getActions()[0], {
      type: LAYER_CONSTANTS.CHANGE_GRANULE_SATELLITE_INSTRUMENT_GROUP,
      granulePlatform: 'Aqua / MODIS',
      geometry: mockGeometry,
      activeKey: 'active',
    });
  });

  test('UPDATE_GRANULE_LAYER_OPTIONS dispatches only for the given layer [layers-action-update-granule-layer-options]', () => {
    const dates = ['2021-01-01', '2021-01-02'];
    const def = { id: 'aqua-aod', subtitle: 'Aqua / MODIS' };
    const count = 20;
    const granuleState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: {
          ...getState(layers).layers.active,
          granuleLayers: {
            'aqua-aod': { count, dates, granulePlatform: 'Aqua / MODIS' },
            'aqua-cr': { count, dates, granulePlatform: 'Aqua / MODIS' },
          },
          granulePlatform: 'Aqua / MODIS',
        },
      },
    };
    const granuleStore = mockStore(granuleState);
    granuleStore.dispatch(updateGranuleLayerOptions(dates, def, count));
    assert.deepEqual(granuleStore.getActions(), [{
      type: LAYER_CONSTANTS.UPDATE_GRANULE_LAYER_OPTIONS,
      id: 'aqua-aod',
      activeKey: 'active',
      dates,
      count,
    }]);
  });

  test('UPDATE_GRANULE_LAYER_OPTIONS dispatches before the layer has granule state [layers-action-update-granule-layer-options-no-state]', () => {
    const granuleState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: {
          ...getState(layers).layers.active,
          granuleLayers: {},
        },
      },
    };
    const granuleStore = mockStore(granuleState);
    granuleStore.dispatch(updateGranuleLayerOptions(null, { id: 'terra-cr', subtitle: 'Terra / MODIS' }, 12));
    const actions = granuleStore.getActions();
    assert.equal(actions.length, 1);
    assert.equal(actions[0].id, 'terra-cr');
    assert.equal(actions[0].count, 12);
  });

  test('updateGranuleLayerState dispatches only ADD_GRANULE_LAYER_DATES when no existing layer [layers-action-update-granule-layer-state-new]', () => {
    const granuleDates = ['2021-01-03T00:00:00Z', '2021-01-02T00:00:00Z'];
    const mockFootprints = { type: 'FeatureCollection', features: [] };
    const mockLayer = {
      wv: {
        id: 'aqua-aod',
        count: 20,
        granuleDates,
        reorderedGranules: null,
        def: { endDate: '2030-01-01T00:00:00Z', subtitle: 'Aqua / MODIS' },
      },
    };
    getGranuleFootprints.mock.mockImplementation(returns(mockFootprints));
    getGranuleLayer.mock.mockImplementation(() => null);
    store.dispatch(updateGranuleLayerState(mockLayer));
    const actions = store.getActions();
    assert.equal(actions.length, 1);
    assert.deepEqual(actions[0], {
      type: LAYER_CONSTANTS.ADD_GRANULE_LAYER_DATES,
      id: 'aqua-aod',
      activeKey: 'active',
      dates: granuleDates,
      granuleFootprints: mockFootprints,
      granulePlatform: 'Aqua / MODIS',
      count: 20,
    });
  });

  test('updateGranuleLayerState writes to the compare side the layer was built for [layers-action-update-granule-layer-state-group]', () => {
    const mockLayer = {
      wv: {
        id: 'aqua-aod',
        group: 'activeB',
        count: 3,
        granuleDates: ['2021-01-03T00:00:00Z'],
        reorderedGranules: null,
        def: { endDate: '2030-01-01T00:00:00Z', subtitle: 'Aqua / MODIS' },
      },
    };
    getGranuleFootprints.mock.mockImplementation(returns({}));
    getGranuleLayer.mock.mockImplementation(() => null);
    store.dispatch(updateGranuleLayerState(mockLayer));
    assertCalledWith(getGranuleLayer, match.anything(), 'aqua-aod', 'activeB');
    assert.equal(store.getActions()[0].activeKey, 'activeB');
  });

  test('updateGranuleLayerState dispatches UPDATE_GRANULE_LAYER_GEOMETRY and ADD_GRANULE_LAYER_DATES when layer exists [layers-action-update-granule-layer-state-existing]', () => {
    const granuleDates = ['2021-01-03T00:00:00Z'];
    const mockFootprints = { type: 'FeatureCollection', features: [] };
    const mockLayer = {
      wv: {
        id: 'aqua-aod',
        count: 20,
        granuleDates,
        reorderedGranules: null,
        def: { endDate: '2030-01-01T00:00:00Z', subtitle: 'Aqua / MODIS' },
      },
    };
    const existingState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: { ...getState(layers).layers.active, granulePlatform: 'Aqua / MODIS' },
        granuleFootprints: mockFootprints,
      },
    };
    getGranuleFootprints.mock.mockImplementation(returns(mockFootprints));
    getGranuleLayer.mock.mockImplementation(returns({ id: 'aqua-aod' }));
    const existingStore = mockStore(existingState);
    existingStore.dispatch(updateGranuleLayerState(mockLayer));
    const actions = existingStore.getActions();
    assert.equal(actions.length, 2);
    assert.equal(actions[0].type, LAYER_CONSTANTS.UPDATE_GRANULE_LAYER_GEOMETRY);
    assert.equal(actions[1].type, LAYER_CONSTANTS.ADD_GRANULE_LAYER_DATES);
  });

  test('updateGranuleLayerState uses reorderedGranules when provided [layers-action-update-granule-layer-state-reordered]', () => {
    const granuleDates = ['2021-01-03T00:00:00Z', '2021-01-01T00:00:00Z'];
    const reorderedGranules = ['2021-01-01T00:00:00Z', '2021-01-03T00:00:00Z'];
    const mockFootprints = { type: 'FeatureCollection', features: [] };
    const mockLayer = {
      wv: {
        id: 'aqua-aod',
        count: 20,
        granuleDates,
        reorderedGranules,
        def: { endDate: '2030-01-01T00:00:00Z', subtitle: 'Aqua / MODIS' },
      },
    };
    getGranuleFootprints.mock.mockImplementation(returns(mockFootprints));
    getGranuleLayer.mock.mockImplementation(returns({ id: 'aqua-aod' }));
    const existingState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: { ...getState(layers).layers.active, granulePlatform: 'Aqua / MODIS' },
        granuleFootprints: mockFootprints,
      },
    };
    const existingStore = mockStore(existingState);
    existingStore.dispatch(updateGranuleLayerState(mockLayer));
    const geometryAction = existingStore.getActions().find(
      (a) => a.type === LAYER_CONSTANTS.UPDATE_GRANULE_LAYER_GEOMETRY,
    );
    assert.deepEqual(geometryAction.dates, reorderedGranules);
  });

  test('updateGranuleLayerState sets dates to empty array when most recent date is out of range [layers-action-update-granule-layer-state-out-of-range]', () => {
    const granuleDates = ['2031-01-01T00:00:00Z', '2021-01-01T00:00:00Z'];
    const mockFootprints = { type: 'FeatureCollection', features: [] };
    const mockLayer = {
      wv: {
        id: 'aqua-aod',
        count: 20,
        granuleDates,
        reorderedGranules: null,
        def: { endDate: '2030-01-01T00:00:00Z', subtitle: 'Aqua / MODIS' },
      },
    };
    const existingState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: { ...getState(layers).layers.active, granulePlatform: 'Aqua / MODIS' },
        granuleFootprints: mockFootprints,
      },
    };
    getGranuleFootprints.mock.mockImplementation(returns(mockFootprints));
    getGranuleLayer.mock.mockImplementation(returns({ id: 'aqua-aod' }));
    const outOfRangeStore = mockStore(existingState);
    outOfRangeStore.dispatch(updateGranuleLayerState(mockLayer));
    const geometryAction = outOfRangeStore.getActions().find(
      (a) => a.type === LAYER_CONSTANTS.UPDATE_GRANULE_LAYER_GEOMETRY,
    );
    assert.deepEqual(geometryAction.dates, []);
  });

  test('updateGranuleLayerState UPDATE_GRANULE_LAYER_GEOMETRY uses incoming geometry when active platform matches [layers-action-update-granule-geometry-active-platform]', () => {
    const granuleDates = ['2021-01-01T00:00:00Z'];
    const newFootprints = { type: 'FeatureCollection', features: [{ id: 'old' }] };
    const mockLayer = {
      wv: {
        id: 'aqua-aod',
        count: 10,
        granuleDates,
        reorderedGranules: null,
        def: { endDate: '2030-01-01T00:00:00Z', subtitle: 'Aqua / MODIS' },
      },
    };
    const matchingState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: { ...getState(layers).layers.active, granulePlatform: 'Aqua / MODIS' },
        granuleFootprints: { type: 'FeatureCollection', features: [{ id: 'old' }] },
      },
    };
    getGranuleFootprints.mock.mockImplementation(returns(newFootprints));
    getGranuleLayer.mock.mockImplementation(returns({ id: 'aqua-aod' }));
    const matchingStore = mockStore(matchingState);
    matchingStore.dispatch(updateGranuleLayerState(mockLayer));
    const geometryAction = matchingStore.getActions().find(
      (a) => a.type === LAYER_CONSTANTS.UPDATE_GRANULE_LAYER_GEOMETRY,
    );
    assert.deepEqual(geometryAction.granuleFootprints, newFootprints);
  });

  test('updateGranuleLayerState UPDATE_GRANULE_LAYER_GEOMETRY uses existing global geometry when platform does not match [layers-action-update-granule-geometry-inactive-platform]', () => {
    const granuleDates = ['2021-01-01T00:00:00Z'];
    const newFootprints = { type: 'FeatureCollection', features: [{ id: 'new' }] };
    const existingGlobalFootprints = { type: 'FeatureCollection', features: [{ id: 'global' }] };
    const mockLayer = {
      wv: {
        id: 'aqua-aod',
        count: 10,
        granuleDates,
        reorderedGranules: null,
        def: { endDate: '2030-01-01T00:00:00Z', subtitle: 'Aqua / MODIS' },
      },
    };
    const nonMatchingState = {
      ...getState(layers),
      layers: {
        ...getState(layers).layers,
        active: { ...getState(layers).layers.active, granulePlatform: 'Terra / MODIS' },
        granuleFootprints: existingGlobalFootprints,
      },
    };
    getGranuleFootprints.mock.mockImplementation(returns(newFootprints));
    getGranuleLayer.mock.mockImplementation(returns({ id: 'aqua-aod' }));
    const nonMatchingStore = mockStore(nonMatchingState);
    nonMatchingStore.dispatch(updateGranuleLayerState(mockLayer));
    const geometryAction = nonMatchingStore.getActions().find(
      (a) => a.type === LAYER_CONSTANTS.UPDATE_GRANULE_LAYER_GEOMETRY,
    );
    assert.deepEqual(geometryAction.granuleFootprints, existingGlobalFootprints);
  });

  test('updateGranuleLayerState ADD_GRANULE_LAYER_DATES always uses layer.wv.granuleDates not reorderedGranules [layers-action-add-granule-layer-dates-uses-granule-dates]', () => {
    const granuleDates = ['2021-03-01T00:00:00Z', '2021-02-01T00:00:00Z'];
    const reorderedGranules = ['2021-02-01T00:00:00Z', '2021-03-01T00:00:00Z'];
    const mockFootprints = { type: 'FeatureCollection', features: [] };
    const mockLayer = {
      wv: {
        id: 'aqua-aod',
        count: 5,
        granuleDates,
        reorderedGranules,
        def: { endDate: '2030-01-01T00:00:00Z', subtitle: 'Aqua / MODIS' },
      },
    };
    getGranuleFootprints.mock.mockImplementation(returns(mockFootprints));
    getGranuleLayer.mock.mockImplementation(() => null);
    store.dispatch(updateGranuleLayerState(mockLayer));
    const datesAction = store.getActions().find(
      (a) => a.type === LAYER_CONSTANTS.ADD_GRANULE_LAYER_DATES,
    );
    assert.deepEqual(datesAction.dates, granuleDates);
    assert.deepEqual(datesAction.granuleFootprints, mockFootprints);
    assert.equal(datesAction.granulePlatform, 'Aqua / MODIS');
    assert.equal(datesAction.id, 'aqua-aod');
    assert.equal(datesAction.count, 5);
    assert.equal(datesAction.activeKey, 'active');
  });

  test('UPDATE_DDV_LAYER dispatches correct action with id, activeString, layers, and layerIndex [layers-action-update-band-combination]', () => {
    const bandCombo = { r: 'B04', g: 'B03', b: 'B02' };
    const selectedPreset = 'natural-color';
    const layerIndex = 2;
    store.dispatch(updateBandCombination('aqua-aod', bandCombo, layerIndex, selectedPreset));
    const actionResponse = store.getActions()[0];
    assert.equal(actionResponse.type, LAYER_CONSTANTS.UPDATE_DDV_LAYER);
    assert.equal(actionResponse.id, 'aqua-aod');
    assert.equal(actionResponse.activeString, 'active');
    assert.equal(actionResponse.layerIndex, layerIndex);
    assert.equal(Array.isArray(actionResponse.layers), true);
  });

  test('UPDATE_DDV_LAYER dispatches with correct layerIndex [layers-action-update-band-combination-layer-index]', () => {
    const bandCombo = { r: 'B04', g: 'B03', b: 'B02' };
    store.dispatch(updateBandCombination('aqua-aod', bandCombo, 0, null));
    assert.equal(store.getActions()[0].layerIndex, 0);
  });

  test('UPDATE_DDV_LAYER dispatches with null selectedPreset [layers-action-update-band-combination-null-preset]', () => {
    const bandCombo = { r: 'B04', g: 'B03', b: 'B02' };
    store.dispatch(updateBandCombination('aqua-aod', bandCombo, 1, null));
    const actionResponse = store.getActions()[0];
    assert.equal(actionResponse.type, LAYER_CONSTANTS.UPDATE_DDV_LAYER);
    assert.equal(actionResponse.id, 'aqua-aod');
  });

  test('UPDATE_DDV_LAYER uses activeString from compare state [layers-action-update-band-combination-active-string]', () => {
    const compareState = {
      ...getState(layers),
      compare: { activeString: 'activeB', active: true },
    };
    const compareStore = mockStore(compareState);
    compareStore.dispatch(updateBandCombination('aqua-aod', {}, 0, null));
    assert.equal(compareStore.getActions()[0].activeString, 'activeB');
  });
});
