/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasAttribute,
  assertHasClass,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Modal: ({ children, isOpen, wrapClassName }) => (isOpen ? <div data-testid="modal" className={wrapClassName}>{children}</div> : null),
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

const { default: ModalComplete } = require('./modal-tour-complete');

const defaultProps = {
  currentStory: { readMoreLinks: [] },
  modalComplete: true,
  resetTour: mock.fn(),
  endTour: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <ModalComplete {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
});

describe('ModalComplete', () => {
  describe('modal open/closed state', () => {
    it('renders the modal when modalComplete=true', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('modal'));
    });

    it('does not render the modal when modalComplete=false', () => {
      renderComponent({ modalComplete: false });
      assertNotInDocument(screen.queryByTestId('modal'));
    });

    it('renders with the correct wrapClassName', () => {
      renderComponent();
      assertHasClass(screen.getByTestId('modal'), 'tour');
      assertHasClass(screen.getByTestId('modal'), 'tour-complete');
    });
  });

  describe('ModalHeader', () => {
    it('renders "Story Complete" heading text', () => {
      renderComponent();
      assertInDocument(screen.getByText('Story Complete'));
    });

    it('renders the close button inside the header', () => {
      renderComponent();
      const header = screen.getByTestId('modal-header');
      assertInDocument(header.querySelector('.tour-close-btn'));
    });

    it('calls endTour when the close button is clicked', () => {
      const endTour = mock.fn();
      renderComponent({ endTour });
      act(() => { fireEvent.click(screen.getByTestId('modal-header').querySelector('.tour-close-btn')); });
      assert.equal(endTour.mock.callCount(), 1);
    });

    it('renders the Close icon inside the close button', () => {
      renderComponent();
      const closeBtn = screen.getByTestId('modal-header').querySelector('.tour-close-btn');
      assertInDocument(closeBtn.querySelector('[data-testid="close-icon"]'));
    });

    it('passes className="add-plus" and size="14px" to the Close icon', () => {
      renderComponent();
      const icon = screen.getByTestId('close-icon');
      assertHasClass(icon, 'add-plus');
      assertHasAttribute(icon, 'data-size', '14px');
    });
  });

  describe('ModalBody — static text', () => {
    it('renders the completion paragraph', () => {
      renderComponent();
      assertInDocument(screen.getByText(/You have now completed a story/));
    });

    it('mentions the "More Stories" action in the body text', () => {
      renderComponent();
      assert.ok(screen.getAllByText(/More Stories/).length > 0);
    });

    it('mentions the "Exit Tutorial" action in the body text', () => {
      renderComponent();
      assert.ok(screen.getAllByText(/Exit Tutorial/).length > 0);
    });
  });

  describe('readMoreLinks list', () => {
    it('does not render the read-more section when readMoreLinks is empty', () => {
      renderComponent({ currentStory: { readMoreLinks: [] } });
      assertNotInDocument(screen.queryByText(/Read more about this story/));
    });

    it('does not render the read-more section when readMoreLinks is absent', () => {
      renderComponent({ currentStory: {} });
      assertNotInDocument(screen.queryByText(/Read more about this story/));
    });

    it('does not render the read-more section when readMoreLinks is null', () => {
      renderComponent({ currentStory: { readMoreLinks: null } });
      assertNotInDocument(screen.queryByText(/Read more about this story/));
    });

    it('renders the read-more intro text when readMoreLinks has entries', () => {
      renderComponent({
        currentStory: {
          readMoreLinks: [{ link: 'https://example.com', title: 'Example Article' }],
        },
      });
      assertInDocument(screen.getByText('Read more about this story at the links below:'));
    });

    it('renders a link for each entry in readMoreLinks', () => {
      renderComponent({
        currentStory: {
          readMoreLinks: [
            { link: 'https://example.com/a', title: 'Article A' },
            { link: 'https://example.com/b', title: 'Article B' },
          ],
        },
      });
      assertInDocument(screen.getByText('Article A'));
      assertInDocument(screen.getByText('Article B'));
    });

    it('each link has the correct href, target="_blank", and rel attributes', () => {
      renderComponent({
        currentStory: {
          readMoreLinks: [{ link: 'https://nasa.gov/', title: 'NASA' }],
        },
      });
      const link = screen.getByText('NASA').closest('a');
      assertHasAttribute(link, 'href', 'https://nasa.gov/');
      assertHasAttribute(link, 'target', '_blank');
      assertHasAttribute(link, 'rel', 'noopener noreferrer');
    });

    it('renders the correct number of list items', () => {
      const { container } = renderComponent({
        currentStory: {
          readMoreLinks: [
            { link: 'https://a.com', title: 'A' },
            { link: 'https://b.com', title: 'B' },
            { link: 'https://c.com', title: 'C' },
          ],
        },
      });
      assert.equal(container.querySelectorAll('li').length, 3);
    });

    it('uses fallback key parts when link or title are missing', () => {
      assert.doesNotThrow(() => renderComponent({
        currentStory: {
          readMoreLinks: [{ link: undefined, title: undefined }],
        },
      }));
    });
  });

  describe('ModalFooter — buttons', () => {
    it('renders the "More Stories" button', () => {
      renderComponent();
      assertInDocument(screen.getByRole('button', { name: 'More Stories' }));
    });

    it('renders the "Exit Tutorial" button', () => {
      renderComponent();
      assertInDocument(screen.getByRole('button', { name: 'Exit Tutorial' }));
    });

    it('calls resetTour when "More Stories" is clicked', () => {
      const resetTour = mock.fn();
      renderComponent({ resetTour });
      act(() => { fireEvent.click(screen.getByRole('button', { name: 'More Stories' })); });
      assert.equal(resetTour.mock.callCount(), 1);
    });

    it('calls endTour when "Exit Tutorial" is clicked', () => {
      const endTour = mock.fn();
      renderComponent({ endTour });
      act(() => { fireEvent.click(screen.getByRole('button', { name: 'Exit Tutorial' })); });
      assert.equal(endTour.mock.callCount(), 1);
    });

    it('"More Stories" button has btn-primary class', () => {
      renderComponent();
      assertHasClass(screen.getByRole('button', { name: 'More Stories' }), 'btn-primary');
    });

    it('"Exit Tutorial" button has btn-secondary class', () => {
      renderComponent();
      assertHasClass(screen.getByRole('button', { name: 'Exit Tutorial' }), 'btn-secondary');
    });
  });
});
