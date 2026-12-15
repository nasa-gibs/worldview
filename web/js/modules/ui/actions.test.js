import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import configureStore from 'redux-mock-store';
import {thunk} from 'redux-thunk';

mock.module('googleTagManager', {
  cache: true,
  exports: {
    pushEvent: mock.fn(),
  },
});

const {
  default: toggleDistractionFreeMode,
  toggleKioskMode,
  toggleStaticMap,
  toggleReadyForKioskAnimation,
  toggleCheckedAnimationAvailability,
  setEICMeasurementComplete,
  setEICMeasurementAborted,
  setTravelMode,
  setEICLegacy,
} = require('./actions');
const {
  TOGGLE_DISTRACTION_FREE_MODE,
  TOGGLE_KIOSK_MODE,
  DISPLAY_STATIC_MAP,
  READY_FOR_KIOSK_ANIMATION,
  CHECK_ANIMATION_AVAILABILITY,
  SET_EIC_MEASUREMENT_COMPLETE,
  SET_EIC_MEASUREMENT_ABORTED,
  SET_TRAVELING_HYPERWALL,
  SET_EIC_LEGACY,
} = require('./constants');
const { CLOSE: CLOSE_MODAL } = require('../modal/constants');
const googleTagManager = require('googleTagManager');

const middleware = [thunk];

const mockStore = configureStore(middleware);

describe('toggleDistractionFreeMode', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  it('dispatches TOGGLE_DISTRACTION_FREE_MODE with true when distraction free mode is inactive and modal is closed', () => {
    const store = mockStore({
      ui: { isDistractionFreeModeActive: false },
      modal: { isOpen: false },
    });

    store.dispatch(toggleDistractionFreeMode());

    const actions = store.getActions();
    assert.equal(actions.length, 1);
    assert.deepEqual(actions[0], {
      type: TOGGLE_DISTRACTION_FREE_MODE,
      isDistractionFreeModeActive: true,
    });
  });

  it('calls googleTagManager.pushEvent when distraction free mode is inactive', () => {
    const store = mockStore({
      ui: { isDistractionFreeModeActive: false },
      modal: { isOpen: false },
    });

    store.dispatch(toggleDistractionFreeMode());

    assertCalledWith(googleTagManager.pushEvent, {
      event: 'init_distraction_free_mode',
    });
  });

  it('does not call googleTagManager.pushEvent when distraction free mode is already active', () => {
    const store = mockStore({
      ui: { isDistractionFreeModeActive: true },
      modal: { isOpen: false },
    });

    store.dispatch(toggleDistractionFreeMode());

    assert.equal(googleTagManager.pushEvent.mock.callCount(), 0);
  });

  it('dispatches TOGGLE_DISTRACTION_FREE_MODE with false when distraction free mode is active', () => {
    const store = mockStore({
      ui: { isDistractionFreeModeActive: true },
      modal: { isOpen: false },
    });

    store.dispatch(toggleDistractionFreeMode());

    const actions = store.getActions();
    assert.equal(actions.length, 1);
    assert.deepEqual(actions[0], {
      type: TOGGLE_DISTRACTION_FREE_MODE,
      isDistractionFreeModeActive: false,
    });
  });

  it('dispatches CLOSE_MODAL when distraction free mode is inactive and modal is open', () => {
    const store = mockStore({
      ui: { isDistractionFreeModeActive: false },
      modal: { isOpen: true },
    });

    store.dispatch(toggleDistractionFreeMode());

    const actions = store.getActions();
    assert.equal(actions.length, 2);
    assert.deepEqual(actions[0], {
      type: TOGGLE_DISTRACTION_FREE_MODE,
      isDistractionFreeModeActive: true,
    });
    assert.deepEqual(actions[1], { type: CLOSE_MODAL });
  });

  it('does not dispatch CLOSE_MODAL when distraction free mode is active and modal is open', () => {
    const store = mockStore({
      ui: { isDistractionFreeModeActive: true },
      modal: { isOpen: true },
    });

    store.dispatch(toggleDistractionFreeMode());

    const actions = store.getActions();
    assert.equal(actions.length, 1);
    assert.equal(actions[0].type, TOGGLE_DISTRACTION_FREE_MODE);
  });

  it('does not dispatch CLOSE_MODAL when distraction free mode is inactive and modal is closed', () => {
    const store = mockStore({
      ui: { isDistractionFreeModeActive: false },
      modal: { isOpen: false },
    });

    store.dispatch(toggleDistractionFreeMode());

    const actions = store.getActions();
    assert.equal(actions.length, 1);
    assert.equal(actions[0].type, TOGGLE_DISTRACTION_FREE_MODE);
  });
});

