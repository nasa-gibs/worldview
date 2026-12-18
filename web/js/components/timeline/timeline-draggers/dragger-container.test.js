/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, act } from '@testing-library/react';

let mockCapturedDraggers = {};

mock.module('./timeline-dragger', {
  cache: true,
  exports: {
    default: function MockDragger(props) {
      mockCapturedDraggers[props.draggerName] = props;
      return <g data-testid={`dragger-${props.draggerName}`} />;
    },
  },
});
mock.module('../date-util', {
  cache: true,
  exports: {
    getISODateFormatted: mock.fn((date) => `${new Date(date).toISOString()
      .split('.')[0]}Z`),
    getIsBetween: mock.fn((date, front, back) => {
      const d = new Date(date).getTime();
      return d >= new Date(front).getTime() && d <= new Date(back).getTime();
    }),
  },
});
mock.module('../../../modules/date/constants', {
  cache: true,
  exports: {
    timeScaleOptions: {
      day: { timeAxis: { gridWidth: 12, scaleMs: 86400000 } },
      month: { timeAxis: { gridWidth: 12, scaleMs: null } },
      year: { timeAxis: { gridWidth: 18, scaleMs: null } },
      // synthetic scale to exercise the neither-year-nor-month branch in handleDragDragger
      decade: { timeAxis: { gridWidth: 36, scaleMs: null } },
    },
  },
});

const { default: DraggerContainer } = require('./dragger-container');

const defaultProps = {
  axisWidth: 800,
  backDate: '2020-12-31T00:00:00Z',
  draggerPosition: 100,
  draggerPositionB: 200,
  draggerSelected: 'selected',
  draggerTimeState: '2020-06-01T00:00:00Z',
  draggerTimeStateB: '2020-09-01T00:00:00Z',
  draggerVisible: true,
  draggerVisibleB: true,
  frontDate: '2020-01-01T00:00:00Z',
  isCompareModeActive: false,
  isDraggerDragging: false,
  onChangeSelectedDragger: mock.fn(),
  position: 0,
  setDraggerVisibility: mock.fn(),
  timelineEndDateLimit: '2021-01-01T00:00:00Z',
  timelineStartDateLimit: '2019-01-01T00:00:00Z',
  timeScale: 'day',
  toggleShowDraggerTime: mock.fn(),
  transformX: 0,
  updateDraggerDatePosition: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <DraggerContainer {...defaultProps} {...props} />,
);

