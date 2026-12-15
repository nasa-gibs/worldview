import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { clearAllMocks } from '#test/mock';
import {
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
} from './constants';

mock.module('googleTagManager', {
  cache: true,
  exports: {
    pushEvent: mock.fn(),
  },
});

const { productPickerReducer, getInitialState } = require('./reducers');

const baseState = {
  mode: 'category',
  category: undefined,
  categoryType: undefined,
  filters: [],
  showMobileFacets: true,
  searchTerm: '',
  selectedLayer: undefined,
  selectedMeasurement: undefined,
  selectedMeasurementSourceIndex: 0,
  searchConfig: undefined,
  collapsedFacets: {},
  recentLayers: [],
};

describe('getInitialState', () => {
  it('returns state with first categoryGroupOrder entry as categoryType', () => {
    const result = getInitialState({
      categories: { science: {}, hazards: {} },
      categoryGroupOrder: ['science', 'hazards'],
    });
    assert.equal(result.categoryType, 'science');
  });

  it('throws when categories length does not match categoryGroupOrder length', () => {
    assert.throws(() =>
      getInitialState({
        categories: { science: {} },
        categoryGroupOrder: ['science', 'hazards'],
      }), /Number of category groups did not match defined category group order\./);
  });

  it('returns productPickerState base properties', () => {
    const result = getInitialState({
      categories: { science: {} },
      categoryGroupOrder: ['science'],
    });
    assert.equal(result.mode, 'category');
    assert.deepEqual(result.filters, []);
    assert.deepEqual(result.recentLayers, []);
  });
});

