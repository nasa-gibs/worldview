import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, esModule, returns } from '#test/mock';

mock.module('./util', {
  cache: true,
  exports: {
    getRecentLayers: mock.fn(),
    clearRecentLayers: mock.fn(),
    clearSingleRecentLayer: mock.fn(),
  },
});
mock.module('./search-config', {
  cache: true,
  exports: esModule({ default: mock.fn() }),
});

const {
  initState,
  saveSearchState,
  collapseFacet,
  selectCategoryType,
  selectMeasurement,
  selectSource,
  selectLayer,
  showMeasurements,
  toggleFeatureTab,
  toggleMeasurementsTab,
  toggleRecentLayersTab,
  toggleSearchMode,
  toggleCategoryMode,
  toggleMobileFacets,
  clearRecentLayers,
  clearSingleRecentLayer,
  onProjectionSwitch,
  resetProductPickerState,
} = require('./actions');
const { default: initSearch } = require('./search-config');
const {
  getRecentLayers,
  clearRecentLayers: clearRecentFromLocalStorage,
  clearSingleRecentLayer: clearSingleRecentLayerFromLocalStorage,
} = require('./util');
const {
  SAVE_SEARCH_STATE,
  INIT_STATE,
  COLLAPSE_FACET,
  SELECT_CATEGORY_TYPE,
  SELECT_MEASUREMENT,
  SELECT_SOURCE,
  SELECT_LAYER,
  SHOW_MEASUREMENTS,
  TOGGLE_FEATURED_TAB,
  TOGGLE_MEASUREMENTS_TAB,
  TOGGLE_RECENT_LAYERS_TAB,
  TOGGLE_SEARCH_MODE,
  TOGGLE_CATEGORY_MODE,
  TOGGLE_MOBILE_FACETS,
  CLEAR_RECENT_LAYERS,
  CLEAR_SINGLE_RECENT_LAYER,
  PROJ_SWITCH,
  RESET_STATE,
} = require('./constants');

