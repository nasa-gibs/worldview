/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasAttribute, assertHasTextContent } from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, act } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Tooltip: ({ children, isOpen }) => (
      <div data-testid="tooltip" data-is-open={String(isOpen)}>{children}</div>
    ),
  },
});

const { default: CopyClipboardTooltip } = require('./copy-tooltip');

const defaultProps = {
  clearCopyToClipboardTooltip: mock.fn(),
  tooltipToggleTime: 0,
  placement: 'bottom',
};

describe('CopyClipboardTooltip', () => {
  beforeEach(() => {
    clearAllMocks();
    useFakeTimers();
  });

  afterEach(() => {
    mock.timers.reset();
  });

  test('renders tooltip closed by default', () => {
    const { getByTestId } = render(<CopyClipboardTooltip {...defaultProps} />);
    assertHasAttribute(getByTestId('tooltip'), 'data-is-open', 'false');
  });

  test('shows tooltip when tooltipToggleTime changes', () => {
    const { getByTestId, rerender } = render(<CopyClipboardTooltip {...defaultProps} />);
    rerender(<CopyClipboardTooltip {...defaultProps} tooltipToggleTime={1000} />);
    assertHasAttribute(getByTestId('tooltip'), 'data-is-open', 'true');
  });

  test('displays "Copied to clipboard!" text', () => {
    const { getByTestId, rerender } = render(<CopyClipboardTooltip {...defaultProps} />);
    rerender(<CopyClipboardTooltip {...defaultProps} tooltipToggleTime={1000} />);
    assertHasTextContent(getByTestId('tooltip'), 'Copied to clipboard!');
  });

  test('hides tooltip after 2 seconds and calls clearCopyToClipboardTooltip', () => {
    const clearMock = mock.fn();
    const { getByTestId, rerender } = render(
      <CopyClipboardTooltip {...defaultProps} clearCopyToClipboardTooltip={clearMock} />,
    );
    rerender(
      <CopyClipboardTooltip
        {...defaultProps}
        clearCopyToClipboardTooltip={clearMock}
        tooltipToggleTime={1000}
      />,
    );
    assertHasAttribute(getByTestId('tooltip'), 'data-is-open', 'true');

    act(() => {
      mock.timers.tick(2000);
    });

    assert.equal(clearMock.mock.callCount(), 1);
    assertHasAttribute(getByTestId('tooltip'), 'data-is-open', 'false');
  });

  test('does not show tooltip when tooltipToggleTime does not change', () => {
    const { getByTestId, rerender } = render(<CopyClipboardTooltip {...defaultProps} />);
    rerender(<CopyClipboardTooltip {...defaultProps} placement="top" />);
    assertHasAttribute(getByTestId('tooltip'), 'data-is-open', 'false');
  });

  test('clears timeout on unmount', () => {
    const clearTimeoutSpy = mock.method(global, 'clearTimeout');
    const { rerender, unmount } = render(<CopyClipboardTooltip {...defaultProps} />);
    rerender(<CopyClipboardTooltip {...defaultProps} tooltipToggleTime={1000} />);
    unmount();
    assert.ok(clearTimeoutSpy.mock.callCount() > 0);
    clearTimeoutSpy.mock.restore();
  });

  test('resets tooltip visibility when tooltipToggleTime changes a second time', () => {
    const clearMock = mock.fn();
    const { getByTestId, rerender } = render(
      <CopyClipboardTooltip {...defaultProps} clearCopyToClipboardTooltip={clearMock} />,
    );
    rerender(
      <CopyClipboardTooltip
        {...defaultProps}
        clearCopyToClipboardTooltip={clearMock}
        tooltipToggleTime={1000}
      />,
    );
    act(() => { mock.timers.tick(1000); });

    rerender(
      <CopyClipboardTooltip
        {...defaultProps}
        clearCopyToClipboardTooltip={clearMock}
        tooltipToggleTime={2000}
      />,
    );
    assertHasAttribute(getByTestId('tooltip'), 'data-is-open', 'true');
  });
});