describe('productPickerReducer', () => {
  beforeEach(() => {
    clearAllMocks();
    getInitialState({
      categories: { science: {}, hazards: {} },
      categoryGroupOrder: ['science', 'hazards'],
    });
  });

  it('returns default state when no action matches', () => {
    const result = productPickerReducer(baseState, { type: '@@INIT' });
    assert.deepEqual(result, baseState);
  });

  it('returns initial productPickerState when called with undefined state', () => {
    const result = productPickerReducer(undefined, { type: '@@INIT' });
    assert.equal(result.mode, 'category');
    assert.deepEqual(result.filters, []);
  });

  describe('INIT_STATE', () => {
    it('sets searchConfig and keeps existing mode when mode is set', () => {
      const state = { ...baseState, mode: 'search' };
      const searchConfig = { index: {} };
      const result = productPickerReducer(state, {
        type: INIT_STATE,
        searchConfig,
        projection: 'geographic',
      });
      assert.equal(result.searchConfig, searchConfig);
      assert.equal(result.mode, 'search');
    });

    it('sets mode to "category" for geographic projection when mode is empty', () => {
      const state = { ...baseState, mode: '' };
      const result = productPickerReducer(state, {
        type: INIT_STATE,
        searchConfig: {},
        projection: 'geographic',
      });
      assert.equal(result.mode, 'category');
    });

    it('sets mode to "measurements" for non-geographic projection when mode is empty', () => {
      const state = { ...baseState, mode: '' };
      const result = productPickerReducer(state, {
        type: INIT_STATE,
        searchConfig: {},
        projection: 'arctic',
      });
      assert.equal(result.mode, 'measurements');
    });
  });

  describe('SAVE_SEARCH_STATE', () => {
    it('updates filters, searchTerm, and searchConfig', () => {
      const filters = [{ field: 'category', value: 'Atmosphere' }];
      const searchTerm = 'aerosol';
      const searchConfig = { index: {} };
      const result = productPickerReducer(baseState, {
        type: SAVE_SEARCH_STATE,
        filters,
        searchTerm,
        searchConfig,
      });
      assert.equal(result.filters, filters);
      assert.equal(result.searchTerm, searchTerm);
      assert.equal(result.searchConfig, searchConfig);
    });
  });

  describe('COLLAPSE_FACET', () => {
    it('toggles a facet field to true when previously undefined', () => {
      const result = productPickerReducer(baseState, {
        type: COLLAPSE_FACET,
        field: 'category',
      });
      assert.equal(result.collapsedFacets.category, true);
    });

    it('toggles a facet field to false when previously true', () => {
      const state = { ...baseState, collapsedFacets: { category: true } };
      const result = productPickerReducer(state, {
        type: COLLAPSE_FACET,
        field: 'category',
      });
      assert.equal(result.collapsedFacets.category, false);
    });

    it('toggles a facet field to true when previously false', () => {
      const state = { ...baseState, collapsedFacets: { category: false } };
      const result = productPickerReducer(state, {
        type: COLLAPSE_FACET,
        field: 'category',
      });
      assert.equal(result.collapsedFacets.category, true);
    });
  });

  describe('SELECT_CATEGORY_TYPE', () => {
    it('sets mode to "category" and updates categoryType', () => {
      const result = productPickerReducer(baseState, {
        type: SELECT_CATEGORY_TYPE,
        value: 'hazards',
      });
      assert.equal(result.mode, 'category');
      assert.equal(result.categoryType, 'hazards');
      assert.equal(result.category, null);
      assert.equal(result.selectedLayer, null);
      assert.equal(result.selectedMeasurement, null);
      assert.equal(result.selectedMeasurementSourceIndex, 0);
    });
  });

  describe('SELECT_MEASUREMENT', () => {
    it('sets selectedMeasurement when value differs from current', () => {
      const state = { ...baseState, selectedMeasurement: 'aerosol' };
      const result = productPickerReducer(state, {
        type: SELECT_MEASUREMENT,
        value: 'temperature',
      });
      assert.equal(result.selectedMeasurement, 'temperature');
      assert.equal(result.selectedMeasurementSourceIndex, 0);
    });

    it('sets selectedMeasurement to null when value matches current (toggle off)', () => {
      const state = { ...baseState, selectedMeasurement: 'aerosol' };
      const result = productPickerReducer(state, {
        type: SELECT_MEASUREMENT,
        value: 'aerosol',
      });
      assert.equal(result.selectedMeasurement, null);
      assert.equal(result.selectedMeasurementSourceIndex, 0);
    });
  });

  describe('SELECT_SOURCE', () => {
    it('updates selectedMeasurementSourceIndex', () => {
      const result = productPickerReducer(baseState, {
        type: SELECT_SOURCE,
        value: 3,
      });
      assert.equal(result.selectedMeasurementSourceIndex, 3);
    });
  });

  describe('SELECT_LAYER', () => {
    it('updates selectedLayer', () => {
      const result = productPickerReducer(baseState, {
        type: SELECT_LAYER,
        value: 'MODIS_Terra_CorrectedReflectance_TrueColor',
      });
      assert.equal(result.selectedLayer, 'MODIS_Terra_CorrectedReflectance_TrueColor');
    });
  });

  describe('SHOW_MEASUREMENTS', () => {
    it('sets mode to "measurements" and updates category and selectedMeasurement', () => {
      const category = { title: 'Atmosphere' };
      const result = productPickerReducer(baseState, {
        type: SHOW_MEASUREMENTS,
        value: { category, selectedMeasurement: 'aerosol' },
      });
      assert.equal(result.mode, 'measurements');
      assert.equal(result.category, category);
      assert.equal(result.selectedMeasurement, 'aerosol');
    });
  });

  describe('TOGGLE_SEARCH_MODE', () => {
    it('sets mode to "search" and resets related fields', () => {
      const state = {
        ...baseState,
        selectedLayer: 'some-layer',
        category: { title: 'Atmosphere' },
        selectedMeasurementSourceIndex: 2,
      };
      const result = productPickerReducer(state, { type: TOGGLE_SEARCH_MODE });
      assert.equal(result.mode, 'search');
      assert.equal(result.selectedLayer, null);
      assert.equal(result.showMobileFacets, true);
      assert.equal(result.category, null);
      assert.equal(result.selectedMeasurementSourceIndex, 0);
      assert.equal(result.categoryType, 'science');
    });
  });

  describe('TOGGLE_FEATURED_TAB', () => {
    it('sets categoryType to "featured" and resolves selectedMeasurement from config', () => {
      const config = {
        categories: {
          featured: {
            All: { measurements: ['Aerosol Optical Depth'] },
          },
        },
        measurements: {
          'Aerosol Optical Depth': { id: 'aerosol-id' },
        },
      };
      const result = productPickerReducer(baseState, {
        type: TOGGLE_FEATURED_TAB,
        config,
      });
      assert.equal(result.categoryType, 'featured');
      assert.equal(result.category, null);
      assert.equal(result.mode, 'measurements');
      assert.equal(result.selectedLayer, null);
      assert.equal(result.selectedMeasurement, 'aerosol-id');
      assert.equal(result.selectedMeasurementSourceIndex, 0);
    });

    it('handles missing featured config gracefully', () => {
      const result = productPickerReducer(baseState, {
        type: TOGGLE_FEATURED_TAB,
        config: {},
      });
      assert.equal(result.categoryType, 'featured');
      assert.equal(result.selectedMeasurement, undefined);
    });
  });

  describe('TOGGLE_MEASUREMENTS_TAB', () => {
    it('sets mode to "measurements" and categoryType to "measurements"', () => {
      const result = productPickerReducer(baseState, { type: TOGGLE_MEASUREMENTS_TAB });
      assert.equal(result.mode, 'measurements');
      assert.equal(result.categoryType, 'measurements');
    });
  });

  describe('TOGGLE_RECENT_LAYERS_TAB', () => {
    it('sets categoryType to "recent" and updates recentLayers', () => {
      const recentLayers = [{ id: 'layer1' }];
      const result = productPickerReducer(baseState, {
        type: TOGGLE_RECENT_LAYERS_TAB,
        recentLayers,
      });
      assert.equal(result.categoryType, 'recent');
      assert.equal(result.recentLayers, recentLayers);
      assert.equal(result.category, null);
      assert.equal(result.selectedMeasurement, null);
      assert.equal(result.selectedMeasurementSourceIndex, 0);
    });
  });

  describe('TOGGLE_CATEGORY_MODE', () => {
    it('sets mode to "category" and resets selection fields', () => {
      const state = {
        ...baseState,
        mode: 'search',
        category: { title: 'Atmosphere' },
        selectedLayer: 'layer1',
        selectedMeasurement: 'aerosol',
        selectedMeasurementSourceIndex: 2,
      };
      const result = productPickerReducer(state, { type: TOGGLE_CATEGORY_MODE });
      assert.equal(result.mode, 'category');
      assert.equal(result.category, null);
      assert.equal(result.selectedLayer, null);
      assert.equal(result.selectedMeasurement, null);
      assert.equal(result.selectedMeasurementSourceIndex, 0);
    });
  });

  describe('TOGGLE_MOBILE_FACETS', () => {
    it('toggles showMobileFacets from true to false', () => {
      const state = { ...baseState, showMobileFacets: true };
      const result = productPickerReducer(state, { type: TOGGLE_MOBILE_FACETS });
      assert.equal(result.showMobileFacets, false);
    });

    it('toggles showMobileFacets from false to true', () => {
      const state = { ...baseState, showMobileFacets: false };
      const result = productPickerReducer(state, { type: TOGGLE_MOBILE_FACETS });
      assert.equal(result.showMobileFacets, true);
    });
  });

  describe('CLEAR_RECENT_LAYERS', () => {
    it('resets recentLayers to empty array', () => {
      const state = { ...baseState, recentLayers: [{ id: 'layer1' }] };
      const result = productPickerReducer(state, { type: CLEAR_RECENT_LAYERS });
      assert.deepEqual(result.recentLayers, []);
    });
  });

  describe('CLEAR_SINGLE_RECENT_LAYER', () => {
    it('replaces recentLayers with the provided list', () => {
      const recentLayers = [{ id: 'layer2' }];
      const state = { ...baseState, recentLayers: [{ id: 'layer1' }, { id: 'layer2' }] };
      const result = productPickerReducer(state, {
        type: CLEAR_SINGLE_RECENT_LAYER,
        recentLayers,
      });
      assert.equal(result.recentLayers, recentLayers);
    });
  });

  describe('PROJ_SWITCH', () => {
    it('sets mode to "category" and categoryType to first group order for geographic', () => {
      const state = { ...baseState, mode: 'category' };
      const result = productPickerReducer(state, {
        type: PROJ_SWITCH,
        projection: 'geographic',
      });
      assert.equal(result.mode, 'category');
      assert.equal(result.categoryType, 'science');
      assert.deepEqual(result.filters, []);
      assert.equal(result.searchTerm, '');
      assert.equal(result.selectedLayer, null);
      assert.equal(result.category, null);
      assert.equal(result.selectedMeasurement, null);
      assert.equal(result.selectedMeasurementSourceIndex, 0);
    });

    it('sets mode to "measurements" for arctic projection', () => {
      const state = { ...baseState, mode: 'category' };
      const result = productPickerReducer(state, {
        type: PROJ_SWITCH,
        projection: 'arctic',
      });
      assert.equal(result.mode, 'measurements');
      assert.equal(result.categoryType, 'measurements');
    });

    it('sets mode to "measurements" for antarctic projection', () => {
      const state = { ...baseState, mode: 'category' };
      const result = productPickerReducer(state, {
        type: PROJ_SWITCH,
        projection: 'antarctic',
      });
      assert.equal(result.mode, 'measurements');
      assert.equal(result.categoryType, 'measurements');
    });

    it('preserves "search" mode when switching projections', () => {
      const state = { ...baseState, mode: 'search' };
      const result = productPickerReducer(state, {
        type: PROJ_SWITCH,
        projection: 'arctic',
      });
      assert.equal(result.mode, 'search');
    });
  });

  describe('RESET_STATE', () => {
    it('resets to productPickerState with first categoryGroupOrder as categoryType', () => {
      const dirtyState = {
        ...baseState,
        mode: 'search',
        searchTerm: 'aerosol',
        selectedLayer: 'some-layer',
        filters: [{ field: 'category' }],
      };
      const result = productPickerReducer(dirtyState, { type: RESET_STATE });
      assert.equal(result.mode, 'category');
      assert.equal(result.searchTerm, '');
      assert.equal(result.selectedLayer, undefined);
      assert.deepEqual(result.filters, []);
      assert.equal(result.categoryType, 'science');
    });
  });
});
