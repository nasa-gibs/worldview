/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasTextContent, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Tooltip: ({ isOpen, children }) => (isOpen ? <div data-testid="tooltip">{children}</div> : null),
  },
});

const { default: LayerRowSlider } = require('./layer-row-slider');

const defaultProps = {
  sliderId: 'layer-row-slider-active-test-layer',
  min: 1,
  max: 12,
  value: 1,
  unitLabel: 'DAY',
  tooltipText: '1-day aggregation',
  onChange: mock.fn(),
  isMobile: false,
  stopDndActivation: mock.fn(),
};

const renderSlider = (overrides = {}) => {
  const props = { ...defaultProps, ...overrides };
  return render(<LayerRowSlider {...props} />);
};

beforeEach(() => {
  clearAllMocks();
  useFakeTimers();
});

afterEach(() => {
  mock.timers.runAll();
  mock.timers.reset();
});

describe('LayerRowSlider', () => {
  describe('layout', () => {
    it('renders the range input', () => {
      renderSlider();
      assertInDocument(screen.getByRole('slider'));
    });

    it('renders a singular pill label when value is 1', () => {
      renderSlider({ value: 1, unitLabel: 'DAY' });
      assertInDocument(screen.getByText('1 DAY'));
    });

    it('renders a pluralized pill label when value is greater than 1', () => {
      renderSlider({ value: 5, unitLabel: 'DAY' });
      assertInDocument(screen.getByText('5 DAYS'));
    });

    it('does not render a tooltip on mobile', () => {
      renderSlider({ isMobile: true });
      fireEvent.mouseEnter(screen.getByText('1 DAY'));
      assertNotInDocument(screen.queryByTestId('tooltip'));
    });
  });

  describe('dnd activation guard', () => {
    it('stops pointerdown from reaching the drag activator', () => {
      const stopDndActivation = mock.fn();
      renderSlider({ stopDndActivation });
      fireEvent.pointerDown(screen.getByRole('slider').closest('.layer-row-slider'));
      assert.ok(stopDndActivation.mock.callCount() > 0);
    });

    it('stops mousedown from reaching the drag activator', () => {
      const stopDndActivation = mock.fn();
      renderSlider({ stopDndActivation });
      fireEvent.mouseDown(screen.getByRole('slider').closest('.layer-row-slider'));
      assert.ok(stopDndActivation.mock.callCount() > 0);
    });

    it('stops keydown propagation so keyboard drag sensors do not activate', () => {
      // React 18 delegates events to the render root itself, so a listener
      // must sit above that root (e.g. document) to observe real bubbling.
      const onDocumentKeyDown = mock.fn();
      document.addEventListener('keydown', onDocumentKeyDown);
      renderSlider();
      fireEvent.keyDown(screen.getByRole('slider'), { key: 'Enter', bubbles: true });
      document.removeEventListener('keydown', onDocumentKeyDown);
      assert.equal(onDocumentKeyDown.mock.callCount(), 0);
    });
  });

  describe('onChange', () => {
    it('updates the pill label immediately on slide', () => {
      renderSlider({ value: 1, unitLabel: 'DAY' });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '6' } });
      assertInDocument(screen.getByText('6 DAYS'));
    });

    it('debounces the call to onChange', () => {
      const onChange = mock.fn();
      renderSlider({ onChange });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '3' } });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '10' } });
      assert.equal(onChange.mock.callCount(), 0);
      act(() => {
        mock.timers.runAll();
      });
      assert.equal(onChange.mock.callCount(), 1);
      assertCalledWith(onChange, 10);
    });
  });

  describe('tooltip', () => {
    it('opens the tooltip on hover', () => {
      renderSlider();
      fireEvent.mouseEnter(screen.getByText('1 DAY'));
      assertHasTextContent(screen.getByTestId('tooltip'), '1-day aggregation');
    });

    it('closes the tooltip on mouse leave', () => {
      renderSlider();
      const pill = screen.getByText('1 DAY');
      fireEvent.mouseEnter(pill);
      fireEvent.mouseLeave(pill);
      assertNotInDocument(screen.queryByTestId('tooltip'));
    });
  });
});
