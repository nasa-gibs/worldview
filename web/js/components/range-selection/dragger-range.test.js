/* eslint-disable react/jsx-props-no-spreading */

import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, act } from '@testing-library/react';

mock.module('react-draggable', {
  cache: true,
  exports: {
    default: function MockDraggable({
      children, onDrag, onStop,
    }) {
      return (
        <g
          data-testid="draggable"
          onMouseMove={(e) => onDrag && onDrag(e, { deltaX: 10, x: 100 })}
          onMouseUp={() => onStop && onStop()}
        >
          {children}
        </g>
      );
    },
  },
});

const { default: TimelineDraggerRange } = require('./dragger-range');

const BASE_DATE = new Date('2023-06-01T00:00:00Z');

const LIMIT_DATE = '2023-12-31T00:00:00Z';

const defaultProps = {
  startLocation: 100,
  endLocation: 300,
  startLocationDate: new Date('2023-01-01T00:00:00Z'),
  endLocationDate: BASE_DATE,
  timelineStartDateLimit: '2020-01-01T00:00:00Z',
  timelineEndDateLimit: LIMIT_DATE,
  timeScale: 'day',
  deltaStart: 0,
  max: { width: 800, start: false, end: false, startOffset: 0 },
  height: 64,
  width: 5,
  color: '#45bdff',
  opacity: 0.3,
  draggerID: 'range-dragger',
  onDrag: mock.fn(),
  onStop: mock.fn(),
};

function renderRange(overrides = {}) {
  const props = { ...defaultProps, ...overrides };
  return render(
    <svg>
      <TimelineDraggerRange {...props} />
    </svg>,
  );
}

