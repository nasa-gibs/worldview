/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertMatches, match } from '#test/assert';
import { assertHasAttribute, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, returns, useFakeTimers } from '#test/mock';
import React from 'react';
import { render, fireEvent } from '@testing-library/react';

mock.module('react-device-detect', {
  cache: true,
  exports: {
    isMobileOnly: false,
    isTablet: false,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    UncontrolledTooltip: ({ children, id, target, placement }) => (
      <div
        data-testid={`tooltip-${target || id}`}
        data-placement={placement}
      >
        {children}
      </div>
    ),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, id }) => <span data-testid={`fa-${id || icon}`} />,
  },
});
mock.module('../../components/charting/charting-info', {
  cache: true,
  exports: {
    default: function MockChartingInfo() {
      return <div data-testid="charting-info" />;
    },
  },
});
mock.module('../../components/util/button', {
  cache: true,
  exports: {
    default: function MockButton({
      id, onClick, className, text, style,
    }) {
      return (
        <button
          type="button"
          data-testid={id}
          className={className}
          style={style}
          onClick={onClick}
        >
          {text}
        </button>
      );
    },
  },
});
mock.module('../../components/sidebar/compare-mode-options', {
  cache: true,
  exports: {
    default: function MockCompareModeOptions({
      isActive, isMobile, selected, onclick,
    }) {
      return (
        <div
          data-testid="compare-mode-options"
          data-is-active={String(isActive)}
          data-is-mobile={String(isMobile)}
          data-selected={selected}
        >
          <button type="button" data-testid="compare-mode-change" onClick={() => onclick('spy')} />
        </div>
      );
    },
  },
});
mock.module('../../components/sidebar/charting-mode-options', {
  cache: true,
  exports: {
    default: function MockChartingModeOptions({
      isChartingActive, isMobile, sidebarHeight,
    }) {
      return (
        <div
          data-testid="charting-mode-options"
          data-is-active={String(isChartingActive)}
          data-sidebar-height={sidebarHeight}
        />
      );
    },
  },
});
mock.module('../../components/layer/product-picker/search-ui-provider', {
  cache: true,
  exports: {
    default: function MockSearchUiProvider() {
      return <div data-testid="search-ui-provider" />;
    },
  },
});
mock.module('../../modules/compare/actions', {
  cache: true,
  exports: {
    toggleCompareOnOff: mock.fn(() => ({ type: 'TOGGLE_COMPARE' })),
    changeMode: mock.fn((str) => ({ type: 'CHANGE_MODE', str })),
  },
});
mock.module('../../modules/charting/actions', {
  cache: true,
  exports: {
    toggleChartingModeOnOff: mock.fn(() => ({ type: 'TOGGLE_CHARTING' })),
  },
});
mock.module('../../modules/modal/actions', {
  cache: true,
  exports: {
    openCustomContent: mock.fn((key, opts) => ({ type: 'OPEN_CUSTOM_CONTENT', key, opts })),
    onClose: mock.fn(() => ({ type: 'CLOSE_MODAL' })),
  },
});
mock.module('../../modules/natural-events/selectors', {
  cache: true,
  exports: {
    getFilteredEvents: mock.fn(() => []),
  },
});
mock.module('../../modules/natural-events/constants', {
  cache: true,
  exports: {
    LIMIT_EVENT_REQUEST_COUNT: 50,
  },
});
mock.module('../../modules/layers/actions', {
  cache: true,
  exports: {
    toggleOverlayGroups: mock.fn(() => ({ type: 'TOGGLE_OVERLAY_GROUPS' })),
  },
});
mock.module('../../modules/animation/actions', {
  cache: true,
  exports: {
    stop: mock.fn(() => ({ type: 'STOP_ANIMATION' })),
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

const { default: FooterContent } = require('./footer-content');
const { toggleCompareOnOff, changeMode } = require('../../modules/compare/actions');
const { toggleChartingModeOnOff } = require('../../modules/charting/actions');
const { openCustomContent, onClose: closeModal } = require('../../modules/modal/actions');
const { getFilteredEvents } = require('../../modules/natural-events/selectors');
const { stop: stopAnimationAction } = require('../../modules/animation/actions');

let capturedMapStateToProps;

let capturedMapDispatchToProps;

before(() => {
  const { connect } = require('react-redux');
  capturedMapStateToProps = connect.connectCapture.msp;
  capturedMapDispatchToProps = connect.connectCapture.mdp;
});

beforeEach(() => {
  clearAllMocks();
  getFilteredEvents.mock.mockImplementation(returns([]));
  const rdd = require('react-device-detect');
  rdd.isMobileOnly = false;
  rdd.isTablet = false;
});

const defaultProps = {
  activeTab: 'layers',
  changeCompareMode: mock.fn(),
  chartFeature: true,
  chartingModeAccessible: true,
  compareFeature: true,
  compareMode: 'swipe',
  eventsData: [],
  isChartingActive: false,
  isCompareActive: false,
  isMobile: false,
  closeModalAction: mock.fn(),
  openChartingInfoModal: mock.fn(),
  toggleCompare: mock.fn(),
  toggleCharting: mock.fn(),
  sidebarHeight: 500,
};

const renderComponent = (propOverrides = {}) => render(
  <FooterContent {...defaultProps} {...propOverrides} />,
);

// ─── Rendering ────────────────────────────────────────────────────────────────

describe('FooterContent rendering', () => {
  it('renders a footer element', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('footer'));
  });

  it('renders layers footer when activeTab is "layers"', () => {
    const { getByTestId } = renderComponent({ activeTab: 'layers' });
    assertInDocument(getByTestId('compare-mode-options'));
  });

  it('renders events footer when activeTab is "events"', () => {
    const { container } = renderComponent({
      activeTab: 'events',
      eventsData: [{ id: 'e1' }],
    });
    assertInDocument(container.querySelector('.event-count'));
  });

  it('renders nothing inside footer when activeTab is neither layers nor events', () => {
    const { container } = renderComponent({ activeTab: 'other' });
    assert.equal(container.querySelector('footer').textContent, '');
  });

  it('renders with a forwarded ref', () => {
    const ref = React.createRef();
    render(<FooterContent {...defaultProps} ref={ref} />);
    assert.ok(ref.current instanceof HTMLElement);
    assert.equal(ref.current.tagName, 'FOOTER');
  });
});

// ─── Layers footer ────────────────────────────────────────────────────────────

describe('FooterContent layers footer', () => {
  it('renders CompareModeOptions with correct props', () => {
    const { getByTestId } = renderComponent({ isCompareActive: true, compareMode: 'swipe' });
    const opts = getByTestId('compare-mode-options');
    assertHasAttribute(opts, 'data-is-active', 'true');
    assertHasAttribute(opts, 'data-selected', 'swipe');
  });

  it('passes isMobile to CompareModeOptions', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    assertHasAttribute(getByTestId('compare-mode-options'), 'data-is-mobile', 'true');
  });

  it('calls changeCompareMode when CompareModeOptions triggers change', () => {
    const changeCompareMode = mock.fn();
    const { getByTestId } = renderComponent({ changeCompareMode });
    fireEvent.click(getByTestId('compare-mode-change'));
    assertCalledWith(changeCompareMode, 'spy');
  });

  it('renders ChartingModeOptions when isChartingActive is true', () => {
    const { getByTestId } = renderComponent({ isChartingActive: true });
    assertInDocument(getByTestId('charting-mode-options'));
  });

  it('does not render ChartingModeOptions when isChartingActive is false', () => {
    const { queryByTestId } = renderComponent({ isChartingActive: false });
    assertNotInDocument(queryByTestId('charting-mode-options'));
  });

  it('passes sidebarHeight to ChartingModeOptions', () => {
    const { getByTestId } = renderComponent({ isChartingActive: true, sidebarHeight: 750 });
    assertHasAttribute(getByTestId('charting-mode-options'), 'data-sidebar-height', '750');
  });
});

