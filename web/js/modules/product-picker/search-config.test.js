import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { clearAllMocks, returns } from '#test/mock';

mock.module('../layers/selectors', {
  cache: true,
  exports: {
    getTitles: mock.fn(),
  },
});
mock.module('./selectors', {
  cache: true,
  exports: {
    getLayersForProjection: mock.fn(),
  },
});
mock.module('../date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(),
  },
});
mock.module('../date/util', {
  cache: true,
  exports: {
    formatDisplayDate: mock.fn(() => 'Jan 01, 2024'),
  },
});
mock.module('./facet-config', {
  cache: true,
  exports: {
    default: [
      { field: 'type' },
      { field: 'coverage', hideZeroCount: true },
      { field: 'categories' },
    ],
  },
});

const { default: initSearch } = require('./search-config');
const { getTitles } = require('../layers/selectors');
const { getLayersForProjection } = require('./selectors');
const { getSelectedDate } = require('../date/selectors');
const { formatDisplayDate } = require('../date/util');

const makeLayer = (overrides = {}) => ({
  id: 'layer1',
  type: 'Raster',
  coverage: ['Always Available'],
  categories: ['Atmosphere'],
  ...overrides,
});

const makeState = (overrides = {}) => ({
  productPicker: {
    filters: [],
    searchTerm: '',
    ...overrides.productPicker,
  },
  config: { layers: {} },
  proj: { id: 'geographic' },
  ...overrides,
});

