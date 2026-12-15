// import { KEY_PRESS_ACTION as ANIMATION_KEY_PRESS_ACTION } from '../animation/constants';
import { describe, it, mock } from 'node:test';
import { assertCalledWith } from '#test/assert';

mock.module('../date/actions', {
  cache: true,
  exports: {
    triggerTodayButton: mock.fn(() => ({ type: 'TRIGGER_TODAY_BUTTON' })),
  },
});

const { TOUR_KEY_PRESS_CLOSE } = require('../tour/constants');
const { TOGGLE_DISTRACTION_FREE_MODE } = require('../ui/constants');
const { triggerTodayButton } = require('../date/actions');
const { CLOSE: CLOSE_MODAL } = require('../modal/constants');
const { default: keyPress } = require('./actions');

describe('keyPress action', () => {
  it('dispatches the correct action for ESC key when tour is active', () => {
    const dispatch = mock.fn();
    const getState = () => ({
      modal: { id: 'TEST_MODAL', isOpen: true },
      animation: { isActive: false },
      tour: { active: true },
      ui: { isDistractionFreeModeActive: false },
    });

    keyPress(27, false, false, false)(dispatch, getState);

    assertCalledWith(dispatch, { type: TOUR_KEY_PRESS_CLOSE });
  });

  it('dispatches the correct action for SHIFT + D when not in input and distraction free mode is toggled', () => {
    const dispatch = mock.fn();
    const getState = () => ({
      modal: { id: 'TEST_MODAL', isOpen: true },
      animation: { isActive: false },
      tour: { active: false },
      ui: { isDistractionFreeModeActive: false },
    });

    keyPress(68, true, false, false)(dispatch, getState);

    assertCalledWith(dispatch, { type: TOGGLE_DISTRACTION_FREE_MODE });
    assertCalledWith(dispatch, { type: CLOSE_MODAL });
  });

  it('dispatches the correct action for SHIFT + T when not in input', () => {
    const dispatch = mock.fn();
    const getState = () => ({
      modal: { id: 'TEST_MODAL', isOpen: true },
      animation: { isActive: false },
      tour: { active: false },
      ui: { isDistractionFreeModeActive: false },
    });

    keyPress(84, true, false, false)(dispatch, getState);

    assertCalledWith(dispatch, triggerTodayButton());
  });

  it('dispatches the correct action for ESC key when in distraction free mode', () => {
    const dispatch = mock.fn();
    const getState = () => ({
      modal: { id: 'TEST_MODAL', isOpen: true },
      animation: { isActive: false },
      tour: { active: false },
      ui: { isDistractionFreeModeActive: true },
    });

    keyPress(27, false, false, false)(dispatch, getState);

    assertCalledWith(dispatch, { type: TOGGLE_DISTRACTION_FREE_MODE });
  });

  it('dispatches the correct action for ESC key when not in distraction free mode', () => {
    const dispatch = mock.fn();
    const getState = () => ({
      modal: { id: 'TEST_MODAL', isOpen: true },
      animation: { isActive: false },
      tour: { active: false },
      ui: { isDistractionFreeModeActive: false },
    });

    keyPress(27, false, false, false)(dispatch, getState);

    assertCalledWith(dispatch, { type: CLOSE_MODAL });
  });
});
