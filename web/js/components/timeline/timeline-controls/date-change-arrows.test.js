/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, before, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import {
  assertHasAttribute,
  assertHasClass,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, fireEvent, act } from '@testing-library/react';

mock.module('react-redux', {
  cache: true,
  exports: {
    connect: (mapState, mapDispatch) => {
      capturedMapState = mapState;
      capturedMapDispatch = mapDispatch;
      return (Component) => Component;
    },
  },
});
mock.module('@edsc/earthdata-react-icons/horizon-design-system/hds/ui', {
  cache: true,
  exports: {
    ArrowChevronLeft: ({ className, size }) => (
      <svg data-testid="arrow-left" className={className} data-size={size} />
    ),
    ArrowChevronRight: ({ className, size }) => (
      <svg data-testid="arrow-right" className={className} data-size={size} />
    ),
  },
});
mock.module('../../util/hover-tooltip', {
  cache: true,
  exports: {
    default: function MockHoverTooltip({ labelText, target }) {
      return <div data-testid={`tooltip-${target}`}>{labelText}</div>;
    },
  },
});
mock.module('../../animation-widget/loading-indicator', {
  cache: true,
  exports: {
    default: function MockLoadingIndicator({ title }) {
      return <div data-testid="loading-indicator">{title}</div>;
    },
  },
});
mock.module('../../../modules/date/actions', {
  cache: true,
  exports: {
    setArrowDown: mock.fn((dir) => ({ type: 'SET_ARROW_DOWN', dir })),
    setArrowUp: mock.fn(() => ({ type: 'SET_ARROW_UP' })),
  },
});

// Passthrough connect so we can supply all props directly.
// mapStateToProps and mapDispatchToProps are captured for direct testing.
// DateChangeArrows is loaded via require() in beforeAll (not a static import) so
// the module initializes after these let declarations are in scope — avoiding TDZ.
let capturedMapState;

let capturedMapDispatch;

let DateChangeArrows;

before(() => {
  DateChangeArrows = require('./date-change-arrows').default;
});

const defaultProps = {
  handleSelectNowButton: mock.fn(),
  isMobile: false,
  leftArrowDisabled: false,
  leftArrowDown: mock.fn(),
  nowButtonDisabled: false,
  rightArrowDisabled: false,
  rightArrowDown: mock.fn(),
  arrowDown: null,
  tilesPreloaded: false,
  isKioskModeActive: false,
  isEmbedModeActive: false,
  setArrowDown: mock.fn(),
  setArrowUp: mock.fn(),
};

const renderArrows = (props = {}) => render(
  <DateChangeArrows {...defaultProps} {...props} />,
);