describe('TimelineDraggerRange', () => {
  beforeEach(() => clearAllMocks());

  describe('initial render', () => {
    it('renders a rect element', () => {
      const { container } = renderRange();
      assertInDocument(container.querySelector('rect'));
    });

    it('applies the draggerID to the rect', () => {
      const { container } = renderRange({ draggerID: 'my-range' });
      assertInDocument(container.querySelector('#my-range'));
    });

    it('applies color and opacity as fill style', () => {
      const { container } = renderRange({ color: '#ff0000', opacity: 0.5 });
      const rect = container.querySelector('rect');
      assert.equal(rect.getAttribute('fill'), '#ff0000');
      assert.equal(rect.style.fillOpacity, '0.5');
    });

    it('applies height to the rect', () => {
      const { container } = renderRange({ height: 48 });
      assert.equal(container.querySelector('rect').getAttribute('height'), '48');
    });
  });

  describe('checkWidth (width calculation)', () => {
    it('sets rect width to endLocation minus startLocation', () => {
      const { container } = renderRange({ startLocation: 100, endLocation: 400 });
      assert.equal(container.querySelector('rect').getAttribute('width'), '300');
    });

    it('clamps startLocation to 0 when it is negative', () => {
      // start=-50, end=200 → clamped start=0, width=200
      const { container } = renderRange({ startLocation: -50, endLocation: 200 });
      assert.equal(container.querySelector('rect').getAttribute('width'), '200');
    });

    it('clamps endLocation to maxWidth when it exceeds max', () => {
      // start=600, end=900 → clamped end=800, width=200
      const { container } = renderRange({ startLocation: 600, endLocation: 900 });
      assert.equal(container.querySelector('rect').getAttribute('width'), '200');
    });

    it('sets width to 0 when end is less than start', () => {
      const { container } = renderRange({ startLocation: 500, endLocation: 200 });
      assert.equal(container.querySelector('rect').getAttribute('width'), '0');
    });
  });

  describe('handleStartPositionRestriction', () => {
    it('returns startLocation - deltaStart when startLocation > 0', () => {
      // startLocation=100, deltaStart=20 → x = 100-20 = 80
      const { container } = renderRange({ startLocation: 100, deltaStart: 20 });
      const rect = container.querySelector('rect');
      assert.equal(Number(rect.getAttribute('x')), 80);
    });

    it('returns -deltaStart when startLocation <= 0', () => {
      // startLocation=0, deltaStart=30 → x = -30
      const { container } = renderRange({ startLocation: 0, deltaStart: 30 });
      const rect = container.querySelector('rect');
      assert.equal(Number(rect.getAttribute('x')), -30);
    });
  });

  describe('componentDidUpdate', () => {
    it('recalculates width when startLocation prop changes', () => {
      const { container, rerender } = renderRange({ startLocation: 100, endLocation: 400 });
      assert.equal(container.querySelector('rect').getAttribute('width'), '300');
      act(() => {
        rerender(
          <svg>
            <TimelineDraggerRange {...defaultProps} startLocation={200} endLocation={400} />
          </svg>,
        );
      });
      assert.equal(container.querySelector('rect').getAttribute('width'), '200');
    });

    it('recalculates width when endLocation prop changes', () => {
      const { container, rerender } = renderRange({ startLocation: 100, endLocation: 300 });
      act(() => {
        rerender(
          <svg>
            <TimelineDraggerRange {...defaultProps} startLocation={100} endLocation={500} />
          </svg>,
        );
      });
      assert.equal(container.querySelector('rect').getAttribute('width'), '400');
    });
  });

  describe('handleDrag – day scale (scaleMs set)', () => {
    it('calls onDrag when dragged forward within bounds', () => {
      const onDrag = mock.fn();
      const { container } = renderRange({ onDrag });
      act(() => {
        container.querySelector('[data-testid="draggable"]').dispatchEvent(
          new MouseEvent('mousemove', { bubbles: true }),
        );
      });
      assert.ok(onDrag.mock.callCount() > 0);
    });

    it('passes deltaX=0 when endLocationDate has reached the timeline end limit', () => {
      const onDrag = mock.fn();
      // endLocationDate === timelineEndDateLimit → dragging right stops
      renderRange({
        onDrag,
        endLocationDate: new Date(LIMIT_DATE),
        timelineEndDateLimit: LIMIT_DATE,
      });
      // The drag mock sends deltaX=10 (rightward); the component should zero it
      const { container } = renderRange({
        onDrag,
        endLocationDate: new Date(LIMIT_DATE),
        timelineEndDateLimit: LIMIT_DATE,
      });
      act(() => {
        container.querySelector('[data-testid="draggable"]').dispatchEvent(
          new MouseEvent('mousemove', { bubbles: true }),
        );
      });
      // deltaX was throttled to 0 because we are at the end limit
      const [calledDeltaX] = onDrag.mock.calls[0].arguments;
      assert.equal(calledDeltaX, 0);
    });
  });

  describe('handleDrag – month/year scale (scaleMs null)', () => {
    it('handles month timeScale without error', () => {
      const onDrag = mock.fn();
      const { container } = renderRange({ onDrag, timeScale: 'month' });
      assert.doesNotThrow(() => {
        act(() => {
          container.querySelector('[data-testid="draggable"]').dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true }),
          );
        });
      });
    });

    it('handles year timeScale without error', () => {
      const onDrag = mock.fn();
      const { container } = renderRange({ onDrag, timeScale: 'year' });
      assert.doesNotThrow(() => {
        act(() => {
          container.querySelector('[data-testid="draggable"]').dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true }),
          );
        });
      });
    });
  });

  describe('handleDraggerClick', () => {
    it('updates previousStartLocation when startLocation has changed', () => {
      const { container, rerender } = renderRange({ startLocation: 100 });
      // Move the start location so startLocation in state != previousStartLocation
      act(() => {
        rerender(
          <svg>
            <TimelineDraggerRange {...defaultProps} startLocation={200} endLocation={400} />
          </svg>,
        );
      });
      // Click the rect — should not throw
      assert.doesNotThrow(() => {
        act(() => {
          container.querySelector('rect').dispatchEvent(new MouseEvent('click', { bubbles: true }));
        });
      });
    });

    it('does not throw when startLocation has not changed (click without drag)', () => {
      const { container } = renderRange({ startLocation: 100 });
      assert.doesNotThrow(() => {
        act(() => {
          container.querySelector('rect').dispatchEvent(new MouseEvent('click', { bubbles: true }));
        });
      });
    });
  });

  describe('onStop', () => {
    it('calls onStop when drag ends', () => {
      const onStop = mock.fn();
      const { container } = renderRange({ onStop });
      act(() => {
        container.querySelector('[data-testid="draggable"]').dispatchEvent(
          new MouseEvent('mouseup', { bubbles: true }),
        );
      });
      assert.ok(onStop.mock.callCount() > 0);
    });
  });
});
