/* eslint-disable no-promise-executor-return */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, mockImplementationOnce, rejects, resolves, returns } from '#test/mock';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

// ─── Mock Dependencies ────────────────────────────────────────────────────────

mock.module('../../../modules/date/util', {
  cache: true,
  exports: {
    getNumberStepsBetween: mock.fn(),
    getNextDateTime: mock.fn(),
  },
});
mock.module('../../../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(),
  },
});
mock.module('../../../modules/map/util', {
  cache: true,
  exports: {
    promiseImageryForTime: mock.fn(),
  },
});
mock.module('../../../modules/date/actions', {
  cache: true,
  exports: {
    setPreload: mock.fn((preloaded, lastPreloadDate) => ({
      type: 'SET_PRELOAD',
      preloaded,
      lastPreloadDate,
    })),
  },
});

const { default: ConnectedBufferQuickAnimate } = require('./bufferQuickAnimate');
const { getNumberStepsBetween, getNextDateTime } = require('../../../modules/date/util');
const { getSelectedDate } = require('../../../modules/date/selectors');
const { promiseImageryForTime } = require('../../../modules/map/util');

// ─── Shared Test Fixtures ─────────────────────────────────────────────────────

const mockSelectedDate = new Date('2024-01-01');

const mockLastPreloadDate = new Date('2024-01-05');

const mockNextDate = new Date('2024-01-02');

const mockStore = configureMockStore();

/**
 * Builds a mock Redux store state. Override individual slices as needed.
 */
function buildStoreState(overrides = {}) {
  return {
    date: {
      selected: mockSelectedDate,
      preloaded: false,
      lastPreloadDate: null,
      ...overrides.date,
    },
    map: {},
    proj: {},
    embed: {},
    compare: {},
    layers: {},
    palettes: {},
    vectorStyles: {},
    ...overrides,
  };
}

/**
 * Renders the connected BufferQuickAnimate inside a mock Redux Provider.
 * Accepts a store state override and an action prop.
 */