describe('actions', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  describe('initState', () => {
    it('dispatches INIT_STATE with searchConfig and projection', () => {
      const mockState = { proj: { id: 'geographic' } };
      const mockSearchConfig = { index: {} };
      initSearch.mock.mockImplementation(returns(mockSearchConfig));

      const dispatch = mock.fn();
      const getState = mock.fn(returns(mockState));

      initState()(dispatch, getState);

      assert.ok(getState.mock.callCount() > 0);
      assertCalledWith(initSearch, mockState);
      assertCalledWith(dispatch, {
        type: INIT_STATE,
        searchConfig: mockSearchConfig,
        projection: 'geographic',
      });
    });
  });

  describe('saveSearchState', () => {
    it('returns SAVE_SEARCH_STATE action with filters, searchTerm, and searchConfig', () => {
      const filters = { category: 'Atmosphere' };
      const searchTerm = 'aerosol';
      const searchConfig = { index: {} };

      assert.deepEqual(saveSearchState(filters, searchTerm, searchConfig), {
        type: SAVE_SEARCH_STATE,
        filters,
        searchTerm,
        searchConfig,
      });
    });
  });

  describe('collapseFacet', () => {
    it('returns COLLAPSE_FACET action with field', () => {
      assert.deepEqual(collapseFacet('category'), {
        type: COLLAPSE_FACET,
        field: 'category',
      });
    });
  });

  describe('selectCategoryType', () => {
    it('returns SELECT_CATEGORY_TYPE action with value', () => {
      assert.deepEqual(selectCategoryType('science'), {
        type: SELECT_CATEGORY_TYPE,
        value: 'science',
      });
    });
  });

  describe('selectMeasurement', () => {
    it('returns SELECT_MEASUREMENT action with value', () => {
      assert.deepEqual(selectMeasurement('aerosol'), {
        type: SELECT_MEASUREMENT,
        value: 'aerosol',
      });
    });
  });

  describe('selectSource', () => {
    it('returns SELECT_SOURCE action with value', () => {
      assert.deepEqual(selectSource('MODIS'), {
        type: SELECT_SOURCE,
        value: 'MODIS',
      });
    });
  });

  describe('selectLayer', () => {
    it('returns SELECT_LAYER action with value', () => {
      assert.deepEqual(selectLayer('MODIS_Terra_CorrectedReflectance_TrueColor'), {
        type: SELECT_LAYER,
        value: 'MODIS_Terra_CorrectedReflectance_TrueColor',
      });
    });
  });

  describe('showMeasurements', () => {
    it('returns SHOW_MEASUREMENTS action with value', () => {
      assert.deepEqual(showMeasurements(true), {
        type: SHOW_MEASUREMENTS,
        value: true,
      });
    });
  });

  describe('toggleFeatureTab', () => {
    it('dispatches TOGGLE_FEATURED_TAB with config from state', () => {
      const mockConfig = { projections: { geographic: {} } };
      const dispatch = mock.fn();
      const getState = mock.fn(returns({ config: mockConfig }));

      toggleFeatureTab()(dispatch, getState);

      assert.ok(getState.mock.callCount() > 0);
      assertCalledWith(dispatch, {
        type: TOGGLE_FEATURED_TAB,
        config: mockConfig,
      });
    });
  });

  describe('toggleMeasurementsTab', () => {
    it('returns TOGGLE_MEASUREMENTS_TAB action', () => {
      assert.deepEqual(toggleMeasurementsTab(), {
        type: TOGGLE_MEASUREMENTS_TAB,
      });
    });
  });

  describe('toggleRecentLayersTab', () => {
    it('dispatches TOGGLE_RECENT_LAYERS_TAB with recentLayers', () => {
      const layerConfig = { MODIS_Terra: {} };
      const mockRecentLayers = [{ id: 'MODIS_Terra' }];
      getRecentLayers.mock.mockImplementation(returns(mockRecentLayers));

      const dispatch = mock.fn();
      const getState = mock.fn(returns({
        layers: { layerConfig },
        proj: { id: 'geographic' },
      }));

      toggleRecentLayersTab()(dispatch, getState);

      assertCalledWith(getRecentLayers, layerConfig, 'geographic');
      assertCalledWith(dispatch, {
        type: TOGGLE_RECENT_LAYERS_TAB,
        recentLayers: mockRecentLayers,
      });
    });
  });

  describe('toggleSearchMode', () => {
    it('returns TOGGLE_SEARCH_MODE action', () => {
      assert.deepEqual(toggleSearchMode(), {
        type: TOGGLE_SEARCH_MODE,
      });
    });
  });

  describe('toggleCategoryMode', () => {
    it('returns TOGGLE_CATEGORY_MODE action', () => {
      assert.deepEqual(toggleCategoryMode(), {
        type: TOGGLE_CATEGORY_MODE,
      });
    });
  });

  describe('toggleMobileFacets', () => {
    it('returns TOGGLE_MOBILE_FACETS action', () => {
      assert.deepEqual(toggleMobileFacets(), {
        type: TOGGLE_MOBILE_FACETS,
      });
    });
  });

  describe('clearRecentLayers', () => {
    it('calls clearRecentFromLocalStorage and returns CLEAR_RECENT_LAYERS action', () => {
      const result = clearRecentLayers();

      assert.ok(clearRecentFromLocalStorage.mock.callCount() > 0);
      assert.deepEqual(result, {
        type: CLEAR_RECENT_LAYERS,
      });
    });
  });

  describe('clearSingleRecentLayer', () => {
    it('calls clearSingleRecentLayerFromLocalStorage and dispatches CLEAR_SINGLE_RECENT_LAYER', () => {
      const layer = { id: 'MODIS_Terra' };
      const layerConfig = { MODIS_Terra: {} };
      const mockRecentLayers = [{ id: 'MODIS_Terra_2' }];
      const projections = { geographic: {}, arctic: {} };

      getRecentLayers.mock.mockImplementation(returns(mockRecentLayers));

      const dispatch = mock.fn();
      const getState = mock.fn(returns({
        layers: { layerConfig },
        proj: { id: 'geographic' },
        config: { projections },
      }));

      clearSingleRecentLayer(layer)(dispatch, getState);

      assertCalledWith(clearSingleRecentLayerFromLocalStorage, layer, Object.keys(projections));
      assertCalledWith(getRecentLayers, layerConfig, 'geographic');
      assertCalledWith(dispatch, {
        type: CLEAR_SINGLE_RECENT_LAYER,
        recentLayers: mockRecentLayers,
      });
    });
  });

  describe('onProjectionSwitch', () => {
    it('returns PROJ_SWITCH action with projection', () => {
      assert.deepEqual(onProjectionSwitch('arctic'), {
        type: PROJ_SWITCH,
        projection: 'arctic',
      });
    });
  });

  describe('resetProductPickerState', () => {
    it('returns RESET_STATE action', () => {
      assert.deepEqual(resetProductPickerState(), {
        type: RESET_STATE,
      });
    });
  });
});