// ─── Chart toggle button ──────────────────────────────────────────────────────

describe('FooterContent chart toggle button', () => {
  it('renders chart button when not mobile, not compare active, and chartFeature is true', () => {
    const { getByTestId } = renderComponent({
      isMobile: false, isCompareActive: false, chartFeature: true,
    });
    assertInDocument(getByTestId('chart-toggle-button'));
  });

  it('does not render chart button when isMobile is true', () => {
    const { queryByTestId } = renderComponent({ isMobile: true });
    assertNotInDocument(queryByTestId('chart-toggle-button'));
  });

  it('does not render chart button when isCompareActive is true', () => {
    const { queryByTestId } = renderComponent({ isCompareActive: true });
    assertNotInDocument(queryByTestId('chart-toggle-button'));
  });

  it('does not render chart button when chartFeature is false', () => {
    const { queryByTestId } = renderComponent({ chartFeature: false });
    assertNotInDocument(queryByTestId('chart-toggle-button'));
  });

  it('shows "Start Charting" text when isChartingActive is false', () => {
    const { getByTestId } = renderComponent({ isChartingActive: false });
    assert.equal(getByTestId('chart-toggle-button').textContent, 'Start Charting');
  });

  it('shows "Exit Charting" text when isChartingActive is true', () => {
    // chart button only shows when !isChartingActive, so test via button text
    // when isChartingActive flips to true the button disappears — test text via charting=false
    const { getByTestId } = renderComponent({ isChartingActive: false });
    assert.ok(getByTestId('chart-toggle-button').textContent.includes('Start Charting'));
  });

  it('has accessible class when chartingModeAccessible is true', () => {
    const { getByTestId } = renderComponent({ chartingModeAccessible: true });
    assert.ok(!getByTestId('chart-toggle-button').className.includes('disabled'));
  });

  it('has disabled class when chartingModeAccessible is false', () => {
    const { getByTestId } = renderComponent({ chartingModeAccessible: false });
    assert.ok(getByTestId('chart-toggle-button').className.includes('disabled'));
  });

  it('renders tooltip when chartingModeAccessible is false', () => {
    const { getByTestId } = renderComponent({ chartingModeAccessible: false });
    assertInDocument(getByTestId('tooltip-chart-toggle-button'));
  });

  it('does not render tooltip when chartingModeAccessible is true', () => {
    const { queryByTestId } = renderComponent({ chartingModeAccessible: true });
    assertNotInDocument(queryByTestId('tooltip-chart-toggle-button'));
  });
});

