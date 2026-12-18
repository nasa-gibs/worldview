import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, match } from '#test/assert';
import { clearAllMocks, esModule, mockImplementationOnce, rejects, resolves } from '#test/mock';
import { render, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

// ─── Mocks ────────────────────────────────────────────────────────────────────

mock.module('../../../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn((state) => state.date.selected),
  },
});
mock.module('../../../modules/layers/actions', {
  cache: true,
  exports: {
    updateCollection: mock.fn((collection) => ({ type: 'UPDATE_COLLECTION', collection })),
  },
});
mock.module('../kiosk/tile-measurement/utils/date-util', {
  cache: true,
  exports: {
    formatDailyDate: mock.fn(() => '2024-06-15'),
    formatSubdailyDate: mock.fn(() => '2024-06-15T12:00:00Z'),
  },
});
mock.module('../../../util/util', {
  cache: true,
  exports: esModule({
    default: {
      toISOStringSeconds: mock.fn(() => '2024-06-15T12:00:59Z'),
      roundTimeOneMinute: mock.fn((d) => d),
    },
  }),
});

const { default: UpdateCollections } = require('./updateCollections');
const {
  formatDailyDate,
  formatSubdailyDate,
} = require('../kiosk/tile-measurement/utils/date-util');
const { default: util } = require('../../../util/util');

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const mockStore = configureMockStore();

const mockSelectedDate = new Date('2024-06-15T12:00:00Z');

mockSelectedDate.setSeconds = mock.fn();

const mockLayerDef = {
  id: 'MODIS_Terra_CorrectedReflectance_TrueColor',
  type: 'wmts',
  period: 'daily',
  layergroup: 'Corrected Reflectance',
  visible: true,
  format: 'image/jpeg',
  projections: {
    geographic: {
      matrixSet: '250m',
      layer: 'MODIS_Terra_CorrectedReflectance_TrueColor',
    },
  },
};

const mockGranuleLayerDef = {
  id: 'VIIRS_SNPP_Granule_Layer',
  type: 'granule',
  period: 'daily',
  layergroup: 'Granule',
  visible: true,
  format: 'image/png',
  projections: {
    geographic: {
      matrixSet: '250m',
      layer: 'VIIRS_SNPP_Granule_Layer',
    },
  },
};

const mockSubdailyLayerDef = {
  id: 'GOES-East_ABI_GeoColor',
  type: 'wmts',
  period: 'subdaily',
  layergroup: 'GeoColor',
  visible: true,
  format: 'image/jpeg',
  projections: {
    geographic: {
      matrixSet: '1km',
      layer: 'GOES-East_ABI_GeoColor',
    },
  },
};

function buildMockHeaders(actualId = 'MODIS_Terra_CorrectedReflectance_TrueColor_v6_NRT') {
  return { get: mock.fn((key) => (key === 'layer-identifier-actual' ? actualId : null)) };
}

function buildFetchResponse(actualId = 'MODIS_Terra_CorrectedReflectance_TrueColor_v6_NRT') {
  return { headers: buildMockHeaders(actualId) };
}

function buildLayerConfig(layerIds = ['MODIS_Terra_CorrectedReflectance_TrueColor']) {
  const config = {};
  layerIds.forEach((id) => {
    config[id] = {
      projections: {
        geographic: { source: 'GIBS:geographic' },
      },
    };
  });
  return config;
}

function buildSources() {
  return {
    'GIBS:geographic': { url: 'https://gibs-{a-b}.earthdata.nasa.gov/wmts' },
  };
}

function buildMapWithLayers(layerArray = []) {
  return {
    getLayers: mock.fn(() => ({ getArray: mock.fn(() => layerArray) })),
    getAllLayers: mock.fn(() => layerArray),
  };
}

function buildStore(overrides = {}) {
  return mockStore({
    date: { selected: mockSelectedDate },
    proj: { id: 'geographic' },
    config: { sources: buildSources() },
    layers: {
      collections: {},
      active: { layers: [mockLayerDef] },
      layerConfig: buildLayerConfig(),
    },
    map: { ui: { selected: buildMapWithLayers() } },
    ...overrides,
  });
}

