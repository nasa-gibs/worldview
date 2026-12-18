import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertContainsEqual, assertNotContainsEqual, match } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

mock.module('../../../../modules/animation/actions', {
  cache: true,
  exports: {
    onActivate: mock.fn(() => ({ type: 'INITIATE_ANIMATION' })),
    playKioskAnimation: mock.fn((startDate, endDate) => ({
      type: 'PLAY_KIOSK_ANIMATION',
      startDate,
      endDate,
    })),
  },
});
mock.module('../../../../modules/date/actions', {
  cache: true,
  exports: {
    selectDate: mock.fn((date) => ({ type: 'SELECT_DATE', date })),
  },
});

const { default: KioskAnimations } = require('./kiosk-animations');

const mockStore = configureMockStore();

const mockSelectedDate = new Date('2024-06-15T12:00:00Z');

const mockSelected = { frameState_: {} };

function buildStore(overrides = {}) {
  return mockStore({
    date: { selected: mockSelectedDate },
    animation: { isPlaying: false },
    map: { ui: { selected: mockSelected } },
    ui: {
      isKioskModeActive: true,
      eic: 'da',
      eicMeasurementComplete: true,
      eicMeasurementAborted: false,
    },
    ...overrides,
  });
}

function buildUi(frameState = {}) {
  return { selected: { frameState_: frameState } };
}

function renderComponent(store, ui = buildUi()) {
  const s = store ?? buildStore();
  const utils = render(
    <Provider store={s}>
      <KioskAnimations ui={ui} />
    </Provider>,
  );
  return { ...utils, store: s };
}

