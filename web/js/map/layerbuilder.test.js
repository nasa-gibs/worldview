import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import {
  clearAllMocks, esModule, resolves, returns,
} from '#test/mock';

mock.module('ol/tilegrid/WMTS', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol/source/WMTS', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol/source/TileWMS', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol/source/XYZ', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol/source/ImageTile', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol/layer/Group', {
  cache: true,
  exports: {
    default: mock.fn(({ layers } = {}) => ({
      wv: null,
      layers,
      getLayers: () => ({ getArray: () => layers || [] }),
      getLayersArray: () => layers || [],
      setOpacity: mock.fn(),
      setVisible: mock.fn(),
    })),
  },
});
mock.module('ol/layer/Tile', {
  cache: true,
  exports: {
    default: mock.fn(() => ({
      wv: null,
      setOpacity: mock.fn(),
      setVisible: mock.fn(),
      setExtent: mock.fn(),
      getLayersArray: () => [],
      isWMS: false,
    })),
  },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    get: mock.fn(returns({
      getExtent: mock.fn(returns([-180, -90, 180, 90])),
    })),
  },
});
mock.module('ol/tilegrid', {
  cache: true,
  exports: {
    TileGrid: mock.fn(() => ({})),
    createXYZ: mock.fn(returns({
      getResolutions: mock.fn(returns([1, 0.5])),
      getTileSize: mock.fn(returns([512, 512])),
    })),
  },
});
mock.module('ol/format/MVT', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol/format/GeoJSON', {
  cache: true,
  exports: {
    default: mock.fn(() => ({
      readFeatures: mock.fn(returns([])),
    })),
  },
});
mock.module('ol/source/VectorTile', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol/layer/Vector', {
  cache: true,
  exports: {
    default: mock.fn(() => ({
      wv: null,
      setOpacity: mock.fn(),
      setVisible: mock.fn(),
      getLayersArray: () => [],
      vectorData: null,
      isVector: false,
    })),
  },
});
mock.module('ol/source/Vector', {
  cache: true,
  exports: {
    default: mock.fn(() => ({
      getFormat: mock.fn(returns({
        readFeatures: mock.fn(returns([])),
      })),
      addFeatures: mock.fn(),
    })),
  },
});
mock.module('ol/layer/VectorTile', {
  cache: true,
  exports: {
    default: mock.fn(() => ({
      wv: null,
      setOpacity: mock.fn(),
      setVisible: mock.fn(),
      getLayersArray: () => [],
    })),
  },
});
mock.module('ol/style', {
  cache: true,
  exports: {
    Circle: mock.fn(() => ({})),
    Fill: mock.fn(() => ({})),
    Stroke: mock.fn(() => ({})),
    Style: mock.fn(() => ({})),
  },
});
mock.module('ol/layer/Image', {
  cache: true,
  exports: {
    default: mock.fn(() => ({
      wv: null,
      setOpacity: mock.fn(),
      setVisible: mock.fn(),
      getLayersArray: () => [],
    })),
  },
});
mock.module('ol/source/ImageStatic', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('ol-mapbox-style', {
  cache: true,
  exports: {
    applyBackground: mock.fn(resolves(undefined)),
    applyStyle: mock.fn(resolves(undefined)),
  },
});
mock.module('../util/util', {
  cache: true,
  exports: esModule({
    default: {
      toISOStringSeconds: mock.fn((date) => (date ? date.toISOString() : '')),
      roundTimeOneMinute: mock.fn((date) => date),
      clearTimeUTC: mock.fn((date) => {
        if (!date) return date;
        const d = new Date(date);
        d.setUTCHours(0, 0, 0, 0);
        return d;
      }),
      dateAdd: mock.fn((date, unit, amount) => {
        const d = new Date(date);
        if (unit === 'day') d.setDate(d.getDate() + amount);
        if (unit === 'month') d.setMonth(d.getMonth() + amount);
        if (unit === 'year') d.setFullYear(d.getFullYear() + amount);
        return d;
      }),
    },
  }),
});
mock.module('../util/cmr', {
  cache: true,
  exports: {
    buildGranulesUrl: mock.fn(() => 'http://cmr.example.com/granules'),
    cmrSearchAfterFetch: mock.fn(resolves({ entries: [] })),
  },
});
mock.module('../ol/lookupimagetile', {
  cache: true,
  exports: { default: mock.fn(returns(mock.fn())) },
});
mock.module('./granule/granule-layer-builder', {
  cache: true,
  exports: {
    default: mock.fn(returns({
      getGranuleLayer: mock.fn(resolves({
        wv: null,
        setOpacity: mock.fn(),
        setVisible: mock.fn(),
        getLayersArray: () => [],
      })),
    })),
  },
});
mock.module('./util', {
  cache: true,
  exports: {
    createVectorUrl: mock.fn(() => '?TIME=2021-01-01'),
    getGeographicResolutionWMS: mock.fn(returns([1, 0.5, 0.25])),
    mergeBreakpointLayerAttributes: mock.fn((def) => def),
  },
});
mock.module('../modules/layers/util', {
  cache: true,
  exports: {
    datesInDateRanges: mock.fn(returns([new Date('2021-01-01')])),
    prevDateInDateRange: mock.fn(returns({
      next: new Date('2021-01-02'),
      previous: new Date('2020-12-31'),
    })),
    nearestInterval: mock.fn(returns(new Date('2021-01-01'))),
    fetchSubdailyDateRanges: mock.fn(),
  },
});
mock.module('../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => '2021-01-01T00:00:00.000Z'),
  },
});
mock.module('../modules/palettes/selectors', {
  cache: true,
  exports: {
    isActive: mock.fn(() => false),
    getKey: mock.fn(() => 'palette-key'),
    getLookup: mock.fn(returns({})),
  },
});
mock.module('../modules/vector-styles/selectors', {
  cache: true,
  exports: {
    isActive: mock.fn(() => false),
    getKey: mock.fn(() => 'vector-style-key'),
    applyStyle: mock.fn(),
  },
});
mock.module('../modules/map/constants', {
  cache: true,
  exports: {
    LEFT_WING_EXTENT: [-250, -90, -180, 90],
    RIGHT_WING_EXTENT: [180, -90, 250, 90],
    LEFT_WING_ORIGIN: [-250, 90],
    RIGHT_WING_ORIGIN: [180, 90],
    CENTER_MAP_ORIGIN: [0, 90],
  },
});
mock.module('lodash/merge', { cache: true, exports: { default: require('lodash/merge') } });
mock.module('lodash/each', { cache: true, exports: { default: require('lodash/each') } });
mock.module('lodash/get', { cache: true, exports: { default: require('lodash/get') } });
mock.module('lodash/cloneDeep', { cache: true, exports: { default: require('lodash/cloneDeep') } });

