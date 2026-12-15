import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import VectorFilter from './vector-filter';

const defaultProps = {
  start: 0,
  end: 100,
  min: 0,
  max: 100,
  index: 0,
  layerId: 'test-vector-layer',
  groupName: 'active',
  setFilterRange: mock.fn(),
};

const renderFilter = (overrides = {}) => {
  const props = { ...defaultProps, ...overrides };
  return render(
    <VectorFilter
      start={props.start}
      end={props.end}
      min={props.min}
      max={props.max}
      index={props.index}
      layerId={props.layerId}
      groupName={props.groupName}
      setFilterRange={props.setFilterRange}
    />,
  );
};

beforeEach(() => {
  clearAllMocks();
});

describe('VectorFilter', () => {
  describe('layout', () => {
    it('renders the Filters heading', () => {
      renderFilter();
      assertInDocument(screen.getByText('Filters'));
    });

    it('renders the range slider', () => {
      renderFilter();
      assertInDocument(screen.getByRole('slider'));
    });

    it('renders min and max placeholder labels', () => {
      renderFilter();
      assertInDocument(screen.getByText('0'));
      assertInDocument(screen.getByText('100'));
    });

    it('renders the outer container with correct class', () => {
      const { container } = renderFilter();
      assertInDocument(container.querySelector('.layer-threshold-select'));
    });
  });

  describe('slider attributes', () => {
    it('sets slider min attribute', () => {
      renderFilter({ min: 10 });
      assertHasAttribute(screen.getByRole('slider'), 'min', '10');
    });

    it('sets slider max attribute', () => {
      renderFilter({ max: 200 });
      assertHasAttribute(screen.getByRole('slider'), 'max', '200');
    });

    it('sets slider defaultValue to end prop', () => {
      renderFilter({ end: 75 });
      assertHasAttribute(screen.getByRole('slider'), 'value', '75');
    });
  });

  describe('onChange / updateFilter', () => {
    it('calls debounced setFilterRange when end slider changes', () => {
      useFakeTimers();
      const setFilterRange = mock.fn();
      renderFilter({ setFilterRange, start: 10, end: 90 });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '60' } });
      mock.timers.runAll();
      assertCalledWith(setFilterRange, 'test-vector-layer', 10, 60, 0, 'active');
      mock.timers.reset();
    });

    it('does not call setFilterRange when value is unchanged from current end', () => {
      useFakeTimers();
      const setFilterRange = mock.fn();
      renderFilter({ setFilterRange, start: 0, end: 100 });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '100' } });
      mock.timers.runAll();
      assert.equal(setFilterRange.mock.callCount(), 0);
      mock.timers.reset();
    });

    it('passes parsed integer values to setFilterRange', () => {
      useFakeTimers();
      const setFilterRange = mock.fn();
      renderFilter({ setFilterRange, start: 0, end: 100 });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '50' } });
      mock.timers.runAll();
      assertCalledWith(setFilterRange, 'test-vector-layer', 0, 50, 0, 'active');
      mock.timers.reset();
    });
  });
});
