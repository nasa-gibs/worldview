/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, match } from '#test/assert';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, esModule, restoreAllMocks } from '#test/mock';
import { render, act } from '@testing-library/react';

// react-joyride exports Joyride as a named export (not default).
mock.module('react-joyride', {
  cache: true,
  exports: {
    Joyride: (props) => { mockJoyrideProps = props; return <div data-testid="joyride" />; },
    STATUS: { FINISHED: 'finished', SKIPPED: 'skipped' },
    ACTIONS: { PREV: 'prev', NEXT: 'next', RESET: 'reset' },
    EVENTS: { STEP_AFTER: 'step:after', TARGET_NOT_FOUND: 'target:notFound' },
    LIFECYCLE: { TOOLTIP: 'tooltip' },
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: esModule({
    default: { events: { on: mock.fn(), off: mock.fn() } },
  }),
});
mock.module('../../util/constants', {
  cache: true,
  exports: {
    JOYRIDE_INCREMENT: 'joyride:increment',
  },
});

const { default: JoyrideWrapper } = require('./joyride-wrapper');
const { default: util } = require('../../util/util');

// Capture latest props from the mocked Joyride so tests can inspect them
// and call onEvent() to simulate joyride lifecycle events.
let mockJoyrideProps = {};

// ─── map mock ────────────────────────────────────────────────────────────────
const mockViewOn = mock.fn();

const mockViewUn = mock.fn();

const mockGetPixelFromCoordinate = mock.fn(() => [100, 200]);

const mockMap = {
  getView: mock.fn(() => ({ on: mockViewOn, un: mockViewUn })),
  getPixelFromCoordinate: mockGetPixelFromCoordinate,
};

// ─── MutationObserver mock ───────────────────────────────────────────────────
let mockObserver;

// ─── prop factories ──────────────────────────────────────────────────────────
const makeJoyrideStep = (overrides = {}) => ({
  target: '.some-target',
  content: 'Step content',
  ...overrides,
});

// A tour step with a targetCoordinates-aware joyride step at a given target.
const makeCoordStep = (target = '#jt-tour-target') => makeJoyrideStep({
  target,
  targetCoordinates: { topLeft: [0, 0], bottomRight: [100, 100] },
});

const makeTourStep = (joyrideOverrides = {}, stepOverrides = {}) => ({
  stepLink: 'https://worldview.earthdata.nasa.gov/?t=2020-01-01',
  joyride: {
    continuous: true,
    disableOverlayClose: false,
    spotlightClicks: false,
    steps: [makeJoyrideStep()],
    hideCloseButton: false,
    eventTriggersIncrement: false,
    ...joyrideOverrides,
  },
  ...stepOverrides,
});

const defaultProps = {
  tourSteps: [makeTourStep()],
  currentTourStep: 1,
  map: mockMap,
  proj: 'geographic',
  tourComplete: false,
  resetProductPicker: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <JoyrideWrapper {...defaultProps} {...props} />,
);

const fireJoyride = (data) => act(() => { mockJoyrideProps.onEvent(data); });

// ─── setup / teardown ────────────────────────────────────────────────────────

beforeEach(() => {
  clearAllMocks();

  mockJoyrideProps = {};
  mockObserver = { observe: mock.fn(), disconnect: mock.fn() };
  global.MutationObserver = mock.fn(() => mockObserver);
  global.requestAnimationFrame = mock.fn((cb) => cb());

  // setPlaceholderLocation does `const element = { ...el }`.  In jsdom the
  // `style` getter lives on the prototype, so the spread produces a plain
  // object with no `style` property, causing a crash.  Patch createElement so
  // every element has `style` as an own enumerable property that the spread
  // will copy correctly.
  const origCreate = document.createElement.bind(document);
  mock.method(document, 'createElement', (tag, opts) => {
    const el = origCreate(tag, opts);
    const ownStyle = el.style;
    Object.defineProperty(el, 'style', {
      value: ownStyle, enumerable: true, writable: true, configurable: true,
    });
    return el;
  });
});

afterEach(() => {
  restoreAllMocks();
  document.querySelectorAll('#jt-tour-target').forEach((el) => el.remove());
  document.querySelectorAll('.react-joyride__overlay-fallback').forEach((el) => el.remove());
});

// ─── tests ───────────────────────────────────────────────────────────────────

describe('JoyrideWrapper', () => {
  describe('null guards', () => {
    it('returns null when map is falsy', () => {
      const { container } = renderComponent({ map: null });
      assertNotInDocument(container.querySelector('[data-testid="joyride"]'));
    });

    it('returns null when proj does not match stepLink proj (no p= → "geographic")', () => {
      const { container } = renderComponent({ proj: 'arctic' });
      assertNotInDocument(container.querySelector('[data-testid="joyride"]'));
    });
  });

  describe('renders Joyride', () => {
    it('renders Joyride when proj matches and steps exist', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('[data-testid="joyride"]'));
    });

    it('passes run=true when steps are provided', () => {
      renderComponent();
      assert.equal(mockJoyrideProps.run, true);
    });

    it('passes run=false when joyride.steps is empty', () => {
      const tourSteps = [makeTourStep({ steps: [] })];
      renderComponent({ tourSteps });
      assert.equal(mockJoyrideProps.run, false);
    });

    it('passes steps array to Joyride', () => {
      const step = makeJoyrideStep({ title: 'My Step' });
      const tourSteps = [makeTourStep({ steps: [step] })];
      renderComponent({ tourSteps });
      assertContainsEqual(mockJoyrideProps.steps, match.objectContaining({ title: 'My Step' }));
    });

    it('passes the styles object including overlay and tooltip entries', () => {
      renderComponent();
      assert.partialDeepStrictEqual(mockJoyrideProps.styles, {
        overlay: { transition: 'none' },
        tooltip: { padding: 15 },
      });
    });
  });

  describe('stepLink proj parsing', () => {
    it('extracts proj from p= param in stepLink and matches correctly', () => {
      const tourSteps = [makeTourStep({}, {
        stepLink: 'https://worldview.earthdata.nasa.gov/?t=2020-01-01&p=arctic',
      })];
      const { container } = renderComponent({ tourSteps, proj: 'arctic' });
      assertInDocument(container.querySelector('[data-testid="joyride"]'));
    });

    it('defaults stepProj to "geographic" when no p= param present', () => {
      // defaultProps has no p= in stepLink and proj="geographic" → matches → renders
      const { container } = renderComponent({ proj: 'geographic' });
      assertInDocument(container.querySelector('[data-testid="joyride"]'));
    });

    it('returns null when extracted proj does not match component proj', () => {
      const tourSteps = [makeTourStep({}, {
        stepLink: 'https://worldview.earthdata.nasa.gov/?p=arctic',
      })];
      const { container } = renderComponent({ tourSteps, proj: 'geographic' });
      assertNotInDocument(container.querySelector('[data-testid="joyride"]'));
    });
  });

  describe('checkContinuous', () => {
    it('passes continuous=true when no step after index 0 has targetCoordinates', () => {
      const tourSteps = [makeTourStep({ continuous: true, steps: [makeJoyrideStep()] })];
      renderComponent({ tourSteps });
      assert.equal(mockJoyrideProps.continuous, true);
    });

    it('passes continuous=false when a step after index 0 has targetCoordinates', () => {
      const steps = [makeJoyrideStep(), makeCoordStep()];
      const tourSteps = [makeTourStep({ continuous: true, steps })];
      renderComponent({ tourSteps });
      assert.equal(mockJoyrideProps.continuous, false);
    });
  });

  describe('styles — hideNextButton / hideCloseButton', () => {
    it('hides next button when steps[stepIndex] has hideNextButton=true', () => {
      // After effect, stepIndex=0; steps[0].hideNextButton=true → buttonNext hidden.
      const steps = [makeJoyrideStep({ hideNextButton: true })];
      const tourSteps = [makeTourStep({ steps })];
      renderComponent({ tourSteps });
      assert.deepEqual(mockJoyrideProps.styles.buttonNext, { display: 'none' });
    });

    it('hides close button when joyride config has hideCloseButton=true', () => {
      const steps = [makeJoyrideStep({ hideNextButton: true })];
      const tourSteps = [makeTourStep({ steps, hideCloseButton: true })];
      renderComponent({ tourSteps });
      assert.deepEqual(mockJoyrideProps.styles.buttonClose, { display: 'none' });
    });
  });

  describe('Joyride options', () => {
    it('sets overlayClickAction=false when disableOverlayClose=true', () => {
      renderComponent({ tourSteps: [makeTourStep({ disableOverlayClose: true })] });
      assert.equal(mockJoyrideProps.options.overlayClickAction, false);
    });

    it('sets overlayClickAction="close" when disableOverlayClose=false', () => {
      renderComponent();
      assert.equal(mockJoyrideProps.options.overlayClickAction, 'close');
    });

    it('sets blockTargetInteraction=true when spotlightClicks=false', () => {
      renderComponent();
      assert.equal(mockJoyrideProps.options.blockTargetInteraction, true);
    });

    it('sets blockTargetInteraction=false when spotlightClicks=true', () => {
      renderComponent({ tourSteps: [makeTourStep({ spotlightClicks: true })] });
      assert.equal(mockJoyrideProps.options.blockTargetInteraction, false);
    });
  });

  describe('joyrideStateCallback (onEvent)', () => {
    it('sets overlayStarted=true on LIFECYCLE.TOOLTIP — shows fallback overlay', () => {
      renderComponent();
      fireJoyride({
        action: 'next', index: 0, type: 'beacon', status: 'running', lifecycle: 'tooltip',
      });
      assertInDocument(document.querySelector('.react-joyride__overlay-fallback'));
    });

    it('increments stepIndex on STEP_AFTER with NEXT action', () => {
      const tourSteps = [makeTourStep({ steps: [makeJoyrideStep(), makeJoyrideStep()] })];
      renderComponent({ tourSteps });
      fireJoyride({
        action: 'next', index: 0, type: 'step:after', status: 'running', lifecycle: 'ready',
      });
      assert.equal(mockJoyrideProps.stepIndex, 1);
    });

    it('decrements stepIndex on STEP_AFTER with PREV action', () => {
      const tourSteps = [makeTourStep({ steps: [makeJoyrideStep(), makeJoyrideStep()] })];
      renderComponent({ tourSteps });
      fireJoyride({ action: 'next', index: 0, type: 'step:after', status: 'running', lifecycle: 'ready' });
      fireJoyride({ action: 'prev', index: 1, type: 'step:after', status: 'running', lifecycle: 'ready' });
      assert.equal(mockJoyrideProps.stepIndex, 0);
    });

    it('handles TARGET_NOT_FOUND by advancing stepIndex', () => {
      const tourSteps = [makeTourStep({ steps: [makeJoyrideStep(), makeJoyrideStep()] })];
      renderComponent({ tourSteps });
      fireJoyride({
        action: 'next', index: 0, type: 'target:notFound', status: 'running', lifecycle: 'init',
      });
      assert.equal(mockJoyrideProps.stepIndex, 1);
    });

    it('resets run=false and stepIndex=0 on STATUS.FINISHED', () => {
      renderComponent();
      fireJoyride({
        action: 'close', index: 0, type: 'step:after', status: 'finished', lifecycle: 'complete',
      });
      assert.equal(mockJoyrideProps.run, false);
      assert.equal(mockJoyrideProps.stepIndex, 0);
    });

    it('resets run=false and stepIndex=0 on STATUS.SKIPPED', () => {
      renderComponent();
      fireJoyride({
        action: 'close', index: 0, type: 'step:after', status: 'skipped', lifecycle: 'complete',
      });
      assert.equal(mockJoyrideProps.run, false);
      assert.equal(mockJoyrideProps.stepIndex, 0);
    });
  });

  describe('useEffect — JOYRIDE_INCREMENT event listener', () => {
    it('registers JOYRIDE_INCREMENT listener on mount', () => {
      renderComponent();
      assertCalledWith(util.events.on, 'joyride:increment', match.any(Function));
    });

    it('de-registers listener on unmount', () => {
      const { unmount } = renderComponent();
      act(() => { unmount(); });
      assertCalledWith(util.events.off, 'joyride:increment', match.any(Function));
    });
  });

  describe('useEffect — resetProductPicker', () => {
    it('calls resetProductPicker when eventTriggersIncrement=true', () => {
      const resetProductPicker = mock.fn();
      const tourSteps = [makeTourStep({ eventTriggersIncrement: true })];
      renderComponent({ tourSteps, resetProductPicker });
      assert.ok(resetProductPicker.mock.callCount() > 0);
    });

    it('does not call resetProductPicker when eventTriggersIncrement=false', () => {
      const resetProductPicker = mock.fn();
      renderComponent({ resetProductPicker });
      assert.equal(resetProductPicker.mock.callCount(), 0);
    });
  });

  describe('useEffect — map view change listener', () => {
    it('registers map view "change" listener when hasTargetCoordinates=true', () => {
      const tourSteps = [makeTourStep({ steps: [makeCoordStep()] })];
      renderComponent({ tourSteps });
      assertCalledWith(mockViewOn, 'change', match.any(Function));
    });

    it('does not register map view listener when hasTargetCoordinates=false', () => {
      renderComponent(); // default steps have no targetCoordinates
      assert.equal(mockViewOn.mock.callCount(), 0);
    });

    it('de-registers map view listener on unmount', () => {
      const tourSteps = [makeTourStep({ steps: [makeCoordStep()] })];
      const { unmount } = renderComponent({ tourSteps });
      act(() => { unmount(); });
      assertCalledWith(mockViewUn, 'change', match.any(Function));
    });
  });

  describe('useEffect — MutationObserver', () => {
    it('creates MutationObserver and observes body when run && projMatches && !isInitializing', () => {
      renderComponent(); // steps → run=true; proj matches; isInitializing→false via effect
      assert.ok(global.MutationObserver.mock.callCount() > 0);
      assertCalledWith(
        mockObserver.observe,
        document.body,
        match.objectContaining({ subtree: true, childList: true }),
      );
    });

    it('disconnects MutationObserver on unmount', () => {
      const { unmount } = renderComponent();
      act(() => { unmount(); });
      assert.ok(mockObserver.disconnect.mock.callCount() > 0);
    });

    it('does not create MutationObserver when run=false (no steps)', () => {
      const tourSteps = [makeTourStep({ steps: [] })];
      renderComponent({ tourSteps });
      assert.equal(global.MutationObserver.mock.callCount(), 0);
    });
  });

  describe('addPlaceholderElements / setPlaceholderLocation', () => {
    it('creates a placeholder span in body for steps with targetCoordinates', () => {
      const tourSteps = [makeTourStep({ steps: [makeCoordStep()] })];
      renderComponent({ tourSteps });
      assertInDocument(document.getElementById('jt-tour-target'));
    });

    it('sets absolute positioning on the placeholder span', () => {
      const tourSteps = [makeTourStep({ steps: [makeCoordStep()] })];
      renderComponent({ tourSteps });
      const span = document.getElementById('jt-tour-target');
      assert.equal(span.style.position, 'absolute');
    });

    it('calls map.getPixelFromCoordinate with topLeft and bottomRight', () => {
      const tourSteps = [makeTourStep({ steps: [makeCoordStep()] })];
      renderComponent({ tourSteps });
      assertCalledWith(mockGetPixelFromCoordinate, [0, 0]);
      assertCalledWith(mockGetPixelFromCoordinate, [100, 100]);
    });

    it('skips placeholder creation when the target element already exists in DOM', () => {
      const existing = document.createElement('span');
      existing.id = 'jt-tour-target';
      document.body.appendChild(existing);

      const tourSteps = [makeTourStep({ steps: [makeCoordStep()] })];
      renderComponent({ tourSteps });

      // No duplicate should have been created
      assert.equal(document.querySelectorAll('#jt-tour-target').length, 1);
      existing.remove();
    });
  });

  describe('updateTargetsOnResize — triggered via joyrideStateCallback + requestAnimationFrame', () => {
    it('calls requestAnimationFrame when STEP_AFTER advances to a step with targetCoordinates', () => {
      const steps = [makeJoyrideStep(), makeCoordStep()];
      const tourSteps = [makeTourStep({ steps })];
      renderComponent({ tourSteps });
      fireJoyride({
        action: 'next', index: 0, type: 'step:after', status: 'running', lifecycle: 'ready',
      });
      assert.ok(global.requestAnimationFrame.mock.callCount() > 0);
    });

    it('calls getPixelFromCoordinate again when updateTargetsOnResize fires', () => {
      const steps = [makeJoyrideStep(), makeCoordStep()];
      const tourSteps = [makeTourStep({ steps })];
      renderComponent({ tourSteps });
      // Clear the initial calls from mount
      mockGetPixelFromCoordinate.mock.resetCalls();
      fireJoyride({
        action: 'next', index: 0, type: 'step:after', status: 'running', lifecycle: 'ready',
      });
      assert.ok(mockGetPixelFromCoordinate.mock.callCount() > 0);
    });
  });

  describe('fallback overlay portal', () => {
    it('renders fallback overlay when run && overlayStarted && !hasJoyrideOverlay', () => {
      renderComponent();
      // LIFECYCLE.TOOLTIP sets overlayStarted=true; hasJoyrideOverlay stays false in jsdom
      fireJoyride({ action: 'next', index: 0, type: 'beacon', status: 'running', lifecycle: 'tooltip' });
      assertInDocument(document.querySelector('.react-joyride__overlay-fallback'));
    });

    it('does not render fallback overlay before overlayStarted=true', () => {
      renderComponent();
      assertNotInDocument(document.querySelector('.react-joyride__overlay-fallback'));
    });
  });

  describe('tourComplete cleanup', () => {
    it('renders without error when tourComplete=true', () => {
      assert.doesNotThrow(() => renderComponent({ tourComplete: true }));
    });
  });
});