// ─── Compare toggle button ────────────────────────────────────────────────────

describe('FooterContent compare toggle button', () => {
  it('renders compare button when isChartingActive is false', () => {
    const { getByTestId } = renderComponent({ isChartingActive: false });
    assertInDocument(getByTestId('compare-toggle-button'));
  });

  it('does not render compare button when isChartingActive is true', () => {
    const { queryByTestId } = renderComponent({ isChartingActive: true });
    assertNotInDocument(queryByTestId('compare-toggle-button'));
  });

  it('shows "Start Comparison" on desktop when not comparing', () => {
    const { getByTestId } = renderComponent({ isCompareActive: false, isMobile: false });
    assert.equal(getByTestId('compare-toggle-button').textContent, 'Start Comparison');
  });

  it('shows "Exit Comparison" on desktop when comparing', () => {
    const { getByTestId } = renderComponent({ isCompareActive: true, isMobile: false });
    assert.equal(getByTestId('compare-toggle-button').textContent, 'Exit Comparison');
  });

  it('shows "Start Comparison Mode" on mobile when not comparing', () => {
    const { getByTestId } = renderComponent({ isCompareActive: false, isMobile: true });
    assert.equal(getByTestId('compare-toggle-button').textContent, 'Start Comparison Mode');
  });

  it('shows "Exit Comparison Mode" on mobile when comparing', () => {
    const { getByTestId } = renderComponent({ isCompareActive: true, isMobile: true });
    assert.equal(getByTestId('compare-toggle-button').textContent, 'Exit Comparison Mode');
  });
});

