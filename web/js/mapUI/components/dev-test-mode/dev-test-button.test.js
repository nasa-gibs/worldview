/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, match } from '#test/assert';
import { assertHasAttribute, assertHasClass, assertHasStyle, assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Button: ({
      children, onClick, color, style,
    }) => (
      <button
        type="button"
        onClick={onClick}
        data-color={color}
        style={style}
        data-testid="dev-test-button"
      >
        {children}
      </button>
    ),
  },
});
mock.module('./dev-test-modal', { cache: true, exports: { default: 'DevTestModal' } });
mock.module('../../../modules/modal/actions', {
  cache: true,
  exports: {
    toggleCustomContent: mock.fn((key, options) => ({
      type: 'TOGGLE_CUSTOM_CONTENT',
      key,
      options,
    })),
  },
});

const { default: DevTestButton } = require('./dev-test-button');
const DevTestModal = require('./dev-test-modal');
const { toggleCustomContent } = require('../../../modules/modal/actions');

const mockStore = configureMockStore();

function renderComponent() {
  const store = mockStore({});
  const utils = render(
    <Provider store={store}>
      <DevTestButton />
    </Provider>,
  );
  return { ...utils, store };
}

describe('DevTestButton', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders without crashing', () => {
      assert.doesNotThrow(() => renderComponent());
    });

    it('renders the "Open Test Menu" button', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('dev-test-button'));
    });

    it('renders the button with the correct label', () => {
      renderComponent();
      assertInDocument(screen.getByText('Open Test Menu'));
    });

    it('renders the button with color "primary"', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('dev-test-button'), 'data-color', 'primary');
    });

    it('renders the button with zIndex 999', () => {
      renderComponent();
      assertHasStyle(screen.getByTestId('dev-test-button'), { zIndex: '999' });
    });

    it('renders the outer wrapper with the correct id', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('#dev-block'));
    });

    it('renders the outer wrapper with correct classes', () => {
      const { container } = renderComponent();
      assertHasClass(container.querySelector('#dev-block'), 'd-flex', 'justify-content-center');
    });
  });

  describe('openTestMenu', () => {
    it('dispatches toggleCustomContent when the button is clicked', () => {
      const { store } = renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'TOGGLE_CUSTOM_CONTENT' }));
    });

    it('calls toggleCustomContent with the key "DEV_TEST_MENU"', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assertCalledWith(toggleCustomContent, 'DEV_TEST_MENU', match.anything());
    });

    it('calls toggleCustomContent with headerText "Dev Test Menu"', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assertCalledWith(toggleCustomContent, match.anything(), match.objectContaining({ headerText: 'Dev Test Menu' }));
    });

    it('calls toggleCustomContent with backdrop: false', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assertCalledWith(
        toggleCustomContent,
        match.anything(),
        match.objectContaining({ backdrop: false }),
      );
    });

    it('calls toggleCustomContent with the DevTestModal as bodyComponent', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assertCalledWith(
        toggleCustomContent,
        match.anything(),
        match.objectContaining({ bodyComponent: DevTestModal }),
      );
    });

    it('calls toggleCustomContent with the correct wrapClassName', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assertCalledWith(toggleCustomContent, match.anything(), match.objectContaining({ wrapClassName: 'clickable-behind-modal' }));
    });

    it('calls toggleCustomContent with the correct modalClassName', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assertCalledWith(toggleCustomContent, match.anything(), match.objectContaining({ modalClassName: 'sidebar-modal layer-settings-modal' }));
    });

    it('calls toggleCustomContent with timeout 150', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assertCalledWith(
        toggleCustomContent,
        match.anything(),
        match.objectContaining({ timeout: 150 }),
      );
    });

    it('calls toggleCustomContent with size "lg"', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assertCalledWith(toggleCustomContent, match.anything(), match.objectContaining({ size: 'lg' }));
    });

    it('calls toggleCustomContent with an empty bodyComponentProps object', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assertCalledWith(
        toggleCustomContent,
        match.anything(),
        match.objectContaining({ bodyComponentProps: {} }),
      );
    });

    it('dispatches exactly one action when clicked', () => {
      const { store } = renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assert.equal(store.getActions().length, 1);
    });

    it('dispatches toggleCustomContent once per click', () => {
      const { store } = renderComponent();
      fireEvent.click(screen.getByTestId('dev-test-button'));
      fireEvent.click(screen.getByTestId('dev-test-button'));
      assert.equal(store.getActions().length, 2);
    });

    it('does not dispatch before the button is clicked', () => {
      const { store } = renderComponent();
      assert.equal(store.getActions().length, 0);
    });
  });
});