describe('toggleKioskMode', () => {
  it('returns the correct action when isActive is true', () => {
    assert.deepEqual(toggleKioskMode(true), {
      type: TOGGLE_KIOSK_MODE,
      isActive: true,
    });
  });

  it('returns the correct action when isActive is false', () => {
    assert.deepEqual(toggleKioskMode(false), {
      type: TOGGLE_KIOSK_MODE,
      isActive: false,
    });
  });
});

describe('toggleStaticMap', () => {
  it('returns the correct action when isActive is true', () => {
    assert.deepEqual(toggleStaticMap(true), {
      type: DISPLAY_STATIC_MAP,
      isActive: true,
    });
  });

  it('returns the correct action when isActive is false', () => {
    assert.deepEqual(toggleStaticMap(false), {
      type: DISPLAY_STATIC_MAP,
      isActive: false,
    });
  });
});

describe('toggleReadyForKioskAnimation', () => {
  it('returns the correct action when toggleAnimation is true', () => {
    assert.deepEqual(toggleReadyForKioskAnimation(true), {
      type: READY_FOR_KIOSK_ANIMATION,
      toggleAnimation: true,
    });
  });

  it('returns the correct action when toggleAnimation is false', () => {
    assert.deepEqual(toggleReadyForKioskAnimation(false), {
      type: READY_FOR_KIOSK_ANIMATION,
      toggleAnimation: false,
    });
  });
});

describe('toggleCheckedAnimationAvailability', () => {
  it('returns the correct action when toggleCheck is true', () => {
    assert.deepEqual(toggleCheckedAnimationAvailability(true), {
      type: CHECK_ANIMATION_AVAILABILITY,
      toggleCheck: true,
    });
  });

  it('returns the correct action when toggleCheck is false', () => {
    assert.deepEqual(toggleCheckedAnimationAvailability(false), {
      type: CHECK_ANIMATION_AVAILABILITY,
      toggleCheck: false,
    });
  });
});

describe('setEICMeasurementComplete', () => {
  it('returns the correct action', () => {
    assert.deepEqual(setEICMeasurementComplete(), {
      type: SET_EIC_MEASUREMENT_COMPLETE,
    });
  });
});

describe('setEICMeasurementAborted', () => {
  it('returns the correct action', () => {
    assert.deepEqual(setEICMeasurementAborted(), {
      type: SET_EIC_MEASUREMENT_ABORTED,
    });
  });
});

describe('setTravelMode', () => {
  it('returns the correct action with a travelMode value', () => {
    assert.deepEqual(setTravelMode('hyperwall'), {
      type: SET_TRAVELING_HYPERWALL,
      travelMode: 'hyperwall',
    });
  });

  it('returns the correct action with a falsy travelMode value', () => {
    assert.deepEqual(setTravelMode(false), {
      type: SET_TRAVELING_HYPERWALL,
      travelMode: false,
    });
  });
});

describe('setEICLegacy', () => {
  it('returns the correct action when isLegacy is true', () => {
    assert.deepEqual(setEICLegacy(true), {
      type: SET_EIC_LEGACY,
      isLegacy: true,
    });
  });

  it('returns the correct action when isLegacy is false', () => {
    assert.deepEqual(setEICLegacy(false), {
      type: SET_EIC_LEGACY,
      isLegacy: false,
    });
  });
});