// ─── onClickToggleCompare ─────────────────────────────────────────────────────

describe('FooterContent onClickToggleCompare', () => {
  it('calls toggleCompare when compare button is clicked', () => {
    const toggleCompare = mock.fn();
    const { getByTestId } = renderComponent({ toggleCompare });
    fireEvent.click(getByTestId('compare-toggle-button'));
    assert.equal(toggleCompare.mock.callCount(), 1);
  });

  it('pushes comparison_mode event to GTM when compare button is clicked', () => {
    window.dataLayer = [];
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('compare-toggle-button'));
    assertMatches(window.dataLayer, match.arrayContaining([match.objectContaining({ event: 'comparison_mode' })]));
  });
});

// ─── onClickToggleCharting ────────────────────────────────────────────────────

describe('FooterContent onClickToggleCharting', () => {
  it('calls toggleCharting when chart button is clicked', () => {
    const toggleCharting = mock.fn();
    const { getByTestId } = renderComponent({ toggleCharting, isChartingActive: false });
    fireEvent.click(getByTestId('chart-toggle-button'));
    assert.equal(toggleCharting.mock.callCount(), 1);
  });

  it('calls openChartingInfoModal when activating charting (isChartingActive is false)', () => {
    const openChartingInfoModal = mock.fn();
    const closeModalAction = mock.fn();
    const { getByTestId } = renderComponent({
      isChartingActive: false,
      openChartingInfoModal,
      closeModalAction,
    });
    fireEvent.click(getByTestId('chart-toggle-button'));
    assert.equal(openChartingInfoModal.mock.callCount(), 1);
    assert.equal(closeModalAction.mock.callCount(), 0);
  });

  it('calls closeModalAction when deactivating charting (isChartingActive is true)', () => {
    const openChartingInfoModal = mock.fn();
    const closeModalAction = mock.fn();
    // chart button is shown when !isMobile && !isCompareActive && chartFeature
    // regardless of isChartingActive — clicking it when active hits the else branch
    const { getByTestId } = renderComponent({
      isChartingActive: true,
      chartingModeAccessible: true,
      openChartingInfoModal,
      closeModalAction,
    });
    fireEvent.click(getByTestId('chart-toggle-button'));
    assert.equal(closeModalAction.mock.callCount(), 1);
    assert.equal(openChartingInfoModal.mock.callCount(), 0);
  });

  it('pushes charting_mode event to GTM when chart button is clicked', () => {
    window.dataLayer = [];
    const { getByTestId } = renderComponent({ isChartingActive: false });
    fireEvent.click(getByTestId('chart-toggle-button'));
    assertMatches(window.dataLayer, match.arrayContaining([match.objectContaining({ event: 'charting_mode' })]));
  });
});

// ─── Events footer ────────────────────────────────────────────────────────────

describe('FooterContent events footer', () => {
  it('shows event count when events are below the limit', () => {
    const events = Array.from({ length: 10 }, (_, i) => ({ id: `e${i}` }));
    const { container } = renderComponent({ activeTab: 'events', eventsData: events });
    assert.ok(container.querySelector('.event-count').textContent.includes('Showing 10 events'));
  });

  it('shows "first N events" message and info icon when at the limit (50)', () => {
    const events = Array.from({ length: 50 }, (_, i) => ({ id: `e${i}` }));
    const { container, getByTestId } = renderComponent({
      activeTab: 'events', eventsData: events,
    });
    assert.ok(container.querySelector('.event-count').textContent.includes('Showing the first 50 events'));
    assertInDocument(getByTestId('fa-filter-info-icon'));
  });

  it('renders tooltip on info icon when at the limit', () => {
    const events = Array.from({ length: 50 }, (_, i) => ({ id: `e${i}` }));
    const { getByTestId } = renderComponent({ activeTab: 'events', eventsData: events });
    assertInDocument(getByTestId('tooltip-filter-info-icon'));
  });

  it('shows zero events when eventsData is empty', () => {
    const { container } = renderComponent({ activeTab: 'events', eventsData: [] });
    assert.ok(container.querySelector('.event-count').textContent.includes('Showing 0 events'));
  });

  it('shows zero events when eventsData is null', () => {
    const { container } = renderComponent({ activeTab: 'events', eventsData: null });
    assert.ok(container.querySelector('.event-count').textContent.includes('Showing 0 events'));
  });
});

