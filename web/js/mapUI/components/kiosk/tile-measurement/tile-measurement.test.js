import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, assertNotCalledWith, match } from '#test/assert';
import {
  clearAllMocks,
  mockImplementationOnce,
  rejects,
  resolves,
  returns,
  useFakeTimers,
} from '#test/mock';
import { render, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

// ─── Mocks ────────────────────────────────────────────────────────────────────

mock.module('../../../../modules/date/actions', {
  cache: true,
  exports: {
    selectDate: mock.fn((date) => ({ type: 'SELECT_DATE', date })),
  },
});
mock.module('../../../../modules/ui/actions', {
  cache: true,
  exports: {
    setEICMeasurementComplete: mock.fn(() => ({ type: 'SET_EIC_MEASUREMENT_COMPLETE' })),
    setEICMeasurementAborted: mock.fn(() => ({ type: 'SET_EIC_MEASUREMENT_ABORTED' })),
    toggleStaticMap: mock.fn((isActive) => ({ type: 'TOGGLE_STATIC_MAP', isActive })),
  },
});
mock.module('../../../../modules/layers/actions', {
  cache: true,
  exports: {
    toggleGroupVisibility: mock.fn((ids, visible) => ({ type: 'TOGGLE_GROUP_VISIBILITY', ids, visible })),
  },
});
mock.module('../../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayers: mock.fn(() => []),
  },
});
mock.module('./utils/date-util', {
  cache: true,
  exports: {
    getDates: mock.fn(() => ['2024-06-15', '2024-06-14', '2024-06-13']),
  },
});
mock.module('./utils/image-api-request', { cache: true, exports: { default: mock.fn() } });
mock.module('./utils/calculate-pixels', { cache: true, exports: { default: mock.fn() } });
mock.module('./utils/layer-data-eic', {
  cache: true,
  exports: {
    layersToMeasure: ['MODIS_Terra_CorrectedReflectance_TrueColor'],
    layerPixelData: {
      MODIS_Terra_CorrectedReflectance_TrueColor: { threshold: 0.70 },
    },
    bestDates: {
      MODIS_Terra_CorrectedReflectance_TrueColor: { date: '2023-10-29' },
    },
  },
});
mock.module('./utils/verify-map-tiles', { cache: true, exports: { default: mock.fn() } });
mock.module('ol/proj', {
  cache: true,
  exports: {
    transformExtent: mock.fn((extent) => extent),
  },
});

const { default: TileMeasurement } = require('./tile-measurement');
const { getActiveLayers } = require('../../../../modules/layers/selectors');
const { getDates } = require('./utils/date-util');
const fetchWMSImage = require('./utils/image-api-request');
const calculatePixels = require('./utils/calculate-pixels');
const countTilesForSpecifiedLayers = require('./utils/verify-map-tiles');

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const mockStore = configureMockStore();

const mockView = {
  calculateExtent: mock.fn(() => [-180, -90, 180, 90]),
  getSize: mock.fn(() => [800, 600]),
};

const mockSelected = {
  getView: mock.fn(() => mockView),
  getSize: mock.fn(() => [800, 600]),
};

const mockUi = { selected: mockSelected };