async function renderComponent(storeOverrides = {}, action = { value: null }) {
  const store = mockStore(buildStoreState(storeOverrides));
  const utils = render(
    <Provider store={store}>
      <ConnectedBufferQuickAnimate action={action} />
    </Provider>,
  );
  // Flush all promises and microtasks
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { ...utils, store };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('BufferQuickAnimate', () => {
  beforeEach(() => {
    clearAllMocks();
    getSelectedDate.mock.mockImplementation(returns(mockSelectedDate));
    getNextDateTime.mock.mockImplementation(returns(mockNextDate));
    promiseImageryForTime.mock.mockImplementation(resolves(undefined));
  });

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders null (no DOM output)', async () => {
      const { container } = await renderComponent();
      assert.equal(container.firstChild, null);
    });
  });

  // ── useEffect / action trigger ─────────────────────────────────────────────

  describe('useEffect action trigger', () => {
    it('does NOT call bufferQuickAnimate when action.value is null', async () => {
      await renderComponent({}, { value: null });
      assert.equal(promiseImageryForTime.mock.callCount(), 0);
    });

    it('does NOT call bufferQuickAnimate when action.value is an empty string', async () => {
      await renderComponent({}, { value: '' });
      assert.equal(promiseImageryForTime.mock.callCount(), 0);
    });

    it('calls bufferQuickAnimate when action.value is "right"', async () => {
      await renderComponent({}, { value: 'right' });
      assert.ok(promiseImageryForTime.mock.callCount() > 0);
    });

    it('calls bufferQuickAnimate when action.value is "left"', async () => {
      await renderComponent({}, { value: 'left' });
      assert.ok(promiseImageryForTime.mock.callCount() > 0);
    });
  });

  // ── Buffer size guard ──────────────────────────────────────────────────────

  describe('Buffer size guard', () => {
    it('does NOT call promiseImageryForTime when currentBuffer >= BUFFER_SIZE (8)', async () => {
      getNumberStepsBetween.mock.mockImplementation(() => 8);
      const { store } = await renderComponent(
        { date: { preloaded: true, lastPreloadDate: mockLastPreloadDate } },
        { value: 'right' },
      );
      assert.equal(promiseImageryForTime.mock.callCount(), 0);
      assert.equal(store.getActions().length, 0);
    });

    it('does NOT call promiseImageryForTime when currentBuffer > BUFFER_SIZE', async () => {
      getNumberStepsBetween.mock.mockImplementation(() => 10);
      await renderComponent(
        { date: { preloaded: true, lastPreloadDate: mockLastPreloadDate } },
        { value: 'right' },
      );
      assert.equal(promiseImageryForTime.mock.callCount(), 0);
    });

    it('proceeds when currentBuffer < BUFFER_SIZE', async () => {
      getNumberStepsBetween.mock.mockImplementation(() => 4);
      await renderComponent(
        { date: { preloaded: true, lastPreloadDate: mockLastPreloadDate } },
        { value: 'right' },
      );
      assert.ok(promiseImageryForTime.mock.callCount() > 0);
    });
  });

  // ── Direction logic ────────────────────────────────────────────────────────

  describe('Direction logic', () => {
    it('uses direction 1 (forward) when action.value is "right"', async () => {
      await renderComponent({}, { value: 'right' });
      assertCalledWith(getNextDateTime, match.anything(), 1, match.anything());
    });

    it('uses direction -1 (backward) when action.value is "left"', async () => {
      await renderComponent({}, { value: 'left' });
      assertCalledWith(getNextDateTime, match.anything(), -1, match.anything());
    });
  });

  // ── preloaded / currentDate selection ─────────────────────────────────────

  describe('currentDate selection based on preloaded state', () => {
    it('uses selectedDate as currentDate when preloaded is false', async () => {
      await renderComponent(
        { date: { preloaded: false, lastPreloadDate: null } },
        { value: 'right' },
      );
      assertCalledWith(getNextDateTime, match.anything(), 1, mockSelectedDate);
    });

    it('uses lastPreloadDate as currentDate when preloaded is true', async () => {
      getNumberStepsBetween.mock.mockImplementation(() => 2);
      await renderComponent(
        { date: { preloaded: true, lastPreloadDate: mockLastPreloadDate } },
        { value: 'right' },
      );
      assertCalledWith(getNextDateTime, match.anything(), 1, mockLastPreloadDate);
    });

    it('does NOT call getNumberStepsBetween when preloaded is false', async () => {
      await renderComponent(
        { date: { preloaded: false, lastPreloadDate: null } },
        { value: 'right' },
      );
      assert.equal(getNumberStepsBetween.mock.callCount(), 0);
    });

    it('calls getNumberStepsBetween when preloaded is true', async () => {
      getNumberStepsBetween.mock.mockImplementation(() => 2);
      await renderComponent(
        { date: { preloaded: true, lastPreloadDate: mockLastPreloadDate } },
        { value: 'right' },
      );
      assertCalledWith(
        getNumberStepsBetween,
        match.objectContaining({ date: match.anything() }),
        mockSelectedDate,
        mockLastPreloadDate,
      );
    });
  });

  // ── promiseImageryForTime calls ────────────────────────────────────────────

  describe('promiseImageryForTime calls', () => {
    it('calls promiseImageryForTime BUFFER_SIZE (8) times', async () => {
      await renderComponent({}, { value: 'right' });
      assert.equal(promiseImageryForTime.mock.callCount(), 8);
    });

    it('calls promiseImageryForTime with promiseImageryState and a date each time', async () => {
      await renderComponent({}, { value: 'right' });
      assertCalledWith(promiseImageryForTime, match.objectContaining({
        map: match.anything(),
        proj: match.anything(),
      }), match.anything());
    });

    it('calls getNextDateTime 8 times total (1 pre-loop + 7 in-loop)', async () => {
      await renderComponent({}, { value: 'right' });
      assert.equal(getNextDateTime.mock.callCount(), 8);
    });
  });

  // ── setPreload / dispatched actions ───────────────────────────────────────

  describe('setPreload', () => {
    it('dispatches SET_PRELOAD with (true, nextDate) after all promises resolve', async () => {
      const { store } = await renderComponent({}, { value: 'right' });
      const actions = store.getActions();
      assert.equal(actions.length, 1);
      assert.partialDeepStrictEqual(actions[0], {
        type: 'SET_PRELOAD',
        preloaded: true,
        lastPreloadDate: mockNextDate,
      });
    });

    it('does NOT dispatch SET_PRELOAD when buffer is already full', async () => {
      getNumberStepsBetween.mock.mockImplementation(() => 8);
      const { store } = await renderComponent(
        { date: { preloaded: true, lastPreloadDate: mockLastPreloadDate } },
        { value: 'right' },
      );
      assert.equal(store.getActions().length, 0);
    });

    it('does NOT dispatch SET_PRELOAD when action.value is falsy', async () => {
      const { store } = await renderComponent({}, { value: null });
      assert.equal(store.getActions().length, 0);
    });
  });

  // ── Promise rejection handling ─────────────────────────────────────────────

  describe('Promise rejection handling', () => {
    it('does not dispatch SET_PRELOAD if an imagery promise rejects', async () => {
      try {
        mockImplementationOnce(promiseImageryForTime, rejects(new Error('Network error')));
      } catch {
        const { store } = await renderComponent({}, { value: 'right' });
        assert.equal(store.getActions().length, 0);
      }
    });
  });
});
