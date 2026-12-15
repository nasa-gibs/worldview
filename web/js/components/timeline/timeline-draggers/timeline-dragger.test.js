/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, act } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';

mock.module('react-draggable', {
  cache: true,
  exports: {
    default: function MockDraggable(props) {
      mockDraggableProps = props;
      return props.children;
    },
  },
});

const { default: Dragger } = require('./timeline-dragger');

let mockDraggableProps = {};

const defaultProps = {
  axisWidth: 800,
  disabled: false,
  draggerName: 'selected',
  draggerPosition: 100,
  draggerVisible: true,
  handleDragDragger: mock.fn(),
  isCompareModeActive: false,
  selectDragger: mock.fn(),
  toggleShowDraggerTime: mock.fn(),
  transformX: 0,
};

const renderComponent = (props = {}) => render(
  <svg>
    <Dragger {...defaultProps} {...props} />
  </svg>,
);

beforeEach(() => {
  mockDraggableProps = {};
  clearAllMocks();
});

describe('Dragger', () => {
  describe('render — visibility', () => {
    it('returns null when draggerVisible is false', () => {
      const { container } = renderComponent({ draggerVisible: false });
      assertNotInDocument(container.querySelector('.timeline-dragger'));
    });

    it('renders when draggerVisible is true', () => {
      const { container } = renderComponent({ draggerVisible: true });
      assertInDocument(container.querySelector('.timeline-dragger'));
    });
  });

  describe('render — dragger name and letter', () => {
    it('renders draggerA class and letter A for draggerName="selected"', () => {
      const { container } = renderComponent({ draggerName: 'selected', isCompareModeActive: true });
      assertInDocument(container.querySelector('.draggerA'));
      assert.equal(container.querySelector('text').textContent, 'A');
    });

    it('renders draggerB class and letter B for draggerName="selectedB"', () => {
      const { container } = renderComponent({ draggerName: 'selectedB', isCompareModeActive: true });
      assertInDocument(container.querySelector('.draggerB'));
      assert.equal(container.querySelector('text').textContent, 'B');
    });
  });

  describe('render — compare mode content', () => {
    it('renders a text element when isCompareModeActive=true', () => {
      const { container } = renderComponent({ isCompareModeActive: true });
      assertInDocument(container.querySelector('text'));
      assert.equal(container.querySelectorAll('rect[pointer-events="none"]').length, 0);
    });

    it('renders 3 rects when isCompareModeActive=false', () => {
      const { container } = renderComponent({ isCompareModeActive: false });
      assertNotInDocument(container.querySelector('text'));
      assert.equal(container.querySelectorAll('rect[pointer-events="none"]').length, 3);
    });
  });

  describe('render — text fill in compare mode', () => {
    it('text fill is #ccc when disabled=true', () => {
      const { container } = renderComponent({ isCompareModeActive: true, disabled: true });
      assert.equal(container.querySelector('text').getAttribute('fill'), '#ccc');
    });

    it('text fill is #000 when disabled=false', () => {
      const { container } = renderComponent({ isCompareModeActive: true, disabled: false });
      assert.equal(container.querySelector('text').getAttribute('fill'), '#000');
    });
  });

  describe('render — Draggable props', () => {
    it('Draggable position.x is draggerPosition + 25', () => {
      renderComponent({ draggerPosition: 100 });
      assert.deepEqual(mockDraggableProps.position, { x: 125, y: 0 });
    });

    it('Draggable disabled=true is forwarded', () => {
      renderComponent({ disabled: true });
      assert.equal(mockDraggableProps.disabled, true);
    });

    it('Draggable disabled=false is forwarded', () => {
      renderComponent({ disabled: false });
      assert.equal(mockDraggableProps.disabled, false);
    });
  });

  describe('render — g element attributes', () => {
    it('g has transform derived from transformX', () => {
      const { container } = renderComponent({ transformX: 42 });
      assert.equal(container.querySelector('.timeline-dragger').getAttribute('transform'), 'translate(42)');
    });

    it('g clipPath is selectedDraggerClipA for dragger A', () => {
      const { container } = renderComponent({ draggerName: 'selected' });
      assert.equal(container.querySelector('.timeline-dragger').getAttribute('clip-path'), 'url(#selectedDraggerClipA)');
    });

    it('g clipPath is selectedDraggerClipB for dragger B', () => {
      const { container } = renderComponent({ draggerName: 'selectedB' });
      assert.equal(container.querySelector('.timeline-dragger').getAttribute('clip-path'), 'url(#selectedDraggerClipB)');
    });
  });

  describe('draggerFill (path fill) — not hovered', () => {
    it('disabled=true, not hovered → #666666', () => {
      const { container } = renderComponent({ disabled: true });
      assert.equal(container.querySelector('path').getAttribute('fill'), '#666666');
    });

    it('disabled=false, not hovered → #ccc', () => {
      const { container } = renderComponent({ disabled: false });
      assert.equal(container.querySelector('path').getAttribute('fill'), '#ccc');
    });
  });

  describe('draggerFill (path fill) — hovered via mouseEnter', () => {
    it('disabled=false, hovered, isCompareModeActive=true → #a3a3a3', () => {
      const { container } = renderComponent({ disabled: false, isCompareModeActive: true });
      act(() => {
        fireEvent.mouseEnter(container.querySelector('.timeline-dragger'));
      });
      assert.equal(container.querySelector('path').getAttribute('fill'), '#a3a3a3');
    });

    it('disabled=false, hovered, isCompareModeActive=false → #8e8e8e', () => {
      const { container } = renderComponent({ disabled: false, isCompareModeActive: false });
      act(() => {
        fireEvent.mouseEnter(container.querySelector('.timeline-dragger'));
      });
      assert.equal(container.querySelector('path').getAttribute('fill'), '#8e8e8e');
    });

    it('disabled=true, hovered → #8e8e8e', () => {
      const { container } = renderComponent({ disabled: true });
      act(() => {
        fireEvent.mouseEnter(container.querySelector('.timeline-dragger'));
      });
      assert.equal(container.querySelector('path').getAttribute('fill'), '#8e8e8e');
    });
  });

  describe('draggerStroke and draggerRectFill', () => {
    it('not hovered → path stroke #333, rect fill #515151', () => {
      const { container } = renderComponent({ isCompareModeActive: false });
      assert.equal(container.querySelector('path').getAttribute('stroke'), '#333');
      assert.equal(container.querySelectorAll('rect[pointer-events="none"]')[0].getAttribute('fill'), '#515151');
    });

    it('hovered → path stroke #ccc, rect fill #ccc', () => {
      const { container } = renderComponent({ isCompareModeActive: false });
      act(() => {
        fireEvent.mouseEnter(container.querySelector('.timeline-dragger'));
      });
      assert.equal(container.querySelector('path').getAttribute('stroke'), '#ccc');
      assert.equal(container.querySelectorAll('rect[pointer-events="none"]')[0].getAttribute('fill'), '#ccc');
    });
  });

  describe('handleHoverMouseEnter / handleHoverMouseLeave', () => {
    it('mouseEnter sets isHoveredDrag=true — fill shifts to hovered value', () => {
      const { container } = renderComponent({ disabled: false, isCompareModeActive: false });
      act(() => {
        fireEvent.mouseEnter(container.querySelector('.timeline-dragger'));
      });
      assert.equal(container.querySelector('path').getAttribute('fill'), '#8e8e8e');
    });

    it('mouseLeave after mouseEnter restores fill to non-hovered value', () => {
      const { container } = renderComponent({ disabled: false });
      const g = container.querySelector('.timeline-dragger');
      act(() => { fireEvent.mouseEnter(g); });
      act(() => { fireEvent.mouseLeave(g); });
      assert.equal(container.querySelector('path').getAttribute('fill'), '#ccc');
    });
  });

  describe('selectDragger', () => {
    it('calls props.selectDragger with draggerName "selected" and event on mouseDown', () => {
      const selectDragger = mock.fn();
      renderComponent({ selectDragger, draggerName: 'selected' });
      const fakeEvent = { type: 'mousedown' };
      act(() => { mockDraggableProps.onMouseDown(fakeEvent); });
      assertCalledWith(selectDragger, 'selected', fakeEvent);
    });

    it('calls props.selectDragger with draggerName "selectedB" for dragger B', () => {
      const selectDragger = mock.fn();
      renderComponent({ selectDragger, draggerName: 'selectedB' });
      const fakeEvent = {};
      act(() => { mockDraggableProps.onMouseDown(fakeEvent); });
      assertCalledWith(selectDragger, 'selectedB', fakeEvent);
    });
  });

  describe('startShowDraggerTime / stopShowDraggerTime', () => {
    it('onStart calls toggleShowDraggerTime(true)', () => {
      const toggleShowDraggerTime = mock.fn();
      renderComponent({ toggleShowDraggerTime });
      act(() => { mockDraggableProps.onStart(); });
      assertCalledWith(toggleShowDraggerTime, true);
    });

    it('onStop calls toggleShowDraggerTime(false)', () => {
      const toggleShowDraggerTime = mock.fn();
      renderComponent({ toggleShowDraggerTime });
      act(() => { mockDraggableProps.onStop(); });
      assertCalledWith(toggleShowDraggerTime, false);
    });

    it('onStop sets isHoveredDragging=false — fill returns to non-hovered value', () => {
      const { container } = renderComponent({ disabled: false, isCompareModeActive: false });
      // Set isHoveredDragging=true via onDrag
      act(() => { mockDraggableProps.onDrag(null, { deltaX: 0, x: 50 }); });
      // onStop clears it
      act(() => { mockDraggableProps.onStop(); });
      assert.equal(container.querySelector('path').getAttribute('fill'), '#ccc');
    });
  });

  describe('handleDragDragger', () => {
    it('always sets isHoveredDragging=true when drag fires', () => {
      const { container } = renderComponent({ disabled: false, isCompareModeActive: false });
      act(() => { mockDraggableProps.onDrag(null, { deltaX: 0, x: 50 }); });
      // isHoveredDragging=true → isHovered=true → fill shifts
      assert.equal(container.querySelector('path').getAttribute('fill'), '#8e8e8e');
    });

    it('calls prop handleDragDragger when dragger is left of axis buffer (draggerPosition <= -15)', () => {
      const handleDragDragger = mock.fn();
      // -20 <= -15 → isDraggerLeftOfAxisBuffer=true
      renderComponent({ draggerPosition: -20, handleDragDragger });
      act(() => { mockDraggableProps.onDrag(null, { deltaX: 5, x: 0 }); });
      assert.ok(handleDragDragger.mock.callCount() > 0);
    });

    it('calls prop handleDragDragger when dragger is right of axis buffer (draggerPosition + 85 >= axisWidth)', () => {
      const handleDragDragger = mock.fn();
      // 715 + 85 = 800 >= 800 → isDraggerRightOfAxisBuffer=true
      renderComponent({ draggerPosition: 715, axisWidth: 800, handleDragDragger });
      act(() => { mockDraggableProps.onDrag(null, { deltaX: 5, x: 0 }); });
      assert.ok(handleDragDragger.mock.callCount() > 0);
    });

    it('returns false when deltaX<0 and dragger x is at axis start (x <= -15)', () => {
      const handleDragDragger = mock.fn();
      // draggerPosition=100 → not in any buffer zone
      renderComponent({ draggerPosition: 100, handleDragDragger });
      let result;
      act(() => {
        result = mockDraggableProps.onDrag(null, { deltaX: -5, x: -20 });
      });
      assert.equal(result, false);
      assert.equal(handleDragDragger.mock.callCount(), 0);
    });

    it('returns false when deltaX>0 and dragger x is at axis end (x + 36 >= axisWidth)', () => {
      const handleDragDragger = mock.fn();
      renderComponent({ draggerPosition: 100, axisWidth: 800, handleDragDragger });
      let result;
      act(() => {
        // 800 + 36 = 836 >= 800
        result = mockDraggableProps.onDrag(null, { deltaX: 5, x: 800 });
      });
      assert.equal(result, false);
      assert.equal(handleDragDragger.mock.callCount(), 0);
    });

    it('calls prop handleDragDragger once for normal rightward drag (no buffer, no edge)', () => {
      const handleDragDragger = mock.fn();
      renderComponent({ draggerPosition: 100, axisWidth: 800, handleDragDragger });
      act(() => { mockDraggableProps.onDrag(null, { deltaX: 5, x: 50 }); });
      assert.equal(handleDragDragger.mock.callCount(), 1);
    });

    it('calls prop handleDragDragger once for normal leftward drag (not at start)', () => {
      const handleDragDragger = mock.fn();
      renderComponent({ draggerPosition: 100, axisWidth: 800, handleDragDragger });
      act(() => { mockDraggableProps.onDrag(null, { deltaX: -5, x: 50 }); });
      assert.equal(handleDragDragger.mock.callCount(), 1);
    });
  });
});