describe('DraggerContainer', () => {
  beforeEach(() => {
    mockCapturedDraggers = {};
    clearAllMocks();
    global.requestAnimationFrame = mock.fn((cb) => { cb(); });
  });

  describe('render — draggerSelected = selected', () => {
    it('renders an svg.dragger-container with the correct axis width', () => {
      const { container } = renderComponent();
      const svg = container.querySelector('svg.dragger-container');
      assertInDocument(svg);
      assert.equal(svg.getAttribute('width'), '800');
    });

    it('renders only the A dragger when compare mode is off', () => {
      const { getByTestId, queryByTestId } = renderComponent();
      assertInDocument(getByTestId('dragger-selected'));
      assertNotInDocument(queryByTestId('dragger-selectedB'));
    });

    it('renders both draggers when compare mode is on: A enabled, B disabled', () => {
      renderComponent({ isCompareModeActive: true });
      assert.equal(mockCapturedDraggers['selected'].disabled, false);
      assert.equal(mockCapturedDraggers['selectedB'].disabled, true);
    });

    it('clipPath A width is Math.max(49, 49 + draggerPosition) for positive position', () => {
      const { container } = renderComponent({ draggerPosition: 100 });
      const clipA = container.querySelector('#selectedDraggerClipA rect');
      assert.equal(clipA.getAttribute('width'), '149');
    });

    it('clipPath A width clamps to 49 when draggerPosition is very negative', () => {
      const { container } = renderComponent({ draggerPosition: -200 });
      const clipA = container.querySelector('#selectedDraggerClipA rect');
      assert.equal(clipA.getAttribute('width'), '49');
    });

    it('clipPath B width is Math.max(49, 49 + draggerPositionB)', () => {
      const { container } = renderComponent({ draggerPositionB: 200 });
      const clipB = container.querySelector('#selectedDraggerClipB rect');
      assert.equal(clipB.getAttribute('width'), '249');
    });

    it('passes correct props to the A dragger', () => {
      renderComponent({ draggerPosition: 50, draggerVisible: false });
      assert.equal(mockCapturedDraggers['selected'].draggerPosition, 50);
      assert.equal(mockCapturedDraggers['selected'].draggerVisible, false);
      assert.equal(mockCapturedDraggers['selected'].draggerName, 'selected');
    });
  });

  describe('render — draggerSelected = selectedB', () => {
    it('renders only the B dragger when compare mode is off', () => {
      const { getByTestId, queryByTestId } = renderComponent({ draggerSelected: 'selectedB' });
      assertInDocument(getByTestId('dragger-selectedB'));
      assertNotInDocument(queryByTestId('dragger-selected'));
    });

    it('renders both draggers when compare mode is on: B enabled, A disabled', () => {
      renderComponent({ draggerSelected: 'selectedB', isCompareModeActive: true });
      assert.equal(mockCapturedDraggers['selectedB'].disabled, false);
      assert.equal(mockCapturedDraggers['selected'].disabled, true);
    });

    it('passes correct props to the B dragger', () => {
      renderComponent({ draggerSelected: 'selectedB', draggerPositionB: 150, draggerVisibleB: false });
      assert.equal(mockCapturedDraggers['selectedB'].draggerPosition, 150);
      assert.equal(mockCapturedDraggers['selectedB'].draggerVisible, false);
    });
  });

  describe('componentDidUpdate — compare mode change', () => {
    it('calls setDraggerVisibility(true, true) when compare mode activates', () => {
      const setDraggerVisibility = mock.fn();
      const { rerender } = renderComponent({ setDraggerVisibility, isCompareModeActive: false });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            setDraggerVisibility={setDraggerVisibility}
            isCompareModeActive
          />,
        );
      });
      assertCalledWith(setDraggerVisibility, true, true);
    });

    it('calls setDraggerVisibility(true, false) when compare mode deactivates with draggerSelected=selected', () => {
      const setDraggerVisibility = mock.fn();
      const { rerender } = renderComponent({
        setDraggerVisibility, isCompareModeActive: true, draggerSelected: 'selected',
      });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            setDraggerVisibility={setDraggerVisibility}
            isCompareModeActive={false}
            draggerSelected="selected"
          />,
        );
      });
      assertCalledWith(setDraggerVisibility, true, false);
    });

    it('calls setDraggerVisibility(false, true) when compare mode deactivates with draggerSelected=selectedB', () => {
      const setDraggerVisibility = mock.fn();
      const { rerender } = renderComponent({
        setDraggerVisibility, isCompareModeActive: true, draggerSelected: 'selectedB',
      });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            setDraggerVisibility={setDraggerVisibility}
            isCompareModeActive={false}
            draggerSelected="selectedB"
          />,
        );
      });
      assertCalledWith(setDraggerVisibility, false, true);
    });

    it('does not call setDraggerVisibility when compare mode does not change', () => {
      const setDraggerVisibility = mock.fn();
      const updateDraggerDatePosition = mock.fn();
      const { rerender } = renderComponent({ setDraggerVisibility, updateDraggerDatePosition });
      setDraggerVisibility.mock.resetCalls();
      updateDraggerDatePosition.mock.resetCalls();
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            setDraggerVisibility={setDraggerVisibility}
            updateDraggerDatePosition={updateDraggerDatePosition}
            axisWidth={900}
          />,
        );
      });
      assert.equal(setDraggerVisibility.mock.callCount(), 0);
    });
  });

  describe('componentDidUpdate — dragger time state changes', () => {
    it('calls updateDraggerDatePosition for A when draggerTimeState changes and selected=selected', () => {
      const updateDraggerDatePosition = mock.fn();
      const { rerender } = renderComponent({ updateDraggerDatePosition, draggerSelected: 'selected' });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            updateDraggerDatePosition={updateDraggerDatePosition}
            draggerSelected="selected"
            draggerTimeState="2020-07-01T00:00:00Z"
          />,
        );
      });
      assertCalledWith(updateDraggerDatePosition, null, 'selected', match.any(Number), match.any(Boolean));
    });

    it('calls updateDraggerDatePosition for A when isCompareModeActive=true and draggerTimeState changes', () => {
      const updateDraggerDatePosition = mock.fn();
      const { rerender } = renderComponent({
        updateDraggerDatePosition, isCompareModeActive: true, draggerSelected: 'selectedB',
      });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            updateDraggerDatePosition={updateDraggerDatePosition}
            isCompareModeActive
            draggerSelected="selectedB"
            draggerTimeState="2020-07-01T00:00:00Z"
          />,
        );
      });
      assertCalledWith(updateDraggerDatePosition, null, 'selected', match.any(Number), match.any(Boolean));
    });

    it('calls updateDraggerDatePosition for B when draggerTimeStateB changes and selected=selectedB', () => {
      const updateDraggerDatePosition = mock.fn();
      const { rerender } = renderComponent({ updateDraggerDatePosition, draggerSelected: 'selectedB' });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            updateDraggerDatePosition={updateDraggerDatePosition}
            draggerSelected="selectedB"
            draggerTimeStateB="2020-10-01T00:00:00Z"
          />,
        );
      });
      assertCalledWith(updateDraggerDatePosition, null, 'selectedB', match.any(Number), match.any(Boolean));
    });

    it('calls updateDraggerDatePosition for B when isCompareModeActive=true and draggerTimeStateB changes', () => {
      const updateDraggerDatePosition = mock.fn();
      const { rerender } = renderComponent({
        updateDraggerDatePosition, isCompareModeActive: true, draggerSelected: 'selected',
      });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            updateDraggerDatePosition={updateDraggerDatePosition}
            isCompareModeActive
            draggerSelected="selected"
            draggerTimeStateB="2020-10-01T00:00:00Z"
          />,
        );
      });
      assertCalledWith(updateDraggerDatePosition, null, 'selectedB', match.any(Number), match.any(Boolean));
    });

    it('does not update position when isDraggerDragging=true', () => {
      const updateDraggerDatePosition = mock.fn();
      const { rerender } = renderComponent({ updateDraggerDatePosition, isDraggerDragging: true });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            updateDraggerDatePosition={updateDraggerDatePosition}
            isDraggerDragging
            draggerTimeState="2020-07-01T00:00:00Z"
          />,
        );
      });
      assert.equal(updateDraggerDatePosition.mock.callCount(), 0);
    });

    it('does not update A when draggerTimeState changes but draggerSelected=selectedB and compare mode is off', () => {
      const updateDraggerDatePosition = mock.fn();
      const { rerender } = renderComponent({
        updateDraggerDatePosition, draggerSelected: 'selectedB', isCompareModeActive: false,
      });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            updateDraggerDatePosition={updateDraggerDatePosition}
            draggerSelected="selectedB"
            isCompareModeActive={false}
            draggerTimeState="2020-07-01T00:00:00Z"
          />,
        );
      });
      assert.equal(updateDraggerDatePosition.mock.callCount(), 0);
    });
  });

  describe('setDraggerPosition', () => {
    it('reports draggerVisible=true when inputTime is between frontDate and backDate', () => {
      const updateDraggerDatePosition = mock.fn();
      const { rerender } = renderComponent({ updateDraggerDatePosition });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            updateDraggerDatePosition={updateDraggerDatePosition}
            draggerTimeState="2020-07-01T00:00:00Z"
          />,
        );
      });
      assertCalledWith(updateDraggerDatePosition, null, 'selected', match.any(Number), true);
    });

    it('uses oldDraggerPosition when inputTime is before frontDate', () => {
      const updateDraggerDatePosition = mock.fn();
      const { rerender } = renderComponent({ updateDraggerDatePosition, draggerPosition: 100 });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            updateDraggerDatePosition={updateDraggerDatePosition}
            draggerPosition={100}
            draggerTimeState="2019-01-01T00:00:00Z"
          />,
        );
      });
      assertCalledWith(updateDraggerDatePosition, null, 'selected', 100, false);
    });

    it('uses oldDraggerPosition when inputTime is after backDate', () => {
      const updateDraggerDatePosition = mock.fn();
      const { rerender } = renderComponent({ updateDraggerDatePosition, draggerPosition: 100 });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            updateDraggerDatePosition={updateDraggerDatePosition}
            draggerPosition={100}
            draggerTimeState="2022-01-01T00:00:00Z"
          />,
        );
      });
      assertCalledWith(updateDraggerDatePosition, null, 'selected', 100, false);
    });

    it('uses oldDraggerPosition when newDraggerPosition exceeds endDatePosition', () => {
      const updateDraggerDatePosition = mock.fn();
      // timelineEndDateLimit just 1 day after frontDate makes endDatePosition very small
      const { rerender } = renderComponent({
        updateDraggerDatePosition,
        draggerPosition: 100,
        timelineEndDateLimit: '2020-01-02T00:00:00Z',
      });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            updateDraggerDatePosition={updateDraggerDatePosition}
            draggerPosition={100}
            timelineEndDateLimit="2020-01-02T00:00:00Z"
            draggerTimeState="2020-12-01T00:00:00Z"
          />,
        );
      });
      assertCalledWith(updateDraggerDatePosition, null, 'selected', 100, match.any(Boolean));
    });

    it('uses draggerPositionB and selectedB for isDraggerB=true', () => {
      const updateDraggerDatePosition = mock.fn();
      const { rerender } = renderComponent({
        updateDraggerDatePosition, draggerSelected: 'selectedB', draggerPositionB: 200,
      });
      act(() => {
        rerender(
          <DraggerContainer
            {...defaultProps}
            updateDraggerDatePosition={updateDraggerDatePosition}
            draggerSelected="selectedB"
            draggerPositionB={200}
            draggerTimeStateB="2020-10-01T00:00:00Z"
          />,
        );
      });
      assertCalledWith(updateDraggerDatePosition, null, 'selectedB', match.any(Number), match.any(Boolean));
    });
  });

  describe('selectDragger', () => {
    it('calls onChangeSelectedDragger when a different dragger name is selected', () => {
      const onChangeSelectedDragger = mock.fn();
      renderComponent({ onChangeSelectedDragger, draggerSelected: 'selected' });
      mockCapturedDraggers['selected'].selectDragger('selectedB', null);
      assertCalledWith(onChangeSelectedDragger, 'selectedB');
    });

    it('does not call onChangeSelectedDragger when the same dragger is clicked', () => {
      const onChangeSelectedDragger = mock.fn();
      renderComponent({ onChangeSelectedDragger, draggerSelected: 'selected' });
      mockCapturedDraggers['selected'].selectDragger('selected', null);
      assert.equal(onChangeSelectedDragger.mock.callCount(), 0);
    });

    it('calls e.stopPropagation and e.preventDefault when event is provided', () => {
      const onChangeSelectedDragger = mock.fn();
      renderComponent({ onChangeSelectedDragger, draggerSelected: 'selected' });
      const e = { stopPropagation: mock.fn(), preventDefault: mock.fn() };
      mockCapturedDraggers['selected'].selectDragger('selectedB', e);
      assert.ok(e.stopPropagation.mock.callCount() > 0);
      assert.ok(e.preventDefault.mock.callCount() > 0);
    });

    it('does not throw when event is null', () => {
      renderComponent();
      assert.doesNotThrow(() => mockCapturedDraggers['selected'].selectDragger('selectedB', null));
    });
  });

  describe('handleDragDragger', () => {
    it('returns without updating when deltaX is 0', () => {
      const updateDraggerDatePosition = mock.fn();
      renderComponent({ updateDraggerDatePosition });
      mockCapturedDraggers['selected'].handleDragDragger(null, { deltaX: 0 });
      assert.equal(updateDraggerDatePosition.mock.callCount(), 0);
    });

    it('calls e.stopPropagation and e.preventDefault when event is provided', () => {
      const updateDraggerDatePosition = mock.fn();
      renderComponent({ updateDraggerDatePosition });
      const e = { stopPropagation: mock.fn(), preventDefault: mock.fn() };
      mockCapturedDraggers['selected'].handleDragDragger(e, { deltaX: 0 });
      assert.ok(e.stopPropagation.mock.callCount() > 0);
      assert.ok(e.preventDefault.mock.callCount() > 0);
    });

    it('updates A dragger position with day scale (scaleMs path)', () => {
      const updateDraggerDatePosition = mock.fn();
      renderComponent({ updateDraggerDatePosition, draggerSelected: 'selected', draggerPosition: 100 });
      mockCapturedDraggers['selected'].handleDragDragger(null, { deltaX: 5 });
      assertCalledWith(updateDraggerDatePosition, match.any(String), 'selected', 105, null, null, true);
    });

    it('updates B dragger position with day scale', () => {
      const updateDraggerDatePosition = mock.fn();
      renderComponent({
        updateDraggerDatePosition, draggerSelected: 'selectedB', draggerPositionB: 200,
      });
      mockCapturedDraggers['selectedB'].handleDragDragger(null, { deltaX: 10 });
      assertCalledWith(updateDraggerDatePosition, match.any(String), 'selectedB', 210, null, null, true);
    });

    it('clamps to timelineEndDateLimit when dragged past the end', () => {
      const updateDraggerDatePosition = mock.fn();
      renderComponent({ updateDraggerDatePosition });
      mockCapturedDraggers['selected'].handleDragDragger(null, { deltaX: 9999999 });
      assertCalledWith(updateDraggerDatePosition, '2021-01-01T00:00:00Z', 'selected', match.any(Number), null, null, true);
    });

    it('returns false without updating when dragged before timelineStartDateLimit', () => {
      const updateDraggerDatePosition = mock.fn();
      renderComponent({ updateDraggerDatePosition });
      mockCapturedDraggers['selected'].handleDragDragger(null, { deltaX: -9999999 });
      assert.equal(updateDraggerDatePosition.mock.callCount(), 0);
    });

    it('uses month scale complex path (no scaleMs, daysInMonth)', () => {
      const updateDraggerDatePosition = mock.fn();
      renderComponent({ updateDraggerDatePosition, timeScale: 'month', draggerSelected: 'selected', draggerPosition: 100 });
      mockCapturedDraggers['selected'].handleDragDragger(null, { deltaX: 1 });
      assert.ok(updateDraggerDatePosition.mock.callCount() > 0);
    });

    it('uses year scale complex path with leap year (daysCount=366)', () => {
      const updateDraggerDatePosition = mock.fn();
      renderComponent({
        updateDraggerDatePosition,
        timeScale: 'year',
        draggerSelected: 'selected',
        draggerPosition: 0,
        position: 40,
        frontDate: '2020-01-01T00:00:00Z',
        backDate: '2025-12-31T00:00:00Z',
        timelineEndDateLimit: '2025-01-01T00:00:00Z',
      });
      mockCapturedDraggers['selected'].handleDragDragger(null, { deltaX: 1 });
      assert.ok(updateDraggerDatePosition.mock.callCount() > 0);
    });

    it('uses year scale complex path with non-leap year (daysCount=365)', () => {
      const updateDraggerDatePosition = mock.fn();
      // frontDate 2021, gridWidth=18: floor(48/18)=2 → add(2,'year') = 2023 (non-leap)
      renderComponent({
        updateDraggerDatePosition,
        timeScale: 'year',
        draggerSelected: 'selected',
        draggerPosition: 0,
        frontDate: '2021-01-01T00:00:00Z',
        draggerTimeState: '2022-06-01T00:00:00Z',
        backDate: '2030-12-31T00:00:00Z',
        timelineEndDateLimit: '2030-01-01T00:00:00Z',
      });
      mockCapturedDraggers['selected'].handleDragDragger(null, { deltaX: 1 });
      assert.ok(updateDraggerDatePosition.mock.callCount() > 0);
    });

    it('handles neither-year-nor-month scale with null scaleMs (implicit else, daysCount undefined)', () => {
      const updateDraggerDatePosition = mock.fn();
      renderComponent({
        updateDraggerDatePosition,
        timeScale: 'decade',
        draggerSelected: 'selected',
        draggerPosition: 0,
      });
      assert.doesNotThrow(() => {
        mockCapturedDraggers['selected'].handleDragDragger(null, { deltaX: 1 });
      });
      assert.ok(updateDraggerDatePosition.mock.callCount() > 0);
    });
  });
});
