/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, test, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  assertDisabled,
  assertEnabled,
  assertHasAttribute,
  assertHasClass,
  assertHasValue,
  assertInDocument,
  assertNotHasClass,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('react-draggable', {
  cache: true,
  exports: {
    default: (() => {
      const capture = {};
      const MockDraggable = ({ children, ...props }) => {
        Object.assign(capture, props);
        return children;
      };
      MockDraggable.draggableCapture = capture;
      return { __esModule: true, default: MockDraggable };
    })(),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, onClick, className }) => (
      <svg data-testid={`fa-icon-${icon}`} className={className} onClick={onClick} />
    ),
  },
});
mock.module('../../components/animation-widget/play-button', {
  cache: true,
  exports: {
    default: (() => {
      const capture = {};
      const MockPlayButton = (props) => {
        Object.assign(capture, props);
        return <div data-testid="play-button" />;
      };
      MockPlayButton.capture = capture;
      return { __esModule: true, default: MockPlayButton };
    })(),
  },
});
mock.module('../../components/animation-widget/loop-button', {
  cache: true,
  exports: {
    default: (() => {
      const capture = {};
      const MockLoopButton = (props) => {
        Object.assign(capture, props);
        return <div data-testid="loop-button" />;
      };
      MockLoopButton.capture = capture;
      return { __esModule: true, default: MockLoopButton };
    })(),
  },
});
mock.module('../../components/animation-widget/gif-button', {
  cache: true,
  exports: {
    default: (() => {
      const capture = {};
      const MockGifButton = (props) => {
        Object.assign(capture, props);
        return <div data-testid="gif-button" />;
      };
      MockGifButton.capture = capture;
      return { __esModule: true, default: MockGifButton };
    })(),
  },
});
mock.module('../../components/date-selector/date-range-selector', {
  cache: true,
  exports: {
    default: (() => {
      const capture = {};
      const MockDateRangeSelector = (props) => {
        Object.assign(capture, props);
        return <div data-testid="date-range-selector" />;
      };
      MockDateRangeSelector.capture = capture;
      return { __esModule: true, default: MockDateRangeSelector };
    })(),
  },
});
mock.module('../../components/timeline/timeline-controls/timescale-interval-change', {
  cache: true,
  exports: {
    default: (() => {
      const capture = {};
      const MockTimeScaleIntervalChange = (props) => {
        Object.assign(capture, props);
        return <div data-testid="timescale-interval-change" />;
      };
      MockTimeScaleIntervalChange.capture = capture;
      return { __esModule: true, default: MockTimeScaleIntervalChange };
    })(),
  },
});
mock.module('../../components/timeline/custom-interval-selector/custom-interval-selector', {
  cache: true,
  exports: {
    default: (() => {
      const capture = {};
      const MockCustomIntervalSelector = (props) => {
        Object.assign(capture, props);
        return <div data-testid="custom-interval-selector" />;
      };
      MockCustomIntervalSelector.capture = capture;
      return { __esModule: true, default: MockCustomIntervalSelector };
    })(),
  },
});

const { default: DesktopAnimationWidget } = require('./desktop-animation-widget');

let draggableCapture;

let playButtonCapture;

let loopButtonCapture;

let gifButtonCapture;

let dateRangeSelectorCapture;

let timeScaleCapture;

let customIntervalCapture;

before(() => {
  draggableCapture = require('react-draggable').default.draggableCapture;
  playButtonCapture = require('../../components/animation-widget/play-button').default.capture;
  loopButtonCapture = require('../../components/animation-widget/loop-button').default.capture;
  gifButtonCapture = require('../../components/animation-widget/gif-button').default.capture;
  dateRangeSelectorCapture = require('../../components/date-selector/date-range-selector').default.capture;
  timeScaleCapture = require('../../components/timeline/timeline-controls/timescale-interval-change').default.capture;
  customIntervalCapture = require('../../components/timeline/custom-interval-selector/custom-interval-selector').default.capture;
});