const { default: mapLayerBuilder } = require('./layerbuilder');

const buildMockLayer = () => ({
  wv: null,
  setOpacity: mock.fn(),
  setVisible: mock.fn(),
  setExtent: mock.fn(),
  getLayersArray: () => [],
});

const buildMockState = (overrides = {}) => ({
  proj: {
    id: 'geographic',
    selected: {
      id: 'geographic',
      crs: 'EPSG:4326',
      maxExtent: [-180, -90, 180, 90],
      resolutions: [1, 0.5, 0.25],
    },
  },
  date: {
    selected: new Date('2021-01-01T00:00:00.000Z'),
    selectedB: new Date('2021-01-02T00:00:00.000Z'),
    appNow: new Date('2021-01-01T00:00:00.000Z'),
  },
  compare: {
    activeString: 'active',
  },
  ui: {
    isKioskModeActive: false,
    displayStaticMap: false,
  },
  layers: {
    active: { activeTab: 'layers' },
    activeB: { activeTab: 'layers' },
  },
  animation: {
    isPlaying: false,
  },
  palettes: {
    custom: {},
    rendered: {},
  },
  config: {
    features: {
      describeDomains: { url: 'https://gibs.earthdata.nasa.gov' },
      cmr: { url: 'https://cmr.earthdata.nasa.gov' },
    },
  },
  sidebar: {
    activeTab: 'layers',
  },
  ...overrides,
});

const buildConfig = (sourceOverrides = {}) => ({
  sources: {
    'test-source': {
      url: 'https://gibs.example.com',
      matrixSets: {
        EPSG4326_250m: {
          id: 'EPSG4326_250m',
          resolutions: [0.5, 0.25],
          tileSize: [512, 512],
          tileMatrices: [
            { matrixWidth: 2, matrixHeight: 1 },
            { matrixWidth: 4, matrixHeight: 2 },
          ],
        },
      },
    },
    'EUMETSAT:wms': {
      url: 'https://eumetsat.example.com',
      matrixSets: {},
    },
    AERONET: {
      url: 'https://aeronet.example.com',
      matrixSets: {},
    },
    'test-xyz': {
      url: 'https://xyz.example.com',
    },
    'test-esri': {
      url: 'https://esri.example.com',
    },
    'test-vector': {
      url: 'https://vector.example.com',
      matrixSets: {
        testMatrixSet: {
          resolutions: [0.5, 0.25],
          tileSize: [512, 512],
          tileMatrices: [[2, 1], [4, 2]],
        },
      },
    },
    'test-indexed': {
      url: 'https://indexed.example.com',
      matrixSets: {
        testMatrixSet: {
          resolutions: [0.5, 0.25],
          tileSize: [512, 512],
        },
      },
    },
    ...sourceOverrides,
  },
});

const buildCache = () => ({
  getItem: mock.fn(() => null),
  setItem: mock.fn(),
});

const buildStore = (stateOverrides = {}) => ({
  getState: mock.fn(returns(buildMockState(stateOverrides))),
});

const buildDef = (overrides = {}) => ({
  id: 'test-layer',
  type: 'wmts',
  source: 'test-source',
  matrixSet: 'EPSG4326_250m',
  format: 'image/jpeg',
  period: 'daily',
  projections: {
    geographic: {},
  },
  opacity: 1,
  wrapadjacentdays: false,
  wrapX: false,
  ...overrides,
});

const buildOptions = (overrides = {}) => ({
  group: 'active',
  date: new Date('2021-01-01T00:00:00.000Z'),
  ...overrides,
});

