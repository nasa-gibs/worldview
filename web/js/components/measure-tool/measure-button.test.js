/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertMatches, match } from '#test/assert';
import {
  assertDisabled,
  assertHasAttribute,
  assertHasTextContent,
  assertInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('googleTagManager', { cache: true, exports: { pushEvent: mock.fn() } });
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, size }) => <svg data-testid={`icon-${icon}`} data-size={size} />,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Button: ({ children, disabled, onMouseDown, onTouchEnd, style, ...rest }) => (
      <button
        type="button"
        disabled={disabled}
        onMouseDown={onMouseDown}
        onTouchEnd={onTouchEnd}
        style={style}
        aria-label={rest['aria-label']}
      >
        {children}
      </button>
    ),
    UncontrolledTooltip: ({ children }) => <div>{children}</div>,
  },
});
mock.module('../util/alert', {
  cache: true,
  exports: {
    default: function MockAlert({ id, message, onDismiss }) {
      return (
        <div data-testid={id}>
          <span data-testid="alert-message">{message}</span>
          <button type="button" data-testid="dismiss-btn" onClick={onDismiss}>dismiss</button>
        </div>
      );
    },
  },
});
mock.module('../../modules/modal/actions', {
  cache: true,
  exports: {
    openCustomContent: mock.fn((id, props) => ({ type: 'OPEN_CUSTOM_CONTENT', id, props })),
  },
});

const { default: MeasureButton } = require('./measure-button');
const googleTagManager = require('googleTagManager');

const mockStore = configureStore([]);

const defaultState = {
  measure: { isActive: false },
  ui: { isDistractionFreeModeActive: false },
  screenSize: { isMobileDevice: false },
};

function renderButton(stateOverrides = {}) {
  const store = mockStore({ ...defaultState, ...stateOverrides });
  const utils = render(
    <Provider store={store}>
      <MeasureButton />
    </Provider>,
  );
  return { ...utils, store };
}

describe('MeasureButton', () => {
  beforeEach(() => clearAllMocks());

  describe('rendering', () => {
    it('renders the measure button', () => {
      renderButton();
      assertInDocument(screen.getByRole('button', { name: 'Measure distances & areas' }));
    });

    it('does not render alert when measure tool is not active', () => {
      renderButton();
      assert.equal(screen.queryByTestId('measurement-alert'), null);
    });

    it('hides the button in distraction-free mode', () => {
      renderButton({ ui: { isDistractionFreeModeActive: true } });
      assert.equal(screen.queryByRole('button', { name: 'Measure distances & areas' }), null);
    });

    it('disables the button when measure tool is already active', () => {
      renderButton({ measure: { isActive: true } });
      assertDisabled(screen.getByRole('button', { name: 'Measure distances & areas' }));
    });

    it('renders a 1x icon on desktop', () => {
      renderButton({ screenSize: { isMobileDevice: false } });
      assertHasAttribute(screen.getByTestId('icon-ruler'), 'data-size', '1x');
    });

    it('renders a 2x icon on mobile', () => {
      renderButton({ screenSize: { isMobileDevice: true } });
      assertHasAttribute(screen.getByTestId('icon-ruler'), 'data-size', '2x');
    });
  });

  describe('mouse interaction', () => {
    it('dispatches openCustomContent on mouse down', () => {
      const { store } = renderButton();
      fireEvent.mouseDown(screen.getByRole('button', { name: 'Measure distances & areas' }));
      const actions = store.getActions();
      assert.equal(actions.length, 1);
      assertMatches(actions[0], match.objectContaining({ type: 'OPEN_CUSTOM_CONTENT', id: 'MEASURE_MENU' }));
    });

    it('fires GTM event on mouse down', () => {
      renderButton();
      fireEvent.mouseDown(screen.getByRole('button', { name: 'Measure distances & areas' }));
      assertCalledWith(googleTagManager.pushEvent, { event: 'measure_tool_activated' });
    });

    it('shows desktop help message after mouse down when tool becomes active', () => {
      const store = mockStore({ ...defaultState, measure: { isActive: true } });
      render(<Provider store={store}><MeasureButton /></Provider>);
      fireEvent.mouseDown(screen.getByRole('button', { name: 'Measure distances & areas' }));
      assertHasTextContent(screen.getByTestId('alert-message'), 'Click: Add a point. Right-click: Cancel. Double-click to complete.');
    });

    it('dismisses the alert when dismiss is clicked', () => {
      const store = mockStore({ ...defaultState, measure: { isActive: true } });
      render(<Provider store={store}><MeasureButton /></Provider>);
      fireEvent.mouseDown(screen.getByRole('button', { name: 'Measure distances & areas' }));
      assertInDocument(screen.getByTestId('measurement-alert'));
      fireEvent.click(screen.getByTestId('dismiss-btn'));
      assert.equal(screen.queryByTestId('measurement-alert'), null);
    });
  });

  describe('touch interaction', () => {
    it('dispatches openCustomContent on touch end', () => {
      const { store } = renderButton();
      fireEvent.touchEnd(screen.getByRole('button', { name: 'Measure distances & areas' }));
      const actions = store.getActions();
      assertMatches(actions[0], match.objectContaining({ type: 'OPEN_CUSTOM_CONTENT', id: 'MEASURE_MENU' }));
    });

    it('shows mobile help message after touch end when tool becomes active', () => {
      const store = mockStore({ ...defaultState, measure: { isActive: true } });
      render(<Provider store={store}><MeasureButton /></Provider>);
      fireEvent.touchEnd(screen.getByRole('button', { name: 'Measure distances & areas' }));
      assertHasTextContent(screen.getByTestId('alert-message'), 'Tap to add a point. Double-tap to complete.');
    });

    it('sets touchDevice prop to true in MEASURE_MENU_PROPS on touch end', () => {
      const { store } = renderButton();
      fireEvent.touchEnd(screen.getByRole('button', { name: 'Measure distances & areas' }));
      const actions = store.getActions();
      assert.equal(actions[0].props.touchDevice, true);
    });

    it('sets touchDevice prop to false on mouse down', () => {
      const { store } = renderButton();
      fireEvent.mouseDown(screen.getByRole('button', { name: 'Measure distances & areas' }));
      const actions = store.getActions();
      assert.equal(actions[0].props.touchDevice, false);
    });
  });
});