const clearCaptures = () => {
  [draggableCapture, playButtonCapture, loopButtonCapture, gifButtonCapture,
    dateRangeSelectorCapture, timeScaleCapture, customIntervalCapture].forEach((cap) => {
    Object.keys(cap).forEach((k) => delete cap[k]);
  });
};

let defaultProps;

beforeEach(() => {
  clearAllMocks();
  clearCaptures();
  defaultProps = {
    animationCustomModalOpen: false,
    customModalType: { ANIMATION: 'ANIMATION' },
    endDate: new Date('2023-01-10'),
    handleDragStart: mock.fn(),
    hasSubdailyLayers: false,
    interval: 'day',
    isDistractionFreeModeActive: false,
    isPlaying: false,
    looping: false,
    maxDate: new Date('2023-12-31'),
    minDate: new Date('2020-01-01'),
    numberOfFrames: 10,
    onClose: mock.fn(),
    onDateChange: mock.fn(),
    onExpandedDrag: mock.fn(),
    onLoop: mock.fn(),
    onPushPause: mock.fn(),
    onPushPlay: mock.fn(),
    onSlide: mock.fn(),
    playDisabled: false,
    toggleCollapse: mock.fn(),
    setSpeed: mock.fn(),
    sliderLabel: 'FPS',
    speed: 5,
    startDate: new Date('2023-01-01'),
    subDailyMode: false,
    widgetPosition: { x: 0, y: 0 },
    zeroDates: mock.fn(),
  };
});

const renderWidget = (overrides = {}) => render(
  <DesktopAnimationWidget {...defaultProps} {...overrides} />,
);

describe('DesktopAnimationWidget rendering', () => {
  test('renders all child components', () => {
    renderWidget();
    assertInDocument(screen.getByTestId('timescale-interval-change'));
    assertInDocument(screen.getByTestId('custom-interval-selector'));
    assertInDocument(screen.getByTestId('play-button'));
    assertInDocument(screen.getByTestId('loop-button'));
    assertInDocument(screen.getByTestId('gif-button'));
    assertInDocument(screen.getByTestId('date-range-selector'));
    assertInDocument(screen.getByTestId('fa-icon-chevron-down'));
    assertInDocument(screen.getByTestId('fa-icon-times'));
  });

  test('renders header text', () => {
    const { container } = renderWidget();
    const header = container.querySelector('.wv-animation-widget-header');
    assert.ok(header.textContent.includes('Animate Map in'));
    assert.ok(header.textContent.includes('Increments'));
  });

  test('renders speed value and slider label', () => {
    const { container } = renderWidget({ speed: 3, sliderLabel: 'FPS' });
    const label = container.querySelector('.wv-slider-label');
    assert.ok(label.textContent.includes('3'));
    assert.ok(label.textContent.includes('FPS'));
  });
});

describe('DesktopAnimationWidget CSS classes', () => {
  test('wrapper does not have d-none when isDistractionFreeModeActive is false', () => {
    const { container } = renderWidget({ isDistractionFreeModeActive: false });
    assertNotHasClass(container.querySelector('.wv-animation-widget-wrapper'), 'd-none');
  });

  test('wrapper has d-none when isDistractionFreeModeActive is true', () => {
    const { container } = renderWidget({ isDistractionFreeModeActive: true });
    assertHasClass(container.querySelector('.wv-animation-widget-wrapper'), 'd-none');
  });

  test('inner widget does not have subdaily class when subDailyMode is false', () => {
    const { container } = renderWidget({ subDailyMode: false });
    assertNotHasClass(container.querySelector('#wv-animation-widget'), 'subdaily');
  });

  test('inner widget has subdaily class when subDailyMode is true', () => {
    const { container } = renderWidget({ subDailyMode: true });
    assertHasClass(container.querySelector('#wv-animation-widget'), 'subdaily');
  });

  test('chevron-down icon has wv-minimize class', () => {
    renderWidget();
    assertHasClass(screen.getByTestId('fa-icon-chevron-down'), 'wv-minimize');
  });

  test('times icon has wv-close class', () => {
    renderWidget();
    assertHasClass(screen.getByTestId('fa-icon-times'), 'wv-close');
  });
});

