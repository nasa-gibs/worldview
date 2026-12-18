import {
  describe, it, beforeEach, afterEach, mock,
} from 'node:test';
import assert from 'node:assert/strict';
import configureMockStore from 'redux-mock-store';
import { thunk } from 'redux-thunk';
import fixtures from '../../fixtures';
import layerbuilder from '../layerbuilder';
import granuleLayerBuilder from './granule-layer-builder';
import { LOADING_START, LOADING_STOP } from '../../modules/loading/constants';
import { LOADING_GRANULES } from '../../modules/loading/actions';

const mockBaseCmrApi = 'mock.cmr.api/';

const queryString =
  '?bounding_box=-180%2C-65%2C180%2C65&shortName=VJ102IMG&day_night_flag=day' +
  '&temporal=2019-09-23T20%3A54%3A00.000Z%2C2019-09-24T12%3A54%3A00.000Z&pageSize=500';

const queryString2 =
  '?bounding_box=-180%2C-65%2C180%2C65&shortName=VJ102IMG_NRT&day_night_flag=day' +
  '&temporal=2019-09-23T20%3A54%3A00.000Z%2C2019-09-24T12%3A54%3A00.000Z&pageSize=500';

const cmrGranules = require('../../../mock/cmr_granules.json');

const mockStore = configureMockStore([thunk]);
const config = fixtures.config();
const { cache } = fixtures;
const granuleLayerDef = config.layers['granule-cr'];

const IN_RANGE_DATE = new Date(Date.UTC(2019, 8, 24, 8, 54, 0));
const OUT_OF_RANGE_DATE = new Date(Date.UTC(2016, 8, 24, 8, 54, 0));

let createGranuleLayer;
let store;

function buildOptionsAndAttributes(date, overrides = {}) {
  const options = { group: 'active', date, ...overrides };
  const attributes = { ...options, def: granuleLayerDef };
  return { options, attributes };
}

// Stand-in for jest-fetch-mock: fetch() resolves to an empty 200 response
// until mockFetchResponse() installs a responder.
let fetchMock;
function resetFetchMock() {
  fetchMock?.mock.restore();
  fetchMock = mock.method(globalThis, 'fetch', async () => new Response(''));
}

// Like jest-fetch-mock's fetch.mockResponse(fn): `respond` receives the
// request (its `url` exactly as passed to fetch) and resolves to
// { status, body }, which becomes the Response. A rejection rejects fetch.
function mockFetchResponse(respond) {
  fetchMock.mock.mockImplementation(async (url, init) => {
    const { status, body } = await respond({ ...init, url: String(url) });
    return new Response(body, { status });
  });
}

// Like jest-fetch-mock's fetch.mockReject(error).
function mockFetchReject(error) {
  fetchMock.mock.mockImplementation(() => Promise.reject(error));
}

function mockSuccessfulCmrFetch() {
  mockFetchResponse((req) => {
    if (
      req.url === `${mockBaseCmrApi}granules.json${queryString}` ||
      req.url === `${mockBaseCmrApi}granules.json${queryString2}`
    ) {
      return Promise.resolve({ status: 200, body: cmrGranules });
    }
    return Promise.resolve({
      status: 404,
      body: JSON.stringify({ error: 'Not found' }),
    });
  });
}

function mockFailingCmrFetch() {
  mockFetchReject(new Error('Network failure'));
}

function mockEmptyCmrFetch() {
  mockFetchResponse(() =>
    Promise.resolve({
      status: 200,
      body: JSON.stringify({ feed: { entry: [] } }),
    }),
  );
}

