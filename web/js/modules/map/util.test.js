import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { resolves, returns } from '#test/mock';

mock.module('ol/extent', {
  cache: true,
  exports: {
    getForViewAndSize: mock.fn(() => [10, 20, 30, 40]),
  },
});
mock.module('ol/layer/Image', {
  cache: true,
  exports: {
    default: (() => {
      const MockImageLayer = mock.fn(() => ({}));
      return MockImageLayer;
    })(),
  },
});
mock.module('ol/Map', {
  cache: true,
  exports: {
    default: (() => {
      return mock.fn(() => {
        const layersArray = [];
        const listeners = {};
        const instance = {
          getView: mock.fn(),
          setView: mock.fn(),
          addLayer: mock.fn((layer) => layersArray.push(layer)),
          removeLayer: mock.fn((layer) => {
            const idx = layersArray.indexOf(layer);
            if (idx !== -1) layersArray.splice(idx, 1);
          }),
          getLayers: mock.fn(() => ({ getArray: mock.fn(() => layersArray) })),
          on: mock.fn((event, cb) => { listeners[event] = cb; }),
          un: mock.fn((event) => { delete listeners[event]; }),
          fire: (event) => { if (listeners[event]) listeners[event](); },
          layersArray,
        };
        return instance;
      });
    })(),
  },
});
mock.module('../link/util', {
  cache: true,
  exports: {
    encode: mock.fn((val) => `encoded:${val}`),
  },
});
mock.module('../layers/selectors', {
  cache: true,
  exports: {
    getActiveVisibleLayersAtDate: mock.fn(),
  },
});
mock.module('../date/util', {
  cache: true,
  exports: {
    tryCatchDate: mock.fn((dateString) => new Date(dateString)),
  },
});

const {
  getLeadingExtent,
  getRotatedExtent,
  mapIsExtentValid,
  getMapParameterSetup,
  promiseImageryForTime,
  promiseImageryForTour,
} = require('./util');
const olExtent = require('ol/extent');
const OlMap = require('ol/Map');
const { encode } = require('../link/util');
const { getActiveVisibleLayersAtDate } = require('../layers/selectors');
const { tryCatchDate } = require('../date/util');

function makeMockMap(view) {
  return {
    getView: mock.fn(() => view || {}),
    getSize: mock.fn(() => [800, 600]),
  };
}

function makeBaseState(uiOverrides = {}) {
  const mockChanged = mock.fn();
  const mockView = { changed: mockChanged };
  const mockSelected = { getView: mock.fn(() => mockView) };
  const mockCache = { getItem: mock.fn(() => null) };
  const mockLayerKey = mock.fn(() => 'key');
  const mockCreateLayer = mock.fn();

  const state = {
    map: {
      ui: {
        proj: 'geographic',
        cache: mockCache,
        selected: mockSelected,
        createLayer: mockCreateLayer,
        layerKey: mockLayerKey,
        ...uiOverrides,
      },
    },
  };

  return { state, mockChanged, mockCache, mockSelected, mockCreateLayer, mockLayerKey };
}

function makeTileLayer() {
  return {
    isVector: false,
    setVisible: mock.fn(),
  };
}

function makeLayerGroup(layers, proj = 'arctic') {
  return {
    wv: { proj },
    getLayersArray: mock.fn(() => layers),
  };
}