const mockActiveLayers = [
  { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', period: 'daily' },
];

function buildStore(overrides = {}) {
  return mockStore({
    ui: {
      eic: 'si',
      eicLegacy: false,
      scenario: '',
      ...overrides.ui,
    },
    date: {
      appNow: new Date('2024-06-15T00:00:00Z'),
      ...overrides.date,
    },
    compare: { activeString: 'activeA' },
    layers: { active: [] },
    ...overrides,
  });
}

function buildDefaultTileResult(overrides = {}) {
  return {
    totalExpectedTileCount: 4,
    totalLoadedTileCount: 4,
    totalTilesLoadedWithBadImage: 0,
    totalErrorTiles: 0,
    totalEmptyTiles: 0,
    totalOtherTileStates: [],
    ...overrides,
  };
}

function renderComponent(store, ui = mockUi) {
  const s = store ?? buildStore();
  const utils = render(
    <Provider store={s}>
      <TileMeasurement ui={ui} />
    </Provider>,
  );
  return { ...utils, store: s };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('TileMeasurement', () => {
  beforeEach(() => {
    clearAllMocks();
    useFakeTimers();
    mock.method(console, 'log', () => {});
    mock.method(console, 'error', () => {});

    getActiveLayers.mock.mockImplementation(returns(mockActiveLayers));
    getDates.mock.mockImplementation(returns(['2024-06-15', '2024-06-14', '2024-06-13']));
    fetchWMSImage.mock.mockImplementation(resolves('blob:mock-url'));
    calculatePixels.mock.mockImplementation(resolves(0.3));
    countTilesForSpecifiedLayers.mock.mockImplementation(returns(buildDefaultTileResult()));
  });

  afterEach(() => {
    mock.timers.reset();
    console.log.mock.restore();
    console.error.mock.restore();
  });

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders null (no DOM output)', () => {
      const { container } = renderComponent();
      assert.equal(container.firstChild, null);
    });
  });

  // ── useEffect guard conditions ─────────────────────────────────────────────

  describe('useEffect guard conditions', () => {
    it('does NOT call calculateMeasurements when eic is falsy', async () => {
      const store = buildStore({ ui: { eic: '', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assert.equal(fetchWMSImage.mock.callCount(), 0);
    });

    it('does NOT call calculateMeasurements when ui.selected is null', async () => {
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store, { selected: null });
      await act(async () => { mock.timers.runAll(); });
      assert.equal(fetchWMSImage.mock.callCount(), 0);
    });

    it('does NOT call calculateMeasurements when activeLayers is falsy', async () => {
      getActiveLayers.mock.mockImplementation(() => null);
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assert.equal(fetchWMSImage.mock.callCount(), 0);
    });

    it('does NOT call calculateMeasurements when both eicLegacy is false AND scenario is set', async () => {
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: 'some-scenario' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assert.equal(fetchWMSImage.mock.callCount(), 0);
    });

    it('calls calculateMeasurements when eicLegacy is true (regardless of scenario)', async () => {
      const store = buildStore({ ui: { eic: 'si', eicLegacy: true, scenario: 'some-scenario' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assert.ok(fetchWMSImage.mock.callCount() > 0);
    });

    it('calls calculateMeasurements when scenario is empty string', async () => {
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assert.ok(fetchWMSImage.mock.callCount() > 0);
    });

    it('only triggers calculateMeasurements once (measurementsStarted guard)', async () => {
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      await act(async () => { mock.timers.runAll(); });
      assert.equal(fetchWMSImage.mock.callCount(), 1);
    });
  });

  // ── findLayersToMeasure ────────────────────────────────────────────────────

  describe('findLayersToMeasure', () => {
    it('logs layer count when matching layers are found', async () => {
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(console.log, match.stringContaining('EIC layer(s) found to measure'));
    });

    it('aborts and calls verifyTilesAndHandleErrors when no matching layers found', async () => {
      getActiveLayers.mock.mockImplementation(returns([{ id: 'NON_MATCHING_LAYER', period: 'daily' }]));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(console.error, 'No layers found to be measured... Aborting...');
      assert.ok(countTilesForSpecifiedLayers.mock.callCount() > 0);
    });

    it('filters layers by layersToMeasure', async () => {
      getActiveLayers.mock.mockImplementation(returns([
        { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', period: 'daily' },
        { id: 'NON_EIC_LAYER', period: 'daily' },
      ]));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(fetchWMSImage, 'MODIS_Terra_CorrectedReflectance_TrueColor', match.any(String), match.anything());
      assertNotCalledWith(fetchWMSImage, 'NON_EIC_LAYER', match.any(String), match.anything());
    });

    it('uses "subdaily" period when any layer is subdaily', async () => {
      getActiveLayers.mock.mockImplementation(returns([
        { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', period: 'subdaily' },
      ]));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(getDates, match.anything(), 'subdaily');
    });

    it('uses "daily" period when no layers are subdaily', async () => {
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(getDates, match.anything(), 'daily');
    });
  });

  // ── findDateRange ──────────────────────────────────────────────────────────

  describe('findDateRange', () => {
    it('aborts when getDates returns falsy', async () => {
      getDates.mock.mockImplementation(() => null);
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(console.error, 'No date range found... Aborting..');
      assert.ok(countTilesForSpecifiedLayers.mock.callCount() > 0);
    });

    it('calls getDates with realTime from the store', async () => {
      const appNow = new Date('2024-06-15T00:00:00Z');
      const store = buildStore({
        ui: { eic: 'si', eicLegacy: false, scenario: '' },
        date: { appNow },
      });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(getDates, appNow, match.any(String));
    });
  });

  // ── findFullImageryDate ────────────────────────────────────────────────────

  describe('findFullImageryDate', () => {
    it('calls fetchWMSImage for each date until threshold is satisfied', async () => {
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(fetchWMSImage, 'MODIS_Terra_CorrectedReflectance_TrueColor', '2024-06-15', match.anything());
    });

    it('dispatches SELECT_DATE with the full imagery date found', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.3));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SELECT_DATE' }));
    });

    it('logs when a layer is BELOW the threshold', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.3));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(console.log, match.stringContaining('BELOW the threshold'));
    });

    it('logs when a layer is BREAKING the threshold', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.9));
      getDates.mock.mockImplementation(returns(['2024-06-15']));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(console.log, match.stringContaining('BREAKING the threshold'));
    });

    it('logs when all layers meet threshold for a date', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.3));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(console.log, match.stringContaining('All layers meet thresholds'));
    });

    it('returns the best date when fetchWMSImage throws', async () => {
      fetchWMSImage.mock.mockImplementation(rejects(new Error('WMS error')));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(console.error, match.stringContaining('No WMS image tile available'), match.any(Error));
    });

    it('falls back to best date when no date satisfies threshold', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.9));
      getDates.mock.mockImplementation(returns(['2024-06-15']));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      const selectAction = store.getActions().find((a) => a.type === 'SELECT_DATE');
      assert.notEqual(selectAction, undefined);
    });

    it('logs error when no best date exists for any layer', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.9));
      getDates.mock.mockImplementation(returns(['2024-06-15']));
      getActiveLayers.mock.mockImplementation(returns([
        { id: 'VIIRS_SNPP_NDVI_8Day', period: 'daily' },
      ]));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assert.ok(console.error.mock.callCount() > 0);
    });
  });

  // ── updateDate ─────────────────────────────────────────────────────────────

  describe('updateDate', () => {
    it('dispatches SELECT_DATE with a daily date parsed as local noon', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.3));
      getDates.mock.mockImplementation(returns(['2024-06-15']));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      const action = store.getActions().find((a) => a.type === 'SELECT_DATE');
      assert.deepEqual(action.date, new Date(2024, 5, 15, 12, 0, 0));
    });

    it('dispatches SELECT_DATE with a subdaily ISO date as UTC', async () => {
      getActiveLayers.mock.mockImplementation(returns([
        { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', period: 'subdaily' },
      ]));
      getDates.mock.mockImplementation(returns(['2024-06-15T14:30:00.000Z']));
      calculatePixels.mock.mockImplementation(resolves(0.3));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      const action = store.getActions().find((a) => a.type === 'SELECT_DATE');
      assert.deepEqual(action.date, new Date(Date.UTC(2024, 5, 15, 14, 30, 0)));
    });
  });

  // ── calculateMeasurements: bestDate branch ─────────────────────────────────

  describe('calculateMeasurements: bestDate branch', () => {
    it('uses best date and calls verifyTiles when fullImageryDate equals bestDate', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.9));
      getDates.mock.mockImplementation(returns(['2023-10-29']));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SELECT_DATE' }));
      assert.ok(countTilesForSpecifiedLayers.mock.callCount() > 0);
    });

    it('uses best date when fullImageryDate is null/undefined', async () => {
      fetchWMSImage.mock.mockImplementation(rejects(new Error('fail')));
      getDates.mock.mockImplementation(returns(['2024-06-15']));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assert.ok(countTilesForSpecifiedLayers.mock.callCount() > 0);
    });
  });

  // ── verifyTilesAndHandleErrors ─────────────────────────────────────────────

  describe('verifyTilesAndHandleErrors', () => {
    it('calls countTilesForSpecifiedLayers', async () => {
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assert.ok(countTilesForSpecifiedLayers.mock.callCount() > 0);
    });

    it('dispatches SET_EIC_MEASUREMENT_COMPLETE when eic is "da" and not aborted', async () => {
      countTilesForSpecifiedLayers.mock.mockImplementation(returns(buildDefaultTileResult()));
      const store = buildStore({ ui: { eic: 'da', eicLegacy: true, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SET_EIC_MEASUREMENT_COMPLETE' }));
    });

    it('dispatches SET_EIC_MEASUREMENT_COMPLETE when eic is "sa" and not aborted', async () => {
      countTilesForSpecifiedLayers.mock.mockImplementation(returns(buildDefaultTileResult()));
      const store = buildStore({ ui: { eic: 'sa', eicLegacy: true, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SET_EIC_MEASUREMENT_COMPLETE' }));
    });

    it('dispatches SET_EIC_MEASUREMENT_COMPLETE when tiles are loaded and not aborted', async () => {
      countTilesForSpecifiedLayers.mock.mockImplementation(returns(buildDefaultTileResult(
        { totalLoadedTileCount: 4 },
      )));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SET_EIC_MEASUREMENT_COMPLETE' }));
    });

    it('dispatches SET_EIC_MEASUREMENT_ABORTED when tiles loaded but abort is true', async () => {
      countTilesForSpecifiedLayers.mock.mockImplementation(returns(buildDefaultTileResult(
        { totalLoadedTileCount: 0 },
      )));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => {
        await Promise.resolve();
        await new Promise(process.nextTick);
      });

      await act(async () => {
        for (let i = 0; i < 11; i += 1) {
          mock.timers.tick(1000);
          await Promise.resolve();
        }
      });
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SET_EIC_MEASUREMENT_ABORTED' }));
    });

    it('dispatches TOGGLE_STATIC_MAP(true) when no tiles found and aborted', async () => {
      countTilesForSpecifiedLayers.mock.mockImplementation(returns(buildDefaultTileResult(
        { totalLoadedTileCount: 0 },
      )));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => {
        await Promise.resolve();
        await new Promise(process.nextTick);
      });

      await act(async () => {
        for (let i = 0; i < 11; i += 1) {
          mock.timers.tick(1000);
          await Promise.resolve();
        }
      });
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'TOGGLE_STATIC_MAP', isActive: true }));
    });

    it('dispatches TOGGLE_GROUP_VISIBILITY with active layer ids and false when aborted with no tiles', async () => {
      countTilesForSpecifiedLayers.mock.mockImplementation(returns(buildDefaultTileResult(
        { totalLoadedTileCount: 0 },
      )));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => {
        await Promise.resolve();
        await new Promise(process.nextTick);
      });

      await act(async () => {
        for (let i = 0; i < 11; i += 1) {
          mock.timers.tick(1000);
          await Promise.resolve();
        }
      });
      assertContainsEqual(store.getActions(), match.objectContaining({
        type: 'TOGGLE_GROUP_VISIBILITY',
        ids: ['MODIS_Terra_CorrectedReflectance_TrueColor'],
        visible: false,
      }));
    });

    it('retries up to 10 times when loadedTilesCount is 0', async () => {
      countTilesForSpecifiedLayers.mock.mockImplementation(returns(buildDefaultTileResult(
        { totalLoadedTileCount: 0 },
      )));
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => {
        await Promise.resolve();
        await new Promise(process.nextTick);
      });

      await act(async () => {
        for (let i = 0; i < 11; i += 1) {
          mock.timers.tick(1000);
          await Promise.resolve();
        }
      });
      assert.equal(countTilesForSpecifiedLayers.mock.callCount(), 10);
    });

    it('breaks out of retry loop when loadedTilesCount > 0', async () => {
      mockImplementationOnce(
        countTilesForSpecifiedLayers,
        returns(buildDefaultTileResult({ totalLoadedTileCount: 0 })),
      );
      mockImplementationOnce(
        countTilesForSpecifiedLayers,
        returns(buildDefaultTileResult({ totalLoadedTileCount: 4 })),
      );
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => {
        await Promise.resolve();
        await new Promise(process.nextTick);
      });

      await act(async () => {
        for (let i = 0; i < 11; i += 1) {
          mock.timers.tick(1000);
          await Promise.resolve();
        }
      });
      assert.equal(countTilesForSpecifiedLayers.mock.callCount(), 2);
    });
  });

  // ── error handling ─────────────────────────────────────────────────────────

  describe('error handling', () => {
    it('logs "Error calculating measurements:" when calculateMeasurements throws', async () => {
      getDates.mock.mockImplementation(() => { throw new Error('unexpected'); });
      const store = buildStore({ ui: { eic: 'si', eicLegacy: false, scenario: '' } });
      renderComponent(store);
      await act(async () => { mock.timers.runAll(); });
      assertCalledWith(console.error, 'Error calculating measurements:', match.any(Error));
    });
  });
});