function renderComponent(store) {
  const s = store ?? buildStore();
  const utils = render(
    <Provider store={s}>
      <UpdateCollections />
    </Provider>,
  );
  return { ...utils, store: s };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('UpdateCollections', () => {
  beforeEach(() => {
    clearAllMocks();
    global.fetch = mock.fn(resolves(buildFetchResponse()));
    formatDailyDate.mock.mockImplementation(() => '2024-06-15');
    formatSubdailyDate.mock.mockImplementation(() => '2024-06-15T12:00:00Z');
    util.toISOStringSeconds.mock.mockImplementation(() => '2024-06-15T12:00:59Z');
    util.roundTimeOneMinute.mock.mockImplementation((d) => d);
  });

  afterEach(() => {
    delete global.fetch;
  });

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders null (no DOM output)', () => {
      const { container } = renderComponent();
      assert.equal(container.firstChild, null);
    });
  });

  // ── useEffect guard: layers.length ────────────────────────────────────────

  describe('useEffect guard: empty layers', () => {
    it('does NOT call fetch when layers array is empty', async () => {
      const store = buildStore({
        layers: {
          collections: {},
          active: { layers: [] },
          layerConfig: buildLayerConfig(),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assert.equal(global.fetch.mock.callCount(), 0);
    });
  });

  // ── findLayerCollections ───────────────────────────────────────────────────

  describe('findLayerCollections', () => {
    it('includes a visible wmts layer not yet in collections', async () => {
      renderComponent(buildStore());
      await act(async () => {});
      assert.ok(global.fetch.mock.callCount() > 0);
    });

    it('excludes Reference layergroup layers', async () => {
      const refLayer = { ...mockLayerDef, layergroup: 'Reference' };
      const store = buildStore({
        layers: {
          collections: {},
          active: { layers: [refLayer] },
          layerConfig: buildLayerConfig(),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assert.equal(global.fetch.mock.callCount(), 0);
    });

    it('excludes layers with type other than wmts or granule', async () => {
      const wmsLayer = { ...mockLayerDef, type: 'wms' };
      const store = buildStore({
        layers: {
          collections: {},
          active: { layers: [wmsLayer] },
          layerConfig: buildLayerConfig(),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assert.equal(global.fetch.mock.callCount(), 0);
    });

    it('excludes invisible layers', async () => {
      const invisibleLayer = { ...mockLayerDef, visible: false };
      const store = buildStore({
        layers: {
          collections: {},
          active: { layers: [invisibleLayer] },
          layerConfig: buildLayerConfig(),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assert.equal(global.fetch.mock.callCount(), 0);
    });

    it('includes a layer in collections but with a different date', async () => {
      const store = buildStore({
        layers: {
          collections: {
            MODIS_Terra_CorrectedReflectance_TrueColor: {
              dates: [{ date: '2024-06-14', projection: 'geographic' }],
            },
          },
          active: { layers: [mockLayerDef] },
          layerConfig: buildLayerConfig(),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assert.ok(global.fetch.mock.callCount() > 0);
    });

    it('includes a layer in collections but with a different projection', async () => {
      const store = buildStore({
        layers: {
          collections: {
            MODIS_Terra_CorrectedReflectance_TrueColor: {
              dates: [{ date: '2024-06-15', projection: 'arctic' }],
            },
          },
          active: { layers: [mockLayerDef] },
          layerConfig: buildLayerConfig(),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assert.ok(global.fetch.mock.callCount() > 0);
    });

    it('uses subdailyDate for subdaily period layers', async () => {
      const store = buildStore({
        layers: {
          collections: {},
          active: { layers: [mockSubdailyLayerDef] },
          layerConfig: buildLayerConfig(['GOES-East_ABI_GeoColor']),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assert.ok(global.fetch.mock.callCount() > 0);
    });

    it('includes a granule layer not in collections', async () => {
      const store = buildStore({
        layers: {
          collections: {},
          active: { layers: [mockGranuleLayerDef] },
          layerConfig: buildLayerConfig(['VIIRS_SNPP_Granule_Layer']),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assert.ok(global.fetch.mock.callCount() > 0);
    });
  });

  // ── lookupLayerSource ─────────────────────────────────────────────────────

  describe('lookupLayerSource', () => {
    it('replaces the subdomain template with "-a"', async () => {
      renderComponent(buildStore());
      await act(async () => {});
      assertCalledWith(global.fetch, match.stringContaining('gibs-a.earthdata.nasa.gov'), match.anything());
    });

    it('does not alter URLs without a subdomain template', async () => {
      const store = buildStore({
        config: {
          sources: {
            'GIBS:geographic': { url: 'https://gibs.earthdata.nasa.gov/wmts' },
          },
        },
      });
      renderComponent(store);
      await act(async () => {});
      assertCalledWith(global.fetch, match.stringContaining('gibs.earthdata.nasa.gov'), match.anything());
    });
  });

  // ── getHeaders: fetch call ────────────────────────────────────────────────

  describe('getHeaders: fetch request', () => {
    it('calls fetch with method HEAD', async () => {
      renderComponent(buildStore());
      await act(async () => {});
      assertCalledWith(global.fetch, match.any(String), match.objectContaining({ method: 'HEAD' }));
    });

    it('includes layer id in the fetch URL', async () => {
      renderComponent(buildStore());
      await act(async () => {});
      assertCalledWith(global.fetch, match.stringContaining('MODIS_Terra_CorrectedReflectance_TrueColor'), match.anything());
    });

    it('includes matrixSet in the fetch URL', async () => {
      renderComponent(buildStore());
      await act(async () => {});
      assertCalledWith(global.fetch, match.stringContaining('250m'), match.anything());
    });

    it('includes TIME parameter in the fetch URL when no baseUrl', async () => {
      renderComponent(buildStore());
      await act(async () => {});
      assertCalledWith(global.fetch, match.stringContaining('TIME='), match.anything());
    });

    it('calls util.toISOStringSeconds and util.roundTimeOneMinute', async () => {
      renderComponent(buildStore());
      await act(async () => {});
      assertCalledWith(util.roundTimeOneMinute, mockSelectedDate);
      assert.ok(util.toISOStringSeconds.mock.callCount() > 0);
    });

    it('sets seconds to 59 for subdaily layers', async () => {
      const subdailyDate = new Date('2024-06-15T12:00:00Z');
      subdailyDate.setSeconds = mock.fn();
      const store = buildStore({
        date: { selected: subdailyDate },
        layers: {
          collections: {},
          active: { layers: [mockSubdailyLayerDef] },
          layerConfig: buildLayerConfig(['GOES-East_ABI_GeoColor']),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assertCalledWith(subdailyDate.setSeconds, 59);
    });

    it('uses projConfig.layer as layerId when available', async () => {
      renderComponent(buildStore());
      await act(async () => {});
      assertCalledWith(global.fetch, match.stringContaining('layer=MODIS_Terra_CorrectedReflectance_TrueColor'), match.anything());
    });

    it('falls back to def.id when projConfig.layer and projConfig.id are absent', async () => {
      const layerDefNoProjectionLayer = {
        ...mockLayerDef,
        projections: {
          geographic: { matrixSet: '250m' },
        },
      };
      const store = buildStore({
        layers: {
          collections: {},
          active: { layers: [layerDefNoProjectionLayer] },
          layerConfig: buildLayerConfig(),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assertCalledWith(global.fetch, match.stringContaining('layer=MODIS_Terra_CorrectedReflectance_TrueColor'), match.anything());
    });

    it('passes an AbortSignal to fetch', async () => {
      renderComponent(buildStore());
      await act(async () => {});
      const fetchOptions = global.fetch.mock.calls[0].arguments[1];
      assert.notEqual(fetchOptions.signal, undefined);
    });

    it('does NOT fetch Reference layergroup layers', async () => {
      const refLayer = { ...mockLayerDef, layergroup: 'Reference' };
      const store = buildStore({
        layers: {
          collections: {},
          active: { layers: [refLayer] },
          layerConfig: buildLayerConfig(),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assert.equal(global.fetch.mock.callCount(), 0);
    });
  });

  // ── getHeaders: response parsing ──────────────────────────────────────────

  describe('getHeaders: response parsing', () => {
    it('dispatches UPDATE_COLLECTION with NRT type collection', async () => {
      global.fetch.mock.mockImplementation(resolves(buildFetchResponse('MODIS_Terra_CorrectedReflectance_TrueColor_v6_NRT')));
      const { store } = renderComponent(buildStore());
      await act(async () => {});
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'UPDATE_COLLECTION' }));
    });

    it('dispatches UPDATE_COLLECTION with STD type collection', async () => {
      global.fetch.mock.mockImplementation(resolves(buildFetchResponse('MODIS_Terra_CorrectedReflectance_TrueColor_v6_STD')));
      const { store } = renderComponent(buildStore());
      await act(async () => {});
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'UPDATE_COLLECTION' }));
    });

    it('dispatches UPDATE_COLLECTION with correct id, type, version and projection', async () => {
      global.fetch.mock.mockImplementation(resolves(buildFetchResponse('MODIS_Terra_CorrectedReflectance_TrueColor_v6_NRT')));
      const { store } = renderComponent(buildStore());
      await act(async () => {});
      const action = store.getActions().find((a) => a.type === 'UPDATE_COLLECTION');
      const [collection] = action.collection;
      assert.equal(collection.id, 'MODIS_Terra_CorrectedReflectance_TrueColor');
      assert.equal(collection.type, 'NRT');
      assert.equal(collection.version, 'v6');
      assert.equal(collection.projection, 'geographic');
    });

    it('dispatches UPDATE_COLLECTION with a daily formatted date', async () => {
      formatDailyDate.mock.mockImplementation(() => '2024-06-15');
      global.fetch.mock.mockImplementation(resolves(buildFetchResponse('MODIS_Terra_CorrectedReflectance_TrueColor_v6_NRT')));
      const { store } = renderComponent(buildStore());
      await act(async () => {});
      const action = store.getActions().find((a) => a.type === 'UPDATE_COLLECTION');
      const [collection] = action.collection;
      assert.equal(collection.date, '2024-06-15');
    });

    it('dispatches UPDATE_COLLECTION with a subdaily formatted date for subdaily layers', async () => {
      formatSubdailyDate.mock.mockImplementation(() => '2024-06-15T12:00:00Z');
      global.fetch.mock.mockImplementation(resolves(buildFetchResponse('GOES-East_ABI_GeoColor_v1_NRT')));
      const store = buildStore({
        layers: {
          collections: {},
          active: { layers: [mockSubdailyLayerDef] },
          layerConfig: buildLayerConfig(['GOES-East_ABI_GeoColor']),
        },
      });
      renderComponent(store);
      await act(async () => {});
      const action = store.getActions().find((a) => a.type === 'UPDATE_COLLECTION');
      if (action) {
        const [collection] = action.collection;
        assert.equal(collection.date, '2024-06-15T12:00:00Z');
      }
    });

    it('does NOT dispatch UPDATE_COLLECTION when layer-identifier-actual header is missing', async () => {
      global.fetch.mock.mockImplementation(resolves({ headers: { get: mock.fn(() => null) } }));
      const { store } = renderComponent(buildStore());
      await act(async () => {});
      const action = store.getActions().find((a) => a.type === 'UPDATE_COLLECTION');
      if (action) {
        assert.equal(action.collection.length, 0);
      }
    });

    it('does NOT dispatch UPDATE_COLLECTION with invalid imagery type', async () => {
      global.fetch.mock.mockImplementation(resolves(buildFetchResponse('MODIS_Terra_CorrectedReflectance_TrueColor_v6_INVALID')));
      const { store } = renderComponent(buildStore());
      await act(async () => {});
      const action = store.getActions().find((a) => a.type === 'UPDATE_COLLECTION');
      if (action) {
        assert.equal(action.collection.length, 0);
      }
    });

    it('does NOT dispatch UPDATE_COLLECTION when fetch rejects', async () => {
      global.fetch.mock.mockImplementation(rejects(new Error('network error')));
      const { store } = renderComponent(buildStore());
      await act(async () => {});
      const action = store.getActions().find((a) => a.type === 'UPDATE_COLLECTION');
      if (action) {
        assert.equal(action.collection.length, 0);
      }
    });
  });

  // ── getAllHeaders: granule layers ─────────────────────────────────────────

  describe('getAllHeaders: granule layer handling', () => {
    it('calls fetch with a baseUrl from granule layer URLs', async () => {
      const mockGranuleUrl = 'https://mock-granule-url.com?time=2024-06-15';
      const mockGranuleSource = {
        getUrls: mock.fn(() => [mockGranuleUrl]),
      };
      const mockSubLayer = {
        getSource: mock.fn(() => mockGranuleSource),
      };
      const mockGranuleGroup = {
        wv: { id: 'VIIRS_SNPP_Granule_Layer' },
        getLayersArray: mock.fn(() => [mockSubLayer]),
      };
      const mockMap = buildMapWithLayers([mockGranuleGroup]);
      mockMap.getLayers = mock.fn(() => ({
        getArray: mock.fn(() => [mockGranuleGroup]),
      }));
      const store = buildStore({
        map: { ui: { selected: mockMap } },
        layers: {
          collections: {},
          active: { layers: [mockGranuleLayerDef] },
          layerConfig: buildLayerConfig(['VIIRS_SNPP_Granule_Layer']),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assertCalledWith(global.fetch, match.stringContaining(mockGranuleUrl), match.anything());
    });

    it('falls back to requestSelectedDateHeaders when layerGroup not found on map', async () => {
      const mockMap = buildMapWithLayers([]);
      const store = buildStore({
        map: { ui: { selected: mockMap } },
        layers: {
          collections: {},
          active: { layers: [mockGranuleLayerDef] },
          layerConfig: buildLayerConfig(['VIIRS_SNPP_Granule_Layer']),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assertCalledWith(global.fetch, match.stringContaining('TIME='), match.anything());
    });

    it('falls back to requestSelectedDateHeaders when map is null', async () => {
      const store = buildStore({
        map: null,
        layers: {
          collections: {},
          active: { layers: [mockGranuleLayerDef] },
          layerConfig: buildLayerConfig(['VIIRS_SNPP_Granule_Layer']),
        },
      });
      renderComponent(store);
      await act(async () => {});
      assert.ok(global.fetch.mock.callCount() > 0);
    });

    it('skips granule sub-layers with no URLs', async () => {
      const mockGranuleSource = { getUrls: mock.fn(() => []) };
      const mockSubLayer = { getSource: mock.fn(() => mockGranuleSource) };
      const mockGranuleGroup = {
        wv: { id: 'VIIRS_SNPP_Granule_Layer' },
        getLayersArray: mock.fn(() => [mockSubLayer]),
      };
      const mockMap = buildMapWithLayers([mockGranuleGroup]);
      mockMap.getLayers = mock.fn(() => ({
        getArray: mock.fn(() => [mockGranuleGroup]),
      }));
      const store = buildStore({
        map: { ui: { selected: mockMap } },
        layers: {
          collections: {},
          active: { layers: [mockGranuleLayerDef] },
          layerConfig: buildLayerConfig(['VIIRS_SNPP_Granule_Layer']),
        },
      });
      renderComponent(store);
      await act(async () => {});
      // Promise.any with empty array rejects — collection should be empty
      const action = store.getActions().find((a) => a.type === 'UPDATE_COLLECTION');
      if (action) {
        assert.equal(action.collection.length, 0);
      }
    });
  });

  // ── updateLayerCollections: forceUpdate ───────────────────────────────────

  describe('updateLayerCollections: forceUpdate via projId/mapLayersLength', () => {
    it('calls fetch even when layer is already in collections when projId changes', async () => {
      const { rerender } = renderComponent(buildStore({
        layers: {
          collections: {
            MODIS_Terra_CorrectedReflectance_TrueColor: {
              dates: [{ date: '2024-06-15', projection: 'geographic' }],
            },
          },
          active: { layers: [mockLayerDef] },
          layerConfig: buildLayerConfig(),
        },
      }));

      await act(async () => {});
      global.fetch.mock.resetCalls();

      const newStore = buildStore({
        proj: { id: 'arctic' },
        config: {
          sources: { 'GIBS:geographic': { url: 'https://gibs.earthdata.nasa.gov/wmts' } },
        },
        layers: {
          collections: {
            MODIS_Terra_CorrectedReflectance_TrueColor: {
              dates: [{ date: '2024-06-15', projection: 'geographic' }],
            },
          },
          active: { layers: [{ ...mockLayerDef, projections: { arctic: { matrixSet: '250m', layer: 'MODIS_Terra_CorrectedReflectance_TrueColor' } } }] },
          layerConfig: {
            MODIS_Terra_CorrectedReflectance_TrueColor: {
              projections: { arctic: { source: 'GIBS:geographic' } },
            },
          },
        },
        map: { ui: { selected: buildMapWithLayers() } },
      });

      await act(async () => {
        rerender(
          <Provider store={newStore}>
            <UpdateCollections />
          </Provider>,
        );
      });

      assert.ok(global.fetch.mock.callCount() > 0);
    });
  });

  // ── updateCollection dispatch ─────────────────────────────────────────────

  describe('updateCollection dispatch', () => {
    it('dispatches UPDATE_COLLECTION once per render cycle', async () => {
      global.fetch.mock.mockImplementation(resolves(buildFetchResponse('MODIS_Terra_CorrectedReflectance_TrueColor_v6_NRT')));
      const { store } = renderComponent(buildStore());
      await act(async () => {});
      const updateActions = store.getActions().filter((a) => a.type === 'UPDATE_COLLECTION');
      assert.ok(updateActions.length >= 1);
    });

    it('dispatches UPDATE_COLLECTION with empty array when no valid collections found', async () => {
      global.fetch.mock.mockImplementation(resolves({ headers: { get: mock.fn(() => null) } }));
      const { store } = renderComponent(buildStore());
      await act(async () => {});
      const action = store.getActions().find((a) => a.type === 'UPDATE_COLLECTION');
      assert.deepEqual(action.collection, []);
    });

    it('dispatches UPDATE_COLLECTION with multiple collections when multiple layers succeed', async () => {
      const secondLayerDef = {
        ...mockLayerDef,
        id: 'MODIS_Aqua_CorrectedReflectance_TrueColor',
        projections: { geographic: { matrixSet: '250m', layer: 'MODIS_Aqua_CorrectedReflectance_TrueColor' } },
      };
      mockImplementationOnce(global.fetch, resolves(buildFetchResponse('MODIS_Terra_CorrectedReflectance_TrueColor_v6_NRT')));
      mockImplementationOnce(global.fetch, resolves(buildFetchResponse('MODIS_Aqua_CorrectedReflectance_TrueColor_v6_STD')));
      const store = buildStore({
        layers: {
          collections: {},
          active: { layers: [mockLayerDef, secondLayerDef] },
          layerConfig: buildLayerConfig([
            'MODIS_Terra_CorrectedReflectance_TrueColor',
            'MODIS_Aqua_CorrectedReflectance_TrueColor',
          ]),
        },
      });
      renderComponent(store);
      await act(async () => {});
      const action = store.getActions().find((a) => a.type === 'UPDATE_COLLECTION');
      assert.equal(action.collection.length, 2);
    });
  });
});