describe('getLeadingExtent', () => {
  const minLat = -46.546875;
  const maxLat = 53.015625;

  function makeUTCDate(hour) {
    return new Date(Date.UTC(2020, 0, 1, hour, 0, 0));
  }

  test('hour 0 forces curHour to 23', () => {
    const result = getLeadingExtent(makeUTCDate(0));
    const expectedMinLon = 20.6015625 + 23 * (-200.53125 / 23.0);
    const expectedMaxLon = expectedMinLon + 159.328125;
    assert.deepEqual(result, [expectedMinLon, minLat, expectedMaxLon, maxLat]);
  });

  test('hour 1 forces curHour to 23', () => {
    const result = getLeadingExtent(makeUTCDate(1));
    const expectedMinLon = 20.6015625 + 23 * (-200.53125 / 23.0);
    const expectedMaxLon = expectedMinLon + 159.328125;
    assert.deepEqual(result, [expectedMinLon, minLat, expectedMaxLon, maxLat]);
  });

  test('hour 6 forces curHour to 23', () => {
    const result = getLeadingExtent(makeUTCDate(6));
    const expectedMinLon = 20.6015625 + 23 * (-200.53125 / 23.0);
    const expectedMaxLon = expectedMinLon + 159.328125;
    assert.deepEqual(result, [expectedMinLon, minLat, expectedMaxLon, maxLat]);
  });

  test('hour 7 forces curHour to 0', () => {
    const result = getLeadingExtent(makeUTCDate(7));
    const expectedMinLon = 20.6015625 + 0 * (-200.53125 / 23.0);
    const expectedMaxLon = expectedMinLon + 159.328125;
    assert.deepEqual(result, [expectedMinLon, minLat, expectedMaxLon, maxLat]);
  });

  test('hour 11 forces curHour to 0', () => {
    const result = getLeadingExtent(makeUTCDate(11));
    const expectedMinLon = 20.6015625 + 0 * (-200.53125 / 23.0);
    const expectedMaxLon = expectedMinLon + 159.328125;
    assert.deepEqual(result, [expectedMinLon, minLat, expectedMaxLon, maxLat]);
  });

  test('hour 12 uses actual hour', () => {
    const result = getLeadingExtent(makeUTCDate(12));
    const expectedMinLon = 20.6015625 + (12 - 7) * (-200.53125 / 23.0);
    const expectedMaxLon = expectedMinLon + 159.328125;
    assert.deepEqual(result, [expectedMinLon, minLat, expectedMaxLon, maxLat]);
  });

  test('hour 23 uses actual hour', () => {
    const result = getLeadingExtent(makeUTCDate(23));
    const expectedMinLon = 20.6015625 + (23 - 7) * (-200.53125 / 23.0);
    const expectedMaxLon = expectedMinLon + 159.328125;
    assert.deepEqual(result, [expectedMinLon, minLat, expectedMaxLon, maxLat]);
  });

  test('always returns a 4-element array with correct lat bounds', () => {
    const result = getLeadingExtent(makeUTCDate(12));
    assert.equal(result.length, 4);
    assert.equal(result[1], minLat);
    assert.equal(result[3], maxLat);
  });
});

describe('getRotatedExtent', () => {
  test('calls getForViewAndSize with correct args and returns result', () => {
    const mockCenter = [0, 0];
    const mockResolution = 2000;
    const mockSize = [800, 600];
    const mockView = {
      getCenter: mock.fn(() => mockCenter),
      getResolution: mock.fn(() => mockResolution),
    };
    const mockMap = {
      getView: mock.fn(() => mockView),
      getSize: mock.fn(() => mockSize),
    };

    const result = getRotatedExtent(mockMap);

    assert.ok(mockMap.getView.mock.callCount() > 0);
    assertCalledWith(olExtent.getForViewAndSize, mockCenter, mockResolution, 0, mockSize);
    assert.deepEqual(result, [10, 20, 30, 40]);
  });
});

describe('mapIsExtentValid', () => {
  test('returns false for undefined input', () => {
    assert.equal(mapIsExtentValid(undefined), false);
  });

  test('returns true for valid array extent', () => {
    assert.equal(mapIsExtentValid([10, 20, 30, 40]), true);
  });

  test('returns false when any value is NaN', () => {
    assert.equal(mapIsExtentValid([10, NaN, 30, 40]), false);
  });

  test('returns false when all values are NaN', () => {
    assert.equal(mapIsExtentValid([NaN, NaN, NaN, NaN]), false);
  });

  test('returns true for object with toArray returning valid values', () => {
    const extentObj = { toArray: () => [1, 2, 3, 4] };
    assert.equal(mapIsExtentValid(extentObj), true);
  });

  test('returns false for object with toArray returning NaN values', () => {
    const extentObj = { toArray: () => [1, NaN, 3, 4] };
    assert.equal(mapIsExtentValid(extentObj), false);
  });

  test('returns true for valid negative values', () => {
    assert.equal(mapIsExtentValid([-180, -90, 180, 90]), true);
  });

  test('returns true for zero values', () => {
    assert.equal(mapIsExtentValid([0, 0, 0, 0]), true);
  });
});