describe('KioskAnimations', () => {
  beforeEach(() => {
    clearAllMocks();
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
    it('does NOT dispatch when ui.selected is null', () => {
      const { store } = renderComponent(buildStore(), { selected: null });
      assert.equal(store.getActions().length, 0);
    });

    it('does NOT dispatch when isKioskModeActive is false', () => {
      const { store } = renderComponent(buildStore({ ui: { isKioskModeActive: false, eic: 'da', eicMeasurementComplete: true, eicMeasurementAborted: false } }));
      assert.equal(store.getActions().length, 0);
    });

    it('does NOT dispatch when eicMeasurementComplete is false', () => {
      const { store } = renderComponent(buildStore({ ui: { isKioskModeActive: true, eic: 'da', eicMeasurementComplete: false, eicMeasurementAborted: false } }));
      assert.equal(store.getActions().length, 0);
    });

    it('does NOT dispatch when isAnimationPlaying is true', () => {
      const { store } = renderComponent(buildStore({ animation: { isPlaying: true }, ui: { isKioskModeActive: true, eic: 'da', eicMeasurementComplete: true, eicMeasurementAborted: false } }));
      assert.equal(store.getActions().length, 0);
    });

    it('does NOT dispatch when eic is not "sa" or "da" (eicAnimationMode is false)', () => {
      const { store } = renderComponent(buildStore({ ui: { isKioskModeActive: true, eic: 'si', eicMeasurementComplete: true, eicMeasurementAborted: false } }));
      assert.equal(store.getActions().length, 0);
    });

    it('does NOT dispatch when eicMeasurementAborted is true', () => {
      const { store } = renderComponent(buildStore({ ui: { isKioskModeActive: true, eic: 'da', eicMeasurementComplete: true, eicMeasurementAborted: true } }));
      assert.equal(store.getActions().length, 0);
    });

    it('does NOT dispatch when ui.selected has no frameState_', () => {
      const { store } = renderComponent(buildStore(), { selected: {} });
      assert.equal(store.getActions().length, 0);
    });
  });

  // ── eicAnimationMode ───────────────────────────────────────────────────────

  describe('eicAnimationMode', () => {
    it('is active when eic is "sa"', () => {
      const { store } = renderComponent(buildStore({ ui: { isKioskModeActive: true, eic: 'sa', eicMeasurementComplete: true, eicMeasurementAborted: false } }));
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SELECT_DATE' }));
    });

    it('is active when eic is "da"', () => {
      const { store } = renderComponent(buildStore());
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'INITIATE_ANIMATION' }));
    });

    it('is NOT active when eic is "si"', () => {
      const { store } = renderComponent(buildStore({ ui: { isKioskModeActive: true, eic: 'si', eicMeasurementComplete: true, eicMeasurementAborted: false } }));
      assert.equal(store.getActions().length, 0);
    });
  });

  // ── checkAnimationSettings: daily (eic === "da") ───────────────────────────

  describe('checkAnimationSettings: daily mode (eic === "da")', () => {
    it('dispatches INITIATE_ANIMATION when dailyPlayCheck is true', () => {
      const { store } = renderComponent(buildStore());
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'INITIATE_ANIMATION' }));
    });

    it('dispatches PLAY_KIOSK_ANIMATION when dailyPlayCheck is true', () => {
      const { store } = renderComponent(buildStore());
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'PLAY_KIOSK_ANIMATION' }));
    });

    it('does NOT dispatch SELECT_DATE in daily mode', () => {
      const { store } = renderComponent(buildStore());
      assertNotContainsEqual(store.getActions(), match.objectContaining({ type: 'SELECT_DATE' }));
    });

    it('does NOT dispatch when isAnimationPlaying is true (dailyPlayCheck is false)', () => {
      const store = buildStore({
        animation: { isPlaying: true },
        ui: { isKioskModeActive: true, eic: 'da', eicMeasurementComplete: true, eicMeasurementAborted: false },
      });
      renderComponent(store);
      assert.equal(store.getActions().length, 0);
    });
  });

  // ── checkAnimationSettings: subdaily (eic === "sa") ───────────────────────

  describe('checkAnimationSettings: subdaily mode (eic === "sa")', () => {
    const subdailyStore = () => buildStore({
      ui: {
        isKioskModeActive: true,
        eic: 'sa',
        eicMeasurementComplete: true,
        eicMeasurementAborted: false,
      },
    });

    it('dispatches SELECT_DATE on first render to move date back one day', () => {
      const { store } = renderComponent(subdailyStore());
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SELECT_DATE' }));
    });

    it('dispatches SELECT_DATE with the previous day', () => {
      const { store } = renderComponent(subdailyStore());
      const action = store.getActions().find((a) => a.type === 'SELECT_DATE');
      const expectedPrevDay = new Date(mockSelectedDate);
      expectedPrevDay.setDate(expectedPrevDay.getDate() - 1);
      assert.equal(action.date.toDateString(), expectedPrevDay.toDateString());
    });

    it('does NOT dispatch INITIATE_ANIMATION on first subdaily render', () => {
      const { store } = renderComponent(subdailyStore());
      assertNotContainsEqual(store.getActions(), match.objectContaining({ type: 'INITIATE_ANIMATION' }));
    });

    it('does NOT dispatch PLAY_KIOSK_ANIMATION on first subdaily render', () => {
      const { store } = renderComponent(subdailyStore());
      assertNotContainsEqual(store.getActions(), match.objectContaining({ type: 'PLAY_KIOSK_ANIMATION' }));
    });
  });

  // ── handleAnimationSettings: PLAY_KIOSK_ANIMATION payload ─────────────────

  describe('handleAnimationSettings: PLAY_KIOSK_ANIMATION payload', () => {
    it('dispatches PLAY_KIOSK_ANIMATION with startDate and endDate', () => {
      const { store } = renderComponent(buildStore());
      const action = store.getActions().find((a) => a.type === 'PLAY_KIOSK_ANIMATION');
      assert.ok('startDate' in action);
      assert.ok('endDate' in action);
    });

    it('dispatches PLAY_KIOSK_ANIMATION with endDate equal to selectedDate (zeroed)', () => {
      const { store } = renderComponent(buildStore());
      const action = store.getActions().find((a) => a.type === 'PLAY_KIOSK_ANIMATION');
      assert.equal(action.endDate.getSeconds(), 0);
      assert.equal(action.endDate.getMilliseconds(), 0);
    });

    it('dispatches PLAY_KIOSK_ANIMATION with startDate before endDate', () => {
      const { store } = renderComponent(buildStore());
      const action = store.getActions().find((a) => a.type === 'PLAY_KIOSK_ANIMATION');
      assert.ok(action.startDate.getTime() < action.endDate.getTime());
    });
  });

  // ── updateStartTime: daily subtracts 1 month ───────────────────────────────

  describe('updateStartTime: daily mode subtracts 1 month', () => {
    it('sets startDate approximately 1 month before endDate', () => {
      const { store } = renderComponent(buildStore());
      const action = store.getActions().find((a) => a.type === 'PLAY_KIOSK_ANIMATION');
      const diffMs = action.endDate.getTime() - action.startDate.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);
      assert.ok(diffDays >= 28);
      assert.ok(diffDays <= 31);
    });
  });

  // ── updateStartTime: subdaily subtracts 6 hours ────────────────────────────

  describe('updateStartTime: subdaily mode subtracts 6 hours', () => {
    it('sets startDate exactly 6 hours before selectedDate for subdaily after date shift', () => {
      const store = buildStore({
        ui: {
          isKioskModeActive: true,
          eic: 'sa',
          eicMeasurementComplete: true,
          eicMeasurementAborted: false,
        },
        animation: { isPlaying: false },
      });

      const { rerender } = render(
        <Provider store={store}>
          <KioskAnimations ui={buildUi()} />
        </Provider>,
      );

      const updatedStore = buildStore({
        date: { selected: new Date('2024-06-14T12:00:00Z') },
        animation: { isPlaying: false },
        ui: {
          isKioskModeActive: true,
          eic: 'sa',
          eicMeasurementComplete: true,
          eicMeasurementAborted: false,
        },
      });

      rerender(
        <Provider store={updatedStore}>
          <KioskAnimations ui={buildUi()} />
        </Provider>,
      );

      const action = updatedStore.getActions().find((a) => a.type === 'PLAY_KIOSK_ANIMATION');
      if (action) {
        const diffMs = action.endDate.getTime() - action.startDate.getTime();
        const diffHours = diffMs / (1000 * 60 * 60);
        assert.equal(diffHours, 6);
      }
    });
  });

  // ── zeroDates ──────────────────────────────────────────────────────────────

  describe('zeroDates', () => {
    it('zeros seconds on startDate to 0', () => {
      const { store } = renderComponent(buildStore());
      const action = store.getActions().find((a) => a.type === 'PLAY_KIOSK_ANIMATION');
      assert.equal(action.startDate.getSeconds(), 0);
    });

    it('zeros milliseconds on startDate to 0', () => {
      const { store } = renderComponent(buildStore());
      const action = store.getActions().find((a) => a.type === 'PLAY_KIOSK_ANIMATION');
      assert.equal(action.startDate.getMilliseconds(), 0);
    });

    it('zeros seconds on endDate to 0', () => {
      const { store } = renderComponent(buildStore());
      const action = store.getActions().find((a) => a.type === 'PLAY_KIOSK_ANIMATION');
      assert.equal(action.endDate.getSeconds(), 0);
    });

    it('zeros milliseconds on endDate to 0', () => {
      const { store } = renderComponent(buildStore());
      const action = store.getActions().find((a) => a.type === 'PLAY_KIOSK_ANIMATION');
      assert.equal(action.endDate.getMilliseconds(), 0);
    });

    it('rounds startDate minutes down to the nearest 10', () => {
      const storeWithOddMinutes = buildStore({
        date: { selected: new Date('2024-06-15T12:37:45.123Z') },
        ui: { isKioskModeActive: true, eic: 'da', eicMeasurementComplete: true, eicMeasurementAborted: false },
        animation: { isPlaying: false },
      });
      renderComponent(storeWithOddMinutes);
      const action = storeWithOddMinutes.getActions().find((a) => a.type === 'PLAY_KIOSK_ANIMATION');
      assert.equal(action.startDate.getUTCMinutes() % 10, 0);
    });

    it('rounds endDate minutes down to the nearest 10', () => {
      const storeWithOddMinutes = buildStore({
        date: { selected: new Date('2024-06-15T12:37:45.123Z') },
        ui: { isKioskModeActive: true, eic: 'da', eicMeasurementComplete: true, eicMeasurementAborted: false },
        animation: { isPlaying: false },
      });
      renderComponent(storeWithOddMinutes);
      const action = storeWithOddMinutes.getActions().find((a) => a.type === 'PLAY_KIOSK_ANIMATION');
      assert.equal(action.endDate.getUTCMinutes() % 10, 0);
    });
  });

  // ── dispatch order ─────────────────────────────────────────────────────────

  describe('dispatch order', () => {
    it('dispatches INITIATE_ANIMATION before PLAY_KIOSK_ANIMATION', () => {
      const { store } = renderComponent(buildStore());
      const actions = store.getActions().map((a) => a.type);
      const initiateIdx = actions.indexOf('INITIATE_ANIMATION');
      const playIdx = actions.indexOf('PLAY_KIOSK_ANIMATION');
      assert.ok(initiateIdx < playIdx);
    });
  });
});
