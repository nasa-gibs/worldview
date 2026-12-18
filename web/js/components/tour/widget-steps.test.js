/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasClass,
  assertHasTextContent,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon }) => <span data-testid={`fa-${icon}`} />,
  },
});

const { default: Steps } = require('./widget-steps');

const defaultProps = {
  currentStep: 1,
  totalSteps: 3,
  decreaseStep: mock.fn(),
  incrementStep: mock.fn(),
  isKioskModeActive: false,
};

const renderComponent = (props = {}) => render(
  <Steps {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
});

describe('Steps (widget-steps)', () => {
  describe('structure', () => {
    it('renders the step-container div', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('.step-container'));
    });

    it('renders the step counter', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('.step-counter'));
    });

    it('displays the current step number', () => {
      const { container } = renderComponent({ currentStep: 2 });
      assertHasTextContent(container.querySelector('.step-current'), '2');
    });

    it('displays the total steps number', () => {
      const { container } = renderComponent({ totalSteps: 5 });
      assertHasTextContent(container.querySelector('.step-total'), '5');
    });
  });

  describe('button classes — isKioskModeActive=false', () => {
    it('Previous button has class "step-previous" when not in kiosk mode', () => {
      renderComponent({ isKioskModeActive: false });
      assertHasClass(screen.getByRole('button', { name: 'Previous' }), 'step-previous');
    });

    it('Next button has class "step-next" when not in kiosk mode', () => {
      renderComponent({ isKioskModeActive: false });
      assertHasClass(screen.getByRole('button', { name: 'Next' }), 'step-next');
    });
  });

  describe('button classes — isKioskModeActive=true', () => {
    it('Previous button has class "d-none" in kiosk mode', () => {
      renderComponent({ isKioskModeActive: true });
      assertHasClass(screen.getByRole('button', { name: 'Previous' }), 'd-none');
    });

    it('Next button has class "d-none" in kiosk mode', () => {
      renderComponent({ isKioskModeActive: true });
      assertHasClass(screen.getByRole('button', { name: 'Next' }), 'd-none');
    });
  });

  describe('Next button icon — currentStep vs totalSteps', () => {
    it('shows arrow-circle-right icon when currentStep < totalSteps', () => {
      renderComponent({ currentStep: 1, totalSteps: 3 });
      assertInDocument(screen.getByTestId('fa-arrow-circle-right'));
      assertNotInDocument(screen.queryByTestId('fa-check-circle'));
    });

    it('shows check-circle icon when currentStep === totalSteps', () => {
      renderComponent({ currentStep: 3, totalSteps: 3 });
      assertInDocument(screen.getByTestId('fa-check-circle'));
      assertNotInDocument(screen.queryByTestId('fa-arrow-circle-right'));
    });
  });

  describe('button clicks', () => {
    it('calls decreaseStep when Previous is clicked', () => {
      const decreaseStep = mock.fn();
      renderComponent({ decreaseStep });
      act(() => { fireEvent.click(screen.getByRole('button', { name: 'Previous' })); });
      assert.equal(decreaseStep.mock.callCount(), 1);
    });

    it('calls incrementStep when Next is clicked', () => {
      const incrementStep = mock.fn();
      renderComponent({ incrementStep });
      act(() => { fireEvent.click(screen.getByRole('button', { name: 'Next' })); });
      assert.equal(incrementStep.mock.callCount(), 1);
    });
  });

  describe('keyboard listener — isKioskModeActive=true', () => {
    it('calls decreaseStep when "q" key is pressed in kiosk mode', () => {
      const decreaseStep = mock.fn();
      renderComponent({ isKioskModeActive: true, decreaseStep });
      act(() => { fireEvent.keyDown(document, { key: 'q' }); });
      assert.equal(decreaseStep.mock.callCount(), 1);
    });

    it('calls incrementStep when "w" key is pressed in kiosk mode', () => {
      const incrementStep = mock.fn();
      renderComponent({ isKioskModeActive: true, incrementStep });
      act(() => { fireEvent.keyDown(document, { key: 'w' }); });
      assert.equal(incrementStep.mock.callCount(), 1);
    });

    it('does not call decreaseStep or incrementStep for other keys in kiosk mode', () => {
      const decreaseStep = mock.fn();
      const incrementStep = mock.fn();
      renderComponent({ isKioskModeActive: true, decreaseStep, incrementStep });
      act(() => { fireEvent.keyDown(document, { key: 'Enter' }); });
      assert.equal(decreaseStep.mock.callCount(), 0);
      assert.equal(incrementStep.mock.callCount(), 0);
    });

    it('does not attach keyboard listener when isKioskModeActive=false', () => {
      const decreaseStep = mock.fn();
      renderComponent({ isKioskModeActive: false, decreaseStep });
      act(() => { fireEvent.keyDown(document, { key: 'q' }); });
      assert.equal(decreaseStep.mock.callCount(), 0);
    });

    it('removes keyboard listener on unmount', () => {
      const decreaseStep = mock.fn();
      const { unmount } = renderComponent({ isKioskModeActive: true, decreaseStep });
      act(() => { unmount(); });
      act(() => { fireEvent.keyDown(document, { key: 'q' }); });
      assert.equal(decreaseStep.mock.callCount(), 0);
    });
  });
});
