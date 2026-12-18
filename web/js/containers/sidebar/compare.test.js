/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Nav: ({ children }) => <nav data-testid="nav">{children}</nav>,
    NavItem: ({ children }) => <div data-testid="nav-item">{children}</div>,
    NavLink: ({ children, className, onClick }) => (
      <a data-testid="nav-link" className={className} onClick={onClick}>{children}</a>
    ),
    TabContent: ({ children, activeTab }) => (
      <div data-testid="tab-content" data-active-tab={activeTab}>{children}</div>
    ),
    TabPane: ({ children, tabId }) => (
      <div data-testid={`tab-pane-${tabId}`}>{children}</div>
    ),
  },
});
mock.module('./layers-container', {
  cache: true,
  exports: {
    default: function MockLayersContainer({ isActive, compareState, height }) {
      return (
        <div
          data-testid={`layers-container-${compareState}`}
          data-is-active={String(isActive)}
          data-height={height}
        />
      );
    },
  },
});
mock.module('../../modules/compare/actions', {
  cache: true,
  exports: {
    toggleActiveCompareState: mock.fn(() => ({ type: 'TOGGLE_ACTIVE_COMPARE_STATE' })),
  },
});
mock.module('../../modules/compare/selectors', {
  cache: true,
  exports: {
    getCompareDates: mock.fn(() => ({ dateA: '2021-01-01', dateB: '2021-06-01' })),
  },
});
mock.module('../../components/util/monospace-date', {
  cache: true,
  exports: {
    default: function MockMonospaceDate({ date }) {
      return <span data-testid="monospace-date">{date}</span>;
    },
  },
});
mock.module('react-redux', {
  cache: true,
  exports: {
    default: (() => {
      const actual = require('react-redux');
      const capture = {};
      const mockConnect = (msp, mdp) => {
        capture.msp = msp;
        capture.mdp = mdp;
        return (Component) => Component;
      };
      mockConnect.connectCapture = capture;
      return { ...actual, connect: mockConnect };
    })(),
  },
});

const { default: CompareCase } = require('./compare');
const {
  toggleActiveCompareState: toggleActiveCompareStateAction,
} = require('../../modules/compare/actions');
const { getCompareDates } = require('../../modules/compare/selectors');

let capturedMapStateToProps;

let capturedMapDispatchToProps;

before(() => {
  const { connect } = require('react-redux');
  capturedMapStateToProps = connect.connectCapture.msp;
  capturedMapDispatchToProps = connect.connectCapture.mdp;
});

beforeEach(() => {
  clearAllMocks();
  getCompareDates.mock.mockImplementation(returns({ dateA: '2021-01-01', dateB: '2021-06-01' }));
});

const defaultProps = {
  isActive: true,
  dateA: '2021-01-01',
  dateB: '2021-06-01',
  toggleActiveCompareState: mock.fn(),
  isCompareA: true,
  height: 400,
};

const renderComponent = (propOverrides = {}) => render(
  <CompareCase {...defaultProps} {...propOverrides} />,
);

// ─── Rendering ────────────────────────────────────────────────────────────────

describe('CompareCase rendering', () => {
  it('renders without hidden class when isActive is true', () => {
    const { container } = renderComponent();
    assert.equal(container.firstChild.className, '');
  });

  it('renders with hidden class when isActive is false', () => {
    const { container } = renderComponent({ isActive: false });
    assert.ok(container.firstChild.className.includes('hidden'));
  });

  it('renders two NavLinks', () => {
    const { getAllByTestId } = renderComponent();
    assert.equal(getAllByTestId('nav-link').length, 2);
  });

  it('renders two MonospaceDate components with correct dates', () => {
    const { getAllByTestId } = renderComponent();
    const dates = getAllByTestId('monospace-date');
    assert.equal(dates[0].textContent, '2021-01-01');
    assert.equal(dates[1].textContent, '2021-06-01');
  });

  it('renders two LayersContainers (one per tab pane)', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('layers-container-active'));
    assertInDocument(getByTestId('layers-container-activeB'));
  });

  it('passes height to both LayersContainers', () => {
    const { getByTestId } = renderComponent({ height: 600 });
    assertHasAttribute(getByTestId('layers-container-active'), 'data-height', '600');
    assertHasAttribute(getByTestId('layers-container-activeB'), 'data-height', '600');
  });
});

// ─── Tab active state ─────────────────────────────────────────────────────────