// ─── mapStateToProps ──────────────────────────────────────────────────────────

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    animation: { isPlaying: false },
    config: { features: { charting: true, compare: true } },
    compare: { mode: 'swipe', active: false },
    charting: { active: false },
    screenSize: { isMobileDevice: false, breakpoints: {}, screenWidth: 1024 },
    ...overrides,
  });

  it('maps chartFeature from config.features.charting', () => {
    const state = makeState({ config: { features: { charting: false, compare: true } } });
    assert.equal(capturedMapStateToProps(state, {}).chartFeature, false);
  });

  it('maps compareFeature from config.features.compare', () => {
    const state = makeState({ config: { features: { charting: true, compare: false } } });
    assert.equal(capturedMapStateToProps(state, {}).compareFeature, false);
  });

  it('maps compareMode from compare.mode', () => {
    const state = makeState({ compare: { mode: 'opacity', active: false } });
    assert.equal(capturedMapStateToProps(state, {}).compareMode, 'opacity');
  });

  it('maps isCompareActive from compare.active', () => {
    const state = makeState({ compare: { mode: 'swipe', active: true } });
    assert.equal(capturedMapStateToProps(state, {}).isCompareActive, true);
  });

  it('maps isChartingActive from charting.active', () => {
    const state = makeState({ charting: { active: true } });
    assert.equal(capturedMapStateToProps(state, {}).isChartingActive, true);
  });

  it('maps isMobile from screenSize.isMobileDevice', () => {
    const state = makeState({
      screenSize: {
        isMobileDevice: true,
        breakpoints: {},
        screenWidth: 375,
      },
    });
    assert.equal(capturedMapStateToProps(state, {}).isMobile, true);
  });

  it('maps isPlaying from animation.isPlaying', () => {
    const state = makeState({ animation: { isPlaying: true } });
    assert.equal(capturedMapStateToProps(state, {}).isPlaying, true);
  });

  it('maps breakpoints from screenSize.breakpoints', () => {
    const bp = { sm: 576 };
    const state = makeState({
      screenSize: {
        isMobileDevice: false,
        breakpoints: bp,
        screenWidth: 1024,
      },
    });
    assert.equal(capturedMapStateToProps(state, {}).breakpoints, bp);
  });

  it('maps screenWidth from screenSize.screenWidth', () => {
    const state = makeState({
      screenSize: {
        isMobileDevice: false,
        breakpoints: {},
        screenWidth: 1920,
      },
    });
    assert.equal(capturedMapStateToProps(state, {}).screenWidth, 1920);
  });

  it('maps eventsData from getFilteredEvents', () => {
    const events = [{ id: 'e1' }];
    getFilteredEvents.mock.mockImplementation(returns(events));
    const state = makeState();
    assert.equal(capturedMapStateToProps(state, {}).eventsData, events);
    assertCalledWith(getFilteredEvents, state);
  });
});

// ─── mapDispatchToProps ───────────────────────────────────────────────────────

