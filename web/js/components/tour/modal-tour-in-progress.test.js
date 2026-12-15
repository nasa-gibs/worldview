/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasAttribute,
  assertHasClass,
  assertHasTextContent,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Modal: ({ children, isOpen, wrapClassName, className }) => (
      isOpen
        ? <div data-testid="modal" className={[wrapClassName, className].filter(Boolean).join(' ')}>{children}</div>
        : null
    ),
    ModalHeader: ({ children, close }) => (
      <div data-testid="modal-header">
        {children}
        {close}
      </div>
    ),
    ModalBody: ({ children }) => <div data-testid="modal-body">{children}</div>,
    ModalFooter: ({ children }) => <div data-testid="modal-footer">{children}</div>,
  },
});
mock.module('@edsc/earthdata-react-icons/horizon-design-system/hds/ui', {
  cache: true,
  exports: { Close: ({ className, size }) => <svg data-testid="close-icon" className={className} data-size={size} /> },
});
mock.module('./widget-steps', {
  cache: true,
  exports: {
    default: function MockSteps({
      currentStep, totalSteps, decreaseStep, incrementStep, isKioskModeActive,
    }) {
      return (
        <div data-testid="widget-steps">
          <button type="button" data-testid="steps-decrease" onClick={decreaseStep}>Prev</button>
          <span data-testid="steps-current">{currentStep}</span>
          <span data-testid="steps-total">{totalSteps}</span>
          <button type="button" data-testid="steps-increment" onClick={incrementStep}>Next</button>
          <span data-testid="steps-kiosk">{String(isKioskModeActive)}</span>
        </div>
      );
    },
  },
});

const { default: ModalInProgress } = require('./modal-tour-in-progress');

const defaultProps = {
  className: 'my-modal',
  currentStory: { title: 'Test Story', type: 'story-type' },
  description: '<p>Step description</p>',
  modalInProgress: true,
  endTour: mock.fn(),
  currentStep: 1,
  totalSteps: 3,
  decreaseStep: mock.fn(),
  incrementStep: mock.fn(),
  isKioskModeActive: false,
};

const renderComponent = (props = {}) => render(
  <ModalInProgress {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
});

describe('ModalInProgress', () => {
  describe('modal open/closed state', () => {
    it('renders the modal when modalInProgress=true', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('modal'));
    });

    it('does not render the modal when modalInProgress=false', () => {
      renderComponent({ modalInProgress: false });
      assertNotInDocument(screen.queryByTestId('modal'));
    });

    it('renders with the tour tour-in-progress wrapClassName', () => {
      renderComponent();
      const modal = screen.getByTestId('modal');
      assertHasClass(modal, 'tour');
      assertHasClass(modal, 'tour-in-progress');
    });

    it('applies className and currentStory.type to the modal className', () => {
      renderComponent();
      const modal = screen.getByTestId('modal');
      assertHasClass(modal, 'my-modal');
      assertHasClass(modal, 'story-type');
    });
  });

  describe('ModalHeader', () => {
    it('renders the story title in the header', () => {
      renderComponent();
      assertInDocument(screen.getByText('Test Story'));
    });

    it('renders the modal-icon element', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('modal-header').querySelector('.modal-icon'));
    });

    it('renders the close button when isKioskModeActive=false', () => {
      renderComponent({ isKioskModeActive: false });
      const closeBtn = screen.getByTestId('modal-header').querySelector('.end-tour-close-btn');
      assertInDocument(closeBtn);
    });

    it('hides the close button (d-none) when isKioskModeActive=true', () => {
      renderComponent({ isKioskModeActive: true });
      const header = screen.getByTestId('modal-header');
      const btn = header.querySelector('button');
      assertHasClass(btn, 'd-none');
      assertNotHasClass(btn, 'end-tour-close-btn');
    });

    it('calls endTour when the close button is clicked', () => {
      const endTour = mock.fn();
      renderComponent({ endTour });
      act(() => {
        fireEvent.click(screen.getByTestId('modal-header').querySelector('.end-tour-close-btn'));
      });
      assert.equal(endTour.mock.callCount(), 1);
    });

    it('renders the Close icon inside the close button', () => {
      renderComponent();
      const btn = screen.getByTestId('modal-header').querySelector('.end-tour-close-btn');
      assertInDocument(btn.querySelector('[data-testid="close-icon"]'));
    });

    it('passes className="add-plus" and size="14px" to the Close icon', () => {
      renderComponent();
      const icon = screen.getByTestId('close-icon');
      assertHasClass(icon, 'add-plus');
      assertHasAttribute(icon, 'data-size', '14px');
    });
  });

  describe('ModalBody — description HTML', () => {
    it('renders description HTML via dangerouslySetInnerHTML', () => {
      renderComponent({ description: '<p>Hello World</p>' });
      const body = screen.getByTestId('modal-body');
      assertHasTextContent(body.querySelector('p'), 'Hello World');
    });

    it('renders updated description when prop changes', () => {
      const { rerender } = renderComponent({ description: '<p>First</p>' });
      act(() => {
        rerender(<ModalInProgress {...defaultProps} description="<p>Second</p>" />);
      });
      assertHasTextContent(screen.getByTestId('modal-body').querySelector('p'), 'Second');
    });

    it('renders empty body when description is undefined', () => {
      renderComponent({ description: undefined });
      const body = screen.getByTestId('modal-body');
      assertInDocument(body.querySelector('div'));
    });
  });

  describe('ModalFooter — Steps widget', () => {
    it('renders the Steps widget in the footer', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('widget-steps'));
    });

    it('passes currentStep to Steps', () => {
      renderComponent({ currentStep: 2 });
      assertHasTextContent(screen.getByTestId('steps-current'), '2');
    });

    it('passes totalSteps to Steps', () => {
      renderComponent({ totalSteps: 5 });
      assertHasTextContent(screen.getByTestId('steps-total'), '5');
    });

    it('passes isKioskModeActive=false to Steps', () => {
      renderComponent({ isKioskModeActive: false });
      assertHasTextContent(screen.getByTestId('steps-kiosk'), 'false');
    });

    it('passes isKioskModeActive=true to Steps', () => {
      renderComponent({ isKioskModeActive: true });
      assertHasTextContent(screen.getByTestId('steps-kiosk'), 'true');
    });

    it('calls decreaseStep when Steps fires it', () => {
      const decreaseStep = mock.fn();
      renderComponent({ decreaseStep });
      act(() => { fireEvent.click(screen.getByTestId('steps-decrease')); });
      assert.equal(decreaseStep.mock.callCount(), 1);
    });

    it('calls incrementStep when Steps fires it', () => {
      const incrementStep = mock.fn();
      renderComponent({ incrementStep });
      act(() => { fireEvent.click(screen.getByTestId('steps-increment')); });
      assert.equal(incrementStep.mock.callCount(), 1);
    });
  });
});
