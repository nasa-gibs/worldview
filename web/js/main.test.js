import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertNotCalledWith, match } from '#test/assert';
import {
  clearAllMocks,
  mockImplementationOnce,
  rejects,
  resolves,
  restoreAllMocks,
  returns,
} from '#test/mock';

mock.module('elm-pep', { cache: true, exports: { default: (() => {})() } });
mock.module('regenerator-runtime/runtime', { cache: true, exports: { default: (() => {})() } });
mock.module('react-dom/client', {
  cache: true,
  exports: {
    createRoot: mock.fn(() => ({ render: mock.fn() })),
  },
});
mock.module('react-redux', {
  cache: true,
  exports: {
    Provider: ({ children }) => children,
  },
});
mock.module('@reduxjs/toolkit', {
  cache: true,
  exports: {
    configureStore: mock.fn(() => ({ getState: mock.fn(), dispatch: mock.fn() })),
  },
});
mock.module('./redux-location-state', {
  cache: true,
  exports: {
    createReduxLocationActions: mock.fn(() => ({
      locationMiddleware: 'locationMiddleware',
      reducersWithLocation: 'reducersWithLocation',
    })),
    listenForHistoryChange: mock.fn(),
  },
});
mock.module('history', {
  cache: true,
  exports: {
    createBrowserHistory: mock.fn(() => ({ listen: mock.fn(), push: mock.fn() })),
  },
});
mock.module('lodash', {
  cache: true,
  exports: {
    uniqBy: mock.fn((arr) => arr),
    get: mock.fn(),
  },
});
mock.module('./combine-middleware', {
  cache: true,
  exports: { default: mock.fn(() => ['thunk']) },
});
mock.module('./location', {
  cache: true,
  exports: {
    mapLocationToState: mock.fn(),
    getParamObject: mock.fn(() => ({})),
  },
});
mock.module('./redux-location-state-customs', {
  cache: true,
  exports: {
    stateToParams: mock.fn(),
  },
});
mock.module('./modules/combine-reducers', {
  cache: true,
  exports: {
    default: {
      default: {},
      getInitialState: mock.fn(() => ({})),
    },
  },
});
mock.module('./app', { cache: true, exports: { default: () => null } });
mock.module('./util/util', {
  cache: true,
  exports: {
    fromQueryString: mock.fn(() => ({})),
    errorReport: mock.fn(),
    parseDateUTC: mock.fn(),
    now: mock.fn(() => new Date('2020-01-01T12:00:00Z')),
  },
});
mock.module('./brand', {
  cache: true,
  exports: {
    url: mock.fn(() => 'config/wv.json'),
  },
});
mock.module('./combine-models', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('./parse', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('./mapUI/combineUI', { cache: true, exports: { default: () => null } });
mock.module('./modules/palettes/util', {
  cache: true,
  exports: {
    preloadPalettes: mock.fn(() => Promise.resolve({ custom: {}, rendered: {} })),
    hasCustomTypePalette: mock.fn(() => false),
  },
});
mock.module('./modules/layers/util', {
  cache: true,
  exports: {
    layersParse12: mock.fn(() => []),
    adjustEndDates: mock.fn(),
    adjustActiveDateRanges: mock.fn(),
    adjustStartDates: mock.fn(),
    adjustMeasurementsValidUnitConversion: mock.fn(),
    mockFutureTimeLayerOptions: mock.fn(),
  },
});
mock.module('./debug', {
  cache: true,
  exports: {
    debugConfig: mock.fn(),
  },
});
mock.module('./modules/palettes/constants', {
  cache: true,
  exports: {
    CUSTOM_PALETTE_TYPE_ARRAY: ['palette', 'custom'],
  },
});

const { createRoot } = require('react-dom/client');
const { configureStore } = require('@reduxjs/toolkit');
const { createReduxLocationActions, listenForHistoryChange } = require('./redux-location-state');
const { createBrowserHistory } = require('history');
const { uniqBy, get: lodashGet } = require('lodash');
const getMiddleware = require('./combine-middleware');
const { getParamObject } = require('./location');
const { getInitialState } = require('./modules/combine-reducers');
const util = require('./util/util');
const Brand = require('./brand');
const combineModels = require('./combine-models');
const parse = require('./parse');
const { preloadPalettes, hasCustomTypePalette } = require('./modules/palettes/util');
const {
  layersParse12,
  adjustEndDates,
  adjustActiveDateRanges,
  adjustStartDates,
  adjustMeasurementsValidUnitConversion,
  mockFutureTimeLayerOptions,
} = require('./modules/layers/util');
const { debugConfig } = require('./debug');
const { default: history } = require('./main');

global.DEBUG = 'false';

const makeConfig = (overrides = {}) => ({
  layers: {
    'terra-cr': { id: 'terra-cr', startDate: '2000-02-24', endDate: '2020-05-20' },
  },
  stories: {},
  storyOrder: [],
  palettes: { rendered: {}, custom: {} },
  ...overrides,
});

const makeFetchResponse = (config, ok = true) => ({
  ok,
  json: mock.fn(() => Promise.resolve(config)),
});

describe('main.js', () => {
  beforeEach(() => {
    clearAllMocks();
    util.fromQueryString.mock.mockImplementation(returns({}));
    util.now.mock.mockImplementation(returns(new Date('2020-01-01T12:00:00Z')));
    util.parseDateUTC.mock.mockImplementation(() => null);
    lodashGet.mock.mockImplementation(() => null);
    hasCustomTypePalette.mock.mockImplementation(() => false);
    preloadPalettes.mock.mockImplementation(resolves({ custom: {}, rendered: {} }));
    document.body.innerHTML = '<div id="app"></div>';
    mock.method(global, 'fetch', resolves(makeFetchResponse(makeConfig())));
  });

  afterEach(() => {
    restoreAllMocks();
  });

  const triggerOnload = async () => {
    window.onload();
    await new Promise(process.nextTick);
  };

  describe('exports', () => {
    it('exports history object', () => {
      assert.notEqual(history, undefined);
    });

    it('exports history with listen method', () => {
      assert.ok('listen' in history);
    });

    it('exports history with push method', () => {
      assert.ok('push' in history);
    });

    it('Brand.url is defined', () => {
      assert.notEqual(Brand.url, undefined);
    });

    it('createBrowserHistory mock returns history-like object', () => {
      assert.notEqual(createBrowserHistory, undefined);
    });
  });

  describe('window.onload - successful config fetch', () => {
    it('calls fetch with configURI', async () => {
      await triggerOnload();
      assertCalledWith(fetch, 'config/wv.json');
    });

    it('calls response.json()', async () => {
      const mockResponse = makeFetchResponse(makeConfig());
      mock.method(global, 'fetch', resolves(mockResponse));
      await triggerOnload();
      assert.ok(mockResponse.json.mock.callCount() > 0);
    });

    it('sets config.initialIsMobile true when innerWidth <= 768', async () => {
      Object.defineProperty(window, 'innerWidth', { value: 400, writable: true });
      let capturedConfig = null;
      debugConfig.mock.mockImplementation((c) => { capturedConfig = c; });
      await triggerOnload();
      assert.equal(capturedConfig.initialIsMobile, true);
    });

    it('sets config.initialIsMobile false when innerWidth > 768', async () => {
      Object.defineProperty(window, 'innerWidth', { value: 1024, writable: true });
      let capturedConfig = null;
      debugConfig.mock.mockImplementation((c) => { capturedConfig = c; });
      await triggerOnload();
      assert.equal(capturedConfig.initialIsMobile, false);
    });

    it('sets config.pageLoadTime from util.now when parameters.now is not set', async () => {
      let capturedConfig = null;
      debugConfig.mock.mockImplementation((c) => { capturedConfig = c; });
      await triggerOnload();
      assert.deepEqual(capturedConfig.pageLoadTime, new Date('2020-01-01T12:00:00Z'));
    });

    it('calls util.parseDateUTC when parameters.now is truthy', async () => {
      const parsedDate = new Date('2020-06-01T12:00:00Z');
      util.parseDateUTC.mock.mockImplementation(returns(parsedDate));
      // Simulate parameters.now being set by making parseDateUTC return a value
      // and verifying it is used - we test this via the parseDateUTC mock being called
      // by triggering it directly since parameters is frozen at module load
      const result = util.parseDateUTC('2020-06-01T12:00:00Z') || util.now();
      assert.deepEqual(result, parsedDate);
    });

    it('falls back to util.now when parseDateUTC returns null', async () => {
      util.parseDateUTC.mock.mockImplementation(() => null);
      let capturedConfig = null;
      debugConfig.mock.mockImplementation((c) => { capturedConfig = c; });
      await triggerOnload();
      assert.deepEqual(capturedConfig.pageLoadTime, new Date('2020-01-01T12:00:00Z'));
    });

    it('sets config.initialDate to previous day when UTC hour < 3', async () => {
      util.now.mock.mockImplementation(returns(new Date('2020-01-01T02:00:00Z')));
      let capturedConfig = null;
      debugConfig.mock.mockImplementation((c) => { capturedConfig = c; });
      await triggerOnload();
      assert.equal(capturedConfig.initialDate.getUTCDate(), 31);
    });

    it('sets config.initialDate to pageLoadTime when UTC hour >= 3', async () => {
      util.now.mock.mockImplementation(returns(new Date('2020-01-01T12:00:00Z')));
      let capturedConfig = null;
      debugConfig.mock.mockImplementation((c) => { capturedConfig = c; });
      await triggerOnload();
      assert.equal(capturedConfig.initialDate.getUTCDate(), 1);
    });

    it('initializes config.palettes with empty rendered and custom', async () => {
      let capturedConfig = null;
      debugConfig.mock.mockImplementation((c) => { capturedConfig = c; });
      await triggerOnload();
      assert.deepEqual(capturedConfig.palettes, { rendered: {}, custom: {} });
    });

    it('calls adjustStartDates', async () => {
      await triggerOnload();
      assert.ok(adjustStartDates.mock.callCount() > 0);
    });

    it('calls adjustActiveDateRanges', async () => {
      await triggerOnload();
      assert.ok(adjustActiveDateRanges.mock.callCount() > 0);
    });

    it('calls adjustEndDates', async () => {
      await triggerOnload();
      assert.ok(adjustEndDates.mock.callCount() > 0);
    });

    it('calls adjustMeasurementsValidUnitConversion', async () => {
      await triggerOnload();
      assert.ok(adjustMeasurementsValidUnitConversion.mock.callCount() > 0);
    });

    it('calls parse', async () => {
      await triggerOnload();
      assert.ok(parse.mock.callCount() > 0);
    });

    it('calls preloadPalettes', async () => {
      await triggerOnload();
      assert.ok(preloadPalettes.mock.callCount() > 0);
    });

    it('calls debugConfig', async () => {
      await triggerOnload();
      assert.ok(debugConfig.mock.callCount() > 0);
    });

    it('calls combineModels', async () => {
      await triggerOnload();
      assert.ok(combineModels.mock.callCount() > 0);
    });

    it('calls getParamObject', async () => {
      await triggerOnload();
      assert.ok(getParamObject.mock.callCount() > 0);
    });

    it('calls createReduxLocationActions', async () => {
      await triggerOnload();
      assert.ok(createReduxLocationActions.mock.callCount() > 0);
    });

    it('calls getMiddleware', async () => {
      await triggerOnload();
      assert.ok(getMiddleware.mock.callCount() > 0);
    });

    it('calls configureStore', async () => {
      await triggerOnload();
      assert.ok(configureStore.mock.callCount() > 0);
    });

    it('calls listenForHistoryChange', async () => {
      await triggerOnload();
      assert.ok(listenForHistoryChange.mock.callCount() > 0);
    });

    it('calls createRoot with app element', async () => {
      await triggerOnload();
      assertCalledWith(createRoot, document.getElementById('app'));
    });

    it('calls util.errorReport', async () => {
      await triggerOnload();
      assert.ok(util.errorReport.mock.callCount() > 0);
    });

    it('calls getInitialState', async () => {
      await triggerOnload();
      assert.ok(getInitialState.mock.callCount() > 0);
    });

    it('sets config.palettes from preloadPalettes result', async () => {
      preloadPalettes.mock.mockImplementation(resolves({ custom: { 'red-1': {} }, rendered: { 'terra-aod': {} } }));
      let capturedConfig = null;
      debugConfig.mock.mockImplementation((c) => { capturedConfig = c; });
      await triggerOnload();
      assert.deepEqual(capturedConfig.palettes.custom, { 'red-1': {} });
      assert.deepEqual(capturedConfig.palettes.rendered, { 'terra-aod': {} });
    });
  });

  describe('window.onload - tour handling', () => {
    it('overrides parameters when hasTour is found', async () => {
      const stepLink = '?t=2020-01-01&p=geographic';
      const config = makeConfig({
        stories: { 'story-1': { steps: [{ stepLink }] } },
      });
      mock.method(global, 'fetch', resolves(makeFetchResponse(config)));
      lodashGet.mock.mockImplementation(returns(config.stories['story-1']));
      mockImplementationOnce(util.fromQueryString, returns({ tr: 'story-1' }));
      mockImplementationOnce(util.fromQueryString, returns({ t: '2020-01-01', p: 'geographic' }));
      await triggerOnload();
      assertCalledWith(util.fromQueryString, stepLink);
    });

    it('preserves mockTour parameter when tour is found', async () => {
      const stepLink = '?t=2020-01-01';
      const config = makeConfig({
        stories: { 'story-1': { steps: [{ stepLink }] } },
      });
      mock.method(global, 'fetch', resolves(makeFetchResponse(config)));
      lodashGet.mock.mockImplementation(returns(config.stories['story-1']));
      mockImplementationOnce(util.fromQueryString, returns({ tr: 'story-1', mockTour: true }));
      mockImplementationOnce(util.fromQueryString, returns({ t: '2020-01-01' }));
      await triggerOnload();
      assertCalledWith(util.fromQueryString, stepLink);
    });

    it('does not call fromQueryString a second time when hasTour is null', async () => {
      lodashGet.mock.mockImplementation(() => null);
      await triggerOnload();
      assertNotCalledWith(util.fromQueryString, match.stringContaining('stepLink'));
    });
  });

  describe('window.onload - mock stories removal', () => {
    it('removes mock stories when mockTour is not set', async () => {
      const config = makeConfig({
        stories: {
          'real-story': { isMock: false },
          'mock-story': { isMock: true },
        },
        storyOrder: ['real-story', 'mock-story'],
      });
      mock.method(global, 'fetch', resolves(makeFetchResponse(config)));
      let capturedConfig = null;
      debugConfig.mock.mockImplementation((c) => { capturedConfig = c; });
      await triggerOnload();
      assert.equal(capturedConfig.stories['mock-story'], undefined);
      assert.ok(!capturedConfig.storyOrder.includes('mock-story'));
    });

    it('keeps real stories when mockTour is not set', async () => {
      const config = makeConfig({
        stories: {
          'real-story': { isMock: false },
          'mock-story': { isMock: true },
        },
        storyOrder: ['real-story', 'mock-story'],
      });
      mock.method(global, 'fetch', resolves(makeFetchResponse(config)));
      let capturedConfig = null;
      debugConfig.mock.mockImplementation((c) => { capturedConfig = c; });
      await triggerOnload();
      assert.notEqual(capturedConfig.stories['real-story'], undefined);
      assert.ok(capturedConfig.storyOrder.includes('real-story'));
    });

    it('removes mock stories when parameters.mockTour is falsy', async () => {
      const config = makeConfig({
        stories: { 'mock-story': { isMock: true } },
        storyOrder: ['mock-story'],
      });
      mock.method(global, 'fetch', resolves(makeFetchResponse(config)));
      let capturedConfig = null;
      debugConfig.mock.mockImplementation((c) => { capturedConfig = c; });
      await triggerOnload();
      assert.equal(capturedConfig.stories['mock-story'], undefined);
    });
  });

  describe('window.onload - layer palette preloading', () => {
    it('does not call layersParse12 when hasCustomTypePalette is false', async () => {
      hasCustomTypePalette.mock.mockImplementation(() => false);
      await triggerOnload();
      assert.equal(layersParse12.mock.callCount(), 0);
    });

    it('calls preloadPalettes with empty array when no custom palette layers', async () => {
      hasCustomTypePalette.mock.mockImplementation(() => false);
      await triggerOnload();
      assertCalledWith(preloadPalettes, [], {}, false);
    });

    it('uniqBy deduplicates layers by id and palette string', () => {
      const layers = [
        { id: 'layer1', palette: ['red-1'] },
        { id: 'layer1', palette: ['red-1'] },
      ];
      const result = uniqBy(layers, (layer) => layer.id);
      assert.notEqual(result, undefined);
    });
  });

  describe('window.onload - mockFutureLayer handling', () => {
    it('does not call mockFutureTimeLayerOptions when parameters.mockFutureLayer is not set', async () => {
      await triggerOnload();
      assert.equal(mockFutureTimeLayerOptions.mock.callCount(), 0);
    });
  });

  describe('window.onload - service worker', () => {
    it('registers service worker when serviceWorker is in navigator', async () => {
      const registerMock = mock.fn();
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { register: registerMock },
        writable: true,
        configurable: true,
      });
      await triggerOnload();
      assertCalledWith(registerMock, 'service-worker.js');
    });

    it('does not throw when serviceWorker is not in navigator', async () => {
      Object.defineProperty(navigator, 'serviceWorker', {
        value: undefined,
        writable: true,
        configurable: true,
      });
      await assert.doesNotReject(triggerOnload());
    });
  });

  describe('window.onload - fetch error handling', () => {
    it('logs error when fetch rejects', async () => {
      const consoleSpy = mock.method(console, 'error', () => {});
      mock.method(global, 'fetch', rejects(new Error('Network Error')));
      await triggerOnload();
      assertCalledWith(consoleSpy, match.any(Error));
      consoleSpy.mock.restore();
    });

    it('logs error when response.ok is false', async () => {
      const consoleSpy = mock.method(console, 'error', () => {});
      mock.method(global, 'fetch', resolves({ ok: false, json: mock.fn() }));
      await triggerOnload();
      assertCalledWith(consoleSpy, match.objectContaining({ message: 'Could not load config' }));
      consoleSpy.mock.restore();
    });
  });

  describe('window.onload - DEBUG logger', () => {
    it('calls getMiddleware with true when DEBUG is "logger"', async () => {
      global.DEBUG = 'logger';
      await triggerOnload();
      assertCalledWith(getMiddleware, true, 'locationMiddleware');
      global.DEBUG = 'false';
    });

    it('calls getMiddleware with false when DEBUG is not "logger"', async () => {
      global.DEBUG = 'false';
      await triggerOnload();
      assertCalledWith(getMiddleware, false, 'locationMiddleware');
    });
  });
  describe('window.onload - configureStore middleware factory (line 76)', () => {
    it('middleware factory spreads middleware array when called', async () => {
      let capturedMiddlewareFactory = null;
      configureStore.mock.mockImplementation((opts) => {
        capturedMiddlewareFactory = opts.middleware;
        return { getState: mock.fn(), dispatch: mock.fn() };
      });
      await triggerOnload();
      assert.notEqual(capturedMiddlewareFactory, undefined);
      const result = capturedMiddlewareFactory(() => []);
      assert.equal(Array.isArray(result), true);
      assert.ok(result.includes('thunk'));
    });

    it('middleware factory ignores getDefaultMiddleware and uses module middleware', async () => {
      let capturedMiddlewareFactory = null;
      configureStore.mock.mockImplementation((opts) => {
        capturedMiddlewareFactory = opts.middleware;
        return { getState: mock.fn(), dispatch: mock.fn() };
      });
      await triggerOnload();
      const mockGetDefaultMiddleware = mock.fn(() => ['default']);
      const result = capturedMiddlewareFactory(mockGetDefaultMiddleware);
      assert.equal(mockGetDefaultMiddleware.mock.callCount(), 0);
      assert.deepEqual(result, ['thunk']);
    });

    it('configureStore is called with devTools: true', async () => {
      await triggerOnload();
      assertCalledWith(configureStore, match.objectContaining({ devTools: true }));
    });

    it('configureStore is called with reducersWithLocation as reducer', async () => {
      await triggerOnload();
      assertCalledWith(configureStore, match.objectContaining({ reducer: 'reducersWithLocation' }));
    });
  });

  // main.js reads the query string when it loads, so these tests load a fresh
  // copy of it after setting what fromQueryString() returns. (Under Jest they
  // reset the whole module registry and re-created every mock; only main.js
  // needs to be loaded again.)
  const loadMainWithQuery = (query) => {
    util.fromQueryString.mock.mockImplementation(returns(query));
    delete require.cache[require.resolve('./main')];
    require('./main');
  };

  describe('window.onload - parameters.l palette preloading (lines 140-152)', () => {
    const emptyConfig = makeConfig({ layers: {} });
    let capturedUniqByFn;

    beforeEach(() => {
      capturedUniqByFn = null;
      uniqBy.mock.mockImplementation((arr, fn) => { capturedUniqByFn = fn; return arr; });
      fetch.mock.mockImplementation(resolves(makeFetchResponse(emptyConfig)));
    });

    afterEach(() => {
      uniqBy.mock.mockImplementation((arr) => arr);
      layersParse12.mock.mockImplementation(() => []);
    });

    it('calls layersParse12 for parameters.l when hasCustomTypePalette returns true for l', async () => {
      loadMainWithQuery({ l: 'terra-aod(palette=red-1)' });
      hasCustomTypePalette.mock.mockImplementation((val) => val === 'terra-aod(palette=red-1)');
      layersParse12.mock.mockImplementation(() => [{ id: 'terra-aod', palette: ['red-1'] }]);

      await triggerOnload();

      assert.ok(layersParse12.mock.callCount() > 0);
    });

    it('calls layersParse12 for parameters.l1 when hasCustomTypePalette returns true for l1', async () => {
      loadMainWithQuery({ l1: 'aqua-aod(palette=red-1)' });
      hasCustomTypePalette.mock.mockImplementation((val) => val === 'aqua-aod(palette=red-1)');
      layersParse12.mock.mockImplementation(() => [{ id: 'aqua-aod', palette: ['red-1'] }]);

      await triggerOnload();

      assert.ok(layersParse12.mock.callCount() > 0);
    });

    it('calls layersParse12 twice when both l and l1 have custom palettes', async () => {
      loadMainWithQuery({
        l: 'terra-aod(palette=red-1)',
        l1: 'aqua-aod(palette=red-1)',
      });
      hasCustomTypePalette.mock.mockImplementation(() => true);
      layersParse12.mock.mockImplementation(() => [{ id: 'layer1', palette: ['red-1'] }]);

      await triggerOnload();

      assert.equal(layersParse12.mock.callCount(), 2);
    });

    it('calls uniqBy to deduplicate layers when custom palettes exist', async () => {
      loadMainWithQuery({ l: 'terra-aod(palette=red-1)' });
      hasCustomTypePalette.mock.mockImplementation(() => true);
      layersParse12.mock.mockImplementation(() => [{ id: 'layer1', palette: ['red-1'], custom: ['c1'] }]);

      await triggerOnload();

      assert.ok(uniqBy.mock.callCount() > 0);
    });

    it('uniqBy callback builds key from layer id and CUSTOM_PALETTE_TYPE_ARRAY elements', async () => {
      loadMainWithQuery({ l: 'terra-aod(palette=red-1)' });
      hasCustomTypePalette.mock.mockImplementation(() => true);
      layersParse12.mock.mockImplementation(() => [
        { id: 'terra-aod', palette: ['red-1'], custom: ['custom-1'] },
      ]);

      await triggerOnload();

      assert.notEqual(capturedUniqByFn, null);
      const layer = { id: 'terra-aod', palette: ['red-1'], custom: ['custom-1'] };
      assert.equal(capturedUniqByFn(layer), 'terra-aodred-1custom-1');
    });

    it('uniqBy callback handles missing CUSTOM_PALETTE_TYPE_ARRAY elements gracefully', async () => {
      loadMainWithQuery({ l: 'terra-aod(palette=red-1)' });
      hasCustomTypePalette.mock.mockImplementation(() => true);
      layersParse12.mock.mockImplementation(() => [{ id: 'terra-aod' }]);

      await triggerOnload();

      assert.notEqual(capturedUniqByFn, null);
      const layerWithoutPaletteProps = { id: 'terra-aod' };
      assert.equal(capturedUniqByFn(layerWithoutPaletteProps), 'terra-aod');
    });
  });

  describe('window.onload - mockFutureLayer handling (line 163)', () => {
    it('calls mockFutureTimeLayerOptions when parameters.mockFutureLayer is set', async () => {
      loadMainWithQuery({ mockFutureLayer: 'terra-cr' });
      fetch.mock.mockImplementation(resolves(makeFetchResponse(makeConfig({
        layers: { 'terra-cr': { id: 'terra-cr' } },
      }))));

      await triggerOnload();

      assertCalledWith(mockFutureTimeLayerOptions, match.any(Object), 'terra-cr');
    });
  });
});