describe('DesktopAnimationWidget Draggable props', () => {
  test('passes widgetPosition as position', () => {
    const position = { x: 50, y: 100 };
    renderWidget({ widgetPosition: position });
    assert.deepEqual(draggableCapture.position, position);
  });

  test('passes handleDragStart as onStart', () => {
    renderWidget();
    assert.equal(draggableCapture.onStart, defaultProps.handleDragStart);
  });

  test('passes onExpandedDrag as onDrag', () => {
    renderWidget();
    assert.equal(draggableCapture.onDrag, defaultProps.onExpandedDrag);
  });

  test('passes "body" as bounds', () => {
    renderWidget();
    assert.equal(draggableCapture.bounds, 'body');
  });

  test('passes ".no-drag, .date-arrows" as cancel', () => {
    renderWidget();
    assert.equal(draggableCapture.cancel, '.no-drag, .date-arrows');
  });

  test('passes ".wv-animation-widget-header" as handle', () => {
    renderWidget();
    assert.equal(draggableCapture.handle, '.wv-animation-widget-header');
  });
});

describe('DesktopAnimationWidget TimeScaleIntervalChange props', () => {
  test('passes interval as timeScaleChangeUnit', () => {
    renderWidget({ interval: 'month' });
    assert.equal(timeScaleCapture.timeScaleChangeUnit, 'month');
  });

  test('passes hasSubdailyLayers', () => {
    renderWidget({ hasSubdailyLayers: true });
    assert.equal(timeScaleCapture.hasSubdailyLayers, true);
  });

  test('passes customModalType.ANIMATION as modalType', () => {
    renderWidget({ customModalType: { ANIMATION: 'ANIMATION' } });
    assert.equal(timeScaleCapture.modalType, 'ANIMATION');
  });

  test('passes isPlaying as isDisabled', () => {
    renderWidget({ isPlaying: true });
    assert.equal(timeScaleCapture.isDisabled, true);
  });

  test('isDisabled is false when not playing', () => {
    renderWidget({ isPlaying: false });
    assert.equal(timeScaleCapture.isDisabled, false);
  });
});

describe('DesktopAnimationWidget CustomIntervalSelector props', () => {
  test('passes animationCustomModalOpen as modalOpen', () => {
    renderWidget({ animationCustomModalOpen: true });
    assert.equal(customIntervalCapture.modalOpen, true);
  });

  test('passes hasSubdailyLayers', () => {
    renderWidget({ hasSubdailyLayers: true });
    assert.equal(customIntervalCapture.hasSubdailyLayers, true);
  });
});

describe('DesktopAnimationWidget PlayButton props', () => {
  test('passes isPlaying as playing', () => {
    renderWidget({ isPlaying: true });
    assert.equal(playButtonCapture.playing, true);
  });

  test('passes onPushPlay as play', () => {
    renderWidget();
    assert.equal(playButtonCapture.play, defaultProps.onPushPlay);
  });

  test('passes onPushPause as pause', () => {
    renderWidget();
    assert.equal(playButtonCapture.pause, defaultProps.onPushPause);
  });

  test('passes playDisabled as isDisabled', () => {
    renderWidget({ playDisabled: true });
    assert.equal(playButtonCapture.isDisabled, true);
  });
});

describe('DesktopAnimationWidget LoopButton props', () => {
  test('passes looping', () => {
    renderWidget({ looping: true });
    assert.equal(loopButtonCapture.looping, true);
  });

  test('passes onLoop', () => {
    renderWidget();
    assert.equal(loopButtonCapture.onLoop, defaultProps.onLoop);
  });
});

describe('DesktopAnimationWidget GifButton props', () => {
  test('passes zeroDates', () => {
    renderWidget();
    assert.equal(gifButtonCapture.zeroDates, defaultProps.zeroDates);
  });

  test('passes numberOfFrames', () => {
    renderWidget({ numberOfFrames: 25 });
    assert.equal(gifButtonCapture.numberOfFrames, 25);
  });
});