describe('getMapParameterSetup', () => {
  let config;
  let models;
  let errors;
  let parameters;
  let legacyState;

  beforeEach(() => {
    config = { pageLoadTime: new Date(Date.UTC(2020, 0, 1, 12, 0, 0)) };
    models = { map: { load: mock.fn() } };
    errors = [];
    parameters = {};
    legacyState = {};
    encode.mock.mockImplementation(() => 'encodedExtent');
  });

  test('calls models.map.load with legacyState and errors', () => {
    getMapParameterSetup(parameters, config, models, legacyState, errors);
    assertCalledWith(models.map.load, legacyState, errors);
  });

  test('returns object with v and r keys', () => {
    const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
    assert.ok('v' in result);
    assert.ok('r' in result);
  });

  test('v.stateKey is map.extent', () => {
    const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
    assert.equal(result.v.stateKey, 'map.extent');
  });

  test('v.initialState is the leading extent', () => {
    const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
    assert.deepEqual(result.v.initialState, getLeadingExtent(config.pageLoadTime));
  });

  test('r.stateKey is map.rotation', () => {
    const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
    assert.equal(result.r.stateKey, 'map.rotation');
  });

  test('r.initialState is 0', () => {
    const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
    assert.equal(result.r.initialState, 0);
  });

  describe('v.options.parse', () => {
    test('parses valid extent string and returns float array', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      assert.deepEqual(result.v.options.parse('10,20,30,40'), [10, 20, 30, 40]);
    });

    test('returns leadingExtent and pushes error for invalid extent', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      const parsed = result.v.options.parse('foo,bar,baz,qux');
      assert.deepEqual(parsed, getLeadingExtent(config.pageLoadTime));
      assert.equal(errors.length, 1);
      assert.ok(errors[0].message.includes('Invalid extent'));
    });
  });

  describe('v.options.serialize', () => {
    test('returns encoded extent when valid and not equal to leading extent', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      const currentState = { map: { rotation: 0, leadingExtent: [0, 0, 0, 0] } };
      const serialized = result.v.options.serialize([1, 2, 3, 4], currentState);
      assertCalledWith(encode, [1, 2, 3, 4]);
      assert.equal(serialized, 'encodedExtent');
    });

    test('returns undefined when extent equals leading extent', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      const leadingExtent = getLeadingExtent(config.pageLoadTime);
      const currentState = { map: { rotation: 0, leadingExtent } };
      assert.equal(result.v.options.serialize(leadingExtent, currentState), undefined);
    });

    test('uses getRotatedExtent when rotation is truthy', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      const mockView = {
        getCenter: mock.fn(() => [0, 0]),
        getResolution: mock.fn(() => 100),
      };
      const mockMap = {
        getView: mock.fn(() => mockView),
        getSize: mock.fn(() => [800, 600]),
      };
      const currentState = {
        map: {
          rotation: 1.0,
          leadingExtent: [0, 0, 0, 0],
          ui: { selected: mockMap },
        },
      };
      result.v.options.serialize([1, 2, 3, 4], currentState);
      assert.ok(olExtent.getForViewAndSize.mock.callCount() > 0);
    });

    test('returns undefined when currentItemState is invalid and leadingExtent matches', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      const leadingExtent = getLeadingExtent(config.pageLoadTime);
      const currentState = { map: { rotation: 0, leadingExtent } };
      assert.equal(result.v.options.serialize([NaN, NaN, NaN, NaN], currentState), undefined);
    });
  });

  describe('r.options.parse', () => {
    test('returns 0 for a numeric string', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      assert.equal(result.r.options.parse('45'), 0);
    });

    test('returns 0 for another numeric string', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      assert.equal(result.r.options.parse('180'), 0);
    });

    test('returns NaN when passed NaN directly', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      assert.ok(Number.isNaN(result.r.options.parse(NaN)));
    });
  });

  describe('r.options.serialize', () => {
    test('returns degrees string when rotation is set and proj is not geographic', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      const currentState = { proj: { selected: { id: 'arctic' } } };
      assert.equal(result.r.options.serialize(Math.PI, currentState), (180.0).toPrecision(6));
    });

    test('returns undefined when proj is geographic', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      const currentState = { proj: { selected: { id: 'geographic' } } };
      assert.equal(result.r.options.serialize(Math.PI, currentState), undefined);
    });

    test('returns undefined when currentItemState is falsy', () => {
      const result = getMapParameterSetup(parameters, config, models, legacyState, errors);
      const currentState = { proj: { selected: { id: 'arctic' } } };
      assert.equal(result.r.options.serialize(0, currentState), undefined);
    });
  });
});

