/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasAttribute, assertHasClass, assertHasStyle, assertInDocument } from '#test/dom';
import { useFakeTimers } from '#test/mock';
import { render, screen, act } from '@testing-library/react';

let mockContentEl;

let mockContentWrapperEl;

let mockSkipRefAssignment = false;

mock.module('simplebar-react', {
  cache: true,
  exports: {
    default: (() => {
      const React = require('react');
      return {
        __esModule: true,
        default: React.forwardRef(({ children, style, className, autoHide }, ref) => {
          // useLayoutEffect runs before the parent's useEffect, ensuring ref.current
          // is populated before Scrollbars' toggle-class logic reads it.
          React.useLayoutEffect(() => {
            if (ref && !mockSkipRefAssignment && !ref.current) {
              mockContentEl = global.document.createElement('div');
              mockContentWrapperEl = global.document.createElement('div');
              ref.current = { contentEl: mockContentEl, contentWrapperEl: mockContentWrapperEl };
            }
          });
          return (
            <div
              data-testid="simplebar"
              data-auto-hide={String(autoHide)}
              style={style}
              className={className}
            >
              {children}
            </div>
          );
        }),
      };
    })(),
  },
});
// Make debounce a pass-through so the wrapped function executes synchronously.
mock.module('lodash', {
  cache: true,
  exports: {
    debounce: (fn) => fn,
  },
});

const { default: Scrollbars } = require('./scrollbar');

function setOffsetHeight(el, value) {
  Object.defineProperty(el, 'offsetHeight', { configurable: true, get: () => value });
}

beforeEach(() => {
  mockContentEl = undefined;
  mockContentWrapperEl = undefined;
  mockSkipRefAssignment = false;
  useFakeTimers();
});

afterEach(() => {
  mock.timers.reset();
});

describe('Scrollbars', () => {
  describe('render', () => {
    it('renders without throwing', () => {
      assert.doesNotThrow(() => render(<Scrollbars />));
    });

    it('renders the SimpleBarReact wrapper', () => {
      render(<Scrollbars />);
      assertInDocument(screen.getByTestId('simplebar'));
    });

    it('renders children inside SimpleBarReact', () => {
      render(<Scrollbars><span data-testid="child">content</span></Scrollbars>);
      assertInDocument(screen.getByTestId('child'));
    });

    it('passes style prop to SimpleBarReact', () => {
      render(<Scrollbars style={{ height: 300 }} />);
      assertHasStyle(screen.getByTestId('simplebar'), { height: '300px' });
    });

    it('passes className prop to SimpleBarReact', () => {
      render(<Scrollbars className="my-scroll" />);
      assertHasClass(screen.getByTestId('simplebar'), 'my-scroll');
    });

    it('always passes autoHide={false} to SimpleBarReact', () => {
      render(<Scrollbars />);
      assertHasAttribute(screen.getByTestId('simplebar'), 'data-auto-hide', 'false');
    });
  });

  describe('useEffect — scrollbar-visible class', () => {
    it('does not throw when ref.current is not yet set (early-return path)', () => {
      mockSkipRefAssignment = true;
      assert.doesNotThrow(() => render(<Scrollbars />));
    });

    it('adds scrollbar-visible when contentEl is taller than contentWrapperEl', () => {
      const { rerender } = render(<Scrollbars />);
      setOffsetHeight(mockContentEl, 200);
      setOffsetHeight(mockContentWrapperEl, 100);
      rerender(<Scrollbars />);
      assert.equal(mockContentEl.classList.contains('scrollbar-visible'), true);
    });

    it('removes scrollbar-visible when contentEl is not taller than contentWrapperEl', () => {
      const { rerender } = render(<Scrollbars />);
      mockContentEl.classList.add('scrollbar-visible');
      setOffsetHeight(mockContentEl, 50);
      setOffsetHeight(mockContentWrapperEl, 100);
      rerender(<Scrollbars />);
      assert.equal(mockContentEl.classList.contains('scrollbar-visible'), false);
    });

    it('adds scrollbar-visible after the 800ms setTimeout (taller case)', () => {
      const { rerender } = render(<Scrollbars />);
      setOffsetHeight(mockContentEl, 200);
      setOffsetHeight(mockContentWrapperEl, 100);
      rerender(<Scrollbars />);
      act(() => { mock.timers.tick(800); });
      assert.equal(mockContentEl.classList.contains('scrollbar-visible'), true);
    });

    it('removes scrollbar-visible after the 800ms setTimeout (not-taller case)', () => {
      const { rerender } = render(<Scrollbars />);
      mockContentEl.classList.add('scrollbar-visible');
      setOffsetHeight(mockContentEl, 50);
      setOffsetHeight(mockContentWrapperEl, 200);
      rerender(<Scrollbars />);
      act(() => { mock.timers.tick(800); });
      assert.equal(mockContentEl.classList.contains('scrollbar-visible'), false);
    });
  });
});
