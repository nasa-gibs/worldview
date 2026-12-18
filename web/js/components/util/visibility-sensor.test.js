/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasStyle, assertHasTextContent, assertInDocument } from '#test/dom';
import { render, screen, act } from '@testing-library/react';
import VisibilitySensor from './visibility-sensor';

// Helpers to capture and fire IntersectionObserver callbacks
let observerCallback;
let observerOptions;
let observeTarget;
const mockDisconnect = mock.fn();
const mockObserve = mock.fn((el) => { observeTarget = el; });

function MockIntersectionObserver(cb, options) {
  observerCallback = cb;
  observerOptions = options;
  return { observe: mockObserve, disconnect: mockDisconnect };
}

function fireIntersection(isIntersecting) {
  act(() => {
    observerCallback([{ isIntersecting }]);
  });
}

const defaultProps = {
  children: <span data-testid="child">child</span>,
};

const renderComponent = (props = {}) => render(
  <VisibilitySensor {...defaultProps} {...props} />,
);

beforeEach(() => {
  observerCallback = null;
  observerOptions = null;
  observeTarget = null;
  mockDisconnect.mock.resetCalls();
  mockObserve.mock.resetCalls();
  global.IntersectionObserver = MockIntersectionObserver;
});

afterEach(() => {
  delete global.IntersectionObserver;
});

describe('VisibilitySensor', () => {
  describe('rendering', () => {
    it('renders a wrapper div with display:contents style', () => {
      const { container } = renderComponent();
      const wrapper = container.firstChild;
      assert.equal(wrapper.tagName, 'DIV');
      assertHasStyle(wrapper, { display: 'contents' });
    });

    it('renders node children', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('child'));
    });

    it('renders function children, passing isVisible', () => {
      renderComponent({
        children: ({ isVisible }) => (
          <span data-testid="fn-child">{isVisible ? 'visible' : 'hidden'}</span>
        ),
      });
      assertHasTextContent(screen.getByTestId('fn-child'), 'hidden');
    });
  });

  describe('IntersectionObserver setup', () => {
    it('creates an IntersectionObserver and observes the container element', () => {
      const { container } = renderComponent();
      assert.equal(mockObserve.mock.callCount(), 1);
      assert.equal(observeTarget, container.firstChild);
    });

    it('uses threshold=1 by default (partialVisibility=false)', () => {
      renderComponent();
      assert.equal(observerOptions.threshold, 1);
    });

    it('uses threshold=0 when partialVisibility=true', () => {
      renderComponent({ partialVisibility: true });
      assert.equal(observerOptions.threshold, 0);
    });

    it('uses root=null by default (containment not provided)', () => {
      renderComponent();
      assert.equal(observerOptions.root, null);
    });

    it('uses the provided containment element as root', () => {
      const containment = document.createElement('div');
      renderComponent({ containment });
      assert.equal(observerOptions.root, containment);
    });

    it('disconnects the observer on unmount', () => {
      const { unmount } = renderComponent();
      unmount();
      assert.equal(mockDisconnect.mock.callCount(), 1);
    });
  });

  describe('visibility state', () => {
    it('isVisible starts as false', () => {
      renderComponent({
        children: ({ isVisible }) => (
          <span data-testid="state">{String(isVisible)}</span>
        ),
      });
      assertHasTextContent(screen.getByTestId('state'), 'false');
    });

    it('sets isVisible=true when entry.isIntersecting=true', () => {
      renderComponent({
        children: ({ isVisible }) => (
          <span data-testid="state">{String(isVisible)}</span>
        ),
      });
      fireIntersection(true);
      assertHasTextContent(screen.getByTestId('state'), 'true');
    });

    it('sets isVisible=false when entry.isIntersecting=false', () => {
      renderComponent({
        children: ({ isVisible }) => (
          <span data-testid="state">{String(isVisible)}</span>
        ),
      });
      fireIntersection(true);
      fireIntersection(false);
      assertHasTextContent(screen.getByTestId('state'), 'false');
    });

    it('passes updated isVisible to function children', () => {
      renderComponent({
        children: ({ isVisible }) => (
          <span data-testid="fn-child">{isVisible ? 'visible' : 'hidden'}</span>
        ),
      });
      assertHasTextContent(screen.getByTestId('fn-child'), 'hidden');
      fireIntersection(true);
      assertHasTextContent(screen.getByTestId('fn-child'), 'visible');
    });
  });

  describe('IntersectionObserver callback edge cases', () => {
    it('handles empty entries array gracefully (isVisible stays false)', () => {
      renderComponent({
        children: ({ isVisible }) => (
          <span data-testid="state">{String(isVisible)}</span>
        ),
      });
      act(() => { observerCallback([]); });
      assertHasTextContent(screen.getByTestId('state'), 'false');
    });

    it('handles null entries gracefully', () => {
      renderComponent({
        children: ({ isVisible }) => (
          <span data-testid="state">{String(isVisible)}</span>
        ),
      });
      act(() => { observerCallback(null); });
      assertHasTextContent(screen.getByTestId('state'), 'false');
    });
  });

  describe('fallback when IntersectionObserver is unavailable', () => {
    it('sets isVisible=true immediately when IntersectionObserver is undefined', () => {
      delete global.IntersectionObserver;
      renderComponent({
        children: ({ isVisible }) => (
          <span data-testid="state">{String(isVisible)}</span>
        ),
      });
      assertHasTextContent(screen.getByTestId('state'), 'true');
    });

    it('does not throw when IntersectionObserver is unavailable', () => {
      delete global.IntersectionObserver;
      assert.doesNotThrow(() => renderComponent());
    });
  });

  describe('re-render on prop changes', () => {
    it('recreates the observer when partialVisibility changes', () => {
      const { rerender } = renderComponent({ partialVisibility: false });
      assert.equal(observerOptions.threshold, 1);
      act(() => {
        rerender(
          <VisibilitySensor partialVisibility>
            <span>child</span>
          </VisibilitySensor>,
        );
      });
      assert.equal(observerOptions.threshold, 0);
    });

    it('recreates the observer when containment changes', () => {
      const root1 = document.createElement('div');
      const root2 = document.createElement('div');
      const { rerender } = renderComponent({ containment: root1 });
      assert.equal(observerOptions.root, root1);
      act(() => {
        rerender(
          <VisibilitySensor containment={root2}>
            <span>child</span>
          </VisibilitySensor>,
        );
      });
      assert.equal(observerOptions.root, root2);
      assert.equal(mockDisconnect.mock.callCount(), 1);
    });
  });
});