describe('CompareCase tab active state', () => {
  it('marks first NavLink active when isCompareA is true', () => {
    const { getAllByTestId } = renderComponent({ isCompareA: true });
    const [linkA, linkB] = getAllByTestId('nav-link');
    assert.ok(linkA.className.includes('active'));
    assert.ok(!linkB.className.includes('active'));
  });

  it('marks second NavLink active when isCompareA is false', () => {
    const { getAllByTestId } = renderComponent({ isCompareA: false });
    const [linkA, linkB] = getAllByTestId('nav-link');
    assert.ok(!linkA.className.includes('active'));
    assert.ok(linkB.className.includes('active'));
  });

  it('sets TabContent activeTab to "1" when isCompareA is true', () => {
    const { getByTestId } = renderComponent({ isCompareA: true });
    assertHasAttribute(getByTestId('tab-content'), 'data-active-tab', '1');
  });

  it('sets TabContent activeTab to "2" when isCompareA is false', () => {
    const { getByTestId } = renderComponent({ isCompareA: false });
    assertHasAttribute(getByTestId('tab-content'), 'data-active-tab', '2');
  });

  it('sets LayersContainer active=true for "active" compareState when isCompareA is true', () => {
    const { getByTestId } = renderComponent({ isCompareA: true });
    assertHasAttribute(getByTestId('layers-container-active'), 'data-is-active', 'true');
    assertHasAttribute(getByTestId('layers-container-activeB'), 'data-is-active', 'false');
  });

  it('sets LayersContainer active=true for "activeB" compareState when isCompareA is false', () => {
    const { getByTestId } = renderComponent({ isCompareA: false });
    assertHasAttribute(getByTestId('layers-container-active'), 'data-is-active', 'false');
    assertHasAttribute(getByTestId('layers-container-activeB'), 'data-is-active', 'true');
  });

  it('first NavLink has first-tab class', () => {
    const { getAllByTestId } = renderComponent();
    assert.ok(getAllByTestId('nav-link')[0].className.includes('first-tab'));
  });

  it('second NavLink has second-tab class', () => {
    const { getAllByTestId } = renderComponent();
    assert.ok(getAllByTestId('nav-link')[1].className.includes('second-tab'));
  });
});

// ─── Interactions ─────────────────────────────────────────────────────────────

describe('CompareCase interactions', () => {
  it('calls toggleActiveCompareState when first NavLink is clicked', () => {
    const toggleActiveCompareState = mock.fn();
    const { getAllByTestId } = renderComponent({ toggleActiveCompareState });
    fireEvent.click(getAllByTestId('nav-link')[0]);
    assert.equal(toggleActiveCompareState.mock.callCount(), 1);
  });

  it('calls toggleActiveCompareState when second NavLink is clicked', () => {
    const toggleActiveCompareState = mock.fn();
    const { getAllByTestId } = renderComponent({ toggleActiveCompareState });
    fireEvent.click(getAllByTestId('nav-link')[1]);
    assert.equal(toggleActiveCompareState.mock.callCount(), 1);
  });
});

// ─── mapStateToProps ──────────────────────────────────────────────────────────

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    compare: { isCompareA: true, active: true },
    screenSize: { isMobileDevice: false },
    ...overrides,
  });

  it('maps isCompareA from compare.isCompareA', () => {
    const state = makeState({ compare: { isCompareA: false, active: true } });
    const result = capturedMapStateToProps(state);
    assert.equal(result.isCompareA, false);
  });

  it('maps isActive from compare.active', () => {
    const state = makeState({ compare: { isCompareA: true, active: false } });
    const result = capturedMapStateToProps(state);
    assert.equal(result.isActive, false);
  });

  it('maps isMobile from screenSize.isMobileDevice', () => {
    const state = makeState({ screenSize: { isMobileDevice: true } });
    const result = capturedMapStateToProps(state);
    assert.equal(result.isMobile, true);
  });

  it('maps dateA and dateB from getCompareDates', () => {
    getCompareDates.mock.mockImplementation(returns({ dateA: '2022-03-01', dateB: '2022-09-15' }));
    const state = makeState();
    const result = capturedMapStateToProps(state);
    assert.equal(result.dateA, '2022-03-01');
    assert.equal(result.dateB, '2022-09-15');
    assertCalledWith(getCompareDates, state);
  });
});

// ─── mapDispatchToProps ───────────────────────────────────────────────────────

describe('mapDispatchToProps', () => {
  it('toggleActiveCompareState dispatches the correct action', () => {
    const dispatch = mock.fn();
    const { toggleActiveCompareState } = capturedMapDispatchToProps(dispatch);
    toggleActiveCompareState();
    assert.equal(toggleActiveCompareStateAction.mock.callCount(), 1);
    assertCalledWith(dispatch, { type: 'TOGGLE_ACTIVE_COMPARE_STATE' });
  });
});
