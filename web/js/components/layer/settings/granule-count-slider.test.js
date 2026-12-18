/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute } from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import {
  render, screen, fireEvent, act,
} from '@testing-library/react';

mock.module('../../../modules/layers/constants', {
  cache: true,
  exports: {
    DEFAULT_NUM_GRANULES: 10,
    MIN_GRANULES: 1,
    MAX_GRANULES: 30,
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

const { default: GranuleCountSlider } = require('./granule-count-slider');

const defaultProps = {
  count: 10,
  def: { id: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor_Granule' },
  granuleDates: ['2023-01-01', '2023-01-02'],
  isMobile: false,
  updateGranuleLayerOptions: mock.fn(),
};

const renderSlider = (overrides = {}) => {
  const props = { ...defaultProps, ...overrides };
  return render(<GranuleCountSlider {...props} />);
};

beforeEach(() => {
  clearAllMocks();
  useFakeTimers();
});

afterEach(() => {
  mock.timers.runAll();
  mock.timers.reset();
});

describe('GranuleCountSlider', () => {
  it('follows external count updates (e.g. from the sidebar row slider)', () => {
    const { rerender } = renderSlider({ count: 7 });
    rerender(<GranuleCountSlider {...defaultProps} count={12} />);
    assertHasAttribute(screen.getByRole('slider'), 'value', '12');
  });

  it('debounces the call to updateGranuleLayerOptions', () => {
    const updateGranuleLayerOptions = mock.fn();
    renderSlider({ updateGranuleLayerOptions });
    fireEvent.change(screen.getByRole('slider'), { target: { value: '5' } });
    fireEvent.change(screen.getByRole('slider'), { target: { value: '18' } });
    assert.equal(updateGranuleLayerOptions.mock.callCount(), 0);
    act(() => {
      mock.timers.runAll();
    });
    assert.equal(updateGranuleLayerOptions.mock.callCount(), 1);
    assertCalledWith(updateGranuleLayerOptions, defaultProps.granuleDates, defaultProps.def, 18);
  });
});