describe('promiseImageryForTime', () => {
  beforeEach(() => {
    OlMap.mock.resetCalls();
    document.body.innerHTML = '';
  });

  test('returns undefined when map.ui.proj is falsy', async () => {
    const { state } = makeBaseState({ proj: null });
    const result = await promiseImageryForTime(state, new Date(), 'active');
    assert.equal(result, undefined);
  });

  test('returns date when layers list is empty', async () => {
    const { state, mockChanged } = makeBaseState();
    getActiveVisibleLayersAtDate.mock.mockImplementation(returns([]));
    const date = new Date('2020-01-01');
    const result = await promiseImageryForTime(state, date, 'active');
    assert.equal(result, date);
    assert.ok(mockChanged.mock.callCount() > 0);
  });

  test('skips granule layers', async () => {
    const { state, mockCreateLayer } = makeBaseState();
    getActiveVisibleLayersAtDate.mock.mockImplementation(returns([{ type: 'granule' }]));
    await promiseImageryForTime(state, new Date(), 'active');
    assert.equal(mockCreateLayer.mock.callCount(), 0);
  });

  test('skips titiler layers', async () => {
    const { state, mockCreateLayer } = makeBaseState();
    getActiveVisibleLayersAtDate.mock.mockImplementation(returns([{ type: 'titiler' }]));
    await promiseImageryForTime(state, new Date(), 'active');
    assert.equal(mockCreateLayer.mock.callCount(), 0);
  });

  test('uses cached item when available and does not call createLayer', async () => {
    const cachedLayerGroup = { wv: { proj: null } };
    const { state, mockCreateLayer, mockChanged } = makeBaseState();
    state.map.ui.cache.getItem.mock.mockImplementation(returns(cachedLayerGroup));
    getActiveVisibleLayersAtDate.mock.mockImplementation(returns([{ type: 'wms' }]));
    await promiseImageryForTime(state, new Date(), 'active');
    assert.equal(mockCreateLayer.mock.callCount(), 0);
    assert.ok(mockChanged.mock.callCount() > 0);
  });

  test('calls createLayer when layer is not cached', async () => {
    const layerGroup = { wv: { proj: null } };
    const { state, mockCreateLayer, mockChanged } = makeBaseState();
    mockCreateLayer.mock.mockImplementation(resolves(layerGroup));
    getActiveVisibleLayersAtDate.mock.mockImplementation(returns([{ type: 'wms' }]));
    await promiseImageryForTime(state, new Date(), 'active');
    assert.ok(mockCreateLayer.mock.callCount() > 0);
    assert.ok(mockChanged.mock.callCount() > 0);
  });
});

