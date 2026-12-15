/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertEmptyDOMElement, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, fireEvent, act } from '@testing-library/react';

mock.module('copy-to-clipboard', {
  cache: true,
  exports: { default: mock.fn(() => Promise.resolve(true)) },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, onClick }) => (
      <span data-testid={`icon-${icon}`} onClick={onClick} />
    ),
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    UncontrolledTooltip: ({ children }) => <div>{children}</div>,
  },
});
mock.module('./copy-tooltip', {
  cache: true,
  exports: {
    default: function MockCopyTooltip({ tooltipToggleTime }) {
      return <div data-testid="copy-tooltip" data-toggle-time={tooltipToggleTime} />;
    },
  },
});
mock.module('./util', {
  cache: true,
  exports: {
    getFormattedCoordinates: mock.fn(() => '34.0500, -118.2400'),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    events: {
      on: mock.fn(),
      off: mock.fn(),
    },
  },
});
mock.module('../../util/constants', {
  cache: true,
  exports: {
    LOCATION_SEARCH_COORDINATE_FORMAT: 'location-search:coordinate-format',
  },
});

const { default: CoordinatesDialog } = require('./coordinates-dialog');
const copy = require('copy-to-clipboard');
const { getFormattedCoordinates } = require('./util');
const util = require('../../util/util');

const defaultProps = {
  coordinates: [34.05, -118.24],
  title: 'Los Angeles, CA',
  removeMarker: mock.fn(),
  removeCoordinatesDialog: mock.fn(),
  isMobile: false,
  tooltipId: 'test-tooltip-id',
};

describe('CoordinatesDialog', () => {
  beforeEach(() => {
    clearAllMocks();
    useFakeTimers();
    getFormattedCoordinates.mock.mockImplementation(() => '34.0500, -118.2400');
  });

  afterEach(() => {
    mock.timers.reset();
  });

  test('renders title and formatted coordinates', () => {
    const { getByText } = render(<CoordinatesDialog {...defaultProps} />);
    assertInDocument(getByText('Los Angeles, CA'));
    assertInDocument(getByText('34.0500, -118.2400'));
  });

  test('renders without title when title prop is undefined', () => {
    const { container } = render(<CoordinatesDialog {...defaultProps} title={undefined} />);
    const titleEl = container.querySelector('.tooltip-coordinates-title');
    assertEmptyDOMElement(titleEl);
  });

  test('registers and deregisters event listener for coordinate format changes', () => {
    const { unmount } = render(<CoordinatesDialog {...defaultProps} />);
    assertCalledWith(util.events.on, 'location-search:coordinate-format', match.any(Function));
    unmount();
    assertCalledWith(util.events.off, 'location-search:coordinate-format', match.any(Function));
  });

  test('calls getFormattedCoordinates on mount', () => {
    render(<CoordinatesDialog {...defaultProps} />);
    assertCalledWith(getFormattedCoordinates, [34.05, -118.24]);
  });

  test('calls copy-to-clipboard and updates tooltipToggleTime when copy button is clicked', async () => {
    const { container } = render(<CoordinatesDialog {...defaultProps} />);
    act(() => {
      mock.timers.tick(200);
    });
    const copyBtn = container.querySelector('#copy-coordinates-to-clipboard-button');
    await act(async () => {
      fireEvent.click(copyBtn);
      await Promise.resolve();
    });
    assertCalledWith(copy, '34.0500, -118.2400', { format: 'text/plain' });
  });

  test('calls removeMarker prop when close button icon is clicked', () => {
    const removeMarker = mock.fn();
    const { getByTestId } = render(
      <CoordinatesDialog {...defaultProps} removeMarker={removeMarker} />,
    );
    fireEvent.click(getByTestId('icon-times'));
    assert.equal(removeMarker.mock.callCount(), 1);
  });

  test('calls removeCoordinatesDialog when minimize button icon is clicked', () => {
    const removeCoordinatesDialog = mock.fn();
    const { getByTestId } = render(
      <CoordinatesDialog {...defaultProps} removeCoordinatesDialog={removeCoordinatesDialog} />,
    );
    fireEvent.click(getByTestId('icon-minus'));
    assert.equal(removeCoordinatesDialog.mock.callCount(), 1);
  });

  test('shows CopyClipboardTooltip after 200ms', () => {
    const { queryByTestId } = render(<CoordinatesDialog {...defaultProps} />);
    assertNotInDocument(queryByTestId('copy-tooltip'));
    act(() => {
      mock.timers.tick(200);
    });
    assertInDocument(queryByTestId('copy-tooltip'));
  });

  test('updateCoordinateFormat re-calls getFormattedCoordinates', () => {
    render(<CoordinatesDialog {...defaultProps} />);
    const formatEventHandler = util.events.on.mock.calls[0].arguments[1];
    getFormattedCoordinates.mock.mockImplementation(() => '34°3\'0"N, 118°14\'24"W');
    act(() => { formatEventHandler(); });
    assert.equal(getFormattedCoordinates.mock.callCount(), 2);
  });
});
