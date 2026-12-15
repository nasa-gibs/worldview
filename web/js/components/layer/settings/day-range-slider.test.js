/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';

mock.module('../../../modules/layers/constants', {
  cache: true,
  exports: {
    MIN_DAY_COUNT: 1,
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => <span data-testid="fa-icon" />,
  },
});
mock.module('../../util/hover-tooltip', {
  cache: true,
  exports: { default: function MockHoverTooltip() { return null; } },
});

const { default: DayRangeSlider } = require('./day-range-slider');

const defaultProps = {
  layer: { id: 'OPERA_L2_Radiometric_Terrain_Corrected_SAR_Sentinel-1' },
  dayCount: 1,
  maxDayRange: 12,
  isMobile: false,
  updateDayCount: mock.fn(),
};

const renderSlider = (overrides = {}) => {
  const props = { ...defaultProps, ...overrides };
  return render(<DayRangeSlider {...props} />);
};

beforeEach(() => {
  clearAllMocks();
  useFakeTimers();
});

afterEach(() => {
  mock.timers.runAll();
  mock.timers.reset();
});

describe('DayRangeSlider', () => {
  describe('layout', () => {
    it('renders the Days to Aggregate heading', () => {
      renderSlider();
      assertInDocument(screen.getByText('Days to Aggregate'));
    });

    it('renders the info icon', () => {
      renderSlider();
      assertInDocument(screen.getByTestId('fa-icon'));
    });

    it('renders the range input', () => {
      renderSlider();
      assertInDocument(screen.getByRole('slider'));
    });

    it('displays "1 day" (singular) when dayCount is 1', () => {
      renderSlider({ dayCount: 1 });
      assertInDocument(screen.getByText('1 day'));
    });

    it('displays "N days" (plural) when dayCount is greater than 1', () => {
      renderSlider({ dayCount: 5 });
      assertInDocument(screen.getByText('5 days'));
    });
  });

  describe('range input attributes', () => {
    it('sets min to MIN_DAY_COUNT (1)', () => {
      renderSlider();
      assertHasAttribute(screen.getByRole('slider'), 'min', '1');
    });

    it('sets max to the maxDayRange prop', () => {
      renderSlider({ maxDayRange: 12 });
      assertHasAttribute(screen.getByRole('slider'), 'max', '12');
    });

    it('sets value to the dayCount prop', () => {
      renderSlider({ dayCount: 7 });
      assertHasAttribute(screen.getByRole('slider'), 'value', '7');
    });
  });

  describe('onChange', () => {
    it('updates the displayed label immediately on slide', () => {
      renderSlider({ dayCount: 1 });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '8' } });
      assertInDocument(screen.getByText('8 days'));
    });

    it('debounces the call to updateDayCount', () => {
      const updateDayCount = mock.fn();
      renderSlider({ updateDayCount });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '4' } });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '9' } });
      assert.equal(updateDayCount.mock.callCount(), 0);
      act(() => {
        mock.timers.runAll();
      });
      assert.equal(updateDayCount.mock.callCount(), 1);
      assertCalledWith(updateDayCount, defaultProps.layer.id, 9);
    });
  });
});