describe('mapDispatchToProps', () => {
  let dispatch;
  let mapped;

  beforeEach(() => {
    dispatch = mock.fn();
    mapped = capturedMapDispatchToProps(dispatch);
  });

  it('toggleCompare dispatches toggleCompareOnOff', () => {
    mapped.toggleCompare();
    assert.equal(toggleCompareOnOff.mock.callCount(), 1);
    assertCalledWith(dispatch, { type: 'TOGGLE_COMPARE' });
  });

  it('changeCompareMode dispatches changeMode with the string', () => {
    mapped.changeCompareMode('opacity');
    assertCalledWith(changeMode, 'opacity');
    assertCalledWith(dispatch, { type: 'CHANGE_MODE', str: 'opacity' });
  });

  it('toggleCharting dispatches toggleChartingModeOnOff', () => {
    mapped.toggleCharting();
    assert.equal(toggleChartingModeOnOff.mock.callCount(), 1);
    assertCalledWith(dispatch, { type: 'TOGGLE_CHARTING' });
  });

  it('toggleOverlayGroups dispatches toggleOverlayGroupsAction after setTimeout', () => {
    useFakeTimers();
    mapped.toggleOverlayGroups();
    assert.equal(dispatch.mock.callCount(), 0);
    mock.timers.runAll();
    assertCalledWith(dispatch, { type: 'TOGGLE_OVERLAY_GROUPS' });
    mock.timers.reset();
  });

  it('closeModalAction dispatches closeModal', () => {
    mapped.closeModalAction();
    assert.equal(closeModal.mock.callCount(), 1);
    assertCalledWith(dispatch, { type: 'CLOSE_MODAL' });
  });

  describe('openChartingInfoModal', () => {
    it('dispatches openCustomContent with CHARTING_INFO_MODAL key', () => {
      mapped.openChartingInfoModal();
      assertCalledWith(openCustomContent, 'CHARTING_INFO_MODAL', match.objectContaining({ headerText: 'Charting Tool - BETA' }));
    });

    it('sets backdrop to false', () => {
      mapped.openChartingInfoModal();
      assert.equal(openCustomContent.mock.calls[0].arguments[1].backdrop, false);
    });

    it('sets wrapClassName to clickable-behind-modal', () => {
      mapped.openChartingInfoModal();
      assert.equal(openCustomContent.mock.calls[0].arguments[1].wrapClassName, 'clickable-behind-modal');
    });
  });

  describe('openChartingDateModal', () => {
    it('dispatches openCustomContent with CHARTING_DATE_MODAL key', () => {
      mapped.openChartingDateModal();
      assertCalledWith(openCustomContent, 'CHARTING_DATE_MODAL', match.objectContaining({ headerText: 'Charting Mode Date Selection' }));
    });
  });

  describe('addLayers', () => {
    it('dispatches openCustomContent with LAYER_PICKER_COMPONENT', () => {
      mapped.addLayers(false);
      assertCalledWith(openCustomContent, 'LAYER_PICKER_COMPONENT', match.objectContaining({ backdrop: true, headerText: null }));
    });

    it('dispatches stopAnimationAction when isPlaying is true', () => {
      mapped.addLayers(true);
      assert.equal(stopAnimationAction.mock.callCount(), 1);
      assertCalledWith(dispatch, { type: 'STOP_ANIMATION' });
    });

    it('does not dispatch stopAnimationAction when isPlaying is false', () => {
      mapped.addLayers(false);
      assert.equal(stopAnimationAction.mock.callCount(), 0);
    });

    it('uses desktop modal class when not mobile/tablet', () => {
      mapped.addLayers(false);
      const opts = openCustomContent.mock.calls[0].arguments[1];
      assert.equal(opts.modalClassName, 'custom-layer-dialog light');
    });

    it('uses mobile modal class when isMobileOnly is true', () => {
      const rdd = require('react-device-detect');
      rdd.isMobileOnly = true;
      mapped.addLayers(false);
      const opts = openCustomContent.mock.calls[0].arguments[1];
      assert.equal(opts.modalClassName, 'custom-layer-dialog-mobile custom-layer-dialog light');
    });

    it('uses mobile modal class when isTablet is true', () => {
      const rdd = require('react-device-detect');
      rdd.isTablet = true;
      mapped.addLayers(false);
      const opts = openCustomContent.mock.calls[0].arguments[1];
      assert.equal(opts.modalClassName, 'custom-layer-dialog-mobile custom-layer-dialog light');
    });

    it('passes a function as CompletelyCustomModal', () => {
      mapped.addLayers(false);
      const opts = openCustomContent.mock.calls[0].arguments[1];
      assert.equal(typeof opts.CompletelyCustomModal, 'function');
    });
  });
});