describe('promiseImageryForTour', () => {
  beforeEach(() => {
    OlMap.mock.resetCalls();
    document.body.innerHTML = '';
    tryCatchDate.mock.mockImplementation((dateString) => new Date(dateString));
  });

  test('returns early when map.ui.proj is falsy', async () => {
    const { state, mockChanged } = makeBaseState({ proj: null });
    await promiseImageryForTour(state, [], '2020-01-01', 'active');
    assert.equal(mockChanged.mock.callCount(), 0);
  });

  test('processes empty layer list and calls changed', async () => {
    const { state, mockChanged } = makeBaseState();
    await promiseImageryForTour(state, [], '2020-01-01', 'active');
    assert.ok(mockChanged.mock.callCount() > 0);
  });

  test('skips granule layers', async () => {
    const { state, mockCreateLayer } = makeBaseState();
    await promiseImageryForTour(state, [{ type: 'granule' }], '2020-01-01', 'active');
    assert.equal(mockCreateLayer.mock.callCount(), 0);
  });

  test('skips titiler layers', async () => {
    const { state, mockCreateLayer } = makeBaseState();
    await promiseImageryForTour(state, [{ type: 'titiler' }], '2020-01-01', 'active');
    assert.equal(mockCreateLayer.mock.callCount(), 0);
  });

  test('defaults group to active when activeString is undefined', async () => {
    const { state, mockCreateLayer, mockLayerKey } = makeBaseState();
    const layerGroup = { wv: { proj: null } };
    mockCreateLayer.mock.mockImplementation(resolves(layerGroup));
    await promiseImageryForTour(state, [{ type: 'wms' }], '2020-01-01', undefined);
    assertCalledWith(mockLayerKey, match.anything(), match.objectContaining({ group: 'active' }), state);
  });

  test('builds style from layer.custom', async () => {
    const { state, mockCreateLayer, mockLayerKey } = makeBaseState();
    const layerGroup = { wv: { proj: null } };
    mockCreateLayer.mock.mockImplementation(resolves(layerGroup));
    const layer = { type: 'wms', custom: 'myPalette' };
    await promiseImageryForTour(state, [layer], '2020-01-01', 'active');
    assertCalledWith(mockLayerKey, layer, match.objectContaining({ style: 'palette=myPalette' }), state);
  });

  test('builds style from layer.min', async () => {
    const { state, mockCreateLayer, mockLayerKey } = makeBaseState();
    const layerGroup = { wv: { proj: null } };
    mockCreateLayer.mock.mockImplementation(resolves(layerGroup));
    const layer = { type: 'wms', min: 0.1 };
    await promiseImageryForTour(state, [layer], '2020-01-01', 'active');
    assertCalledWith(mockLayerKey, layer, match.objectContaining({ style: 'min=0.1' }), state);
  });

  test('builds style from layer.max', async () => {
    const { state, mockCreateLayer, mockLayerKey } = makeBaseState();
    const layerGroup = { wv: { proj: null } };
    mockCreateLayer.mock.mockImplementation(resolves(layerGroup));
    const layer = { type: 'wms', max: 0.9 };
    await promiseImageryForTour(state, [layer], '2020-01-01', 'active');
    assertCalledWith(mockLayerKey, layer, match.objectContaining({ style: 'max=0.9' }), state);
  });

  test('builds style with squash', async () => {
    const { state, mockCreateLayer, mockLayerKey } = makeBaseState();
    const layerGroup = { wv: { proj: null } };
    mockCreateLayer.mock.mockImplementation(resolves(layerGroup));
    const layer = { type: 'wms', squash: true };
    await promiseImageryForTour(state, [layer], '2020-01-01', 'active');
    assertCalledWith(mockLayerKey, layer, match.objectContaining({ style: 'squash' }), state);
  });

  test('builds style with noclip', async () => {
    const { state, mockCreateLayer, mockLayerKey } = makeBaseState();
    const layerGroup = { wv: { proj: null } };
    mockCreateLayer.mock.mockImplementation(resolves(layerGroup));
    const layer = { type: 'wms', noclip: true };
    await promiseImageryForTour(state, [layer], '2020-01-01', 'active');
    assertCalledWith(mockLayerKey, layer, match.objectContaining({ style: 'noclip' }), state);
  });

  test('builds combined style string from all options', async () => {
    const { state, mockCreateLayer, mockLayerKey } = makeBaseState();
    const layerGroup = { wv: { proj: null } };
    mockCreateLayer.mock.mockImplementation(resolves(layerGroup));
    const layer = { type: 'wms', custom: 'pal', min: 0.1, max: 0.9, squash: true, noclip: true };
    await promiseImageryForTour(state, [layer], '2020-01-01', 'active');
    assertCalledWith(mockLayerKey, layer, match.objectContaining({ style: 'palette=pal,min=0.1,max=0.9,squash,noclip' }), state);
  });

  test('does not set style when no style keys are present', async () => {
    const { state, mockCreateLayer, mockLayerKey } = makeBaseState();
    const layerGroup = { wv: { proj: null } };
    mockCreateLayer.mock.mockImplementation(resolves(layerGroup));
    const layer = { type: 'wms' };
    await promiseImageryForTour(state, [layer], '2020-01-01', 'active');
    const callArgs = mockLayerKey.mock.calls[0].arguments[1];
    assert.ok(!('style' in callArgs));
  });

  test('uses cached item and does not call createLayer', async () => {
    const { state, mockCreateLayer, mockChanged } = makeBaseState();
    const cachedLayerGroup = { wv: { proj: null } };
    state.map.ui.cache.getItem.mock.mockImplementation(returns(cachedLayerGroup));
    await promiseImageryForTour(state, [{ type: 'wms' }], '2020-01-01', 'active');
    assert.equal(mockCreateLayer.mock.callCount(), 0);
    assert.ok(mockChanged.mock.callCount() > 0);
  });
});

