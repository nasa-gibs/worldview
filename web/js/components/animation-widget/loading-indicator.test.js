/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertEmptyDOMElement,
  assertHasAttribute,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Modal: ({ children, isOpen }) => (isOpen ? <div data-testid="modal">{children}</div> : null),
    ModalHeader: ({ children, close }) => (
      <div data-testid="modal-header">
        {children}
        {close}
      </div>
    ),
    ModalBody: ({ children }) => <div data-testid="modal-body">{children}</div>,
    Progress: ({ value }) => <div data-testid="progress-bar" data-value={value} />,
  },
});

const { default: LoadingIndicator } = require('./loading-indicator');

describe('LoadingIndicator Component', () => {
  let defaultProps;

  beforeEach(() => {
    clearAllMocks();
    defaultProps = {
      onClose: mock.fn(),
      title: 'Loading Data',
      bodyMsg: 'Please wait while we load your data...',
      loadedItems: 25,
      totalItems: 100,
      isKioskModeActive: false,
    };
  });

  it('renders correctly with title, body message, and calculates progress', () => {
    render(<LoadingIndicator {...defaultProps} />);

    assertInDocument(screen.getByTestId('modal'));
    assertInDocument(screen.getByText('Loading Data'));
    assertInDocument(screen.getByText('Please wait while we load your data...'));

    const progressBar = screen.getByTestId('progress-bar');
    assertInDocument(progressBar);
    assertHasAttribute(progressBar, 'data-value', '25');
  });

  it('calculates complex progress values correctly', () => {
    render(<LoadingIndicator {...defaultProps} loadedItems={3} totalItems={7} />);

    const progressBar = screen.getByTestId('progress-bar');
    assertHasAttribute(progressBar, 'data-value', '43');
  });

  it('does not render if isKioskModeActive is true', () => {
    const { container } = render(<LoadingIndicator {...defaultProps} isKioskModeActive />);

    assertNotInDocument(screen.queryByTestId('modal'));
    assertEmptyDOMElement(container);
  });

  it('calls onClose when the close button is clicked', () => {
    render(<LoadingIndicator {...defaultProps} />);

    const closeBtn = screen.getByRole('button');
    fireEvent.click(closeBtn);

    assert.equal(defaultProps.onClose.mock.callCount(), 1);
  });

  it('does not render the body message if bodyMsg is not provided', () => {
    render(<LoadingIndicator {...defaultProps} bodyMsg={undefined} />);

    assertNotInDocument(screen.queryByText('Please wait while we load your data...'));
  });

  it('does not render the progress bar if totalItems is not provided', () => {
    render(<LoadingIndicator {...defaultProps} totalItems={undefined} />);

    assertNotInDocument(screen.queryByTestId('progress-bar'));
  });
});
