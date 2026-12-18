/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertHasClass, assertHasStyle, assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
// ← adds toBeInTheDocument, toHaveClass, toHaveStyle, toHaveAttribute, etc.
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

// ─── Mock Dependencies ────────────────────────────────────────────────────────

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ id, className }) => (
      <span id={id} className={className} data-testid="font-awesome-icon" />
    ),
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Button: ({ children, onClick, style }) => (
      <button
        type="button"
        onClick={onClick}
        style={style}
        data-testid="console-test-button"
      >
        {children}
      </button>
    ),
    UncontrolledTooltip: ({ children, id, target, placement }) => (
      <div
        data-testid="uncontrolled-tooltip"
        data-id={id}
        data-target={target}
        data-placement={placement}
      >
        {children}
      </div>
    ),
  },
});

const { default: ConsoleTest } = require('./dev-console-test');

// ─── Shared Fixtures ──────────────────────────────────────────────────────────

const mockStore = configureMockStore();

const mockSelectedMap = { id: 'mock-selected-map' };

function buildStore(selectedOverride = mockSelectedMap) {
  return mockStore({
    map: {
      ui: {
        selected: selectedOverride,
      },
    },
  });
}

function renderComponent(storeOverride) {
  const store = storeOverride ?? buildStore();
  const utils = render(
    <Provider store={store}>
      <ConsoleTest />
    </Provider>,
  );
  return { ...utils, store };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ConsoleTest', () => {
  beforeEach(() => {
    clearAllMocks();
    mock.method(console, 'log', () => {});
  });

  afterEach(() => {
    console.log.mock.restore();
  });

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders without crashing', () => {
      assert.doesNotThrow(() => renderComponent());
    });

    it('renders the "Console Test Mode" heading', () => {
      renderComponent();
      assertInDocument(screen.getByText('Console Test Mode'));
    });

    it('renders the heading as an h5 element', () => {
      renderComponent();
      const heading = screen.getByText('Console Test Mode');
      assert.equal(heading.tagName, 'H5');
    });

    it('renders the info icon', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('font-awesome-icon'));
    });

    it('renders the info icon with the correct id', () => {
      renderComponent();
      assertInDocument(document.getElementById('console-test-info-icon'));
    });

    it('renders the "Console test" button', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('console-test-button'));
    });

    it('renders the button with the correct label', () => {
      renderComponent();
      assertInDocument(screen.getByText('Console test'));
    });

    it('renders the button with the correct background color', () => {
      renderComponent();
      const button = screen.getByTestId('console-test-button');
      assertHasStyle(button, { backgroundColor: '#d54e21' });
    });

    it('renders the tooltip', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('uncontrolled-tooltip'));
    });

    it('renders the tooltip with the correct target', () => {
      renderComponent();
      const tooltip = screen.getByTestId('uncontrolled-tooltip');
      assertHasAttribute(tooltip, 'data-target', 'console-test-info-icon');
    });

    it('renders the tooltip with the correct id', () => {
      renderComponent();
      const tooltip = screen.getByTestId('uncontrolled-tooltip');
      assertHasAttribute(tooltip, 'data-id', 'console-test-tooltip');
    });

    it('renders the tooltip with placement "right"', () => {
      renderComponent();
      const tooltip = screen.getByTestId('uncontrolled-tooltip');
      assertHasAttribute(tooltip, 'data-placement', 'right');
    });

    it('renders the tooltip with the correct content', () => {
      renderComponent();
      assertInDocument(screen.getByText('Console any response. See the ConsoleTest component'));
    });

    it('renders the horizontal divider span', () => {
      const { container } = renderComponent();
      const divider = container.querySelector('span.border-top');
      assertInDocument(divider);
    });
  });

  // ── Layout / CSS classes ───────────────────────────────────────────────────

  describe('Layout and CSS classes', () => {
    it('renders the outer wrapper with correct flex classes', () => {
      const { container } = renderComponent();
      const wrapper = container.firstChild;
      assertHasClass(wrapper, 'd-flex', 'flex-column', 'justify-content-center', 'align-items-center', 'w-100', 'mt-3');
    });

    it('renders the inner header row with correct flex classes', () => {
      const { container } = renderComponent();
      const innerRow = container.querySelector('.d-flex.flex-row');
      assertInDocument(innerRow);
      assertHasClass(innerRow, 'justify-content-center', 'align-items-center');
    });

    it('renders the heading with correct classes', () => {
      renderComponent();
      const heading = screen.getByText('Console Test Mode');
      assertHasClass(heading, 'h5', 'fw-bold', 'd-inline-block', 'me-1');
    });
  });

  // ── useSelector ───────────────────────────────────────────────────────────

  describe('useSelector', () => {
    it('reads state.map.ui.selected from the Redux store', () => {
      const customSelected = { id: 'custom-map' };
      const store = buildStore(customSelected);
      renderComponent(store);
      fireEvent.click(screen.getByTestId('console-test-button'));
      assertCalledWith(console.log, customSelected);
    });

    it('reads null when state.map.ui.selected is null', () => {
      const store = buildStore(null);
      renderComponent(store);
      fireEvent.click(screen.getByTestId('console-test-button'));
      assertCalledWith(console.log, null);
    });

    it('reads an object when state.map.ui.selected is an object', () => {
      const selected = { proj: 'geographic', zoom: 3 };
      const store = buildStore(selected);
      renderComponent(store);
      fireEvent.click(screen.getByTestId('console-test-button'));
      assertCalledWith(console.log, selected);
    });
  });

  // ── consoleResponse / button click ────────────────────────────────────────

  describe('consoleResponse (button click)', () => {
    it('calls console.log when the button is clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('console-test-button'));
      assert.equal(console.log.mock.callCount(), 1);
    });

    it('logs the map value from the Redux store', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('console-test-button'));
      assertCalledWith(console.log, mockSelectedMap);
    });

    it('does NOT call console.log before the button is clicked', () => {
      renderComponent();
      assert.equal(console.log.mock.callCount(), 0);
    });

    it('calls console.log once per click', () => {
      renderComponent();
      const button = screen.getByTestId('console-test-button');
      fireEvent.click(button);
      fireEvent.click(button);
      fireEvent.click(button);
      assert.equal(console.log.mock.callCount(), 3);
    });
  });
});