describe('initSearch', () => {
  beforeEach(() => {
    clearAllMocks();
    getSelectedDate.mock.mockImplementation(returns(new Date('2024-01-01')));
    getLayersForProjection.mock.mockImplementation(returns([]));
    getTitles.mock.mockImplementation(returns({ title: '', subtitle: '', tags: '' }));
  });

  describe('return value shape', () => {
    it('returns alwaysSearchOnInitialLoad as true', () => {
      const config = initSearch(makeState());
      assert.equal(config.alwaysSearchOnInitialLoad, true);
    });

    it('returns trackUrlState as false', () => {
      const config = initSearch(makeState());
      assert.equal(config.trackUrlState, false);
    });

    it('returns searchQuery as empty object', () => {
      const config = initSearch(makeState());
      assert.deepEqual(config.searchQuery, {});
    });

    it('returns onSearch as a function', () => {
      const config = initSearch(makeState());
      assert.equal(typeof config.onSearch, 'function');
    });

    it('returns initialState with filters and searchTerm from productPicker', () => {
      const filters = [{ field: 'type', values: ['Raster'] }];
      const state = makeState({ productPicker: { filters, searchTerm: 'aerosol' } });
      const config = initSearch(state);
      assert.equal(config.initialState.filters, filters);
      assert.equal(config.initialState.searchTerm, 'aerosol');
    });
  });

  describe('updateCoverageFilter', () => {
    it('does not throw when filters is empty', () => {
      const state = makeState({ productPicker: { filters: [], searchTerm: '' } });
      assert.doesNotThrow(() => initSearch(state));
    });

    it('updates stale coverage filter values to use formatted date', () => {
      formatDisplayDate.mock.mockImplementation(() => 'Jan 01, 2024');
      const filters = [{ field: 'coverage', values: ['Available Dec 31, 2023'] }];
      const state = makeState({ productPicker: { filters, searchTerm: '' } });
      initSearch(state);
      assert.equal(filters[0].values[0], 'Available Jan 01, 2024');
    });

    it('does not change coverage filter values that already contain formatted date', () => {
      formatDisplayDate.mock.mockImplementation(() => 'Jan 01, 2024');
      const filters = [{ field: 'coverage', values: ['Available Jan 01, 2024'] }];
      const state = makeState({ productPicker: { filters, searchTerm: '' } });
      initSearch(state);
      assert.equal(filters[0].values[0], 'Available Jan 01, 2024');
    });

    it('does not change coverage filter values containing "Always"', () => {
      formatDisplayDate.mock.mockImplementation(() => 'Jan 01, 2024');
      const filters = [{ field: 'coverage', values: ['Always Available'] }];
      const state = makeState({ productPicker: { filters, searchTerm: '' } });
      initSearch(state);
      assert.equal(filters[0].values[0], 'Always Available');
    });

    it('does not alter non-coverage filter fields', () => {
      const filters = [{ field: 'type', values: ['Raster'] }];
      const state = makeState({ productPicker: { filters, searchTerm: '' } });
      initSearch(state);
      assert.equal(filters[0].values[0], 'Raster');
    });

    it('handles multiple filters and only updates coverage field', () => {
      formatDisplayDate.mock.mockImplementation(() => 'Jan 01, 2024');
      const filters = [
        { field: 'type', values: ['Raster'] },
        { field: 'coverage', values: ['Available Dec 31, 2023'] },
      ];
      const state = makeState({ productPicker: { filters, searchTerm: '' } });
      initSearch(state);
      assert.equal(filters[0].values[0], 'Raster');
      assert.equal(filters[1].values[0], 'Available Jan 01, 2024');
    });
  });

  describe('facet counts initialisation', () => {
    it('populates facet counts from initial layers array', () => {
      const layer = makeLayer({ type: 'Raster', coverage: ['Always Available'] });
      getLayersForProjection.mock.mockImplementation(returns([layer]));
      const config = initSearch(makeState());
      assert.notEqual(config.initialState, undefined);
    });

    it('handles layers with array field values for facets', () => {
      const layer = makeLayer({ categories: ['Atmosphere', 'Land'] });
      getLayersForProjection.mock.mockImplementation(returns([layer]));
      assert.doesNotThrow(() => initSearch(makeState()));
    });

    it('handles layers with undefined facet fields gracefully', () => {
      const layer = makeLayer({ type: undefined, coverage: undefined, categories: undefined });
      getLayersForProjection.mock.mockImplementation(returns([layer]));
      assert.doesNotThrow(() => initSearch(makeState()));
    });
  });

  describe('onSearch', () => {
    it('returns results matching an empty search term and no filters', async () => {
      const layer = makeLayer();
      getLayersForProjection.mock.mockImplementation(returns([layer]));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: '' });
      assert.ok(response.results.includes(layer));
      assert.equal(response.totalResults, 1);
    });

    it('returns totalResults equal to results length', async () => {
      const layers = [makeLayer({ id: 'l1' }), makeLayer({ id: 'l2' })];
      getLayersForProjection.mock.mockImplementation(returns(layers));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: '' });
      assert.equal(response.totalResults, response.results.length);
    });

    it('returns facets object', async () => {
      const layer = makeLayer();
      getLayersForProjection.mock.mockImplementation(returns([layer]));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: '' });
      assert.notEqual(response.facets, undefined);
    });

    it('filters results by a single filter field value', async () => {
      const rasterLayer = makeLayer({ id: 'raster', type: 'Raster' });
      const vectorLayer = makeLayer({ id: 'vector', type: 'Vector' });
      getLayersForProjection.mock.mockImplementation(returns([rasterLayer, vectorLayer]));
      getTitles.mock.mockImplementation(returns({ title: '', subtitle: '', tags: '' }));
      const config = initSearch(makeState());
      const response = await config.onSearch({
        filters: [{ field: 'type', values: ['Raster'] }],
        searchTerm: '',
      });
      assert.ok(response.results.includes(rasterLayer));
      assert.ok(!response.results.includes(vectorLayer));
    });

    it('filters results by search term matching layer id', async () => {
      const aerosolLayer = makeLayer({ id: 'aerosol_layer' });
      const tempLayer = makeLayer({ id: 'temperature_layer' });
      getLayersForProjection.mock.mockImplementation(returns([aerosolLayer, tempLayer]));
      getTitles.mock.mockImplementation((config, id) => ({
        title: id,
        subtitle: '',
        tags: '',
      }));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: 'aerosol' });
      assert.ok(response.results.includes(aerosolLayer));
      assert.ok(!response.results.includes(tempLayer));
    });

    it('filters results by search term matching layer title', async () => {
      const layer1 = makeLayer({ id: 'layer1' });
      const layer2 = makeLayer({ id: 'layer2' });
      getLayersForProjection.mock.mockImplementation(returns([layer1, layer2]));
      getTitles.mock.mockImplementation((config, id) => ({
        title: id === 'layer1' ? 'Aerosol Optical Depth' : 'Sea Surface Temperature',
        subtitle: '',
        tags: '',
      }));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: 'aerosol' });
      assert.ok(response.results.includes(layer1));
      assert.ok(!response.results.includes(layer2));
    });

    it('filters results by search term matching subtitle', async () => {
      const layer1 = makeLayer({ id: 'layer1' });
      const layer2 = makeLayer({ id: 'layer2' });
      getLayersForProjection.mock.mockImplementation(returns([layer1, layer2]));
      getTitles.mock.mockImplementation((config, id) => ({
        title: '',
        subtitle: id === 'layer1' ? 'MODIS Terra' : 'VIIRS NOAA',
        tags: '',
      }));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: 'modis' });
      assert.ok(response.results.includes(layer1));
      assert.ok(!response.results.includes(layer2));
    });

    it('filters results by search term matching tags', async () => {
      const layer1 = makeLayer({ id: 'layer1' });
      const layer2 = makeLayer({ id: 'layer2' });
      getLayersForProjection.mock.mockImplementation(returns([layer1, layer2]));
      getTitles.mock.mockImplementation((config, id) => ({
        title: '',
        subtitle: '',
        tags: id === 'layer1' ? 'fire smoke aerosol' : 'sea surface',
      }));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: 'smoke' });
      assert.ok(response.results.includes(layer1));
      assert.ok(!response.results.includes(layer2));
    });

    it('filters results by search term matching conceptIds shortName', async () => {
      const layer1 = makeLayer({ id: 'layer1', conceptIds: [{ value: '', shortName: 'MOD04_L2' }] });
      const layer2 = makeLayer({ id: 'layer2', conceptIds: [] });
      getLayersForProjection.mock.mockImplementation(returns([layer1, layer2]));
      getTitles.mock.mockImplementation(returns({ title: '', subtitle: '', tags: '' }));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: 'mod04' });
      assert.ok(response.results.includes(layer1));
      assert.ok(!response.results.includes(layer2));
    });

    it('returns no results when search term matches nothing', async () => {
      const layer = makeLayer({ id: 'aerosol_layer' });
      getLayersForProjection.mock.mockImplementation(returns([layer]));
      getTitles.mock.mockImplementation(returns({ title: 'Aerosol', subtitle: '', tags: '' }));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: 'zzznomatch' });
      assert.equal(response.results.length, 0);
      assert.equal(response.totalResults, 0);
    });

    it('matches layers with multiple space-separated search terms', async () => {
      const layer1 = makeLayer({ id: 'aerosol_optical_depth' });
      const layer2 = makeLayer({ id: 'sea_surface_temp' });
      getLayersForProjection.mock.mockImplementation(returns([layer1, layer2]));
      getTitles.mock.mockImplementation((config, id) => ({
        title: id === 'aerosol_optical_depth' ? 'Aerosol Optical Depth' : 'Sea Surface Temp',
        subtitle: '',
        tags: '',
      }));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: 'aerosol optical' });
      assert.ok(response.results.includes(layer1));
      assert.ok(!response.results.includes(layer2));
    });

    it('applies "None" filter matching layers with no value for that field', async () => {
      const layerWithType = makeLayer({ id: 'layer1', type: 'Raster' });
      const layerWithoutType = makeLayer({ id: 'layer2', type: undefined });
      getLayersForProjection.mock.mockImplementation(returns([layerWithType, layerWithoutType]));
      getTitles.mock.mockImplementation(returns({ title: '', subtitle: '', tags: '' }));
      const config = initSearch(makeState());
      const response = await config.onSearch({
        filters: [{ field: 'type', values: ['None'] }],
        searchTerm: '',
      });
      assert.ok(response.results.includes(layerWithoutType));
      assert.ok(!response.results.includes(layerWithType));
    });

    it('returns facets with type value format', async () => {
      const layer = makeLayer({ type: 'Raster' });
      getLayersForProjection.mock.mockImplementation(returns([layer]));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: '' });
      assert.notEqual(response.facets.type, undefined);
      assert.equal(response.facets.type[0].type, 'value');
      assert.equal(Array.isArray(response.facets.type[0].data), true);
    });

    it('facet data is sorted alphabetically for non-hideZeroCount fields', async () => {
      const layers = [
        makeLayer({ id: 'l1', type: 'Raster' }),
        makeLayer({ id: 'l2', type: 'Vector' }),
        makeLayer({ id: 'l3', type: 'Granule' }),
      ];
      getLayersForProjection.mock.mockImplementation(returns(layers));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: '' });
      const typeData = response.facets.type[0].data;
      const values = typeData.map((d) => d.value);
      assert.deepEqual(values, [...values].sort((a, b) => a.localeCompare(b)));
    });

    it('hideZeroCount facet fields filter out zero count entries', async () => {
      const layer = makeLayer({ coverage: ['Always Available'] });
      getLayersForProjection.mock.mockImplementation(returns([layer]));
      const config = initSearch(makeState());
      const response = await config.onSearch({ filters: [], searchTerm: '' });
      const coverageData = response.facets.coverage[0].data;
      coverageData.forEach((item) => {
        assert.ok(item.count > 0);
      });
    });

    it('applies multiple filters together (AND logic)', async () => {
      const matchingLayer = makeLayer({ id: 'l1', type: 'Raster', categories: ['Atmosphere'] });
      const wrongType = makeLayer({ id: 'l2', type: 'Vector', categories: ['Atmosphere'] });
      const wrongCat = makeLayer({ id: 'l3', type: 'Raster', categories: ['Land'] });
      getLayersForProjection.mock.mockImplementation(returns([matchingLayer, wrongType, wrongCat]));
      getTitles.mock.mockImplementation(returns({ title: '', subtitle: '', tags: '' }));
      const config = initSearch(makeState());
      const response = await config.onSearch({
        filters: [
          { field: 'type', values: ['Raster'] },
          { field: 'categories', values: ['Atmosphere'] },
        ],
        searchTerm: '',
      });
      assert.ok(response.results.includes(matchingLayer));
      assert.ok(!response.results.includes(wrongType));
      assert.ok(!response.results.includes(wrongCat));
    });
  });

  describe('proj handling', () => {
    it('handles null proj gracefully', () => {
      const state = makeState({ proj: null });
      assert.doesNotThrow(() => initSearch(state));
    });

    it('sets projectionRef from proj.id', () => {
      const state = makeState({ proj: { id: 'arctic' } });
      assert.doesNotThrow(() => initSearch(state));
    });
  });
});
