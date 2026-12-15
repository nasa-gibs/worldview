/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  assertHasAttribute,
  assertHasClass,
  assertHasStyle,
  assertHasTextContent,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';

// localStorageMock controls whether safeLocalStorage.enabled is truthy
const localStorageMock = {
  enabled: true,
};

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
    InputGroup: ({ children }) => <div data-testid="input-group">{children}</div>,
    InputGroupText: ({ children, className }) => <div data-testid="input-group-text" className={className}>{children}</div>,
  },
});
mock.module('@edsc/earthdata-react-icons/horizon-design-system/hds/ui', {
  cache: true,
  exports: { Close: ({ className, size }) => <svg data-testid="close-icon" className={className} data-size={size} /> },
});
mock.module('./content-intro', {
  cache: true,
  exports: {
    default: function MockTourIntro({ toggleModalStart }) {
      return <div data-testid="tour-intro"><button type="button" data-testid="tour-intro-btn" onClick={toggleModalStart}>Start</button></div>;
    },
  },
});
mock.module('./tour-boxes', {
  cache: true,
  exports: {
    default: function MockTourBoxes({ stories, storyOrder, selectTour }) {
      return (
        <div data-testid="tour-boxes">
          <button type="button" data-testid="tour-boxes-select" onClick={() => selectTour('story-1')}>Select</button>
          <span data-testid="tour-boxes-order">{storyOrder ? storyOrder.join(',') : ''}</span>
        </div>
      );
    },
  },
});
mock.module('../util/checkbox', {
  cache: true,
  exports: {
    default: function MockCheckbox({
      id, checked, onCheck, label,
    }) {
      return (
        <div data-testid="checkbox-wrapper">
          <button
            type="button"
            id={id}
            data-testid="checkbox-input"
            data-checked={String(checked)}
            onClick={onCheck}
          >
            {label}
          </button>
        </div>
      );
    },
  },
});
mock.module('../util/scrollbar', {
  cache: true,
  exports: {
    default: function MockScrollbars({ children, style }) {
      return <div data-testid="scrollbars" style={style}>{children}</div>;
    },
  },
});
mock.module('../../util/local-storage', { cache: true, exports: { default: localStorageMock } });

const { default: ModalStart } = require('./modal-tour-start');

const defaultProps = {
  checked: false,
  endTour: mock.fn(),
  hideTour: mock.fn(),
  showTour: mock.fn(),
  modalStart: true,
  selectTour: mock.fn(),
  stories: { story1: {} },
  storyOrder: ['story1'],
  toggleModalStart: mock.fn(),
  className: 'test-class',
  height: 800,
};

const renderComponent = (props = {}) => render(
  <ModalStart {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
  localStorageMock.enabled = true;
});

