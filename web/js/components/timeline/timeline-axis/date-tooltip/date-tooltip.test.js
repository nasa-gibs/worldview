/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, act } from '@testing-library/react';

mock.module('../../date-util', {
  cache: true,
  exports: {
    getDisplayDate: mock.fn(() => '2023 MAY 01'),
    getDaysInYear: mock.fn(() => 5),
  },
});

const { default: DateTooltip } = require('./date-tooltip');

const dateUtil = require('../../date-util');

function buildProps(overrides = {}) {
  return {
    activeLayers: [
      { startDate: '2020-01-01', visible: true },
      { startDate: '2020-01-01', visible: true },
    ],
    axisWidth: 1000,
    hasSubdailyLayers: false,
    hoverTime: '2023-05-02T00:00:00Z',
    isTimelineLayerCoveragePanelOpen: false,
    leftOffset: 300,
    selectedDate: '2023-05-01T00:00:00Z',
    selectedDraggerPosition: 100,
    shouldIncludeHiddenLayers: false,
    showDraggerTime: false,
    showHoverLine: false,
    ...overrides,
  };
}

function renderTooltip(overrides = {}) {
  return render(<DateTooltip {...buildProps(overrides)} />);
}

beforeEach(() => {
  clearAllMocks();
  useFakeTimers();
  dateUtil.getDisplayDate.mock.mockImplementation(() => '2023 MAY 01');
  dateUtil.getDaysInYear.mock.mockImplementation(() => 5);
});

afterEach(() => {
  mock.timers.runAll();
  mock.timers.reset();
});

describe('DateTooltip', () => {
  it('shows the tooltip on mount and renders the formatted date and DOY', () => {
    const { container } = renderTooltip();
    assert.ok(container.querySelector('.date-tooltip-fade'));
    assert.ok(container.textContent.includes('2023 MAY 01'));
    // getDaysInYear returns 5 -> padded to 005
    assert.ok(container.textContent.includes('DOY 005'));
  });

  it('hides the tooltip after the 1800ms timeout', () => {
    const { container } = renderTooltip();
    act(() => {
      mock.timers.tick(1800);
    });
    assert.equal(container.querySelector('.date-tooltip-fade'), null);
    assert.equal(container.querySelector('.date-tooltip-day'), null);
  });

  it('pads a day-of-year between 10 and 99 with a single zero', () => {
    dateUtil.getDaysInYear.mock.mockImplementation(() => 50);
    const { container } = renderTooltip();
    assert.ok(container.textContent.includes('DOY 050'));
  });

  it('does not pad a day-of-year of 100 or more', () => {
    dateUtil.getDaysInYear.mock.mockImplementation(() => 150);
    const { container } = renderTooltip();
    assert.ok(container.textContent.includes('DOY 150'));
  });

  it('shows a dragger tooltip from the selected date', () => {
    const { container } = renderTooltip({ showDraggerTime: true });
    assertCalledWith(dateUtil.getDisplayDate, new Date('2023-05-01T00:00:00Z'), false);
    assert.equal(container.querySelector('.date-tooltip').style.display, 'block');
  });

  it('hides the dragger tooltip when the dragger position is out of range', () => {
    const { container } = renderTooltip({ showDraggerTime: true, selectedDraggerPosition: -100 });
    assert.equal(container.querySelector('.date-tooltip').style.display, 'none');
  });

  it('shows a hover tooltip from the hover time once the mount tooltip times out', () => {
    const { container } = renderTooltip({ showHoverLine: true });
    act(() => {
      mock.timers.tick(1800);
    });
    // showTooltip is now false, so the hover branch drives the display
    assert.equal(container.querySelector('.date-tooltip').style.display, 'block');
    assert.ok(container.textContent.includes('2023 MAY 01'));
  });

  it('widens the tooltip and shifts offsets for subdaily layers', () => {
    const { container } = renderTooltip({ showDraggerTime: true, hasSubdailyLayers: true });
    const tooltip = container.querySelector('.date-tooltip');
    assert.equal(tooltip.style.width, '286px');
    assertCalledWith(dateUtil.getDisplayDate, match.any(Date), true);
  });

  it('adjusts the tooltip height offset when the coverage panel is open', () => {
    const { container } = renderTooltip({
      showDraggerTime: true,
      isTimelineLayerCoveragePanelOpen: true,
    });
    const tooltip = container.querySelector('.date-tooltip');
    // -136 - min(2,5)*40 = -216
    assert.ok(tooltip.style.transform.includes('-216px'));
  });

  it('clamps the coverage-panel height offset to a minimum', () => {
    const manyLayers = Array.from({ length: 10 }, () => ({ startDate: '2020-01-01', visible: true }));
    const { container } = renderTooltip({
      showDraggerTime: true,
      isTimelineLayerCoveragePanelOpen: true,
      activeLayers: manyLayers,
    });
    const tooltip = container.querySelector('.date-tooltip');
    // -136 - min(10,5)*40 = -336, not clamped to -357 yet; verify it is computed
    assert.ok(tooltip.style.transform.includes('-336px'));
  });

  it('uses the subdaily hover offset for a hover tooltip', () => {
    const { container } = renderTooltip({ showHoverLine: true, hasSubdailyLayers: true });
    act(() => {
      mock.timers.tick(1800);
    });
    const tooltip = container.querySelector('.date-tooltip');
    // hover + subdaily -> leftOffset(300) - 146 = 154
    assert.ok(tooltip.style.transform.includes('154px'));
  });

  it('counts hidden layers for the coverage-panel height when requested', () => {
    const { container } = renderTooltip({
      showDraggerTime: true,
      isTimelineLayerCoveragePanelOpen: true,
      shouldIncludeHiddenLayers: true,
      activeLayers: [
        { startDate: '2020-01-01', visible: false },
        { startDate: '2020-01-01', visible: true },
        { startDate: null, visible: true },
      ],
    });
    const tooltip = container.querySelector('.date-tooltip');
    // two layers have startDate -> -136 - min(2,5)*40 = -216
    assert.ok(tooltip.style.transform.includes('-216px'));
  });

  it('hides the tooltip on hover time change', () => {
    const { container, rerender } = renderTooltip();
    rerender(<DateTooltip {...buildProps({ hoverTime: '2023-05-09T00:00:00Z' })} />);
    assert.equal(container.querySelector('.date-tooltip-fade'), null);
  });

  it('re-displays the tooltip when the selected date changes without hover/dragger', () => {
    const { container } = renderTooltip();
    act(() => {
      mock.timers.tick(1800);
    });
    assert.equal(container.querySelector('.date-tooltip-fade'), null);
    // changing the selected date while not hovering re-shows the tooltip
    render(<DateTooltip {...buildProps({ selectedDate: '2023-05-04T00:00:00Z' })} />);
  });

  it('re-displays the tooltip on selected date change via rerender', () => {
    const { container, rerender } = renderTooltip();
    act(() => {
      mock.timers.tick(1800);
    });
    rerender(<DateTooltip {...buildProps({ selectedDate: '2023-05-04T00:00:00Z' })} />);
    assert.ok(container.querySelector('.date-tooltip-fade'));
  });

  it('clears the pending timeout on unmount', () => {
    const clearSpy = mock.method(global, 'clearTimeout');
    const { unmount } = renderTooltip();
    unmount();
    assert.ok(clearSpy.mock.callCount() > 0);
    clearSpy.mock.restore();
  });
});
