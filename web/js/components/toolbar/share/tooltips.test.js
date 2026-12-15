/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { useFakeTimers } from '#test/mock';
import { render, act, screen } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Tooltip: ({ children, isOpen }) => (isOpen ? <div data-testid="tooltip">{children}</div> : null),
  },
});

const { default: ShareToolTips } = require('./tooltips');

const defaultProps = {
  activeTab: 'link',
  tooltipToggleTime: 0,
  tooltipErrorTime: 0,
};

const renderComponent = (props = {}) => render(
  <ShareToolTips {...defaultProps} {...props} />,
);

beforeEach(() => {
  useFakeTimers();
});

afterEach(() => {
  mock.timers.runAll();
  mock.timers.reset();
});

describe('ShareToolTips', () => {
  describe('initial render', () => {
    it('renders without any tooltips visible', () => {
      renderComponent();
      assertNotInDocument(screen.queryByText('Copied!'));
      assertNotInDocument(screen.queryByText('Link cannot be shortened at this time.'));
    });
  });

  describe('componentDidUpdate — tooltipToggleTime changes', () => {
    it('shows the "Copied!" tooltip when tooltipToggleTime changes', () => {
      const { rerender } = renderComponent({ tooltipToggleTime: 1 });
      act(() => {
        rerender(<ShareToolTips {...defaultProps} tooltipToggleTime={2} />);
      });
      assertInDocument(screen.getByText('Copied!'));
      assertNotInDocument(screen.queryByText('Link cannot be shortened at this time.'));
    });

    it('auto-dismisses "Copied!" after 2000ms', () => {
      const { rerender } = renderComponent({ tooltipToggleTime: 1 });
      act(() => {
        rerender(<ShareToolTips {...defaultProps} tooltipToggleTime={2} />);
      });
      assertInDocument(screen.getByText('Copied!'));
      act(() => { mock.timers.tick(2000); });
      assertNotInDocument(screen.queryByText('Copied!'));
    });

    it('resets the dismiss timer when tooltipToggleTime changes again while showing', () => {
      const { rerender } = renderComponent({ tooltipToggleTime: 1 });
      // First toggle — starts 2000ms timer
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipToggleTime={2} />); });
      // Advance 1500ms (not yet dismissed)
      act(() => { mock.timers.tick(1500); });
      assertInDocument(screen.getByText('Copied!'));
      // Second toggle — resets timer
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipToggleTime={3} />); });
      // Advance 1500ms more (3000ms total, but only 1500ms from second toggle)
      act(() => { mock.timers.tick(1500); });
      assertInDocument(screen.getByText('Copied!'));
      // Advance the remaining 500ms to complete the second 2000ms window
      act(() => { mock.timers.tick(500); });
      assertNotInDocument(screen.queryByText('Copied!'));
    });
  });

  describe('componentDidUpdate — tooltipErrorTime changes', () => {
    it('shows the error tooltip when tooltipErrorTime changes', () => {
      const { rerender } = renderComponent({ tooltipErrorTime: 1 });
      act(() => {
        rerender(<ShareToolTips {...defaultProps} tooltipErrorTime={2} />);
      });
      assertInDocument(screen.getByText('Link cannot be shortened at this time.'));
      assertNotInDocument(screen.queryByText('Copied!'));
    });

    it('auto-dismisses the error tooltip after 2000ms', () => {
      const { rerender } = renderComponent({ tooltipErrorTime: 1 });
      act(() => {
        rerender(<ShareToolTips {...defaultProps} tooltipErrorTime={2} />);
      });
      assertInDocument(screen.getByText('Link cannot be shortened at this time.'));
      act(() => { mock.timers.tick(2000); });
      assertNotInDocument(screen.queryByText('Link cannot be shortened at this time.'));
    });

    it('resets the error dismiss timer when tooltipErrorTime changes again while showing', () => {
      const { rerender } = renderComponent({ tooltipErrorTime: 1 });
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipErrorTime={2} />); });
      act(() => { mock.timers.tick(1500); });
      // Still showing — not yet 2000ms
      assertInDocument(screen.getByText('Link cannot be shortened at this time.'));
      // Trigger again — resets timer
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipErrorTime={3} />); });
      act(() => { mock.timers.tick(1500); });
      // Only 1500ms since reset — still showing
      assertInDocument(screen.getByText('Link cannot be shortened at this time.'));
      act(() => { mock.timers.tick(500); });
      assertNotInDocument(screen.queryByText('Link cannot be shortened at this time.'));
    });
  });

  describe('componentDidUpdate — both tooltipToggleTime and tooltipErrorTime change', () => {
    it('shows both tooltips simultaneously when both props change', () => {
      const { rerender } = renderComponent({ tooltipToggleTime: 1, tooltipErrorTime: 1 });
      act(() => {
        rerender(<ShareToolTips {...defaultProps} tooltipToggleTime={2} tooltipErrorTime={2} />);
      });
      assertInDocument(screen.getByText('Copied!'));
      assertInDocument(screen.getByText('Link cannot be shortened at this time.'));
    });

    it('dismisses both tooltips independently after 2000ms', () => {
      const { rerender } = renderComponent({ tooltipToggleTime: 1, tooltipErrorTime: 1 });
      act(() => {
        rerender(<ShareToolTips {...defaultProps} tooltipToggleTime={2} tooltipErrorTime={2} />);
      });
      act(() => { mock.timers.tick(2000); });
      assertNotInDocument(screen.queryByText('Copied!'));
      assertNotInDocument(screen.queryByText('Link cannot be shortened at this time.'));
    });
  });

  describe('componentDidUpdate — activeTab changes', () => {
    it('hides the copied tooltip immediately when activeTab changes', () => {
      const { rerender } = renderComponent({ tooltipToggleTime: 1 });
      // Show the tooltip first
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipToggleTime={2} />); });
      assertInDocument(screen.getByText('Copied!'));
      // Change the active tab — should hide all tooltips
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipToggleTime={2} activeTab="short" />); });
      assertNotInDocument(screen.queryByText('Copied!'));
    });

    it('hides the error tooltip immediately when activeTab changes', () => {
      const { rerender } = renderComponent({ tooltipErrorTime: 1 });
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipErrorTime={2} />); });
      assertInDocument(screen.getByText('Link cannot be shortened at this time.'));
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipErrorTime={2} activeTab="short" />); });
      assertNotInDocument(screen.queryByText('Link cannot be shortened at this time.'));
    });

    it('cancels pending dismiss timers when activeTab changes', () => {
      const { rerender } = renderComponent({ tooltipToggleTime: 1 });
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipToggleTime={2} />); });
      // Tab change clears timers
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipToggleTime={2} activeTab="short" />); });
      // Even after 2000ms, no spurious state updates (both already false)
      act(() => { mock.timers.tick(2000); });
      assertNotInDocument(screen.queryByText('Copied!'));
    });
  });

  describe('componentWillUnmount', () => {
    it('clears pending timeouts on unmount without errors', () => {
      const { rerender, unmount } = renderComponent({ tooltipToggleTime: 1 });
      // Open tooltip — starts a 2000ms dismiss timer
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipToggleTime={2} />); });
      assertInDocument(screen.getByText('Copied!'));
      // Unmount before timer fires — should clear timeout, no setState on unmounted component
      assert.doesNotThrow(() => {
        act(() => { unmount(); });
        act(() => { mock.timers.runAll(); });
      });
    });

    it('clears error tooltip timeout on unmount', () => {
      const { rerender, unmount } = renderComponent({ tooltipErrorTime: 1 });
      act(() => { rerender(<ShareToolTips {...defaultProps} tooltipErrorTime={2} />); });
      assertInDocument(screen.getByText('Link cannot be shortened at this time.'));
      assert.doesNotThrow(() => {
        act(() => { unmount(); });
        act(() => { mock.timers.runAll(); });
      });
    });
  });
});