describe('ModalStart', () => {
  describe('modal open/closed state', () => {
    it('renders the modal when modalStart=true', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('modal'));
    });

    it('does not render the modal when modalStart=false', () => {
      renderComponent({ modalStart: false });
      assertNotInDocument(screen.queryByTestId('modal'));
    });

    it('applies wrapClassName "tour tour-start"', () => {
      renderComponent();
      const modal = screen.getByTestId('modal');
      assertHasClass(modal, 'tour');
      assertHasClass(modal, 'tour-start');
    });

    it('applies className prop to the modal', () => {
      renderComponent({ className: 'custom-class' });
      assertHasClass(screen.getByTestId('modal'), 'custom-class');
    });
  });

  describe('ModalHeader', () => {
    it('renders the welcome heading text', () => {
      renderComponent();
      assertInDocument(screen.getByText(/Welcome to NASA/));
    });

    it('renders the close button', () => {
      renderComponent();
      const header = screen.getByTestId('modal-header');
      assertInDocument(header.querySelector('.tour-close-btn'));
    });

    it('calls endTour when the close button is clicked', () => {
      const endTour = mock.fn();
      renderComponent({ endTour });
      act(() => {
        fireEvent.click(screen.getByTestId('modal-header').querySelector('.tour-close-btn'));
      });
      assert.equal(endTour.mock.callCount(), 1);
    });

    it('renders the Close icon with correct props', () => {
      renderComponent();
      const icon = screen.getByTestId('close-icon');
      assertHasClass(icon, 'add-plus');
      assertHasAttribute(icon, 'data-size', '14px');
    });
  });

  describe('Scrollbars', () => {
    it('renders Scrollbars with height-based maxHeight style', () => {
      renderComponent({ height: 600 });
      const sb = screen.getByTestId('scrollbars');
      assertHasStyle(sb, { maxHeight: '400px' });
    });

    it('wraps ModalBody inside Scrollbars', () => {
      renderComponent();
      const sb = screen.getByTestId('scrollbars');
      assertInDocument(sb.querySelector('[data-testid="modal-body"]'));
    });
  });

  describe('ModalBody — child components', () => {
    it('renders TourIntro inside the body', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('tour-intro'));
    });

    it('passes toggleModalStart to TourIntro', () => {
      const toggleModalStart = mock.fn();
      renderComponent({ toggleModalStart });
      act(() => { fireEvent.click(screen.getByTestId('tour-intro-btn')); });
      assert.equal(toggleModalStart.mock.callCount(), 1);
    });

    it('renders TourBoxes inside the body', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('tour-boxes'));
    });

    it('passes storyOrder to TourBoxes', () => {
      renderComponent({ storyOrder: ['a', 'b'] });
      assertHasTextContent(screen.getByTestId('tour-boxes-order'), 'a,b');
    });

    it('passes selectTour to TourBoxes', () => {
      const selectTour = mock.fn();
      renderComponent({ selectTour });
      act(() => { fireEvent.click(screen.getByTestId('tour-boxes-select')); });
      assertCalledWith(selectTour, 'story-1');
    });
  });

  describe('ModalFooter — localStorage enabled', () => {
    it('renders the footer when safeLocalStorage.enabled is truthy', () => {
      localStorageMock.enabled = true;
      renderComponent();
      assertInDocument(screen.getByTestId('modal-footer'));
    });

    it('does not render the footer when safeLocalStorage.enabled is falsy', () => {
      localStorageMock.enabled = false;
      renderComponent();
      assertNotInDocument(screen.queryByTestId('modal-footer'));
    });

    it('renders the checkbox inside the footer', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('checkbox-input'));
    });

    it('renders the checkbox label text', () => {
      renderComponent();
      assertInDocument(screen.getByText('Do not show until a new story has been added.'));
    });

    it('renders checkbox with data-checked="false" when checked prop is false', () => {
      renderComponent({ checked: false });
      assertHasAttribute(screen.getByTestId('checkbox-input'), 'data-checked', 'false');
    });

    it('renders checkbox with data-checked="true" when checked prop is true', () => {
      renderComponent({ checked: true });
      assertHasAttribute(screen.getByTestId('checkbox-input'), 'data-checked', 'true');
    });
  });

  describe('handleCheck', () => {
    it('calls hideTour when state.checked is false (unchecked → checked)', () => {
      const hideTour = mock.fn();
      renderComponent({ checked: false, hideTour });
      act(() => { fireEvent.click(screen.getByTestId('checkbox-input')); });
      assert.equal(hideTour.mock.callCount(), 1);
    });

    it('calls showTour when state.checked is true (checked → unchecked)', () => {
      const showTour = mock.fn();
      renderComponent({ checked: true, showTour });
      act(() => { fireEvent.click(screen.getByTestId('checkbox-input')); });
      assert.equal(showTour.mock.callCount(), 1);
    });

    it('toggles data-checked from false to true after one click', () => {
      renderComponent({ checked: false });
      assertHasAttribute(screen.getByTestId('checkbox-input'), 'data-checked', 'false');
      act(() => { fireEvent.click(screen.getByTestId('checkbox-input')); });
      assertHasAttribute(screen.getByTestId('checkbox-input'), 'data-checked', 'true');
    });

    it('toggles back to false on second click', () => {
      renderComponent({ checked: false });
      act(() => { fireEvent.click(screen.getByTestId('checkbox-input')); });
      act(() => { fireEvent.click(screen.getByTestId('checkbox-input')); });
      assertHasAttribute(screen.getByTestId('checkbox-input'), 'data-checked', 'false');
    });

    it('does not call showTour when state.checked is false', () => {
      const showTour = mock.fn();
      renderComponent({ checked: false, showTour });
      act(() => { fireEvent.click(screen.getByTestId('checkbox-input')); });
      assert.equal(showTour.mock.callCount(), 0);
    });

    it('does not call hideTour when state.checked is true', () => {
      const hideTour = mock.fn();
      renderComponent({ checked: true, hideTour });
      act(() => { fireEvent.click(screen.getByTestId('checkbox-input')); });
      assert.equal(hideTour.mock.callCount(), 0);
    });
  });
});
