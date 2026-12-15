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
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('lodash', {
  cache: true,
  exports: {
    debounce: mock.fn((fn) => fn),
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
mock.module('../../components/timeline/date-util', {
  cache: true,
  exports: {
    getISODateFormatted: mock.fn((date) => (date ? date.toISOString().split('T')[0] : '')),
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
mock.module('../../components/timeline/custom-interval-selector/mobile-custom-interval-selector', {
  cache: true,
  exports: {
    default: (() => {
      const capture = {};
      const MockMobileCustomIntervalSelector = (props) => {
        Object.assign(capture, props);
        return <div data-testid="mobile-custom-interval-selector" />;
      };
      MockMobileCustomIntervalSelector.capture = capture;
      return { __esModule: true, default: MockMobileCustomIntervalSelector };
    })(),
  },
});
mock.module('../../components/timeline/mobile-date-picker', {
  cache: true,
  exports: {
    default: (() => {
      const captures = [];
      const MockMobileDatePicker = (props) => {
        captures.push({ ...props });
        return <div data-testid="mobile-date-picker" />;
      };
      MockMobileDatePicker.captures = captures;
      return { __esModule: true, default: MockMobileDatePicker };
    })(),
  },
});

const { default: MobileAnimationWidget } = require('./mobile-animation-widget');

let loopButtonCapture;

let mobileCustomIntervalCapture;

let mobileDatePickerCaptures;

before(() => {
  loopButtonCapture = require('../../components/animation-widget/loop-button').default.capture;
  mobileCustomIntervalCapture = require('../../components/timeline/custom-interval-selector/mobile-custom-interval-selector').default.capture;
  mobileDatePickerCaptures = require('../../components/timeline/mobile-date-picker').default.captures;
});

let defaultProps;

beforeEach(() => {
  clearAllMocks();
  Object.keys(loopButtonCapture).forEach((k) => delete loopButtonCapture[k]);
  Object.keys(mobileCustomIntervalCapture).forEach((k) => delete mobileCustomIntervalCapture[k]);
  mobileDatePickerCaptures.length = 0;

  defaultProps = {
    breakpoints: { small: 768 },
    endDate: new Date('2023-01-10T00:00:00.000Z'),
    hasSubdailyLayers: false,
    isEmbedModeActive: false,
    isLandscape: false,
    isMobile: true,
    isMobilePhone: false,
    isMobileTablet: false,
    isPlaying: false,
    isPortrait: false,
    looping: false,
    maxDate: new Date('2023-12-31T00:00:00.000Z'),
    minDate: new Date('2020-01-01T00:00:00.000Z'),
    onLoop: mock.fn(),
    onSlide: mock.fn(),
    onUpdateEndDate: mock.fn(),
    onUpdateStartDate: mock.fn(),
    playDisabled: false,
    selectDate: mock.fn(),
    screenHeight: 900,
    screenWidth: 1024,
    setSpeed: mock.fn(),
    sliderLabel: 'FPS',
    speed: 5,
    startDate: new Date('2023-01-01T00:00:00.000Z'),
    subDailyMode: false,
    toggleCollapse: mock.fn(),
  };
});

const renderWidget = (overrides = {}) => render(
  <MobileAnimationWidget {...defaultProps} {...overrides} />,
);

describe('MobileAnimationWidget rendering', () => {
  test('renders all major child components', () => {
    renderWidget();
    assertInDocument(screen.getByTestId('loop-button'));
    assertInDocument(screen.getByTestId('mobile-custom-interval-selector'));
    assert.equal(screen.getAllByTestId('mobile-date-picker').length, 2);
    assertInDocument(screen.getByTestId('fa-icon-times'));
  });

  test('renders Loop label text', () => {
    renderWidget();
    assertInDocument(screen.getByText('Loop'));
  });

  test('renders Start Date and End Date labels', () => {
    renderWidget();
    assertInDocument(screen.getByText('Start Date'));
    assertInDocument(screen.getByText('End Date'));
  });

  test('renders speed and sliderLabel in slider label span', () => {
    const { container } = renderWidget({ speed: 3, sliderLabel: 'FPS' });
    const label = container.querySelector('.wv-slider-label');
    assert.ok(label.textContent.includes('3'));
    assert.ok(label.textContent.includes('FPS'));
  });

  test('renders warning message text', () => {
    renderWidget();
    assertInDocument(screen.getByText(/Too many animation frames/));
  });
});

describe('MobileAnimationWidget getMobileIDs', () => {
  test('returns mobile-phone-landscape for isMobilePhone + isLandscape', () => {
    const { container } = renderWidget({ isMobilePhone: true, isLandscape: true });
    assertInDocument(container.querySelector('#mobile-animation-widget-mobile-phone-landscape'));
  });

  test('returns mobile-phone-landscape for small screenHeight non-phone non-tablet', () => {
    const { container } = renderWidget({
      isMobilePhone: false,
      isMobileTablet: false,
      screenHeight: 700,
    });
    assertInDocument(container.querySelector('#mobile-animation-widget-mobile-phone-landscape'));
  });

  test('returns mobile-phone-portrait for isMobilePhone + isPortrait', () => {
    const { container } = renderWidget({ isMobilePhone: true, isPortrait: true });
    assertInDocument(container.querySelector('#mobile-animation-widget-mobile-phone-portrait'));
  });

  test('returns mobile-phone-portrait for narrow screenWidth non-phone non-tablet', () => {
    const { container } = renderWidget({
      isMobilePhone: false,
      isMobileTablet: false,
      screenWidth: 500,
      screenHeight: 900,
    });
    assertInDocument(container.querySelector('#mobile-animation-widget-mobile-phone-portrait'));
  });

  test('returns tablet for isMobileTablet', () => {
    const { container } = renderWidget({ isMobileTablet: true });
    assertInDocument(container.querySelector('#mobile-animation-widget-tablet'));
  });

  test('returns tablet when screenWidth <= breakpoints.small', () => {
    const { container } = renderWidget({
      isMobilePhone: false,
      isMobileTablet: false,
      screenWidth: 768,
      breakpoints: { small: 768 },
      screenHeight: 900,
    });
    assertInDocument(container.querySelector('#mobile-animation-widget-tablet'));
  });

  test('returns undefined for desktop-sized non-mobile', () => {
    const { container } = renderWidget({
      isMobilePhone: false,
      isMobileTablet: false,
      screenWidth: 1024,
      screenHeight: 900,
    });
    assertInDocument(container.querySelector('#mobile-animation-widget-undefined'));
  });
});

describe('MobileAnimationWidget CSS classes', () => {
  test('inner widget has subdaily class when subDailyMode is true', () => {
    const { container } = renderWidget({ subDailyMode: true });
    assertHasClass(container.querySelector('#wv-animation-widget'), 'subdaily');
  });

  test('inner widget does not have subdaily class when subDailyMode is false', () => {
    const { container } = renderWidget({ subDailyMode: false });
    assertNotHasClass(container.querySelector('#wv-animation-widget'), 'subdaily');
  });
});

describe('MobileAnimationWidget header justifyContent', () => {
  test('header uses flex-end when isEmbedModeActive is false', () => {
    const { container } = renderWidget({ isEmbedModeActive: false });
    const header = container.querySelector('.mobile-animation-header');
    assert.equal(header.style.justifyContent, 'flex-end');
  });

  test('header uses flex-start when isEmbedModeActive is true', () => {
    const { container } = renderWidget({ isEmbedModeActive: true });
    const header = container.querySelector('.mobile-animation-header');
    assert.equal(header.style.justifyContent, 'flex-start');
  });
});

describe('MobileAnimationWidget warning message', () => {
  test('warning span has id when playDisabled is true', () => {
    const { container } = renderWidget({ playDisabled: true });
    assertInDocument(container.querySelector('#mobile-animation-warning-message'));
  });

  test('warning span has no id when playDisabled is false', () => {
    const { container } = renderWidget({ playDisabled: false });
    assertNotInDocument(container.querySelector('#mobile-animation-warning-message'));
  });
});

describe('MobileAnimationWidget close button', () => {
  test('clicking close button calls toggleCollapse', () => {
    renderWidget();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    assert.equal(defaultProps.toggleCollapse.mock.callCount(), 1);
  });
});

describe('MobileAnimationWidget FPS slider', () => {
  test('slider has correct attributes', () => {
    renderWidget({ speed: 3 });
    const slider = screen.getByRole('slider');
    assertHasAttribute(slider, 'step', '0.5');
    assertHasAttribute(slider, 'min', '0.5');
    assertHasAttribute(slider, 'max', '10');
    assertHasValue(slider, '3');
  });

  test('slider is disabled when isPlaying', () => {
    renderWidget({ isPlaying: true });
    assertDisabled(screen.getByRole('slider'));
  });

  test('slider is enabled when not playing', () => {
    renderWidget({ isPlaying: false });
    assertEnabled(screen.getByRole('slider'));
  });

  test('slider onChange calls setSpeed with parsed float', () => {
    renderWidget({ speed: 5 });
    fireEvent.change(screen.getByRole('slider'), { target: { value: '7.5' } });
    assertCalledWith(defaultProps.setSpeed, 7.5);
  });

  test('slider onChange calls onSlide with the current speed prop', () => {
    renderWidget({ speed: 5 });
    fireEvent.change(screen.getByRole('slider'), { target: { value: '7.5' } });
    assertCalledWith(defaultProps.onSlide, 5);
  });
});

describe('MobileAnimationWidget LoopButton props', () => {
  test('passes looping prop', () => {
    renderWidget({ looping: true });
    assert.equal(loopButtonCapture.looping, true);
  });

  test('passes onLoop prop', () => {
    renderWidget();
    assert.equal(loopButtonCapture.onLoop, defaultProps.onLoop);
  });

  test('passes isMobile prop', () => {
    renderWidget({ isMobile: true });
    assert.equal(loopButtonCapture.isMobile, true);
  });
});

describe('MobileAnimationWidget MobileCustomIntervalSelector props', () => {
  test('passes hasSubdailyLayers', () => {
    renderWidget({ hasSubdailyLayers: true });
    assert.equal(mobileCustomIntervalCapture.hasSubdailyLayers, true);
  });
});

describe('MobileAnimationWidget MobileDatePicker props', () => {
  test('start picker receives startDate as date', () => {
    renderWidget();
    assert.equal(mobileDatePickerCaptures[0].date, defaultProps.startDate);
  });

  test('start picker startDateLimit is formatted minDate', () => {
    renderWidget();
    assert.equal(mobileDatePickerCaptures[0].startDateLimit, '2020-01-01');
  });

  test('start picker endDateLimit is formatted endDate', () => {
    renderWidget();
    assert.equal(mobileDatePickerCaptures[0].endDateLimit, '2023-01-10');
  });

  test('start picker passes hasSubdailyLayers and isMobile', () => {
    renderWidget({ hasSubdailyLayers: true, isMobile: true });
    assert.equal(mobileDatePickerCaptures[0].hasSubdailyLayers, true);
    assert.equal(mobileDatePickerCaptures[0].isMobile, true);
  });

  test('end picker receives endDate as date', () => {
    renderWidget();
    assert.equal(mobileDatePickerCaptures[1].date, defaultProps.endDate);
  });

  test('end picker startDateLimit is formatted startDate', () => {
    renderWidget();
    assert.equal(mobileDatePickerCaptures[1].startDateLimit, '2023-01-01');
  });

  test('end picker endDateLimit is formatted maxDate', () => {
    renderWidget();
    assert.equal(mobileDatePickerCaptures[1].endDateLimit, '2023-12-31');
  });
});

describe('MobileAnimationWidget date change callbacks', () => {
  test('start picker onDateChange calls selectDate and onUpdateStartDate with Date object', () => {
    renderWidget();
    const dateStr = '2023-03-15';
    mobileDatePickerCaptures[0].onDateChange(dateStr);
    assertCalledWith(defaultProps.selectDate, new Date(dateStr));
    assertCalledWith(defaultProps.onUpdateStartDate, new Date(dateStr));
  });

  test('end picker onDateChange calls selectDate and onUpdateEndDate with Date object', () => {
    renderWidget();
    const dateStr = '2023-06-20';
    mobileDatePickerCaptures[1].onDateChange(dateStr);
    assertCalledWith(defaultProps.selectDate, new Date(dateStr));
    assertCalledWith(defaultProps.onUpdateEndDate, new Date(dateStr));
  });

  test('start picker callback does not call onUpdateEndDate', () => {
    renderWidget();
    mobileDatePickerCaptures[0].onDateChange('2023-03-15');
    assert.equal(defaultProps.onUpdateEndDate.mock.callCount(), 0);
  });

  test('end picker callback does not call onUpdateStartDate', () => {
    renderWidget();
    mobileDatePickerCaptures[1].onDateChange('2023-06-20');
    assert.equal(defaultProps.onUpdateStartDate.mock.callCount(), 0);
  });
});