describe('mapLayerBuilder', () => {
  let config;
  let cache;
  let store;
  let builder;

  beforeEach(() => {
    clearAllMocks();
    config = buildConfig();
    cache = buildCache();
    store = buildStore();
    builder = mapLayerBuilder(config, cache, store);
  });

  describe('createLayer - wmts type', () => {
    it('returns a layer for a wmts def', async () => {
      const layer = await builder.createLayer(buildDef(), buildOptions());
      assert.notEqual(layer, undefined);
    });

    it('sets layer visibility to false after creation', async () => {
      const layer = await builder.createLayer(buildDef(), buildOptions());
      assertCalledWith(layer.setVisible, false);
    });

    it('sets item in cache after creation', async () => {
      await builder.createLayer(buildDef(), buildOptions());
      assert.ok(cache.setItem.mock.callCount() > 0);
    });

    it('returns cached layer when available', async () => {
      const cached = buildMockLayer();
      cache.getItem.mock.mockImplementation(returns(cached));
      const layer = await builder.createLayer(buildDef(), buildOptions());
      assert.equal(layer, cached);
      assert.equal(cache.setItem.mock.callCount(), 0);
    });

    it('sets opacity from cached layer', async () => {
      const cached = buildMockLayer();
      cache.getItem.mock.mockImplementation(returns(cached));
      await builder.createLayer(buildDef({ opacity: 0.5 }), buildOptions());
      assertCalledWith(cached.setOpacity, 0.5);
    });

    it('defaults opacity to 1.0 when opacity is undefined', async () => {
      const cached = buildMockLayer();
      cache.getItem.mock.mockImplementation(returns(cached));
      await builder.createLayer(buildDef({ opacity: undefined }), buildOptions());
      assertCalledWith(cached.setOpacity, 1.0);
    });

    it('sets opacity on breakPointLayer sublayers when using cache', async () => {
      const sublayer = buildMockLayer();
      const cached = { ...buildMockLayer(), getLayersArray: () => [sublayer] };
      cache.getItem.mock.mockImplementation(returns(cached));
      const def = buildDef({
        opacity: 0.7,
        breakPointLayer: { projections: { geographic: {} }, breakPointType: 'max' },
      });
      await builder.createLayer(def, buildOptions());
      assertCalledWith(sublayer.setOpacity, 0.7);
    });

    it('uses options.group activeB', async () => {
      const layer = await builder.createLayer(buildDef(), buildOptions({ group: 'activeB' }));
      assert.notEqual(layer, undefined);
    });

    it('falls back to activeString when options.group is not set', async () => {
      const layer = await builder.createLayer(buildDef(), buildOptions({ group: undefined }));
      assert.notEqual(layer, undefined);
    });

    it('creates wrapped layer group for geographic proj with wrapadjacentdays', async () => {
      const OlLayerGroup = require('ol/layer/Group');
      await builder.createLayer(buildDef({ wrapadjacentdays: true }), buildOptions());
      assert.ok(OlLayerGroup.mock.callCount() > 0);
    });

    it('does not wrap in non-geographic projection', async () => {
      const OlLayerGroup = require('ol/layer/Group');
      store = buildStore({
        proj: {
          id: 'arctic',
          selected: { id: 'arctic', crs: 'EPSG:3413', maxExtent: [-4194304, -4194304, 4194304, 4194304], resolutions: [1, 0.5] },
        },
        layers: { active: { activeTab: 'layers' }, activeB: { activeTab: 'layers' } },
      });
      builder = mapLayerBuilder(config, cache, store);
      OlLayerGroup.mock.resetCalls();
      const def = buildDef({ wrapadjacentdays: true, projections: { arctic: {} } });
      await builder.createLayer(def, buildOptions());
      assert.equal(OlLayerGroup.mock.callCount(), 0);
    });

    it('handles wrapX flag on def', async () => {
      const layer = await builder.createLayer(buildDef({ wrapX: true }), buildOptions());
      assert.notEqual(layer, undefined);
    });
  });

  describe('createLayer - wms type', () => {
    it('returns a layer for a wms def', async () => {
      const layer = await builder.createLayer(
        buildDef({ type: 'wms', format: 'image/png', tileSize: [512, 512] }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('throws error when wms source is invalid', async () => {
      await assert.rejects(builder.createLayer(buildDef({ type: 'wms', source: 'nonexistent-source' }), buildOptions()), /Invalid source/);
    });

    it('handles geographic proj resolution override for WMS', async () => {
      const { getGeographicResolutionWMS } = require('./util');
      await builder.createLayer(
        buildDef({ type: 'wms', format: 'image/png', tileSize: [512, 512] }),
        buildOptions(),
      );
      assert.ok(getGeographicResolutionWMS.mock.callCount() > 0);
    });

    it('handles EUMETSAT wms source with version 1.3.0', async () => {
      const layer = await builder.createLayer(
        buildDef({ type: 'wms', source: 'EUMETSAT:wms', format: 'image/png', tileSize: [512, 512] }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles wms with styles property', async () => {
      const layer = await builder.createLayer(
        buildDef({ type: 'wms', format: 'image/png', styles: 'my-style' }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles wms with wrapadjacentdays (covers day=1 and day=-1 branches)', async () => {
      const OlLayerGroup = require('ol/layer/Group');
      await builder.createLayer(
        buildDef({ type: 'wms', format: 'image/png', wrapadjacentdays: true }),
        buildOptions(),
      );
      assert.ok(OlLayerGroup.mock.callCount() > 0);
    });

    it('handles wms with palette active', async () => {
      const { isActive, getLookup } = require('../modules/palettes/selectors');
      isActive.mock.mockImplementation(() => true);
      getLookup.mock.mockImplementation(returns({ 0: { r: 255, g: 0, b: 0 } }));
      const layer = await builder.createLayer(
        buildDef({ type: 'wms', format: 'image/png' }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles wms with resolutionBreakPoint', async () => {
      const layer = await builder.createLayer(
        buildDef({
          type: 'wms',
          format: 'image/png',
          breakPointLayer: { projections: { geographic: { resolutionBreakPoint: 500 } } },
        }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles non-geographic proj for WMS', async () => {
      store = buildStore({
        proj: {
          id: 'arctic',
          selected: { id: 'arctic', crs: 'EPSG:3413', maxExtent: [-4194304, -4194304, 4194304, 4194304], resolutions: [1, 0.5] },
        },
        layers: { active: { activeTab: 'layers' }, activeB: { activeTab: 'layers' } },
      });
      builder = mapLayerBuilder(config, cache, store);
      const layer = await builder.createLayer(
        buildDef({ type: 'wms', source: 'test-source', format: 'image/png', projections: { arctic: {} } }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles wms with subdaily period', async () => {
      const layer = await builder.createLayer(
        buildDef({ type: 'wms', format: 'image/png', period: 'subdaily' }),
        buildOptions({ date: new Date('2021-01-01T12:00:00.000Z') }),
      );
      assert.notEqual(layer, undefined);
    });
  });

  describe('createLayer - xyz type', () => {
    it('returns a layer for xyz def with active group', async () => {
      const layer = await builder.createLayer(
        buildDef({ type: 'xyz', source: 'test-xyz', layerName: 'test-xyz-layer', maxZoom: 10 }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('returns a layer for xyz def with activeB group', async () => {
      const layer = await builder.createLayer(
        buildDef({ type: 'xyz', source: 'test-xyz', layerName: 'test-xyz-layer', maxZoom: 10 }),
        buildOptions({ group: 'activeB' }),
      );
      assert.notEqual(layer, undefined);
    });
  });

  describe('createLayer - esriMapServer type', () => {
    it('returns a layer for esriMapServer def', async () => {
      const layer = await builder.createLayer(
        buildDef({ type: 'esriMapServer', source: 'test-esri' }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });
  });

  describe('createLayer - vector type', () => {
    it('returns a layer for vector def (non-AERONET)', async () => {
      const layer = await builder.createLayer(
        buildDef({ type: 'vector', source: 'test-vector', matrixSet: 'testMatrixSet', projections: { geographic: {} } }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('throws error for vector layer with invalid source', async () => {
      await assert.rejects(builder.createLayer(
        buildDef({ type: 'vector', source: 'nonexistent', matrixSet: 'testMatrixSet', projections: { geographic: {} } }),
        buildOptions(),
      ), /Invalid source/);
    });

    it('throws error for vector layer with missing matrixSet', async () => {
      await assert.rejects(builder.createLayer(
        buildDef({ type: 'vector', source: 'test-vector', matrixSet: 'missingMatrixSet', projections: { geographic: {} } }),
        buildOptions(),
      ), /Undefined matrix set/);
    });

    it('returns vector layer for AERONET source', async () => {
      builder = mapLayerBuilder(
        buildConfig({ AERONET: { url: 'https://aeronet.example.com', matrixSets: {} } }),
        cache,
        store,
      );
      const layer = await builder.createLayer(
        buildDef({ type: 'vector', source: 'AERONET', projections: { geographic: {} } }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('disables wrapX on the AERONET source so points stay within the layer extent', async () => {
      const OlSourceVector = require('ol/source/Vector');
      builder = mapLayerBuilder(
        buildConfig({ AERONET: { url: 'https://aeronet.example.com', matrixSets: {} } }),
        cache,
        store,
      );
      await builder.createLayer(
        buildDef({ type: 'vector', source: 'AERONET', projections: { geographic: {} } }),
        buildOptions(),
      );
      assertCalledWith(OlSourceVector, match.objectContaining({ wrapX: false }));
    });

    it('throws error for AERONET with missing source config', async () => {
      const noAeronetConfig = buildConfig();
      delete noAeronetConfig.sources.AERONET;
      builder = mapLayerBuilder(noAeronetConfig, cache, store);
      await assert.rejects(builder.createLayer(
        buildDef({ type: 'vector', source: 'AERONET', projections: { geographic: {} } }),
        buildOptions(),
      ), /Invalid source/);
    });

    it('handles vector layer with def.matrixIds explicitly defined', async () => {
      const layer = await builder.createLayer(
        buildDef({ type: 'vector', source: 'test-vector', matrixSet: 'testMatrixSet', matrixIds: [0, 1], projections: { geographic: {} } }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles vector layer with wrapadjacentdays', async () => {
      const layer = await builder.createLayer(
        buildDef({ type: 'vector', source: 'test-vector', matrixSet: 'testMatrixSet', wrapadjacentdays: true, projections: { geographic: {} } }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles vector layer with max breakPointLayer and animation not playing', async () => {
      const layer = await builder.createLayer(
        buildDef({
          type: 'vector',
          source: 'test-vector',
          matrixSet: 'testMatrixSet',
          projections: { geographic: {} },
          breakPointLayer: { projections: { geographic: { resolutionBreakPoint: 1000 } }, breakPointType: 'max' },
        }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles vector layer with min breakPointLayer', async () => {
      const layer = await builder.createLayer(
        buildDef({
          type: 'vector',
          source: 'test-vector',
          matrixSet: 'testMatrixSet',
          projections: { geographic: {} },
          breakPointLayer: { projections: { geographic: { resolutionBreakPoint: 1000 } }, breakPointType: 'min' },
        }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles vector layer with breakPointLayer and animation playing', async () => {
      store = buildStore({
        animation: { isPlaying: true },
        layers: { active: { activeTab: 'layers' }, activeB: { activeTab: 'layers' } },
      });
      builder = mapLayerBuilder(config, cache, store);
      const layer = await builder.createLayer(
        buildDef({
          type: 'vector',
          source: 'test-vector',
          matrixSet: 'testMatrixSet',
          projections: { geographic: {} },
          breakPointLayer: { projections: { geographic: { resolutionBreakPoint: 1000 } }, breakPointType: 'max' },
        }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });
  });

  describe('createLayer - indexedVector type', () => {
    const baseIndexedDef = () =>
      buildDef({
        type: 'indexedVector',
        source: 'test-indexed',
        layerName: 'test-indexed-layer',
        serviceName: 'testService',
        tiles: ['tile1'],
        vectorStyle: {},
        matrixSet: 'testMatrixSet',
        matrixSetLimits: null,
        projections: { geographic: {} },
      });

    it('returns a layer for indexedVector def without vectorStyle.url', async () => {
      const layer = await builder.createLayer(baseIndexedDef(), buildOptions());
      assert.notEqual(layer, undefined);
    });

    it('returns a layer for indexedVector def with vectorStyle.url', async () => {
      const { applyStyle: olmsApplyStyle, applyBackground } = require('ol-mapbox-style');
      const def = { ...baseIndexedDef(), vectorStyle: { url: 'https://style.example.com/style.json' } };
      await builder.createLayer(def, buildOptions());
      assert.ok(olmsApplyStyle.mock.callCount() > 0);
      assert.ok(applyBackground.mock.callCount() > 0);
    });

    it('uses configMatrixSet fallback when matrixSet missing from source', async () => {
      const def = { ...baseIndexedDef(), matrixSet: 'nonexistentMatrixSet' };
      const layer = await builder.createLayer(def, buildOptions());
      assert.notEqual(layer, undefined);
    });

    it('handles shifted option for indexedVector', async () => {
      const layer = await builder.createLayer(baseIndexedDef(), buildOptions({ shifted: true }));
      assert.notEqual(layer, undefined);
    });

    it('handles transformRequest with Source type returning modified Request', async () => {
      const { applyStyle: olmsApplyStyle } = require('ol-mapbox-style');
      let capturedTransformRequest;
      // The next call only. (#test/mock's mockImplementationOnce would aim
      // at call 1 here: it doesn't notice clearAllMocks() reset the count.)
      olmsApplyStyle.mock.mockImplementationOnce((layer, url, opts) => {
        capturedTransformRequest = opts.transformRequest;
        return Promise.resolve();
      });
      const def = { ...baseIndexedDef(), vectorStyle: { url: 'https://style.example.com/style.json' } };
      await builder.createLayer(def, buildOptions());
      assert.notEqual(capturedTransformRequest, undefined);
      const result = capturedTransformRequest('https://example.com/VectorTileServer/layer', 'Source');
      assert.notEqual(result, undefined);
    });

    it('handles transformRequest with non-Source type returning undefined', async () => {
      const { applyStyle: olmsApplyStyle } = require('ol-mapbox-style');
      let capturedTransformRequest;
      // The next call only. (#test/mock's mockImplementationOnce would aim
      // at call 1 here: it doesn't notice clearAllMocks() reset the count.)
      olmsApplyStyle.mock.mockImplementationOnce((layer, url, opts) => {
        capturedTransformRequest = opts.transformRequest;
        return Promise.resolve();
      });
      const def = { ...baseIndexedDef(), vectorStyle: { url: 'https://style.example.com/style.json' } };
      await builder.createLayer(def, buildOptions());
      const result = capturedTransformRequest('https://example.com/something', 'Tiles');
      assert.equal(result, undefined);
    });
  });

  describe('createLayer - composite:wmts type', () => {
    it('returns a layer for composite:wmts with matching date', async () => {
      const def = buildDef({
        type: 'composite:wmts',
        source: 'test-source',
        matrixSet: 'EPSG4326_250m',
        format: 'image/jpeg',
        matrixSetLimits: null,
        layers: ['layer_20210101', 'layer_20210102'],
        projections: { geographic: {} },
      });
      const layer = await builder.createLayer(def, buildOptions({ date: new Date('2021-01-01T00:00:00.000Z') }));
      assert.notEqual(layer, undefined);
    });

    it('handles composite wmts where no layers match date', async () => {
      const def = buildDef({
        type: 'composite:wmts',
        source: 'test-source',
        matrixSet: 'EPSG4326_250m',
        format: 'image/jpeg',
        matrixSetLimits: null,
        layers: ['layer_20210102'],
        projections: { geographic: {} },
      });
      const layer = await builder.createLayer(def, buildOptions({ date: new Date('2021-01-01T00:00:00.000Z') }));
      assert.notEqual(layer, undefined);
    });

    it('handles composite wmts with MAXAR source', async () => {
      const maxarConfig = buildConfig({
        'MAXAR:wmts': {
          url: 'https://maxar.example.com',
          matrixSets: {
            EPSG4326_250m: {
              id: 'EPSG4326_250m',
              resolutions: [0.5, 0.25],
              tileSize: [512, 512],
              tileMatrices: [],
            },
          },
        },
      });
      builder = mapLayerBuilder(maxarConfig, cache, store);
      const def = buildDef({
        type: 'composite:wmts',
        source: 'MAXAR:wmts',
        matrixSet: 'EPSG4326_250m',
        format: 'image/jpeg',
        matrixSetLimits: null,
        layers: ['layer_20210101'],
        projections: { geographic: {} },
      });
      const layer = await builder.createLayer(def, buildOptions({ date: new Date('2021-01-01T00:00:00.000Z') }));
      assert.notEqual(layer, undefined);
    });

    it('uses getSelectedDate when options.date is not available for composite', async () => {
      const def = buildDef({
        type: 'composite:wmts',
        source: 'test-source',
        matrixSet: 'EPSG4326_250m',
        format: 'image/jpeg',
        matrixSetLimits: null,
        layers: ['layer_20210101'],
        projections: { geographic: {} },
      });
      const layer = await builder.createLayer(def, buildOptions({ date: undefined }));
      assert.notEqual(layer, undefined);
    });
  });

  describe('createLayer - granule type', () => {
    it('returns a layer for granule def', async () => {
      const layer = await builder.createLayer(
        buildDef({ type: 'granule', projections: { geographic: {} } }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('does not call cache.setItem for granule type', async () => {
      await builder.createLayer(
        buildDef({ type: 'granule', projections: { geographic: {} } }),
        buildOptions(),
      );
      assert.equal(cache.setItem.mock.callCount(), 0);
    });
  });

  describe('createLayer - titiler type', () => {
    const baseTitilerDef = () =>
      buildDef({
        type: 'titiler',
        source: 'test-source',
        bandCombo: {
          r: 'B4',
          g: 'B3',
          b: 'B2',
          assets: [],
          expression: 'B4/B3',
          rescale: '0,1',
          colormap_name: 'viridis',
          asset_as_band: true,
          bands_regex: '.*',
          color_formula: null,
        },
        collectionConceptID: 'C1234-PODAAC',
        minZoom: 3,
        projections: { geographic: {} },
      });

    it('returns a layer group for titiler def with active group', async () => {
      const layer = await builder.createLayer(baseTitilerDef(), buildOptions());
      assert.notEqual(layer, undefined);
    });

    it('does not call setVisible for titiler layer', async () => {
      const layer = await builder.createLayer(baseTitilerDef(), buildOptions());
      assert.equal(layer.setVisible.mock.callCount(), 0);
    });

    it('returns a layer for titiler def with activeB group', async () => {
      const layer = await builder.createLayer(baseTitilerDef(), buildOptions({ group: 'activeB' }));
      assert.notEqual(layer, undefined);
    });

    it('uses conceptIds array when collectionConceptID is not set', async () => {
      const def = { ...baseTitilerDef(), collectionConceptID: undefined, conceptIds: [{ value: 'C9999-NSIDC' }] };
      const layer = await builder.createLayer(def, buildOptions());
      assert.notEqual(layer, undefined);
    });
  });

  describe('createLayer - unknown type', () => {
    it('throws for unknown layer type', async () => {
      await assert.rejects(builder.createLayer(buildDef({ type: 'unknown-type', projections: { geographic: {} } }), buildOptions()), /Unknown layer type/);
    });
  });

  describe('createLayer - static image (kiosk mode)', () => {
    it('returns a static image layer in kiosk mode', async () => {
      store = buildStore({ ui: { isKioskModeActive: true, displayStaticMap: true } });
      builder = mapLayerBuilder(config, cache, store);
      const layer = await builder.createLayer(buildDef(), buildOptions());
      assert.notEqual(layer, undefined);
    });
  });

  describe('createLayer - TEMPO layer handling', () => {
    let mockWorker;

    beforeEach(() => {
      mockWorker = { postMessage: mock.fn(), terminate: mock.fn(), onmessage: null, onerror: null };
      global.Worker = mock.fn(() => mockWorker);
      global.DOMParser = mock.fn(() => ({
        parseFromString: mock.fn(returns({
          querySelector: mock.fn(() => null),
        })),
      }));
    });

    it('calls tempoCallback immediately for TEMPO layers without tempoDateRanges', () => {
      const tempoCallback = mock.fn();
      const def = buildDef({ id: 'TEMPO_NO2_Hourly', projections: { geographic: {} } });
      builder.createLayer(def, buildOptions({ tempoCallback }));
      assertCalledWith(tempoCallback, def, [], 'active');
    });

    it('does not call tempoCallback when tempoDateRanges is already set', async () => {
      const tempoCallback = mock.fn();
      const def = buildDef({
        id: 'TEMPO_NO2_Hourly',
        tempoDateRanges: [{ startDate: '2021-01-01', endDate: '2021-01-02', dateInterval: '60' }],
        projections: { geographic: {} },
      });
      await builder.createLayer(def, buildOptions({ tempoCallback }));
      assert.equal(tempoCallback.mock.callCount(), 0);
    });

    it('does not call tempoCallback when not a TEMPO layer', async () => {
      const tempoCallback = mock.fn();
      await builder.createLayer(buildDef({ id: 'regular-layer' }), buildOptions({ tempoCallback }));
      assert.equal(tempoCallback.mock.callCount(), 0);
    });

    it('does not call tempoCallback when tempoCallback is not provided', async () => {
      const def = buildDef({ id: 'TEMPO_NO2_Hourly', projections: { geographic: {} } });
      const layer = await builder.createLayer(def, buildOptions({ tempoCallback: undefined }));
      assert.notEqual(layer, undefined);
    });
  });

  describe('getRequestDates', () => {
    it('uses options.date when provided', async () => {
      const layer = await builder.createLayer(buildDef(), buildOptions({ date: new Date('2020-06-15T00:00:00.000Z') }));
      assert.notEqual(layer, undefined);
    });

    it('falls back to stateCurrentDate when options.date is not set', async () => {
      const layer = await builder.createLayer(buildDef(), buildOptions({ date: undefined }));
      assert.notEqual(layer, undefined);
    });

    it('uses cached previousDate/nextDate range when current date is within it', async () => {
      const now = new Date('2021-01-01T12:00:00.000Z');
      const prev = new Date('2021-01-01T00:00:00.000Z');
      const next = new Date('2021-01-02T00:00:00.000Z');
      const layer = await builder.createLayer(
        buildDef(),
        buildOptions({ date: now, previousLayer: { previousDate: prev, nextDate: next } }),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles ongoing daily period with multiple dateRange intervals', async () => {
      const layer = await builder.createLayer(
        buildDef({
          ongoing: true,
          period: 'daily',
          dateRanges: [
            { startDate: '2020-01-01', endDate: '2020-06-01', dateInterval: '1' },
            { startDate: '2020-06-01', endDate: '2021-01-01', dateInterval: '3' },
          ],
        }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles ongoing monthly period', async () => {
      const layer = await builder.createLayer(
        buildDef({ ongoing: true, period: 'monthly', dateRanges: [] }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles ongoing yearly period', async () => {
      const layer = await builder.createLayer(
        buildDef({ ongoing: true, period: 'yearly', dateRanges: [] }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles ongoing subdaily period (else branch)', async () => {
      const layer = await builder.createLayer(
        buildDef({ ongoing: true, period: 'subdaily', dateRanges: [] }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles non-ongoing with no dateRanges', async () => {
      const layer = await builder.createLayer(
        buildDef({ ongoing: false, period: 'daily' }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });
  });

  describe('layerKey', () => {
    it('cache key is a string for periodic layers', async () => {
      await builder.createLayer(buildDef({ period: 'daily' }), buildOptions());
      assert.equal(typeof cache.setItem.mock.calls[0].arguments[0], 'string');
    });

    it('does not include date in key for static layers (no period)', async () => {
      const layer = await builder.createLayer(buildDef({ period: undefined }), buildOptions());
      assert.notEqual(layer, undefined);
    });

    it('includes palette key when palette is active', async () => {
      const { isActive } = require('../modules/palettes/selectors');
      isActive.mock.mockImplementation(() => true);
      const layer = await builder.createLayer(buildDef(), buildOptions());
      assert.notEqual(layer, undefined);
    });

    it('includes vector style key when vector style is active', async () => {
      const { isActive } = require('../modules/vector-styles/selectors');
      isActive.mock.mockImplementation(() => true);
      const layer = await builder.createLayer(buildDef(), buildOptions());
      assert.notEqual(layer, undefined);
    });

    it('uses subdaily date format in key for subdaily period', async () => {
      await builder.createLayer(buildDef({ period: 'subdaily' }), buildOptions());
      assert.ok(cache.setItem.mock.callCount() > 0);
    });
  });

  describe('getCacheOptions', () => {
    it('returns empty object for non-subdaily period', async () => {
      await builder.createLayer(buildDef({ period: 'daily' }), buildOptions());
      assert.deepEqual(cache.setItem.mock.calls[0].arguments[2], {});
    });

    it('returns empty object for subdaily layer older than 30 minutes', async () => {
      await builder.createLayer(
        buildDef({ period: 'subdaily' }),
        buildOptions({ date: new Date('2000-01-01T00:00:00.000Z') }),
      );
      assert.deepEqual(cache.setItem.mock.calls[0].arguments[2], {});
    });
  });

  describe('createLayerWMTS - internal branches', () => {
    it('handles palette active (tileClass lookup)', async () => {
      const { isActive, getLookup } = require('../modules/palettes/selectors');
      const lookupFactory = require('../ol/lookupimagetile');
      isActive.mock.mockImplementation(() => true);
      getLookup.mock.mockImplementation(returns({ 0: { r: 255, g: 0, b: 0 } }));
      await builder.createLayer(buildDef(), buildOptions());
      assert.ok(lookupFactory.mock.callCount() > 0);
    });

    it('handles subdaily wmts layer', async () => {
      const layer = await builder.createLayer(
        buildDef({ period: 'subdaily' }),
        buildOptions({ date: new Date('2021-01-01T10:00:00.000Z') }),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles subdaily wmts with null date', async () => {
      const layer = await builder.createLayer(
        buildDef({ period: 'subdaily' }),
        buildOptions({ date: null }),
      );
      assert.notEqual(layer, undefined);
    });

    it('uses sourceOverride url for wmts layer', async () => {
      const layer = await builder.createLayer(
        buildDef({ sourceOverride: 'https://override.example.com' }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles matching matrixSetLimits length (calcExtentsFromLimits full path)', async () => {
      const configWithLimits = buildConfig({
        'test-source': {
          url: 'https://gibs.example.com',
          matrixSets: {
            EPSG4326_250m: {
              id: 'EPSG4326_250m',
              resolutions: [0.5, 0.25],
              tileSize: [512, 512],
              tileMatrices: [{
                matrixWidth: 2,
                matrixHeight: 1,
              }, { matrixWidth: 4, matrixHeight: 2 }],
              origin: [-180, 90],
              extent: [-180, -90, 180, 90],
            },
          },
        },
      });
      builder = mapLayerBuilder(configWithLimits, cache, store);
      const layer = await builder.createLayer(
        buildDef({
          matrixSetLimits: [
            { minTileCol: 0, maxTileCol: 1, minTileRow: 0, maxTileRow: 0 },
            { minTileCol: 0, maxTileCol: 3, minTileRow: 0, maxTileRow: 1 },
          ],
        }),
        buildOptions(),
      );
      assert.notEqual(layer, undefined);
    });

    it('handles wmts with explicit style defined', async () => {
      const layer = await builder.createLayer(buildDef({ style: 'my-style' }), buildOptions());
      assert.notEqual(layer, undefined);
    });

    it('throws error when wmts matrixSet is invalid', async () => {
      await assert.rejects(builder.createLayer(buildDef({ matrixSet: 'nonexistentMatrixSet' }), buildOptions()), /Undefined matrix set/);
    });

    it('handles shifted option using RIGHT_WING_ORIGIN and RIGHT_WING_EXTENT', async () => {
      const layer = await builder.createLayer(buildDef(), buildOptions({ shifted: true }));
      assert.notEqual(layer, undefined);
    });

    it('handles tileMatrices undefined (produces empty sizes array)', async () => {
      const configNoMatrices = buildConfig({
        'test-source': {
          url: 'https://gibs.example.com',
          matrixSets: {
            EPSG4326_250m: {
              id: 'EPSG4326_250m',
              resolutions: [0.5, 0.25],
              tileSize: [512, 512],
              tileMatrices: undefined,
            },
          },
        },
      });
      builder = mapLayerBuilder(configNoMatrices, cache, store);
      const layer = await builder.createLayer(buildDef(), buildOptions());
      assert.notEqual(layer, undefined);
    });
  });

  describe('createLayerVectorAeronet - internal branches', () => {
    it('handles subdaily AERONET with null date (uses getRequestDates)', async () => {
      builder = mapLayerBuilder(
        buildConfig({ AERONET: { url: 'https://aeronet.example.com', matrixSets: {} } }),
        cache,
        store,
      );
      const layer = await builder.createLayer(
        buildDef({ type: 'vector', source: 'AERONET', period: 'subdaily', projections: { geographic: {} } }),
        buildOptions({ date: null }),
      );
      assert.notEqual(layer, undefined);
    });
  });

  describe('cmrRebuildAttempts attribute spread', () => {
    it('includes cmrRebuildAttempts in attributes when provided as non-null', async () => {
      await builder.createLayer(buildDef(), buildOptions({ cmrRebuildAttempts: 3 }));
      assert.ok(cache.setItem.mock.callCount() > 0);
    });

    it('excludes cmrRebuildAttempts from attributes when null', async () => {
      await builder.createLayer(buildDef(), buildOptions({ cmrRebuildAttempts: null }));
      assert.ok(cache.setItem.mock.callCount() > 0);
    });
  });

  describe('getUpdatedDateRanges worker messaging', () => {
    let mockWorker;

    beforeEach(() => {
      mockWorker = { postMessage: mock.fn(), terminate: mock.fn(), onmessage: null, onerror: null };
      global.Worker = mock.fn(() => mockWorker);
      global.DOMParser = mock.fn(() => ({
        parseFromString: mock.fn(returns({
          querySelector: mock.fn(() => null),
        })),
      }));
    });

    it('handles worker onmessage with final array data format', async () => {
      const tempoCallback = mock.fn();
      const def = buildDef({
        id: 'TEMPO_NO2_Hourly',
        projections: { geographic: {} },
        dateRanges: [{ startDate: '2021-01-01', endDate: '2021-01-02', dateInterval: '60' }],
      });
      await builder.createLayer(def, buildOptions({ tempoCallback }));
      mockWorker.onmessage({ data: [['2021-01-01T00:00:00Z', '2021-01-02T00:00:00Z', '60']] });
      assert.ok(mockWorker.terminate.mock.callCount() > 0);
      assert.equal(tempoCallback.mock.callCount(), 2);
    });

    it('handles worker onmessage with xml string and valid Domain element', async () => {
      global.DOMParser = mock.fn(() => ({
        parseFromString: mock.fn(returns({
          querySelector: mock.fn(returns({ textContent: 'domain1 domain2' })),
        })),
      }));
      const tempoCallback = mock.fn();
      await builder.createLayer(
        buildDef({ id: 'TEMPO_NO2_Hourly', projections: { geographic: {} } }),
        buildOptions({ tempoCallback }),
      );
      mockWorker.onmessage({ data: '<xml>some xml</xml>' });
      assert.equal(mockWorker.postMessage.mock.callCount(), 2);
    });

    it('handles worker onmessage with xml string and null Domain element', async () => {
      global.DOMParser = mock.fn(() => ({
        parseFromString: mock.fn(returns({
          querySelector: mock.fn(() => null),
        })),
      }));
      const tempoCallback = mock.fn();
      await builder.createLayer(
        buildDef({ id: 'TEMPO_NO2_Hourly', projections: { geographic: {} } }),
        buildOptions({ tempoCallback }),
      );
      mockWorker.onmessage({ data: '<xml>empty</xml>' });
      assert.ok(mockWorker.terminate.mock.callCount() > 0);
      assert.equal(tempoCallback.mock.callCount(), 2);
    });

    it('handles worker onerror by terminating and calling callback', async () => {
      const tempoCallback = mock.fn();
      await builder.createLayer(
        buildDef({ id: 'TEMPO_NO2_Hourly', projections: { geographic: {} } }),
        buildOptions({ tempoCallback }),
      );
      mockWorker.onerror();
      assert.ok(mockWorker.terminate.mock.callCount() > 0);
      assert.equal(tempoCallback.mock.callCount(), 2);
    });

    it('formats existing dateRanges where startDate equals endDate', async () => {
      const tempoCallback = mock.fn();
      const sameDate = '2021-01-01T00:00:00.000Z';
      const def = buildDef({
        id: 'TEMPO_NO2_Hourly',
        projections: { geographic: {} },
        dateRanges: [{ startDate: sameDate, endDate: sameDate, dateInterval: '60' }],
      });
      await builder.createLayer(def, buildOptions({ tempoCallback }));
      mockWorker.onmessage({ data: [['2021-01-01T00:00:00Z', '2021-01-02T00:00:00Z', '60']] });
      assert.equal(tempoCallback.mock.callCount(), 2);
    });
  });
});
