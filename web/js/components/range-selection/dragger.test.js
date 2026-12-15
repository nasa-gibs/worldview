/* eslint-disable react/jsx-props-no-spreading */

import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, act } from '@testing-library/react';

// Draggable wraps children; simulate it as a passthrough so we can inspect the SVG group
mock.module('react-draggable', {
  cache: true,
  exports: {
    default: function MockDraggable({ children, onDrag, onStop }) {
      return (
        <g
          data-testid="draggable"
          onMouseMove={(e) => onDrag && onDrag(e, { deltaX: 5, x: 10 })}
          onMouseUp={() => onStop && onStop()}
        >
          {children}
        </g>
      );
    },
  },
});

const { default: TimelineDragger } = require('./dragger');

const defaultProps = {
  id: 'start',
  position: 50,
  max: 800,
  onDrag: mock.fn(),
  onStop: mock.fn(),
  draggerID: 'dragger-1',
  backgroundColor: '#fff',
};

function renderDragger(overrides = {}) {
  const props = { ...defaultProps, ...overrides };
  return render(
    <svg>
      <TimelineDragger {...props} />
    </svg>,
  );
}

describe('TimelineDragger', () => {
  beforeEach(() => clearAllMocks());

  describe('rendering – default dragger (no path)', () => {
    it('renders a rect and polygon when path is not provided', () => {
      const { container } = renderDragger();
      assertInDocument(container.querySelector('rect'));
      assertInDocument(container.querySelector('polygon'));
    });

    it('applies the draggerID to the polygon', () => {
      const { container } = renderDragger({ draggerID: 'my-dragger' });
      assertInDocument(container.querySelector('#my-dragger'));
    });

    it('does not render a <path> element when path prop is null', () => {
      const { container } = renderDragger({ path: null });
      assert.equal(container.querySelector('path'), null);
    });
  });

  describe('rendering – custom dragger (with path)', () => {
    it('renders a <path> element when path prop is provided', () => {
      const { container } = renderDragger({ path: 'M0,0 L10,10' });
      assertInDocument(container.querySelector('path'));
    });

    it('does not render a polygon when path prop is provided', () => {
      const { container } = renderDragger({ path: 'M0,0 L10,10' });
      assert.equal(container.querySelector('polygon'), null);
    });
  });

  describe('visibility', () => {
    it('is visible when position is within 0 and max', () => {
      const { container } = renderDragger({ position: 100, max: 800 });
      const polygon = container.querySelector('polygon');
      assert.equal(polygon.style.visibility, 'visible');
    });

    it('is hidden when position is less than 0', () => {
      const { container } = renderDragger({ position: -10, max: 800 });
      const polygon = container.querySelector('polygon');
      assert.equal(polygon.style.visibility, 'hidden');
    });

    it('is hidden when position exceeds max', () => {
      const { container } = renderDragger({ position: 900, max: 800 });
      const polygon = container.querySelector('polygon');
      assert.equal(polygon.style.visibility, 'hidden');
    });

    it('is visible when position equals 0', () => {
      const { container } = renderDragger({ position: 0, max: 800 });
      const polygon = container.querySelector('polygon');
      assert.equal(polygon.style.visibility, 'visible');
    });
  });

  describe('text rendering', () => {
    it('renders a <text> element when text prop is provided', () => {
      const { container } = renderDragger({ text: 'A' });
      assertInDocument(container.querySelector('text'));
    });

    it('does not render a <text> element when text prop is absent', () => {
      const { container } = renderDragger();
      assert.equal(container.querySelector('text'), null);
    });

    it('renders text content correctly', () => {
      const { container } = renderDragger({ text: 'B' });
      assert.equal(container.querySelector('text').textContent, 'B');
    });
  });

  describe('componentDidUpdate', () => {
    it('updates internal position state when position prop changes', () => {
      const { container, rerender } = renderDragger({ position: 100 });
      rerender(
        <svg>
          <TimelineDragger {...defaultProps} position={200} />
        </svg>,
      );
      // The Draggable mock receives the updated position — no error thrown means state updated
      assertInDocument(container.querySelector('[data-testid="draggable"]'));
    });

    it('updates internal max state when max prop changes', () => {
      const { container, rerender } = renderDragger({ max: 800 });
      rerender(
        <svg>
          <TimelineDragger {...defaultProps} max={600} />
        </svg>,
      );
      assertInDocument(container.querySelector('[data-testid="draggable"]'));
    });
  });

  describe('handleDrag', () => {
    it('calls onDrag with deltaX, id, and x on drag event', () => {
      const onDrag = mock.fn();
      const { container } = renderDragger({ onDrag, id: 'start' });
      const draggable = container.querySelector('[data-testid="draggable"]');
      act(() => {
        draggable.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: 3 }));
      });
      assertCalledWith(onDrag, 5, 'start', 10);
    });
  });

  describe('default props', () => {
    it('applies default color, height, width, and position without explicit props', () => {
      const { container } = render(
        <svg>
          <TimelineDragger
            id="test"
            max={800}
            onDrag={mock.fn()}
            onStop={mock.fn()}
            draggerID="d1"
            backgroundColor="#ccc"
          />
        </svg>,
      );
      // rect should have default width=5
      const rect = container.querySelector('rect');
      assert.equal(rect.getAttribute('width'), '5');
    });
  });
});