describe('DesktopAnimationWidget DateRangeSelector props', () => {
  test('passes idSuffix as animation-widget', () => {
    renderWidget();
    assert.equal(dateRangeSelectorCapture.idSuffix, 'animation-widget');
  });

  test('passes startDate', () => {
    const startDate = new Date('2023-03-01');
    renderWidget({ startDate });
    assert.equal(dateRangeSelectorCapture.startDate, startDate);
  });

  test('passes endDate', () => {
    const endDate = new Date('2023-03-31');
    renderWidget({ endDate });
    assert.equal(dateRangeSelectorCapture.endDate, endDate);
  });

  test('passes onDateChange as setDateRange', () => {
    renderWidget();
    assert.equal(dateRangeSelectorCapture.setDateRange, defaultProps.onDateChange);
  });

  test('passes minDate', () => {
    const minDate = new Date('2019-01-01');
    renderWidget({ minDate });
    assert.equal(dateRangeSelectorCapture.minDate, minDate);
  });

  test('passes maxDate', () => {
    const maxDate = new Date('2024-01-01');
    renderWidget({ maxDate });
    assert.equal(dateRangeSelectorCapture.maxDate, maxDate);
  });

  test('passes subDailyMode', () => {
    renderWidget({ subDailyMode: true });
    assert.equal(dateRangeSelectorCapture.subDailyMode, true);
  });

  test('passes isPlaying as isDisabled', () => {
    renderWidget({ isPlaying: true });
    assert.equal(dateRangeSelectorCapture.isDisabled, true);
  });

  test('isDisabled is false when not playing', () => {
    renderWidget({ isPlaying: false });
    assert.equal(dateRangeSelectorCapture.isDisabled, false);
  });
});

describe('DesktopAnimationWidget FPS slider', () => {
  test('slider has correct attributes', () => {
    renderWidget({ speed: 3 });
    const slider = screen.getByRole('slider');
    assertHasAttribute(slider, 'type', 'range');
    assertHasAttribute(slider, 'step', '0.5');
    assertHasAttribute(slider, 'min', '0.5');
    assertHasAttribute(slider, 'max', '10');
    assertHasValue(slider, '3');
  });

  test('slider is disabled when isPlaying is true', () => {
    renderWidget({ isPlaying: true });
    assertDisabled(screen.getByRole('slider'));
  });

  test('slider is enabled when isPlaying is false', () => {
    renderWidget({ isPlaying: false });
    assertEnabled(screen.getByRole('slider'));
  });

  test('onChange calls setSpeed with parsed float value', () => {
    renderWidget({ speed: 5 });
    fireEvent.change(screen.getByRole('slider'), { target: { value: '7.5' } });
    assertCalledWith(defaultProps.setSpeed, 7.5);
  });

  test('onChange calls onSlide with the current speed prop (not the new value)', () => {
    renderWidget({ speed: 5 });
    fireEvent.change(screen.getByRole('slider'), { target: { value: '7.5' } });
    assertCalledWith(defaultProps.onSlide, 5);
  });

  test('onChange with integer string value parses correctly', () => {
    renderWidget({ speed: 2 });
    fireEvent.change(screen.getByRole('slider'), { target: { value: '4' } });
    assertCalledWith(defaultProps.setSpeed, 4);
    assertCalledWith(defaultProps.onSlide, 2);
  });
});

describe('DesktopAnimationWidget icon interactions', () => {
  test('clicking chevron-down calls toggleCollapse', () => {
    renderWidget();
    fireEvent.click(screen.getByTestId('fa-icon-chevron-down'));
    assert.equal(defaultProps.toggleCollapse.mock.callCount(), 1);
  });

  test('clicking times calls onClose', () => {
    renderWidget();
    fireEvent.click(screen.getByTestId('fa-icon-times'));
    assert.equal(defaultProps.onClose.mock.callCount(), 1);
  });
});
