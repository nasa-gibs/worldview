/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, test, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasClass,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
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
mock.module('../../components/animation-widget/play-button', {
  cache: true,
  exports: {
    default: (() => {
      const capture = {};
      const MockPlayButton = (props) => {
        Object.assign(capture, props);
        return <button data-testid="play-button" />;
      };
      MockPlayButton.playButtonCapture = capture;
      return { __esModule: true, default: MockPlayButton };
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

const { default: CollapsedAnimationWidget } = require('./collapsed-animation-widget');

let draggableCapture;

let playButtonCapture;

before(() => {
  const { default: MockDraggable } = require('react-draggable');
  draggableCapture = MockDraggable.draggableCapture;
  const { default: MockPlayButton } = require('../../components/animation-widget/play-button');
  playButtonCapture = MockPlayButton.playButtonCapture;
});

let defaultProps;

beforeEach(() => {
  defaultProps = {
    breakpoints: { small: 768 },
    collapsedWidgetPosition: { x: 10, y: 20 },
    handleDragStart: mock.fn(),
    hasSubdailyLayers: false,
    isDistractionFreeModeActive: false,
    isLandscape: false,
    isMobile: false,
    isMobilePhone: false,
    isMobileTablet: false,
    isPlaying: false,
    isPortrait: false,
    onClose: mock.fn(),
    onCollapsedDrag: mock.fn(),
    onPushPause: mock.fn(),
    onPushPlay: mock.fn(),
    playDisabled: false,
    screenWidth: 1024,
    toggleCollapse: mock.fn(),
  };
  Object.keys(draggableCapture).forEach((k) => delete draggableCapture[k]);
  Object.keys(playButtonCapture).forEach((k) => delete playButtonCapture[k]);
});

const renderWidget = (overrides = {}) => render(
  <CollapsedAnimationWidget {...defaultProps} {...overrides} />,
);

describe('CollapsedAnimationWidget visibility', () => {
  test('renders when isMobile is false and playDisabled is false', () => {
    renderWidget();
    assertInDocument(screen.getByTestId('play-button'));
  });

  test('renders when isMobile is true and playDisabled is false', () => {
    renderWidget({ isMobile: true, playDisabled: false });
    assertInDocument(screen.getByTestId('play-button'));
  });

  test('renders when isMobile is false and playDisabled is true', () => {
    renderWidget({ isMobile: false, playDisabled: true });
    assertInDocument(screen.getByTestId('play-button'));
  });

  test('renders nothing when isMobile and playDisabled are both true', () => {
    renderWidget({ isMobile: true, playDisabled: true });
    assertNotInDocument(screen.queryByTestId('play-button'));
  });
});

describe('CollapsedAnimationWidget CSS classes', () => {
  test('always includes base wrapper classes', () => {
    const { container } = renderWidget();
    const wrapper = container.querySelector('.wv-animation-widget-wrapper');
    assertInDocument(wrapper);
    assertHasClass(wrapper, 'minimized');
  });

  test('adds subdaily class when hasSubdailyLayers is true', () => {
    const { container } = renderWidget({ hasSubdailyLayers: true });
    assertHasClass(container.querySelector('.wv-animation-widget-wrapper'), 'subdaily');
  });

  test('does not add subdaily class when hasSubdailyLayers is false', () => {
    const { container } = renderWidget({ hasSubdailyLayers: false });
    assertNotHasClass(container.querySelector('.wv-animation-widget-wrapper'), 'subdaily');
  });

  test('adds mobile class when isMobile is true', () => {
    const { container } = renderWidget({ isMobile: true });
    assertHasClass(container.querySelector('.wv-animation-widget-wrapper'), 'mobile');
  });

  test('does not add mobile class when isMobile is false', () => {
    const { container } = renderWidget({ isMobile: false });
    assertNotHasClass(container.querySelector('.wv-animation-widget-wrapper'), 'mobile');
  });

  test('adds landscape class when isLandscape is true', () => {
    const { container } = renderWidget({ isLandscape: true });
    assertHasClass(container.querySelector('.wv-animation-widget-wrapper'), 'landscape');
  });

  test('does not add landscape class when isLandscape is false', () => {
    const { container } = renderWidget({ isLandscape: false });
    assertNotHasClass(container.querySelector('.wv-animation-widget-wrapper'), 'landscape');
  });

  test('inner widget div has correct classes', () => {
    const { container } = renderWidget();
    const inner = container.querySelector('#wv-animation-widget');
    assertHasClass(inner, 'wv-animation-widget', 'minimized');
  });
});

describe('CollapsedAnimationWidget getWidgetIDs — desktop default', () => {
  test('returns undefined for desktop (large screen, non-mobile)', () => {
    const { container } = renderWidget();
    assert.equal(container.querySelector('[id^="collapsed-animate-widget"]').id, 'collapsed-animate-widgetundefined');
  });
});

describe('CollapsedAnimationWidget getWidgetIDs — distraction free', () => {
  test('returns phone-portrait-distraction-free when active, portrait, screenWidth < 670', () => {
    const { container } = renderWidget({
      isDistractionFreeModeActive: true,
      isPortrait: true,
      screenWidth: 600,
    });
    assertInDocument(container.querySelector('#collapsed-animate-widget-phone-portrait-distraction-free'));
  });

  test('does not return distraction-free id when screenWidth >= 670', () => {
    const { container } = renderWidget({
      isDistractionFreeModeActive: true,
      isPortrait: true,
      screenWidth: 670,
    });
    assertNotInDocument(container.querySelector('#collapsed-animate-widget-phone-portrait-distraction-free'));
  });
});

describe('CollapsedAnimationWidget getWidgetIDs — phone portrait', () => {
  test('returns phone-portrait when isMobilePhone and isPortrait', () => {
    const { container } = renderWidget({ isMobilePhone: true, isPortrait: true });
    assertInDocument(container.querySelector('#collapsed-animate-widget-phone-portrait'));
  });

  test('returns phone-portrait-subdaily when isMobilePhone, isPortrait, hasSubdailyLayers', () => {
    const { container } = renderWidget({
      isMobilePhone: true,
      isPortrait: true,
      hasSubdailyLayers: true,
    });
    assertInDocument(container.querySelector('#collapsed-animate-widget-phone-portrait-subdaily'));
  });

  test('returns phone-portrait-subdaily for narrow screen with subdaily layers and not tablet', () => {
    const { container } = renderWidget({
      isMobileTablet: false,
      screenWidth: 600,
      hasSubdailyLayers: true,
    });
    assertInDocument(container.querySelector('#collapsed-animate-widget-phone-portrait-subdaily'));
  });

  test('returns phone-portrait for very narrow screen without subdaily layers and not tablet', () => {
    const { container } = renderWidget({
      isMobileTablet: false,
      screenWidth: 500,
      hasSubdailyLayers: false,
    });
    assertInDocument(container.querySelector('#collapsed-animate-widget-phone-portrait'));
  });
});

describe('CollapsedAnimationWidget getWidgetIDs — phone landscape', () => {
  test('returns phone-landscape when isMobilePhone and isLandscape', () => {
    const { container } = renderWidget({ isMobilePhone: true, isLandscape: true });
    assertInDocument(container.querySelector('#collapsed-animate-widget-phone-landscape'));
  });

  test('returns phone-landscape-subdaily when isMobilePhone, isLandscape, hasSubdailyLayers', () => {
    const { container } = renderWidget({
      isMobilePhone: true,
      isLandscape: true,
      hasSubdailyLayers: true,
    });
    assertInDocument(container.querySelector('#collapsed-animate-widget-phone-landscape-subdaily'));
  });
});

describe('CollapsedAnimationWidget getWidgetIDs — tablet portrait', () => {
  test('returns tablet-portrait when isMobileTablet and isPortrait', () => {
    const { container } = renderWidget({ isMobileTablet: true, isPortrait: true });
    assertInDocument(container.querySelector('#collapsed-animate-widget-tablet-portrait'));
  });

  test('returns tablet-portrait-subdaily when isMobileTablet, isPortrait, hasSubdailyLayers', () => {
    const { container } = renderWidget({
      isMobileTablet: true,
      isPortrait: true,
      hasSubdailyLayers: true,
    });
    assertInDocument(container.querySelector('#collapsed-animate-widget-tablet-portrait-subdaily'));
  });

  test('returns tablet-portrait when not phone and screenWidth < breakpoints.small', () => {
    const { container } = renderWidget({
      isMobilePhone: false,
      screenWidth: 600,
      breakpoints: { small: 768 },
    });
    assertInDocument(container.querySelector('#collapsed-animate-widget-tablet-portrait'));
  });
});

describe('CollapsedAnimationWidget getWidgetIDs — tablet landscape', () => {
  test('returns tablet-landscape when isMobileTablet and isLandscape', () => {
    const { container } = renderWidget({ isMobileTablet: true, isLandscape: true });
    assertInDocument(container.querySelector('#collapsed-animate-widget-tablet-landscape'));
  });

  test('returns tablet-landscape-subdaily when isMobileTablet, isLandscape, hasSubdailyLayers', () => {
    const { container } = renderWidget({
      isMobileTablet: true,
      isLandscape: true,
      hasSubdailyLayers: true,
    });
    assertInDocument(container.querySelector('#collapsed-animate-widget-tablet-landscape-subdaily'));
  });
});

describe('CollapsedAnimationWidget Draggable props', () => {
  test('passes collapsedWidgetPosition as position', () => {
    const position = { x: 50, y: 100 };
    renderWidget({ collapsedWidgetPosition: position });
    assert.deepEqual(draggableCapture.position, position);
  });

  test('passes handleDragStart as onStart', () => {
    renderWidget();
    assert.equal(draggableCapture.onStart, defaultProps.handleDragStart);
  });

  test('passes onCollapsedDrag as onDrag', () => {
    renderWidget();
    assert.equal(draggableCapture.onDrag, defaultProps.onCollapsedDrag);
  });

  test('passes isMobile as disabled', () => {
    renderWidget({ isMobile: true });
    assert.equal(draggableCapture.disabled, true);
  });

  test('disabled is false when isMobile is false', () => {
    renderWidget({ isMobile: false });
    assert.equal(draggableCapture.disabled, false);
  });

  test('passes "body" as bounds', () => {
    renderWidget();
    assert.equal(draggableCapture.bounds, 'body');
  });

  test('passes ".no-drag, svg" as cancel', () => {
    renderWidget();
    assert.equal(draggableCapture.cancel, '.no-drag, svg');
  });
});

describe('CollapsedAnimationWidget PlayButton props', () => {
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

  test('passes isMobile as isMobile', () => {
    renderWidget({ isMobile: true });
    assert.equal(playButtonCapture.isMobile, true);
  });
});

describe('CollapsedAnimationWidget icons', () => {
  test('shows chevron-up and times icons when not mobile', () => {
    renderWidget({ isMobile: false });
    assertInDocument(screen.getByTestId('fa-icon-chevron-up'));
    assertInDocument(screen.getByTestId('fa-icon-times'));
  });

  test('does not show icons when isMobile is true', () => {
    renderWidget({ isMobile: true });
    assertNotInDocument(screen.queryByTestId('fa-icon-chevron-up'));
    assertNotInDocument(screen.queryByTestId('fa-icon-times'));
  });

  test('chevron-up has wv-expand class', () => {
    renderWidget({ isMobile: false });
    assertHasClass(screen.getByTestId('fa-icon-chevron-up'), 'wv-expand');
  });

  test('times icon has wv-close class', () => {
    renderWidget({ isMobile: false });
    assertHasClass(screen.getByTestId('fa-icon-times'), 'wv-close');
  });

  test('clicking chevron-up calls toggleCollapse', () => {
    renderWidget({ isMobile: false });
    fireEvent.click(screen.getByTestId('fa-icon-chevron-up'));
    assert.equal(defaultProps.toggleCollapse.mock.callCount(), 1);
  });

  test('clicking times icon calls onClose', () => {
    renderWidget({ isMobile: false });
    fireEvent.click(screen.getByTestId('fa-icon-times'));
    assert.equal(defaultProps.onClose.mock.callCount(), 1);
  });
});