describe('promiseTileLayer (via promiseImageryForTime)', () => {
  beforeEach(() => {
    OlMap.mock.resetCalls();
    document.body.innerHTML = '';
  });

  test('resolves immediately when wv-map container is absent from DOM', async () => {
    const mockMap = makeMockMap();
    const tileLayer = makeTileLayer();
    const layerGroup = makeLayerGroup([tileLayer], 'arctic');
    const { state, mockChanged } = makeBaseState({
      createLayer: mock.fn(resolves(layerGroup)),
      proj: { arctic: mockMap },
    });

    getActiveVisibleLayersAtDate.mock.mockImplementation(returns([{ type: 'wms' }]));

    await promiseImageryForTime(state, new Date(), 'active');
    assert.ok(mockChanged.mock.callCount() > 0);
  });

  test('creates preloadMap and resolves after loadend fires', async () => {
    const mapContainer = document.createElement('div');
    mapContainer.setAttribute('id', 'wv-map');
    document.body.appendChild(mapContainer);

    const mockView = {};
    const mockMap = makeMockMap(mockView);
    const tileLayer = makeTileLayer();
    const layerGroup = makeLayerGroup([tileLayer], 'arctic');
    const { state, mockChanged } = makeBaseState({
      createLayer: mock.fn(resolves(layerGroup)),
      proj: { arctic: mockMap },
    });

    getActiveVisibleLayersAtDate.mock.mockImplementation(returns([{ type: 'wms' }]));

    const promise = promiseImageryForTime(state, new Date(), 'active');

    await Promise.resolve();
    await Promise.resolve();

    const instance = OlMap.mock.calls[0]?.result;
    if (instance?.fire) instance.fire('loadend');

    await promise;

    assert.ok(OlMap.mock.callCount() > 0);
    assert.ok(mockChanged.mock.callCount() > 0);
  });

  test('skips promiseTileLayer for vector layers', async () => {
    const mapContainer = document.createElement('div');
    mapContainer.setAttribute('id', 'wv-map');
    document.body.appendChild(mapContainer);

    const mockMap = makeMockMap();
    const vectorLayer = { isVector: true, setVisible: mock.fn() };
    const layerGroup = makeLayerGroup([vectorLayer], 'arctic');
    const { state, mockChanged } = makeBaseState({
      createLayer: mock.fn(resolves(layerGroup)),
      proj: { arctic: mockMap },
    });

    getActiveVisibleLayersAtDate.mock.mockImplementation(returns([{ type: 'wms' }]));

    await promiseImageryForTime(state, new Date(), 'active');

    assert.equal(vectorLayer.setVisible.mock.callCount(), 0);
    assert.ok(mockChanged.mock.callCount() > 0);
  });
});
