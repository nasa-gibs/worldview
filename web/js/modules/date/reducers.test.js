import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dateReducer,
  dateReducerState,
  getInitialState,
} from './reducers';
import {
  CHANGE_TIME_SCALE,
  CHANGE_CUSTOM_INTERVAL,
  CHANGE_AUTO_INTERVAL,
  CHANGE_INTERVAL,
  SELECT_DATE,
  UPDATE_APP_NOW,
  TOGGLE_CUSTOM_MODAL,
  INIT_SECOND_DATE,
  ARROW_DOWN,
  ARROW_UP,
  SET_PRELOAD,
  CLEAR_PRELOAD,
  customModalType,
} from './constants';
import util from '../../util/util';

const mockDate = util.now();
const selectedZoom = 2;

describe('dateReducer', () => {
  test('should return the initial state [date-reducer-initial-state]', () => {
    assert.deepEqual(dateReducer(undefined, {}), dateReducerState);
  });

  test(
    `${CHANGE_TIME_SCALE} action type and ${selectedZoom} as selectedZoom should return new state [date-reducer-time-scale]`,
    () => {
      assert.deepEqual(
        dateReducer(dateReducerState, { type: CHANGE_TIME_SCALE, value: selectedZoom }),
        { ...dateReducerState, selectedZoom },
      );
    },
  );

  test(
    `${CHANGE_CUSTOM_INTERVAL} action type and 4 as customInterval and 10 as customDelta should return new state [date-reducer-custom-interval]`,
    () => {
      const action = { type: CHANGE_CUSTOM_INTERVAL, interval: 4, delta: 10 };
      assert.deepEqual(dateReducer(dateReducerState, action), {
        ...dateReducerState,
        customInterval: 4,
        customDelta: 10,
        customSelected: true,
      });
    },
  );

  test(
    'CHANGE_CUSTOM_INTERVAL with null interval and null delta sets customSelected to false [date-reducer-custom-interval-false]',
    () => {
      const result = dateReducer(dateReducerState, {
        type: CHANGE_CUSTOM_INTERVAL,
        interval: null,
        delta: null,
      });
      assert.equal(result.customSelected, false);
      assert.equal(result.autoSelected, false);
    },
  );

  test(
    `${CHANGE_AUTO_INTERVAL} action type and true as autoSelected should return new state [date-reducer-auto-interval]`,
    () => {
      assert.deepEqual(dateReducer(dateReducerState, {
        type: CHANGE_AUTO_INTERVAL,
        interval: 3,
        delta: 1,
        autoSelected: true,
      }), { ...dateReducerState, autoSelected: true });
    },
  );

  test(
    'CHANGE_AUTO_INTERVAL sets customSelected to false [date-reducer-auto-interval-clears-custom]',
    () => {
      const stateWithCustom = { ...dateReducerState, customSelected: true };
      const result = dateReducer(stateWithCustom, {
        type: CHANGE_AUTO_INTERVAL,
        autoSelected: true,
      });
      assert.equal(result.customSelected, false);
      assert.equal(result.autoSelected, true);
    },
  );

  test(
    `${CHANGE_INTERVAL} action type and 1 as delta and 2 as interval should return new state [date-reducer-interval]`,
    () => {
      assert.deepEqual(dateReducer(dateReducerState, {
        type: CHANGE_INTERVAL,
        interval: 2,
        delta: 1,
        customSelected: false,
        autoSelected: false,
      }), {
        ...dateReducerState,
        interval: 2,
        delta: 1,
        customSelected: false,
        autoSelected: false,
      });
    },
  );

  test(
    `${SELECT_DATE} action type and ${mockDate} as value and selected as activeString should return new state [date-reducer-selected]`,
    () => {
      assert.deepEqual(dateReducer(dateReducerState, {
        type: SELECT_DATE,
        value: mockDate,
        activeString: 'selected',
      }), { ...dateReducerState, selected: mockDate });
    },
  );

  test(
    `${SELECT_DATE} action type and ${mockDate} as value and selectedB as activeString should return new state [date-reducer-selectedB]`,
    () => {
      assert.deepEqual(dateReducer(dateReducerState, {
        type: SELECT_DATE,
        value: mockDate,
        activeString: 'selectedB',
      }), { ...dateReducerState, selectedB: mockDate });
    },
  );

  test(
    'SELECT_DATE stores lastArrowDirection from action [date-reducer-selected-arrow-direction]',
    () => {
      const result = dateReducer(dateReducerState, {
        type: SELECT_DATE,
        value: mockDate,
        activeString: 'selected',
        lastArrowDirection: 'right',
      });
      assert.equal(result.lastArrowDirection, 'right');
    },
  );

  test(
    `${UPDATE_APP_NOW} action type and ${mockDate} as value should return new state [date-reducer-update-app-now]`,
    () => {
      assert.deepEqual(
        dateReducer(dateReducerState, { type: UPDATE_APP_NOW, value: mockDate }),
        { ...dateReducerState, appNow: mockDate },
      );
    },
  );

  test(
    'INIT_SECOND_DATE sets selectedB to 7 days before selected [date-reducer-init-second-date]',
    () => {
      const selected = new Date('2022-01-08');
      const stateWithSelected = { ...dateReducerState, selected };
      const result = dateReducer(stateWithSelected, { type: INIT_SECOND_DATE });
      const expected = util.dateAdd(selected, 'day', -7);
      assert.deepEqual(result.selectedB, expected);
    },
  );

  test(
    'ARROW_DOWN sets arrowDown and lastArrowDirection to the given value [date-reducer-arrow-down]',
    () => {
      const result = dateReducer(dateReducerState, { type: ARROW_DOWN, value: 'right' });
      assert.equal(result.arrowDown, 'right');
      assert.equal(result.lastArrowDirection, 'right');
    },
  );

  test(
    'ARROW_UP clears arrowDown to empty string [date-reducer-arrow-up]',
    () => {
      const stateWithArrow = { ...dateReducerState, arrowDown: 'left' };
      const result = dateReducer(stateWithArrow, { type: ARROW_UP });
      assert.equal(result.arrowDown, '');
    },
  );

  test(
    'SET_PRELOAD sets preloaded and lastPreloadDate [date-reducer-set-preload]',
    () => {
      const lastPreloadDate = new Date('2022-06-01');
      const result = dateReducer(dateReducerState, {
        type: SET_PRELOAD,
        preloaded: true,
        lastPreloadDate,
      });
      assert.equal(result.preloaded, true);
      assert.deepEqual(result.lastPreloadDate, lastPreloadDate);
    },
  );

  test(
    'CLEAR_PRELOAD sets preloaded and lastPreloadDate to null [date-reducer-clear-preload]',
    () => {
      const loadedState = { ...dateReducerState, preloaded: true, lastPreloadDate: new Date() };
      const result = dateReducer(loadedState, { type: CLEAR_PRELOAD });
      assert.equal(result.preloaded, null);
      assert.equal(result.lastPreloadDate, null);
    },
  );

  test(
    'TOGGLE_CUSTOM_MODAL with TIMELINE toggleBy sets timelineCustomModalOpen and closes animation [date-reducer-toggle-modal-timeline]',
    () => {
      const result = dateReducer(dateReducerState, {
        type: TOGGLE_CUSTOM_MODAL,
        value: true,
        toggleBy: customModalType.TIMELINE,
      });
      assert.equal(result.timelineCustomModalOpen, true);
      assert.equal(result.animationCustomModalOpen, false);
    },
  );

  test(
    'TOGGLE_CUSTOM_MODAL with ANIMATION toggleBy sets animationCustomModalOpen and closes timeline [date-reducer-toggle-modal-animation]',
    () => {
      const result = dateReducer(dateReducerState, {
        type: TOGGLE_CUSTOM_MODAL,
        value: true,
        toggleBy: customModalType.ANIMATION,
      });
      assert.equal(result.animationCustomModalOpen, true);
      assert.equal(result.timelineCustomModalOpen, false);
    },
  );

  test(
    'TOGGLE_CUSTOM_MODAL with unknown toggleBy sets both modals with action value [date-reducer-toggle-modal-other]',
    () => {
      const result = dateReducer(dateReducerState, {
        type: TOGGLE_CUSTOM_MODAL,
        value: true,
        toggleBy: 'other',
      });
      assert.equal(result.timelineCustomModalOpen, true);
      assert.equal(result.animationCustomModalOpen, true);
    },
  );

  test(
    'default case returns unchanged state [date-reducer-default]',
    () => {
      const result = dateReducer(dateReducerState, { type: 'UNKNOWN_ACTION' });
      assert.deepEqual(result, dateReducerState);
    },
  );
});

describe('getInitialState', () => {
  test('returns state with selected, selectedB, and appNow from config [date-reducer-get-initial-state]', () => {
    const initialDate = new Date('2022-01-01');
    const pageLoadTime = new Date('2022-01-01T12:00:00Z');
    const config = { initialDate, pageLoadTime };
    const result = getInitialState(config);
    assert.deepEqual(result.selected, initialDate);
    assert.deepEqual(result.selectedB, util.dateAdd(initialDate, 'day', -7));
    assert.deepEqual(result.appNow, pageLoadTime);
  });

  test('getInitialState spreads all dateReducerState properties [date-reducer-get-initial-state-spread]', () => {
    const initialDate = new Date('2022-03-15');
    const pageLoadTime = new Date('2022-03-15T08:00:00Z');
    const config = { initialDate, pageLoadTime };
    const result = getInitialState(config);
    assert.equal(result.selectedZoom, dateReducerState.selectedZoom);
    assert.equal(result.interval, dateReducerState.interval);
    assert.equal(result.delta, dateReducerState.delta);
    assert.equal(result.customSelected, dateReducerState.customSelected);
    assert.equal(result.autoSelected, dateReducerState.autoSelected);
  });
});