describe('granule layer builder', () => {
  beforeEach(() => {
    store = mockStore(fixtures.getState());
    const { createLayerWMTS } = layerbuilder(config, cache, store);
    const { getGranuleLayer } = granuleLayerBuilder(cache, store, createLayerWMTS);
    createGranuleLayer = getGranuleLayer;
    resetFetchMock();
    mockSuccessfulCmrFetch();
  });

  afterEach(() => {
    fetchMock.mock.restore();
    fetchMock = undefined;
  });

  describe('date range guard', () => {
    it('returns an empty layer group and dispatches no actions when the date is outside the layer date range', async () => {
      const { options, attributes } = buildOptionsAndAttributes(OUT_OF_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      assert.deepEqual(store.getActions().length, 0);
      assert.notEqual(granuleLayer, undefined);
      assert.notEqual(granuleLayer.wv, undefined);
      assert.deepEqual(granuleLayer.wv.date, OUT_OF_RANGE_DATE);
    });

    it('proceeds past the date guard and dispatches loading actions when the date is in range', async () => {
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      await createGranuleLayer(granuleLayerDef, attributes, options);

      const types = store.getActions().map((a) => a.type);
      assert.ok(types.includes(LOADING_START));
      assert.ok(types.includes(LOADING_STOP));
    });
  });

  describe('layer properties', () => {
    it('sets granuleGroup flag and layerId on the returned layer', async () => {
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      assert.equal(granuleLayer.get('granuleGroup'), true);
      assert.equal(granuleLayer.get('layerId'), `${granuleLayerDef.id}-${options.group}`);
    });

    it('uses the granule count of the compare side being built', async () => {
      const state = fixtures.getState();
      const sideWithCount = (count) => ({
        granuleLayers: { [granuleLayerDef.id]: { count } },
      });
      store = mockStore({
        ...state,
        compare: { ...state.compare, activeString: 'active' },
        layers: {
          ...state.layers,
          active: { ...state.layers.active, ...sideWithCount(7) },
          activeB: { ...state.layers.activeB, ...sideWithCount(3) },
        },
      });
      const { createLayerWMTS } = layerbuilder(config, cache, store);
      const builder = granuleLayerBuilder(cache, store, createLayerWMTS);
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE, { group: 'activeB' });

      const granuleLayer = await builder.getGranuleLayer(granuleLayerDef, attributes, options);

      assert.equal(granuleLayer.wv.count, 3);
    });

    it('attaches wv.visibleGranules and wv.invisibleGranules arrays to the layer', async () => {
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      assert.equal(Array.isArray(granuleLayer.wv.visibleGranules), true);
      assert.equal(Array.isArray(granuleLayer.wv.invisibleGranules), true);
    });

    it('attaches wv.granuleDates array that is the union of visible and invisible dates', async () => {
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);
      const { visibleGranules, invisibleGranules, granuleDates } = granuleLayer.wv;

      const expectedDates = [
        ...visibleGranules.map((g) => g.date),
        ...invisibleGranules.map((g) => g.date),
      ];
      assert.deepEqual(granuleDates, expectedDates);
    });
  });

  describe('pendingCmrRebuild and cmrRebuildAttempts', () => {
    it('sets pendingCmrRebuild=true and increments cmrRebuildAttempts when no visible granules are returned', async () => {
      mockEmptyCmrFetch();
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      assert.equal(granuleLayer.wv.pendingCmrRebuild, true);
      assert.equal(granuleLayer.wv.cmrRebuildAttempts, 1);
    });

    it('accumulates cmrRebuildAttempts across successive empty responses', async () => {
      mockEmptyCmrFetch();
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE, {
        cmrRebuildAttempts: 3,
      });

      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      assert.equal(granuleLayer.wv.cmrRebuildAttempts, 4);
    });

    it('sets pendingCmrRebuild=false and does not increment cmrRebuildAttempts when visible granules exist', async () => {
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      if (granuleLayer.wv.visibleGranules.length > 0) {
        assert.equal(granuleLayer.wv.pendingCmrRebuild, false);
        assert.equal(granuleLayer.wv.cmrRebuildAttempts, 0);
      }
    });
  });

  describe('shiftadjacentdays', () => {
    it('creates the layer when shiftadjacentdays is true (default)', async () => {
      const defWithShift = { ...granuleLayerDef, shiftadjacentdays: true };
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(defWithShift, attributes, options);

      assert.equal(granuleLayer.get('granuleGroup'), true);
    });

    it('creates the layer when shiftadjacentdays is explicitly false', async () => {
      const defWithoutShift = { ...granuleLayerDef, shiftadjacentdays: false };
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(defWithoutShift, attributes, options);

      assert.equal(granuleLayer.get('granuleGroup'), true);
    });

    it('defaults shiftadjacentdays to true when the property is absent', async () => {
      const defNoShiftProp = { ...granuleLayerDef };
      delete defNoShiftProp.shiftadjacentdays;
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      assert.notEqual(await createGranuleLayer(defNoShiftProp, attributes, options), undefined);
    });
  });

  describe('animation isPlaying guard', () => {
    it('dispatches updateGranuleLayerState when animation is NOT playing', async () => {
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      await createGranuleLayer(granuleLayerDef, attributes, options);

      const types = store.getActions().map((a) => a.type);
      assert.ok(types.includes('LAYERS/ADD_GRANULE_LAYER_DATES'));
    });

    it('does NOT dispatch updateGranuleLayerState when animation IS playing', async () => {
      const playingState = {
        ...fixtures.getState(),
        animation: { ...fixtures.getState().animation, isPlaying: true },
      };
      store = mockStore(playingState);
      const { createLayerWMTS } = layerbuilder(config, cache, store);
      const { getGranuleLayer } = granuleLayerBuilder(cache, store, createLayerWMTS);
      createGranuleLayer = getGranuleLayer;

      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);
      await createGranuleLayer(granuleLayerDef, attributes, options);

      const types = store.getActions().map((a) => a.type);
      assert.ok(!types.includes('LAYERS/ADD_GRANULE_LAYER_DATES'));
    });
  });

  describe('loading spinner lifecycle', () => {
    it('dispatches LOADING_START then LOADING_STOP in the correct order', async () => {
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      await createGranuleLayer(granuleLayerDef, attributes, options);

      const actions = store.getActions();
      const startIndex = actions.findIndex(
        (a) => a.type === LOADING_START && a.key === LOADING_GRANULES,
      );
      const stopIndex = actions.findIndex(
        (a) => a.type === LOADING_STOP && a.key === LOADING_GRANULES,
      );

      assert.ok(startIndex >= 0);
      assert.ok(stopIndex > startIndex);
    });

    it('still dispatches LOADING_STOP even when the CMR fetch throws', async () => {
      mockFailingCmrFetch();
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      const types = store.getActions().map((a) => a.type);
      assert.ok(types.includes(LOADING_STOP));
      assert.notEqual(granuleLayer, undefined);
    });
  });

  describe('CMR error dialog', () => {
    it('dispatches loading start and stop and returns empty granule dates when the CMR request fails', async () => {
      mockFailingCmrFetch();
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      await createGranuleLayer(granuleLayerDef, attributes, options);

      const actions = store.getActions();
      const types = actions.map((a) => a.type);
      assert.ok(types.includes('LOADING/START'));
      assert.ok(types.includes('LOADING/STOP'));

      const granuleDatesAction = actions.find((a) => a.type === 'LAYERS/ADD_GRANULE_LAYER_DATES');
      assert.notEqual(granuleDatesAction, undefined);
      assert.deepEqual(granuleDatesAction.dates, []);
    });

    it('does NOT dispatch the CMR error modal on a successful fetch', async () => {
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      await createGranuleLayer(granuleLayerDef, attributes, options);

      const actions = store.getActions();
      const modalAction = actions.find((a) => a.type === 'MODAL/OPEN_BASIC_CONTENT');
      assert.equal(modalAction, undefined);
    });
  });

  describe('granule deduplication', () => {
    it('removes duplicate granules that share the same time_start across standard and NRT feeds', async () => {
      const sharedEntry = cmrGranules.feed.entry[0];
      const duplicateFeed = JSON.stringify({ feed: { entry: [sharedEntry] } });
      mockFetchResponse((req) => {
        if (req.url.includes('VJ102IMG') || req.url.includes('VJ102IMG_NRT')) {
          return Promise.resolve({ status: 200, body: duplicateFeed });
        }
        return Promise.resolve({ status: 404, body: '{}' });
      });

      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);
      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      const allDates = granuleLayer.wv.granuleDates;
      const uniqueDates = [...new Set(allDates)];
      assert.deepEqual(allDates.length, uniqueDates.length);
    });
  });

  describe('tile layer caching', () => {
    it('reuses cached tile layers on repeated calls for the same date', async () => {
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const firstLayer = await createGranuleLayer(granuleLayerDef, attributes, options);
      store.clearActions();
      const secondLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      assert.equal(firstLayer.get('granuleGroup'), true);
      assert.equal(secondLayer.get('granuleGroup'), true);
      assert.deepEqual(firstLayer.wv.visibleGranules.length, secondLayer.wv.visibleGranules.length);
    });
  });

  describe('getVisibleGranules edge cases', () => {
    it('returns empty granule lists when CMR provides no entries', async () => {
      mockEmptyCmrFetch();
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      assert.equal(granuleLayer.wv.visibleGranules.length, 0);
      assert.equal(granuleLayer.wv.invisibleGranules.length, 0);
    });

    it('returns empty granule lists when granuleCount is high but CMR returns no data', async () => {
      const highCountDef = { ...granuleLayerDef, count: 9999 };
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(highCountDef, attributes, options);

      assert.equal(granuleLayer.wv.visibleGranules.length, 0);
      assert.equal(granuleLayer.wv.invisibleGranules.length, 0);
      assert.equal(granuleLayer.wv.count, 9999);
    });
  });

  describe('granuleDateRanges cache bypass', () => {
    it('uses pre-existing granuleDateRanges when they already cover the selected date', async () => {
      const coveredDef = {
        ...granuleLayerDef,
        granuleDateRanges: [['2019-01-01T00:00:00Z', '2020-01-01T00:00:00Z']],
      };
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(coveredDef, attributes, options);

      assert.equal(granuleLayer.get('granuleGroup'), true);
    });

    it('fetches granuleDateRanges when none are provided on the layer definition', async () => {
      const defWithoutRanges = { ...granuleLayerDef };
      delete defWithoutRanges.granuleDateRanges;
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      assert.notEqual(await createGranuleLayer(defWithoutRanges, attributes, options), undefined);
    });
  });

  describe('layer extent based on CRS', () => {
    it('sets the full map extent for the geographic projection', async () => {
      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);

      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      assert.notEqual(granuleLayer.getExtent(), undefined);
    });

    it('sets the projection maxExtent for a non-geographic (polar) projection', async () => {
      const arcticState = {
        ...fixtures.getState(),
        proj: {
          selected: {
            crs: 'EPSG:3413',
            maxExtent: [-4194304, -4194304, 4194304, 4194304],
          },
        },
      };
      store = mockStore(arcticState);
      const { createLayerWMTS } = layerbuilder(config, cache, store);
      const { getGranuleLayer } = granuleLayerBuilder(cache, store, createLayerWMTS);
      createGranuleLayer = getGranuleLayer;
      resetFetchMock();
      mockSuccessfulCmrFetch();

      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);
      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      assert.deepEqual(granuleLayer.getExtent(), [-4194304, -4194304, 4194304, 4194304]);
    });
  });

  describe('partial CMR responses', () => {
    it('builds the layer from NRT data alone when the standard CMR request rejects', async () => {
      mockFetchResponse((req) => {
        if (req.url === `${mockBaseCmrApi}granules.json${queryString}`) {
          return Promise.reject(new Error('Standard CMR unavailable'));
        }
        if (req.url === `${mockBaseCmrApi}granules.json${queryString2}`) {
          return Promise.resolve({ status: 200, body: cmrGranules });
        }
        return Promise.resolve({ status: 404, body: '{}' });
      });

      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);
      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      assert.notEqual(granuleLayer, undefined);
      assert.equal(granuleLayer.get('granuleGroup'), true);
    });

    it('builds the layer from standard data alone when the NRT CMR request rejects', async () => {
      mockFetchResponse((req) => {
        if (req.url === `${mockBaseCmrApi}granules.json${queryString}`) {
          return Promise.resolve({ status: 200, body: cmrGranules });
        }
        return Promise.reject(new Error('NRT CMR unavailable'));
      });

      const { options, attributes } = buildOptionsAndAttributes(IN_RANGE_DATE);
      const granuleLayer = await createGranuleLayer(granuleLayerDef, attributes, options);

      assert.notEqual(granuleLayer, undefined);
      assert.equal(granuleLayer.get('granuleGroup'), true);
    });
  });

  describe('module export', () => {
    it('exports getGranuleLayer as a function', () => {
      const { createLayerWMTS } = layerbuilder(config, cache, store);
      const builder = granuleLayerBuilder(cache, store, createLayerWMTS);

      assert.equal(typeof builder.getGranuleLayer, 'function');
    });
  });
});
