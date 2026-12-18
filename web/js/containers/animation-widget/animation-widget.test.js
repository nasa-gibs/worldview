/* eslint-disable react/jsx-props-no-spreading */

import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, mockImplementationOnce, returns } from '#test/mock';
import { render, act } from '@testing-library/react';

const desktopCapture = {};

const mobileCapture = {};

const collapsedCapture = {};

mock.module('../../util/util', {
  cache: true,
  exports: {
    clearTimeUTC: mock.fn((date) => {
      const d = new Date(date);
      d.setUTCHours(0, 0, 0, 0);
      return d;
    }),
  },
});
mock.module('../error-boundary', {
  cache: true,
  exports: { default: ({ children }) => <div data-testid="error-boundary">{children}</div> },
});
mock.module('../../components/animation-widget/play-queue', {
  cache: true,
  exports: {
    default: () => (
      <div data-testid="play-queue" />
    ),
  },
});
mock.module('../../modules/map/util', {
  cache: true,
  exports: {
    promiseImageryForTime: mock.fn(() => Promise.resolve()),
  },
});
mock.module('../../modules/date/actions', {
  cache: true,
  exports: {
    selectDate: mock.fn(() => ({ type: 'SELECT_DATE' })),
    selectInterval: mock.fn(() => ({ type: 'SELECT_INTERVAL' })),
    toggleCustomModal: mock.fn(() => ({ type: 'TOGGLE_CUSTOM_MODAL' })),
  },
});
mock.module('../../modules/date/constants', {
  cache: true,
  exports: {
    TIME_SCALE_FROM_NUMBER: {
      1: 'year',
      2: 'month',
      3: 'day',
      4: 'hour',
      5: 'minute',
    },
    customModalType: { ANIMATION: 'ANIMATION' },
  },
});
mock.module('../../modules/animation/util', {
  cache: true,
  exports: {
    snapToIntervalDelta: mock.fn((date) => date),
    getNumberOfSteps: mock.fn(() => 10),
  },
});
mock.module('../../modules/layers/selectors', {
  cache: true,
  exports: {
    subdailyLayersActive: mock.fn(() => false),
    getAllActiveLayers: mock.fn(() => []),
    dateRange: mock.fn(() => null),
  },
});
mock.module('../../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => new Date('2021-01-15')),
  },
});
mock.module('../../modules/animation/actions', {
  cache: true,
  exports: {
    play: mock.fn(() => ({ type: 'PLAY' })),
    onClose: mock.fn(() => ({ type: 'CLOSE' })),
    stop: mock.fn(() => ({ type: 'STOP' })),
    toggleLooping: mock.fn(() => ({ type: 'TOGGLE_LOOPING' })),
    changeFrameRate: mock.fn(() => ({ type: 'CHANGE_FRAME_RATE' })),
    changeStartDate: mock.fn(() => ({ type: 'CHANGE_START_DATE' })),
    changeEndDate: mock.fn(() => ({ type: 'CHANGE_END_DATE' })),
    changeStartAndEndDate: mock.fn(() => ({ type: 'CHANGE_START_AND_END_DATE' })),
    toggleAnimationCollapse: mock.fn(() => ({ type: 'TOGGLE_ANIMATION_COLLAPSE' })),
  },
});
mock.module('../../util/customHooks', {
  cache: true,
  exports: { default: mock.fn(() => undefined) },
});
mock.module('./desktop-animation-widget', {
  cache: true,
  exports: {
    default: function MockDesktopWidget(props) {
      Object.assign(desktopCapture, props);
      return <div data-testid="desktop-animation-widget" />;
    },
  },
});
mock.module('./mobile-animation-widget', {
  cache: true,
  exports: {
    default: function MockMobileWidget(props) {
      Object.assign(mobileCapture, props);
      return <div data-testid="mobile-animation-widget" />;
    },
  },
});
mock.module('./collapsed-animation-widget', {
  cache: true,
  exports: {
    default: function MockCollapsedWidget(props) {
      Object.assign(collapsedCapture, props);
      return <div data-testid="collapsed-animation-widget" />;
    },
  },
});
mock.module('../../components/kiosk/animation-tile-check/animation-tile-check', {
  cache: true,
  exports: {
    default: () => (
      <div data-testid="animation-tile-check" />
    ),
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

const usePrevious = require('../../util/customHooks');
const util = require('../../util/util');
const { default: AnimationWidget } = require('./animation-widget');

let capturedMapStateToProps;

let capturedMapDispatchToProps;

before(() => {
  const { connect } = require('react-redux');
  capturedMapStateToProps = connect.connectCapture.msp;
  capturedMapDispatchToProps = connect.connectCapture.mdp;
});

const appNow = new Date('2021-06-01T00:00:00Z');

const startDate = new Date('2021-01-01T00:00:00Z');

const endDate = new Date('2021-03-01T00:00:00Z');

const defaultProps = {
  appNow,
  animationCustomModalOpen: false,
  autoplay: false,
  breakpoints: {},
  checkAnimationAvailability: false,
  currentDate: new Date('2021-01-15'),
  delta: 1,
  endDate,
  hasFutureLayers: false,
  hasSubdailyLayers: false,
  interval: 'day',
  isActive: true,
  isCollapsed: false,
  isDistractionFreeModeActive: false,
  isEmbedModeActive: false,
  isKioskModeActive: false,
  isLandscape: false,
  isMobile: false,
  isMobilePhone: false,
  isMobileTablet: false,
  isPlaying: false,
  isPortrait: true,
  looping: false,
  map: null,
  maxDate: new Date('2021-06-01'),
  minDate: new Date('2020-01-01'),
  numberOfFrames: 10,
  onClose: mock.fn(),
  onPushLoop: mock.fn(),
  onPushPause: mock.fn(),
  onPushPlay: mock.fn(),
  onSlide: mock.fn(),
  onToggleAnimationCollapse: mock.fn(),
  onUpdateEndDate: mock.fn(),
  onUpdateStartDate: mock.fn(),
  onUpdateStartAndEndDate: mock.fn(),
  playDisabled: false,
  promiseImageryForTime: mock.fn(),
  screenHeight: 768,
  screenWidth: 1024,
  selectDate: mock.fn(),
  sliderLabel: 'Frames Per Second',
  speedRedux: 3,
  snappedCurrentDate: new Date('2021-01-15'),
  startDate,
  subDailyMode: false,
  autoSelected: false,
  layers: [],
};

const renderWidget = (propOverrides = {}) => render(
  <AnimationWidget {...defaultProps} {...propOverrides} />,
);

beforeEach(() => {
  clearAllMocks();
  usePrevious.mock.mockImplementation(() => undefined);
  Object.keys(desktopCapture).forEach((k) => delete desktopCapture[k]);
  Object.keys(mobileCapture).forEach((k) => delete mobileCapture[k]);
  Object.keys(collapsedCapture).forEach((k) => delete collapsedCapture[k]);
});

describe('AnimationWidget rendering', () => {
  it('returns null when isActive is false', () => {
    const { container } = renderWidget({ isActive: false });
    assert.equal(container.firstChild, null);
  });

  it('renders the error boundary when active', () => {
    const { getByTestId } = renderWidget();
    assertInDocument(getByTestId('error-boundary'));
  });

  it('renders DesktopAnimationWidget when not mobile and not collapsed', () => {
    const { getByTestId } = renderWidget({ isMobile: false, isCollapsed: false });
    assertInDocument(getByTestId('desktop-animation-widget'));
  });

  it('renders MobileAnimationWidget when isMobile is true and not collapsed', () => {
    const { getByTestId } = renderWidget({ isMobile: true, isCollapsed: false });
    assertInDocument(getByTestId('mobile-animation-widget'));
  });

  it('does not render DesktopAnimationWidget when isMobile is true', () => {
    const { queryByTestId } = renderWidget({ isMobile: true, isCollapsed: false });
    assertNotInDocument(queryByTestId('desktop-animation-widget'));
  });

  it('renders CollapsedAnimationWidget when isCollapsed is true', () => {
    const { getByTestId } = renderWidget({ isCollapsed: true });
    assertInDocument(getByTestId('collapsed-animation-widget'));
  });

  it('does not render DesktopAnimationWidget when isCollapsed', () => {
    const { queryByTestId } = renderWidget({ isCollapsed: true });
    assertNotInDocument(queryByTestId('desktop-animation-widget'));
  });

  it('renders PlayQueue when isPlaying and checkAnimationAvailability is false', () => {
    const { getByTestId } = renderWidget({ isPlaying: true, checkAnimationAvailability: false });
    assertInDocument(getByTestId('play-queue'));
  });

  it('does not render PlayQueue when not isPlaying', () => {
    const { queryByTestId } = renderWidget({ isPlaying: false });
    assertNotInDocument(queryByTestId('play-queue'));
  });

  it('renders AnimationTileCheck when checkAnimationAvailability is true', () => {
    const { getByTestId } = renderWidget({ checkAnimationAvailability: true });
    assertInDocument(getByTestId('animation-tile-check'));
  });

  it('does not render PlayQueue when checkAnimationAvailability is true (even if playing)', () => {
    const { queryByTestId } = renderWidget({
      isPlaying: true,
      checkAnimationAvailability: true,
    });
    assertNotInDocument(queryByTestId('play-queue'));
  });
});

describe('AnimationWidget mount effect', () => {
  it('calls onPushPlay when autoplay is true and not playing', () => {
    const onPushPlay = mock.fn();
    renderWidget({ autoplay: true, isPlaying: false, onPushPlay });
    assert.equal(onPushPlay.mock.callCount(), 1);
  });

  it('does not call onPushPlay when autoplay is true but already playing', () => {
    const onPushPlay = mock.fn();
    renderWidget({ autoplay: true, isPlaying: true, onPushPlay });
    assert.equal(onPushPlay.mock.callCount(), 0);
  });

  it('does not call onPushPlay when autoplay is false', () => {
    const onPushPlay = mock.fn();
    renderWidget({ autoplay: false, isPlaying: false, onPushPlay });
    assert.equal(onPushPlay.mock.callCount(), 0);
  });

  it('calls onToggleAnimationCollapse when isEmbedModeActive is true', () => {
    const onToggleAnimationCollapse = mock.fn();
    renderWidget({ isEmbedModeActive: true, onToggleAnimationCollapse });
    assert.equal(onToggleAnimationCollapse.mock.callCount(), 1);
  });

  it('does not call onToggleAnimationCollapse when isEmbedModeActive is false', () => {
    const onToggleAnimationCollapse = mock.fn();
    renderWidget({ isEmbedModeActive: false, onToggleAnimationCollapse });
    assert.equal(onToggleAnimationCollapse.mock.callCount(), 0);
  });
});

describe('AnimationWidget update effect', () => {
  it('calls onUpdateEndDate with appNow when hasFutureLayers changes from true to false', () => {
    const onUpdateEndDate = mock.fn();
    // First call to usePrevious (prevSubDailyMode) returns undefined
    // Second call to usePrevious (prevHasFutureLayers) returns true
    mockImplementationOnce(usePrevious, () => undefined);
    mockImplementationOnce(usePrevious, () => true);
    renderWidget({ hasFutureLayers: false, onUpdateEndDate });
    assertCalledWith(onUpdateEndDate, appNow);
  });

  it('does not call onUpdateEndDate when hasFutureLayers stays false', () => {
    const onUpdateEndDate = mock.fn();
    mockImplementationOnce(usePrevious, () => undefined);
    mockImplementationOnce(usePrevious, () => false);
    renderWidget({ hasFutureLayers: false, onUpdateEndDate });
    assert.equal(onUpdateEndDate.mock.callCount(), 0);
  });

  it('does not call onUpdateEndDate when hasFutureLayers stays true', () => {
    const onUpdateEndDate = mock.fn();
    mockImplementationOnce(usePrevious, () => undefined);
    mockImplementationOnce(usePrevious, () => true);
    renderWidget({ hasFutureLayers: true, onUpdateEndDate });
    assert.equal(onUpdateEndDate.mock.callCount(), 0);
  });

  it('does not update widget position on subDailyMode change when widget was manually moved', () => {
    mockImplementationOnce(usePrevious, () => false);
    mockImplementationOnce(usePrevious, () => false);
    renderWidget({ subDailyMode: true });
    act(() => {
      desktopCapture.onExpandedDrag({}, { x: 50, y: 50 });
    });
    assert.deepEqual(desktopCapture.widgetPosition, { x: 50, y: 50 });
  });
});

describe('handleDragStart', () => {
  const makeEvent = (className) => ({
    target: {
      classList: {
        contains: (c) => c === className,
      },
    },
  });

  beforeEach(() => {
    renderWidget();
  });

  it('returns true when target has class wv-animation-widget', () => {
    assert.equal(desktopCapture.handleDragStart(makeEvent('wv-animation-widget'), {}), true);
  });

  it('returns true when target has class wv-animation-widget-header', () => {
    assert.equal(desktopCapture.handleDragStart(makeEvent('wv-animation-widget-header'), {}), true);
  });

  it('returns true when target has class wv-anim-dates-case', () => {
    assert.equal(desktopCapture.handleDragStart(makeEvent('wv-anim-dates-case'), {}), true);
  });

  it('returns true when target has class thru-label', () => {
    assert.equal(desktopCapture.handleDragStart(makeEvent('thru-label'), {}), true);
  });

  it('returns false when target has an unrecognized class', () => {
    assert.equal(desktopCapture.handleDragStart(makeEvent('some-other-class'), {}), false);
  });

  it('handleDragStart is also passed to CollapsedAnimationWidget', () => {
    renderWidget({ isCollapsed: true });
    assert.equal(typeof collapsedCapture.handleDragStart, 'function');
    assert.equal(collapsedCapture.handleDragStart(makeEvent('wv-animation-widget'), {}), true);
  });
});

describe('drag handlers', () => {
  it('onExpandedDrag updates widgetPosition and marks widget as moved', () => {
    renderWidget();
    act(() => {
      desktopCapture.onExpandedDrag({}, { x: 200, y: 100 });
    });
    assert.deepEqual(desktopCapture.widgetPosition, { x: 200, y: 100 });
  });

  it('onCollapsedDrag updates collapsedWidgetPosition', () => {
    renderWidget({ isCollapsed: true });
    act(() => {
      collapsedCapture.onCollapsedDrag({}, { x: 50, y: 75 });
    });
    assert.deepEqual(collapsedCapture.collapsedWidgetPosition, { x: 50, y: 75 });
  });
});

describe('onLoop', () => {
  it('calls onPushLoop when onLoop is triggered', () => {
    const onPushLoop = mock.fn();
    renderWidget({ onPushLoop, looping: false });
    act(() => {
      desktopCapture.onLoop();
    });
    assertCalledWith(onPushLoop, false);
  });

  it('passes current looping value to onPushLoop', () => {
    const onPushLoop = mock.fn();
    renderWidget({ onPushLoop, looping: true });
    act(() => {
      desktopCapture.onLoop();
    });
    assertCalledWith(onPushLoop, true);
  });
});

describe('onDateChange', () => {
  it('calls onUpdateStartDate when start date changes', () => {
    const onUpdateStartDate = mock.fn();
    const onUpdateEndDate = mock.fn();
    renderWidget({ onUpdateStartDate, onUpdateEndDate });
    const newStart = new Date('2021-02-01');
    act(() => {
      desktopCapture.onDateChange([newStart, endDate]);
    });
    assertCalledWith(onUpdateStartDate, newStart);
    assert.equal(onUpdateEndDate.mock.callCount(), 0);
  });

  it('calls onUpdateEndDate when end date changes', () => {
    const onUpdateStartDate = mock.fn();
    const onUpdateEndDate = mock.fn();
    renderWidget({ onUpdateStartDate, onUpdateEndDate });
    const newEnd = new Date('2021-04-01');
    act(() => {
      desktopCapture.onDateChange([startDate, newEnd]);
    });
    assertCalledWith(onUpdateEndDate, newEnd);
    assert.equal(onUpdateStartDate.mock.callCount(), 0);
  });

  it('calls both update functions when both dates change', () => {
    const onUpdateStartDate = mock.fn();
    const onUpdateEndDate = mock.fn();
    renderWidget({ onUpdateStartDate, onUpdateEndDate });
    const newStart = new Date('2021-02-01');
    const newEnd = new Date('2021-04-01');
    act(() => {
      desktopCapture.onDateChange([newStart, newEnd]);
    });
    assertCalledWith(onUpdateStartDate, newStart);
    assertCalledWith(onUpdateEndDate, newEnd);
  });

  it('calls neither update function when dates are unchanged', () => {
    const onUpdateStartDate = mock.fn();
    const onUpdateEndDate = mock.fn();
    renderWidget({ onUpdateStartDate, onUpdateEndDate });
    act(() => {
      desktopCapture.onDateChange([startDate, endDate]);
    });
    assert.equal(onUpdateStartDate.mock.callCount(), 0);
    assert.equal(onUpdateEndDate.mock.callCount(), 0);
  });
});

describe('zeroDates', () => {
  it('calls clearTimeUTC for non-subdaily mode', () => {
    renderWidget({ subDailyMode: false });
    desktopCapture.zeroDates();
    assertCalledWith(util.clearTimeUTC, startDate);
    assertCalledWith(util.clearTimeUTC, endDate);
  });

  it('returns objects with startDate and endDate for non-subdaily mode', () => {
    renderWidget({ subDailyMode: false });
    const result = desktopCapture.zeroDates();
    assert.ok('startDate' in result);
    assert.ok('endDate' in result);
    assert.equal(result.startDate.getUTCHours(), 0);
    assert.equal(result.startDate.getUTCSeconds(), 0);
    assert.equal(result.startDate.getUTCMilliseconds(), 0);
  });

  it('zeroes seconds and milliseconds in subdaily mode', () => {
    const subdailyStart = new Date('2021-01-01T10:35:45.500Z');
    const subdailyEnd = new Date('2021-03-01T14:55:30.200Z');
    renderWidget({
      subDailyMode: true,
      startDate: subdailyStart,
      endDate: subdailyEnd,
      autoSelected: false,
    });
    const result = desktopCapture.zeroDates();
    assert.equal(result.startDate.getUTCSeconds(), 0);
    assert.equal(result.startDate.getUTCMilliseconds(), 0);
    assert.equal(result.endDate.getUTCSeconds(), 0);
    assert.equal(result.endDate.getUTCMilliseconds(), 0);
  });

  it('floors minutes to nearest 10 in subdaily mode when not autoSelected', () => {
    const subdailyStart = new Date('2021-01-01T10:35:00.000Z');
    const subdailyEnd = new Date('2021-03-01T14:55:00.000Z');
    renderWidget({
      subDailyMode: true,
      startDate: subdailyStart,
      endDate: subdailyEnd,
      autoSelected: false,
    });
    const result = desktopCapture.zeroDates();
    assert.equal(result.startDate.getUTCMinutes(), 30);
    assert.equal(result.endDate.getUTCMinutes(), 50);
  });

  it('does not floor minutes in subdaily mode when autoSelected', () => {
    const subdailyStart = new Date('2021-01-01T10:35:00.000Z');
    renderWidget({
      subDailyMode: true,
      startDate: subdailyStart,
      endDate: new Date('2021-03-01T14:55:00.000Z'),
      autoSelected: true,
    });
    const result = desktopCapture.zeroDates();
    assert.equal(result.startDate.getUTCMinutes(), 35);
  });

  it('does not call clearTimeUTC in subdaily mode', () => {
    renderWidget({ subDailyMode: true });
    desktopCapture.zeroDates();
    assert.equal(util.clearTimeUTC.mock.callCount(), 0);
  });
});

describe('onPushPlayFunc', () => {
  it('calls onUpdateStartAndEndDate with zeroed dates then calls onPushPlay', () => {
    const onUpdateStartAndEndDate = mock.fn();
    const onPushPlay = mock.fn();
    renderWidget({ onUpdateStartAndEndDate, onPushPlay, subDailyMode: false });
    act(() => {
      desktopCapture.onPushPlay();
    });
    assert.equal(onUpdateStartAndEndDate.mock.callCount(), 1);
    assert.equal(onPushPlay.mock.callCount(), 1);
    const [calledStart, calledEnd] = onUpdateStartAndEndDate.mock.calls[0].arguments;
    assert.equal(calledStart.getUTCHours(), 0);
    assert.equal(calledEnd.getUTCHours(), 0);
  });

  it('onPushPlay in CollapsedAnimationWidget also calls onUpdateStartAndEndDate', () => {
    const onUpdateStartAndEndDate = mock.fn();
    const onPushPlay = mock.fn();
    renderWidget({ isCollapsed: true, onUpdateStartAndEndDate, onPushPlay });
    act(() => {
      collapsedCapture.onPushPlay();
    });
    assert.equal(onUpdateStartAndEndDate.mock.callCount(), 1);
    assert.equal(onPushPlay.mock.callCount(), 1);
  });
});

describe('widget initial position', () => {
  it('sets initial widget x position centered based on screenWidth', () => {
    renderWidget({ screenWidth: 1000, subDailyMode: false });
    // widgetWidth = 334, halfWidgetWidth = 167, x = 500 - 167 = 333
    assert.equal(desktopCapture.widgetPosition.x, 500 - 167);
  });

  it('uses subdailyWidgetWidth when subDailyMode is true', () => {
    renderWidget({ screenWidth: 1000, subDailyMode: true });
    // subdailyWidgetWidth = 460, halfWidgetWidth = 230, x = 500 - 230 = 270
    assert.equal(desktopCapture.widgetPosition.x, 500 - 230);
  });

  it('sets embed mode widget position to x:10, y:0', () => {
    renderWidget({ isEmbedModeActive: true, isCollapsed: false });
    assert.deepEqual(desktopCapture.widgetPosition, { x: 10, y: 0 });
  });
});

describe('props forwarded to child widgets', () => {
  it('passes expected props to DesktopAnimationWidget', () => {
    renderWidget();
    assert.partialDeepStrictEqual(desktopCapture, {
      endDate,
      hasSubdailyLayers: false,
      interval: 'day',
      isPlaying: false,
      looping: false,
      minDate: defaultProps.minDate,
      maxDate: defaultProps.maxDate,
      numberOfFrames: 10,
      playDisabled: false,
      sliderLabel: 'Frames Per Second',
      startDate,
      subDailyMode: false,
    });
  });

  it('passes expected props to MobileAnimationWidget', () => {
    renderWidget({ isMobile: true });
    assert.partialDeepStrictEqual(mobileCapture, {
      endDate,
      hasSubdailyLayers: false,
      isPlaying: false,
      looping: false,
      playDisabled: false,
      startDate,
      subDailyMode: false,
    });
  });

  it('passes expected props to CollapsedAnimationWidget', () => {
    renderWidget({ isCollapsed: true });
    assert.partialDeepStrictEqual(collapsedCapture, {
      isPlaying: false,
      playDisabled: false,
      isMobile: false,
    });
  });
});

describe('mapStateToProps', () => {
  const buildMockState = (overrides = {}) => ({
    compare: { active: false, activeString: 'active', ...(overrides.compare || {}) },
    animation: {
      startDate: new Date('2021-01-01'),
      endDate: new Date('2021-03-01'),
      speed: 3,
      loop: false,
      isPlaying: false,
      isActive: true,
      isCollapsed: false,
      autoplay: false,
      ...(overrides.animation || {}),
    },
    date: {
      customSelected: false,
      autoSelected: false,
      delta: 1,
      customDelta: null,
      appNow: new Date('2021-06-01'),
      animationCustomModalOpen: false,
      interval: 1,
      customInterval: 3,
      ...(overrides.date || {}),
    },
    embed: { isEmbedModeActive: false, ...(overrides.embed || {}) },
    sidebar: { activeTab: 'layers', ...(overrides.sidebar || {}) },
    modal: { isOpen: false, id: '', ...(overrides.modal || {}) },
    config: { startDate: '2020-01-01', ...(overrides.config || {}) },
    map: { ui: { selected: { frameState_: true } }, ...(overrides.map || {}) },
    screenSize: {
      isMobileDevice: false,
      isMobilePhone: false,
      isMobileTablet: false,
      breakpoints: {},
      screenWidth: 1024,
      screenHeight: 768,
      orientation: 'landscape',
      ...(overrides.screenSize || {}),
    },
    ui: {
      isDistractionFreeModeActive: false,
      isKioskModeActive: false,
      animationAvailabilityChecked: false,
      eic: null,
      ...(overrides.ui || {}),
    },
    proj: {},
    layers: {
      active: { layers: [] },
      ...(overrides.layers || {}),
    },
  });

  const callMSP = (stateOverrides = {}) => capturedMapStateToProps(buildMockState(stateOverrides));

  beforeEach(() => {
    const { subdailyLayersActive, getAllActiveLayers, dateRange } = require('../../modules/layers/selectors');
    const { getNumberOfSteps, snapToIntervalDelta } = require('../../modules/animation/util');
    const { getSelectedDate } = require('../../modules/date/selectors');
    subdailyLayersActive.mock.mockImplementation(() => false);
    getAllActiveLayers.mock.mockImplementation(returns([]));
    dateRange.mock.mockImplementation(() => null);
    getNumberOfSteps.mock.mockImplementation(() => 10);
    getSelectedDate.mock.mockImplementation(returns(new Date('2021-01-15')));
    snapToIntervalDelta.mock.mockImplementation(returns(new Date('2021-01-15')));
  });

  it('returns isActive true when all conditions met', () => {
    assert.equal(callMSP().isActive, true);
  });

  it('returns isActive false when compare is active', () => {
    assert.equal(callMSP({ compare: { active: true } }).isActive, false);
  });

  it('returns isActive false when sidebar tab is download', () => {
    assert.equal(callMSP({ sidebar: { activeTab: 'download' } }).isActive, false);
  });

  it('returns isActive false when TOOLBAR_SNAPSHOT modal is open', () => {
    assert.equal(callMSP({ modal: { isOpen: true, id: 'TOOLBAR_SNAPSHOT' } }).isActive, false);
  });

  it('returns isActive false when map frameState_ is falsy', () => {
    assert.ok(!callMSP({ map: { ui: { selected: {} } } }).isActive);
  });

  it('returns isActive false when animation.isActive is false', () => {
    assert.equal(callMSP({ animation: { startDate: new Date('2021-01-01'), endDate: new Date('2021-03-01'), speed: 3, loop: false, isPlaying: false, isActive: false, isCollapsed: false, autoplay: false } }).isActive, false);
  });

  it('maps startDate, endDate, speedRedux, looping, isPlaying from animation state', () => {
    const result = callMSP();
    assert.deepEqual(result.startDate, new Date('2021-01-01'));
    assert.deepEqual(result.endDate, new Date('2021-03-01'));
    assert.equal(result.speedRedux, 3);
    assert.equal(result.looping, false);
    assert.equal(result.isPlaying, false);
  });

  it('maps appNow, animationCustomModalOpen, autoplay from date state', () => {
    const result = callMSP();
    assert.deepEqual(result.appNow, new Date('2021-06-01'));
    assert.equal(result.animationCustomModalOpen, false);
    assert.equal(result.autoplay, false);
  });

  it('checkAnimationAvailability is true when eic=sa, kiosk, not checked, playing', () => {
    const result = callMSP({
      ui: { isDistractionFreeModeActive: false, isKioskModeActive: true, animationAvailabilityChecked: false, eic: 'sa' },
      animation: { startDate: new Date('2021-01-01'), endDate: new Date('2021-03-01'), speed: 3, loop: false, isPlaying: true, isActive: true, isCollapsed: false, autoplay: false },
    });
    assert.equal(result.checkAnimationAvailability, true);
  });

  it('checkAnimationAvailability is true when eic=da', () => {
    const result = callMSP({
      ui: { isDistractionFreeModeActive: false, isKioskModeActive: true, animationAvailabilityChecked: false, eic: 'da' },
      animation: { startDate: new Date('2021-01-01'), endDate: new Date('2021-03-01'), speed: 3, loop: false, isPlaying: true, isActive: true, isCollapsed: false, autoplay: false },
    });
    assert.equal(result.checkAnimationAvailability, true);
  });

  it('checkAnimationAvailability is false when already checked', () => {
    const result = callMSP({
      ui: { isDistractionFreeModeActive: false, isKioskModeActive: true, animationAvailabilityChecked: true, eic: 'sa' },
      animation: { startDate: new Date('2021-01-01'), endDate: new Date('2021-03-01'), speed: 3, loop: false, isPlaying: true, isActive: true, isCollapsed: false, autoplay: false },
    });
    assert.equal(result.checkAnimationAvailability, false);
  });

  it('checkAnimationAvailability is false when not playing', () => {
    const result = callMSP({
      ui: { isDistractionFreeModeActive: false, isKioskModeActive: true, animationAvailabilityChecked: false, eic: 'sa' },
    });
    assert.equal(result.checkAnimationAvailability, false);
  });

  it('caps interval to day when no subdaily layers and interval > 3', () => {
    // interval 4 capped to 3, TIME_SCALE_FROM_NUMBER[3] = 'day'
    const result = callMSP({ date: { customSelected: false, autoSelected: false, delta: 1, customDelta: null, appNow: new Date('2021-06-01'), animationCustomModalOpen: false, interval: 4, customInterval: 3 } });
    assert.equal(result.interval, 'day');
  });

  it('does not cap interval when subdaily layers are active', () => {
    const { subdailyLayersActive } = require('../../modules/layers/selectors');
    subdailyLayersActive.mock.mockImplementation(() => true);
    const result = callMSP({ date: { customSelected: false, autoSelected: false, delta: 1, customDelta: null, appNow: new Date('2021-06-01'), animationCustomModalOpen: false, interval: 4, customInterval: 4 } });
    assert.equal(result.interval, 'hour');
    assert.equal(result.subDailyMode, true);
  });

  it('uses customDelta when customSelected is true and customDelta is set', () => {
    const result = callMSP({ date: { customSelected: true, autoSelected: false, delta: 1, customDelta: 5, appNow: new Date('2021-06-01'), animationCustomModalOpen: false, interval: 1, customInterval: 4 } });
    assert.equal(result.delta, 5);
  });

  it('falls back to delta when customSelected but customDelta is null', () => {
    const result = callMSP({ date: { customSelected: true, autoSelected: false, delta: 2, customDelta: null, appNow: new Date('2021-06-01'), animationCustomModalOpen: false, interval: 1, customInterval: 3 } });
    assert.equal(result.delta, 2);
  });

  it('sets maxDate to layerDateRange.end when it exceeds appNow', () => {
    const { dateRange } = require('../../modules/layers/selectors');
    const futureEnd = new Date('2030-01-01');
    dateRange.mock.mockImplementation(returns({ end: futureEnd }));
    assert.equal(callMSP().maxDate, futureEnd);
  });

  it('sets maxDate to appNow when no layer date range', () => {
    assert.deepEqual(callMSP().maxDate, new Date('2021-06-01'));
  });

  it('hasFutureLayers is true when a layer has futureTime', () => {
    const { getAllActiveLayers } = require('../../modules/layers/selectors');
    getAllActiveLayers.mock.mockImplementation(returns([{ futureTime: '2030-01-01' }]));
    assert.equal(callMSP().hasFutureLayers, true);
  });

  it('hasFutureLayers is false when no layer has futureTime', () => {
    assert.equal(callMSP().hasFutureLayers, false);
  });

  it('playDisabled is true when numberOfFrames >= 300 on desktop', () => {
    const { getNumberOfSteps } = require('../../modules/animation/util');
    getNumberOfSteps.mock.mockImplementation(() => 300);
    assert.equal(callMSP().playDisabled, true);
  });

  it('playDisabled is true when numberOfFrames >= 50 on mobile', () => {
    const { getNumberOfSteps } = require('../../modules/animation/util');
    getNumberOfSteps.mock.mockImplementation(() => 50);
    const result = callMSP({ screenSize: { isMobileDevice: true, isMobilePhone: true, isMobileTablet: false, breakpoints: {}, screenWidth: 375, screenHeight: 667, orientation: 'portrait' } });
    assert.equal(result.playDisabled, true);
  });

  it('playDisabled is true when numberOfFrames === 1', () => {
    const { getNumberOfSteps } = require('../../modules/animation/util');
    getNumberOfSteps.mock.mockImplementation(() => 1);
    assert.equal(callMSP().playDisabled, true);
  });

  it('playDisabled is false for valid frame count', () => {
    assert.equal(callMSP().playDisabled, false);
  });

  it('subDailyMode is true when interval > 3 and hasSubdailyLayers', () => {
    const { subdailyLayersActive } = require('../../modules/layers/selectors');
    subdailyLayersActive.mock.mockImplementation(() => true);
    const result = callMSP({ date: { customSelected: false, autoSelected: false, delta: 1, customDelta: null, appNow: new Date('2021-06-01'), animationCustomModalOpen: false, interval: 4, customInterval: 4 } });
    assert.equal(result.subDailyMode, true);
  });

  it('subDailyMode is false when interval <= 3', () => {
    assert.equal(callMSP().subDailyMode, false);
  });

  it('snappedCurrentDate is currentDate when numberOfFrames >= frameLimit', () => {
    const { getNumberOfSteps, snapToIntervalDelta } = require('../../modules/animation/util');
    const { getSelectedDate } = require('../../modules/date/selectors');
    const currentDate = new Date('2021-01-15');
    getNumberOfSteps.mock.mockImplementation(() => 300);
    getSelectedDate.mock.mockImplementation(returns(currentDate));
    const result = callMSP();
    assert.equal(result.snappedCurrentDate, currentDate);
    assert.equal(snapToIntervalDelta.mock.callCount(), 0);
  });

  it('snappedCurrentDate uses snapToIntervalDelta when numberOfFrames < frameLimit', () => {
    const { snapToIntervalDelta } = require('../../modules/animation/util');
    const snapped = new Date('2021-01-10');
    snapToIntervalDelta.mock.mockImplementation(returns(snapped));
    const result = callMSP();
    assert.equal(result.snappedCurrentDate, snapped);
    assert.ok(snapToIntervalDelta.mock.callCount() > 0);
  });

  it('maps screenSize fields correctly', () => {
    const result = callMSP();
    assert.equal(result.isMobile, false);
    assert.equal(result.screenWidth, 1024);
    assert.equal(result.screenHeight, 768);
    assert.equal(result.isLandscape, true);
    assert.equal(result.isPortrait, false);
  });

  it('maps portrait mobile screenSize correctly', () => {
    const result = callMSP({ screenSize: { isMobileDevice: true, isMobilePhone: true, isMobileTablet: false, breakpoints: {}, screenWidth: 812, screenHeight: 375, orientation: 'portrait' } });
    assert.equal(result.isMobile, true);
    assert.equal(result.isPortrait, true);
    assert.equal(result.isLandscape, false);
  });

  it('promiseImageryForTime calls the util function when invoked', () => {
    const result = callMSP();
    assert.equal(typeof result.promiseImageryForTime, 'function');
    result.promiseImageryForTime(new Date('2021-01-01'));
    const { promiseImageryForTime: promiseUtil } = require('../../modules/map/util');
    assert.ok(promiseUtil.mock.callCount() > 0);
  });

  it('maps isEmbedModeActive from embed state', () => {
    assert.equal(callMSP({ embed: { isEmbedModeActive: true } }).isEmbedModeActive, true);
  });

  it('maps autoSelected from date state', () => {
    const result = callMSP({ date: { customSelected: false, autoSelected: true, delta: 1, customDelta: null, appNow: new Date('2021-06-01'), animationCustomModalOpen: false, interval: 1, customInterval: 3 } });
    assert.equal(result.autoSelected, true);
  });

  it('customInterval defaults to 3 when null', () => {
    const result = callMSP({ date: { customSelected: false, autoSelected: false, delta: 1, customDelta: null, appNow: new Date('2021-06-01'), animationCustomModalOpen: false, interval: 1, customInterval: null } });
    assert.equal(result.customInterval, 3);
  });

  it('customDelta defaults to 1 when null', () => {
    assert.equal(callMSP().customDelta, 1);
  });

  it('maps isCollapsed, isKioskModeActive, isDistractionFreeModeActive', () => {
    const result = callMSP({
      animation: { startDate: new Date('2021-01-01'), endDate: new Date('2021-03-01'), speed: 3, loop: false, isPlaying: false, isActive: true, isCollapsed: true, autoplay: false },
      ui: {
        isDistractionFreeModeActive: true,
        isKioskModeActive: true,
        animationAvailabilityChecked: false,
        eic: null,
      },
    });
    assert.equal(result.isCollapsed, true);
    assert.equal(result.isKioskModeActive, true);
    assert.equal(result.isDistractionFreeModeActive, true);
  });

  it('maps sliderLabel as Frames Per Second', () => {
    assert.equal(callMSP().sliderLabel, 'Frames Per Second');
  });

  it('maps layers from layers.active.layers', () => {
    const myLayers = [{ id: 'layer1' }];
    assert.equal(callMSP({ layers: { active: { layers: myLayers } } }).layers, myLayers);
  });
});

describe('mapDispatchToProps', () => {
  let dispatch;

  beforeEach(() => {
    dispatch = mock.fn();
  });

  const callMDP = () => capturedMapDispatchToProps(dispatch);

  it('selectDate dispatches selectDateAction', () => {
    callMDP().selectDate(new Date('2021-01-01'));
    assertCalledWith(dispatch, { type: 'SELECT_DATE' });
  });

  it('onClose dispatches onCloseAction', () => {
    callMDP().onClose();
    assertCalledWith(dispatch, { type: 'CLOSE' });
  });

  it('onPushPlay dispatches play action', () => {
    callMDP().onPushPlay();
    assertCalledWith(dispatch, { type: 'PLAY' });
  });

  it('onPushPause dispatches stop action', () => {
    callMDP().onPushPause();
    assertCalledWith(dispatch, { type: 'STOP' });
  });

  it('onPushLoop dispatches toggleLooping action', () => {
    callMDP().onPushLoop();
    assertCalledWith(dispatch, { type: 'TOGGLE_LOOPING' });
  });

  it('toggleCustomModal dispatches toggleCustomModal action', () => {
    callMDP().toggleCustomModal(true, 'INTERVAL');
    assertCalledWith(dispatch, { type: 'TOGGLE_CUSTOM_MODAL' });
  });

  it('onSlide dispatches changeFrameRate action', () => {
    callMDP().onSlide(5);
    assertCalledWith(dispatch, { type: 'CHANGE_FRAME_RATE' });
  });

  it('onIntervalSelect dispatches selectInterval action', () => {
    callMDP().onIntervalSelect(1, 'day', false);
    assertCalledWith(dispatch, { type: 'SELECT_INTERVAL' });
  });

  it('onUpdateStartDate dispatches changeStartDate action', () => {
    callMDP().onUpdateStartDate(new Date('2021-01-01'));
    assertCalledWith(dispatch, { type: 'CHANGE_START_DATE' });
  });

  it('onUpdateEndDate dispatches changeEndDate action', () => {
    callMDP().onUpdateEndDate(new Date('2021-03-01'));
    assertCalledWith(dispatch, { type: 'CHANGE_END_DATE' });
  });

  it('onUpdateStartAndEndDate dispatches changeStartAndEndDate action', () => {
    callMDP().onUpdateStartAndEndDate(new Date('2021-01-01'), new Date('2021-03-01'));
    assertCalledWith(dispatch, { type: 'CHANGE_START_AND_END_DATE' });
  });

  it('onToggleAnimationCollapse dispatches toggleAnimationCollapse action', () => {
    callMDP().onToggleAnimationCollapse();
    assertCalledWith(dispatch, { type: 'TOGGLE_ANIMATION_COLLAPSE' });
  });
});