describe('DateChangeArrows', () => {
  beforeEach(() => {
    clearAllMocks();
    useFakeTimers();
  });

  afterEach(() => {
    mock.timers.reset();
  });

  describe('rendering', () => {
    it('renders the arrow-group container', () => {
      const { container } = renderArrows();
      assertHasClass(container.firstChild, 'arrow-group');
    });

    it('renders left arrow button', () => {
      const { getByLabelText } = renderArrows();
      assertInDocument(getByLabelText('Decrement date'));
    });

    it('renders right arrow button', () => {
      const { getByLabelText } = renderArrows();
      assertInDocument(getByLabelText('Increment date'));
    });

    it('renders now button', () => {
      const { getByLabelText } = renderArrows();
      assertInDocument(getByLabelText('Latest available date'));
    });

    it('renders tooltips for each button', () => {
      const { getByTestId } = renderArrows();
      assertInDocument(getByTestId('tooltip-left-arrow-group'));
      assertInDocument(getByTestId('tooltip-right-arrow-group'));
      assertInDocument(getByTestId('tooltip-now-button-group'));
    });

    it('does not render loading indicator when arrowDown is null', () => {
      const { queryByTestId } = renderArrows({ arrowDown: null });
      assertNotInDocument(queryByTestId('loading-indicator'));
    });

    it('does not render loading indicator when arrowDown is set but tilesPreloaded is true', () => {
      const { queryByTestId } = renderArrows({ arrowDown: 'left', tilesPreloaded: true });
      assertNotInDocument(queryByTestId('loading-indicator'));
    });

    it('renders loading indicator when arrowDown is set and tilesPreloaded is false', () => {
      const { getByTestId } = renderArrows({ arrowDown: 'left', tilesPreloaded: false });
      assertInDocument(getByTestId('loading-indicator'));
    });
  });

  describe('disabled classes', () => {
    it('adds button-disabled class to left arrow when leftArrowDisabled', () => {
      const { getByLabelText } = renderArrows({ leftArrowDisabled: true });
      assertHasClass(getByLabelText('Decrement date'), 'button-disabled');
    });

    it('does not add button-disabled to left arrow when not disabled', () => {
      const { getByLabelText } = renderArrows({ leftArrowDisabled: false });
      assertNotHasClass(getByLabelText('Decrement date'), 'button-disabled');
    });

    it('adds button-disabled class to right arrow when rightArrowDisabled', () => {
      const { getByLabelText } = renderArrows({ rightArrowDisabled: true });
      assertHasClass(getByLabelText('Increment date'), 'button-disabled');
    });

    it('does not add button-disabled to right arrow when not disabled', () => {
      const { getByLabelText } = renderArrows({ rightArrowDisabled: false });
      assertNotHasClass(getByLabelText('Increment date'), 'button-disabled');
    });

    it('adds button-disabled to now button when nowButtonDisabled', () => {
      const { getByLabelText } = renderArrows({ nowButtonDisabled: true });
      assertHasClass(getByLabelText('Latest available date'), 'button-disabled');
    });

    it('sets aria-disabled=true on left arrow when leftArrowDisabled', () => {
      const { getByLabelText } = renderArrows({ leftArrowDisabled: true });
      assertHasAttribute(getByLabelText('Decrement date'), 'aria-disabled', 'true');
    });
  });

  describe('kiosk / embed mode visibility', () => {
    it('adds d-none to left arrow in kiosk mode when not embed', () => {
      const { getByLabelText } = renderArrows({
        isKioskModeActive: true,
        isEmbedModeActive: false,
      });
      assertHasClass(getByLabelText('Decrement date'), 'd-none');
    });

    it('does not add d-none to left arrow in kiosk mode when embed is active', () => {
      const { getByLabelText } = renderArrows({ isKioskModeActive: true, isEmbedModeActive: true });
      assertNotHasClass(getByLabelText('Decrement date'), 'd-none');
    });

    it('does not add d-none to left arrow when kiosk mode is off', () => {
      const { getByLabelText } = renderArrows({ isKioskModeActive: false });
      assertNotHasClass(getByLabelText('Decrement date'), 'd-none');
    });

    it('adds d-none to now button in kiosk mode (regardless of embed)', () => {
      const { getByLabelText } = renderArrows({ isKioskModeActive: true, isEmbedModeActive: true });
      assertHasClass(getByLabelText('Latest available date'), 'd-none');
    });

    it('does not add d-none to now button when kiosk mode is off', () => {
      const { getByLabelText } = renderArrows({ isKioskModeActive: false });
      assertNotHasClass(getByLabelText('Latest available date'), 'd-none');
    });
  });

  describe('now button', () => {
    it('calls handleSelectNowButton when now button is clicked', () => {
      const handleSelectNowButton = mock.fn();
      const { getByLabelText } = renderArrows({ handleSelectNowButton });
      fireEvent.click(getByLabelText('Latest available date'));
      assert.equal(handleSelectNowButton.mock.callCount(), 1);
    });
  });

  describe('onArrowDown — immediate callback', () => {
    it('calls leftArrowDown immediately on left mousedown', () => {
      const leftArrowDown = mock.fn();
      const { getByLabelText } = renderArrows({ leftArrowDown });
      fireEvent.mouseDown(getByLabelText('Decrement date'));
      assert.equal(leftArrowDown.mock.callCount(), 1);
    });

    it('calls rightArrowDown immediately on right mousedown', () => {
      const rightArrowDown = mock.fn();
      const { getByLabelText } = renderArrows({ rightArrowDown });
      fireEvent.mouseDown(getByLabelText('Increment date'));
      assert.equal(rightArrowDown.mock.callCount(), 1);
    });
  });

  describe('onArrowDown — hold timer (setArrowDown)', () => {
    it('calls setArrowDown("left") after CLICK_HOLD_DELAY (200ms)', () => {
      const setArrowDown = mock.fn();
      const { getByLabelText } = renderArrows({ setArrowDown });
      fireEvent.mouseDown(getByLabelText('Decrement date'));
      assert.equal(setArrowDown.mock.callCount(), 0);
      act(() => { mock.timers.tick(200); });
      assertCalledWith(setArrowDown, 'left');
    });

    it('calls setArrowDown("right") after CLICK_HOLD_DELAY (200ms)', () => {
      const setArrowDown = mock.fn();
      const { getByLabelText } = renderArrows({ setArrowDown });
      fireEvent.mouseDown(getByLabelText('Increment date'));
      act(() => { mock.timers.tick(200); });
      assertCalledWith(setArrowDown, 'right');
    });
  });

  describe('onArrowUp — quick click (mouseUp before hold timer)', () => {
    it('does not call setArrowDown when mouseup before 200ms', () => {
      const setArrowDown = mock.fn();
      const { getByLabelText } = renderArrows({ setArrowDown });
      fireEvent.mouseDown(getByLabelText('Decrement date'));
      fireEvent.mouseUp(getByLabelText('Decrement date'));
      act(() => { mock.timers.tick(200); });
      assert.equal(setArrowDown.mock.callCount(), 0);
    });

    it('does not call setArrowUp when arrowDown is null on mouseup', () => {
      const setArrowUp = mock.fn();
      const { getByLabelText } = renderArrows({ arrowDown: null, setArrowUp });
      fireEvent.mouseDown(getByLabelText('Decrement date'));
      fireEvent.mouseUp(getByLabelText('Decrement date'));
      assert.equal(setArrowUp.mock.callCount(), 0);
    });
  });

  describe('onArrowUp — after hold (arrowDown set)', () => {
    it('calls setArrowUp on mouseup when arrowDown is set', () => {
      const setArrowUp = mock.fn();
      const { getByLabelText } = renderArrows({ arrowDown: 'left', setArrowUp });
      fireEvent.mouseUp(getByLabelText('Decrement date'));
      assert.equal(setArrowUp.mock.callCount(), 1);
    });

    it('calls setArrowUp on mouseLeave when arrowDown is set', () => {
      const setArrowUp = mock.fn();
      const { getByLabelText } = renderArrows({ arrowDown: 'right', setArrowUp });
      fireEvent.mouseLeave(getByLabelText('Increment date'));
      assert.equal(setArrowUp.mock.callCount(), 1);
    });
  });

  describe('interval — tilesPreloaded + arrowDown effect', () => {
    it('repeatedly calls leftArrowDown every 600ms when tilesPreloaded and arrowDown=left', () => {
      const leftArrowDown = mock.fn();
      renderArrows({ arrowDown: 'left', tilesPreloaded: true, leftArrowDown });
      act(() => { mock.timers.tick(600); });
      assert.equal(leftArrowDown.mock.callCount(), 1);
      act(() => { mock.timers.tick(600); });
      assert.equal(leftArrowDown.mock.callCount(), 2);
    });

    it('repeatedly calls rightArrowDown every 600ms when tilesPreloaded and arrowDown=right', () => {
      const rightArrowDown = mock.fn();
      renderArrows({ arrowDown: 'right', tilesPreloaded: true, rightArrowDown });
      act(() => { mock.timers.tick(600); });
      assert.equal(rightArrowDown.mock.callCount(), 1);
    });

    it('does not start interval when tilesPreloaded is false', () => {
      const leftArrowDown = mock.fn();
      renderArrows({ arrowDown: 'left', tilesPreloaded: false, leftArrowDown });
      act(() => { mock.timers.tick(1200); });
      // leftArrowDown is only called by the initial mousedown, not by interval
      assert.equal(leftArrowDown.mock.callCount(), 0);
    });

    it('does not start interval when arrowDown is null', () => {
      const leftArrowDown = mock.fn();
      renderArrows({ arrowDown: null, tilesPreloaded: true, leftArrowDown });
      act(() => { mock.timers.tick(1200); });
      assert.equal(leftArrowDown.mock.callCount(), 0);
    });

    it('clears intervals on unmount', () => {
      const leftArrowDown = mock.fn();
      const { unmount } = renderArrows({ arrowDown: 'left', tilesPreloaded: true, leftArrowDown });
      unmount();
      act(() => { mock.timers.tick(1200); });
      // After unmount no further calls beyond what happened before unmount
      assert.equal(leftArrowDown.mock.callCount(), 0);
    });
  });

  describe('mapStateToProps', () => {
    it('maps tilesPreloaded from date.preloaded', () => {
      const state = {
        date: {
          preloaded: true, arrowDown: null,
        },
        embed: { isEmbedModeActive: false },
        ui: { isKioskModeActive: false },
      };
      assert.equal(capturedMapState(state).tilesPreloaded, true);
    });

    it('maps arrowDown from date.arrowDown', () => {
      const state = { date: { preloaded: false, arrowDown: 'left' }, embed: { isEmbedModeActive: false }, ui: { isKioskModeActive: false } };
      assert.equal(capturedMapState(state).arrowDown, 'left');
    });

    it('maps isKioskModeActive from ui.isKioskModeActive', () => {
      const state = {
        date: { preloaded: false, arrowDown: null },
        embed: { isEmbedModeActive: false },
        ui: { isKioskModeActive: true },
      };
      assert.equal(capturedMapState(state).isKioskModeActive, true);
    });

    it('maps isEmbedModeActive from embed.isEmbedModeActive', () => {
      const state = {
        date: { preloaded: false, arrowDown: null },
        embed: { isEmbedModeActive: true },
        ui: { isKioskModeActive: false },
      };
      assert.equal(capturedMapState(state).isEmbedModeActive, true);
    });
  });

  describe('mapDispatchToProps', () => {
    it('setArrowDown dispatches setArrowDownAction with direction', () => {
      const dispatch = mock.fn();
      const { setArrowDown } = capturedMapDispatch(dispatch);
      setArrowDown('right');
      assertCalledWith(dispatch, match.objectContaining({ type: 'SET_ARROW_DOWN' }));
    });

    it('setArrowUp dispatches setArrowUpAction', () => {
      const dispatch = mock.fn();
      const { setArrowUp } = capturedMapDispatch(dispatch);
      setArrowUp();
      assertCalledWith(dispatch, match.objectContaining({ type: 'SET_ARROW_UP' }));
    });
  });
});
