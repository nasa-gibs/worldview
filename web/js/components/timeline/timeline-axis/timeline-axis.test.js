/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, esModule, useFakeTimers } from '#test/mock';
import { createRef } from 'react';
import { render, act } from '@testing-library/react';

// Draggable just renders its single child here
mock.module('react-draggable', {
  cache: true,
  exports: esModule({ default: ({ children }) => children }),
});
// Isolate the axis from the (separately tested) grid rendering
mock.module('./grid-range/grid-range', { cache: true, exports: { default: () => null } });

const { default: TimelineAxis } = require('./timeline-axis');

const START_LIMIT = '2010-01-01T00:00:00.000Z';

const END_LIMIT = '2030-01-01T00:00:00.000Z';

const createdWorkers = [];

before(() => {
  global.Worker = mock.fn(() => {
    const worker = {
      postMessage: mock.fn(),
      terminate: mock.fn(),
      onmessage: null,
      onerror: null,
    };
    createdWorkers.push(worker);
    return worker;
  });
  global.DOMParser = class {
    parseFromString() {
      return { querySelector: () => ({ textContent: '2023-01-01/2023-12-31/P1D' }) };
    }
  };
});

function makeProps(overrides = {}) {
  return {
    activeLayers: [],
    addGranuleDateRanges: mock.fn(),
    animationEndLocation: 0,
    animationStartLocation: 0,
    animEndLocationDate: null,
    animStartLocationDate: null,
    appNow: new Date('2023-06-01T00:00:00.000Z'),
    axisWidth: 1000,
    backDate: '2023-05-31T00:00:00.000Z',
    dateA: '2023-05-15T00:00:00.000Z',
    dateB: '2023-05-16T00:00:00.000Z',
    debounceChangeTimeScaleWheel: mock.fn(),
    draggerPosition: 200,
    draggerPositionB: 250,
    draggerSelected: 'selected',
    draggerTimeState: '2023-05-15T00:00:00.000Z',
    draggerTimeStateB: '2023-05-16T00:00:00.000Z',
    draggerVisible: true,
    draggerVisibleB: false,
    frontDate: '2023-05-01T00:00:00.000Z',
    hasFutureLayers: false,
    hasSubdailyLayers: false,
    hoverTime: '2023-05-15T00:00:00.000Z',
    isAnimationDraggerDragging: false,
    isAnimationPlaying: false,
    isAnimatingToEvent: false,
    isCompareModeActive: false,
    isDraggerDragging: false,
    isTimelineDragging: false,
    isTourActive: false,
    leftOffset: 500,
    matchingTimelineCoverage: [],
    onDateChange: mock.fn(),
    parentOffset: 10,
    position: 100,
    proj: { crs: 'EPSG:4326' },
    showHover: mock.fn(),
    showHoverOff: mock.fn(),
    showHoverOn: mock.fn(),
    timelineEndDateLimit: END_LIMIT,
    timelineStartDateLimit: START_LIMIT,
    timeScale: 'day',
    transformX: -50,
    updateDraggerDatePosition: mock.fn(),
    updatePositioning: mock.fn(),
    updatePositioningOnAxisStopDrag: mock.fn(),
    updatePositioningOnSimpleDrag: mock.fn(),
    updateTimelineMoveAndDrag: mock.fn(),
    describeDomainsUrl: 'https://dd.example.com',
    cmrBaseUrl: 'https://cmr.example.com',
    ...overrides,
  };
}

function mountAxis(overrides = {}) {
  const ref = createRef();
  // single props object so callback (jest.fn) references stay stable across rerenders
  const props = makeProps(overrides);
  const utils = render(<TimelineAxis ref={ref} {...props} />);
  const rerender = (newOverrides) => {
    Object.assign(props, newOverrides);
    utils.rerender(<TimelineAxis ref={ref} {...props} />);
  };
  return {
    ...utils, ref, props, rerender,
  };
}

const evt = (overrides = {}) => ({
  preventDefault: mock.fn(),
  stopPropagation: mock.fn(),
  persist: mock.fn(),
  type: 'mousemove',
  target: { className: { animVal: 'axis-grid-rect' } },
  clientX: 100,
  ...overrides,
});

beforeEach(() => {
  clearAllMocks();
  createdWorkers.length = 0;
});

describe('TimelineAxis mount & render', () => {
  it('renders the axis container and grid after mounting', () => {
    const { container } = mountAxis();
    assert.ok(container.querySelector('.timeline-axis-container'));
    assert.ok(container.querySelector('.timeline-axis-svg'));
  });

  it('computes a current time range on mount', () => {
    const { ref } = mountAxis();
    assert.ok(ref.current.state.currentTimeRange.length > 0);
    assert.equal(ref.current.state.init, false);
  });

  it('calls updatePositioning during the initial scale update', () => {
    const { props } = mountAxis();
    assert.ok(props.updatePositioning.mock.callCount() > 0);
  });

  it('renders matching coverage lines when coverage data is present', () => {
    const { container } = mountAxis({
      matchingTimelineCoverage: [{ startDate: '2023-05-05T00:00:00Z', endDate: '2023-05-20T00:00:00Z' }],
      frontDate: '2023-05-01T00:00:00.000Z',
      backDate: '2023-05-31T00:00:00.000Z',
    });
    assert.ok(container.querySelector('.axis-matching-layer-coverage-line'));
  });

  it('mounts with a year timescale', () => {
    const { ref } = mountAxis({ timeScale: 'year' });
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });

  it('mounts with a month timescale', () => {
    const { ref } = mountAxis({ timeScale: 'month' });
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });

  it('mounts with the B dragger selected', () => {
    const { ref } = mountAxis({ draggerSelected: 'selectedB' });
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });

  it('mounts in compare mode with animation dragger locations', () => {
    const { ref } = mountAxis({
      isCompareModeActive: true,
      animStartLocationDate: '2023-05-10T00:00:00.000Z',
      animEndLocationDate: '2023-05-20T00:00:00.000Z',
    });
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });
});

describe('TimelineAxis updateScale variations', () => {
  it('handles a greater-to-lesser timescale change with hover', () => {
    const { ref } = mountAxis();
    act(() => {
      ref.current.updateScale('2023-05-15T00:00:00.000Z', 'day', 0.5, true, 'year');
    });
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });

  it('handles updateScaleWithOffset for a past date and a future date', () => {
    const { ref } = mountAxis();
    act(() => {
      ref.current.updateScaleWithOffset('2023-05-10T00:00:00.000Z', 'day', true);
    });
    act(() => {
      ref.current.updateScaleWithOffset('2023-05-20T00:00:00.000Z', 'day', false);
    });
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });
});

describe('TimelineAxis time range helpers', () => {
  it('builds a time range array for day/hour/minute/month/year scales', () => {
    ['day', 'hour', 'minute'].forEach((timeScale) => {
      const { ref } = mountAxis({ timeScale });
      const range = ref.current.getTimeRangeArray(5, 5, '2023-05-15T00:00:00.000Z');
      assert.ok(range.length > 0);
    });
    const { ref: yearRef } = mountAxis({ timeScale: 'year' });
    assert.ok(yearRef.current.getTimeRangeArray(0, 0, '2023-05-15T00:00:00.000Z').length > 0);
    const { ref: monthRef } = mountAxis({ timeScale: 'month' });
    assert.ok(monthRef.current.getTimeRangeArray(0, 0, '2023-05-15T00:00:00.000Z').length > 0);
  });

  it('updates the time range when dragging right (exposing past dates)', () => {
    const { ref } = mountAxis();
    let result;
    act(() => {
      result = ref.current.updateTimeRangeFromDrag(100, 50, 200, 250, 0);
    });
    assert.ok(result.newCurrentTimeRange.length > 0);
  });

  it('updates the time range when dragging left (exposing future dates)', () => {
    const { ref } = mountAxis();
    let result;
    act(() => {
      result = ref.current.updateTimeRangeFromDrag(100, -50, 200, 250, 0);
    });
    assert.ok(result.newCurrentTimeRange.length > 0);
  });

  it('updates the time range for both draggers in compare mode', () => {
    const { ref } = mountAxis({ isCompareModeActive: true });
    let result;
    act(() => {
      result = ref.current.updateTimeRangeFromDrag(100, 50, 200, 250, 30);
    });
    assert.ok('newDraggerPosition' in result);
    assert.ok('newDraggerPositionB' in result);
  });
});

describe('TimelineAxis dragger checks', () => {
  it('checkDraggerVisibility returns visible with a recalculated position', () => {
    const { ref } = mountAxis();
    const result = ref.current.checkDraggerVisibility('2023-05-15T00:00:00.000Z', false, 200, {
      frontDate: '2023-05-01T00:00:00.000Z',
      backDate: '2023-05-31T00:00:00.000Z',
      position: 100,
      transform: -50,
    });
    assert.equal(result.isVisible, true);
  });

  it('checkDraggerVisibility returns not visible when out of range', () => {
    const { ref } = mountAxis();
    const result = ref.current.checkDraggerVisibility('2022-01-01T00:00:00.000Z', true, 200, {
      frontDate: '2023-05-01T00:00:00.000Z',
      backDate: '2023-05-31T00:00:00.000Z',
      position: 100,
      transform: -50,
    });
    assert.equal(result.isVisible, false);
  });

  it('checkDraggerMoveOrUpdateScale evaluates A and B draggers', () => {
    const { ref } = mountAxis();
    const a = ref.current.checkDraggerMoveOrUpdateScale('2023-05-14T00:00:00.000Z', false);
    const b = ref.current.checkDraggerMoveOrUpdateScale('2023-05-17T00:00:00.000Z', true);
    assert.ok('withinRange' in a);
    assert.ok('newDateInThePast' in b);
  });

  it('checkDraggerMoveOrUpdateScale flags the appNow edge case', () => {
    const { ref } = mountAxis({
      dateA: '2023-06-01T00:00:00Z',
      backDate: '2023-06-15T00:00:00.000Z',
      appNow: new Date('2023-06-01T00:00:00.000Z'),
    });
    const result = ref.current.checkDraggerMoveOrUpdateScale('2023-05-30T00:00:00.000Z', false);
    assert.equal(result.withinRange, false);
  });

  it('handleDraggerUpdateCheck triggers a scale update for a tour date change', () => {
    const { ref } = mountAxis({ isTourActive: true });
    act(() => {
      ref.current.handleDraggerUpdateCheck(
        '2025-01-01T00:00:00.000Z',
        '2023-05-15T00:00:00.000Z',
        '2023-05-15T00:00:00.000Z',
        false,
      );
    });
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });

  it('handleDraggerUpdateCheck handles a changed date that needs an offset update', () => {
    const { ref } = mountAxis();
    act(() => {
      ref.current.handleDraggerUpdateCheck(
        '2025-01-01T00:00:00.000Z',
        '2023-05-15T00:00:00.000Z',
        '2024-01-01T00:00:00.000Z',
        false,
      );
    });
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });
});

describe('TimelineAxis mouse / hover handlers', () => {
  it('handleMouseDown records clientX for mouse and touch events', () => {
    const { ref } = mountAxis();
    act(() => ref.current.handleMouseDown(evt({ clientX: 321 })));
    assert.equal(ref.current.state.clientXOnDrag, 321);
    act(() => ref.current.handleMouseDown(evt({ type: 'touchstart', changedTouches: [{ pageX: 654 }] })));
    assert.equal(ref.current.state.clientXOnDrag, 654);
  });

  it('showHoverOn resets the updatedTimeScale flag then fires the hover callback', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.showHoverOn(evt()));
    assert.equal(ref.current.state.updatedTimeScale, false);
    act(() => ref.current.showHoverOn(evt()));
    assert.ok(props.showHoverOn.mock.callCount() > 0);
  });

  it('setLineTime ignores clicks that are not on the grid rect', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.setLineTime(evt({ target: { className: { animVal: 'other' } } })));
    assert.equal(props.updateDraggerDatePosition.mock.callCount(), 0);
  });

  it('setLineTime updates the dragger position on a stationary click', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.handleMouseDown(evt({ clientX: 100 })));
    act(() => ref.current.setLineTime(evt({ clientX: 100 })));
    assert.ok(props.updateDraggerDatePosition.mock.callCount() > 0);
  });

  it('setLineTime in compare mode checks the other dragger visibility', () => {
    const { ref, props } = mountAxis({ isCompareModeActive: true, draggerSelected: 'selectedB' });
    act(() => ref.current.handleMouseDown(evt({ clientX: 100 })));
    act(() => ref.current.setLineTime(evt({ clientX: 100 })));
    assert.ok(props.updateDraggerDatePosition.mock.callCount() > 0);
  });

  it('setLineTimeTouch updates the dragger position on a stationary touch', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.handleMouseDown(evt({ type: 'touchstart', changedTouches: [{ pageX: 150 }] })));
    act(() => ref.current.setLineTimeTouch(evt({ changedTouches: [{ pageX: 150 }] })));
    assert.ok(props.updateDraggerDatePosition.mock.callCount() > 0);
  });

  it('setLineTimeTouch on a month scale uses the daysInMonth calculation', () => {
    const { ref, props } = mountAxis({ timeScale: 'month' });
    act(() => ref.current.handleMouseDown(evt({ type: 'touchstart', changedTouches: [{ pageX: 150 }] })));
    act(() => ref.current.setLineTimeTouch(evt({ changedTouches: [{ pageX: 150 }] })));
    assert.ok(props.updateDraggerDatePosition.mock.callCount() > 0);
  });

  it('setLineTimeTouch ignores non grid-rect targets', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.setLineTimeTouch(evt({
      target: { className: { animVal: 'other' } },
      changedTouches: [{ pageX: 1 }],
    })));
    assert.equal(props.updateDraggerDatePosition.mock.callCount(), 0);
  });
});

describe('TimelineAxis wheel and drag handlers', () => {
  it('handleWheelType zooms on a dominant vertical scroll', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.handleWheelType(evt({ deltaY: 10, deltaX: 0 })));
    assert.ok(props.debounceChangeTimeScaleWheel.mock.callCount() > 0);
    assert.equal(ref.current.state.wheelZoom, true);
  });

  it('handleWheelType pans on a dominant horizontal scroll', () => {
    useFakeTimers();
    const { ref, props } = mountAxis();
    act(() => ref.current.handleWheelType(evt({ deltaY: 0, deltaX: 10, type: 'wheel' })));
    assert.ok(props.updateTimelineMoveAndDrag.mock.callCount() > 0);
    act(() => mock.timers.runAll());
    mock.timers.reset();
  });

  it('handleWheelPan drags right (negative deltaX)', () => {
    useFakeTimers();
    const { ref } = mountAxis();
    act(() => ref.current.handleWheelPan(evt({ deltaX: -10, type: 'wheel' })));
    act(() => mock.timers.runAll());
    mock.timers.reset();
    assert.ok(ref.current);
  });

  it('handleStartDrag notifies the parent it is dragging', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.handleStartDrag());
    assertCalledWith(props.updateTimelineMoveAndDrag, true);
  });

  it('handleDrag uses simple positioning for month/year scales', () => {
    const { ref, props } = mountAxis({ timeScale: 'month' });
    act(() => ref.current.handleDrag(evt({ type: 'mousemove' }), { deltaX: 10, x: 110 }));
    assert.ok(props.updatePositioningOnSimpleDrag.mock.callCount() > 0);
  });

  it('handleDrag with a small right delta uses simple positioning', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.handleDrag(evt({ type: 'mousemove' }), { deltaX: 5, x: 105 }));
    assert.ok(props.updatePositioningOnSimpleDrag.mock.callCount() > 0);
  });

  it('handleDrag with a large right delta rebuilds the time range', () => {
    const { ref, props } = mountAxis();
    const big = ref.current.state.dragSentinelChangeNumber * 2 + 50;
    act(() => ref.current.handleDrag(evt({ type: 'mousemove' }), { deltaX: big, x: 100 + big }));
    assert.ok(props.updatePositioning.mock.callCount() > 0);
  });

  it('handleDrag with a large left delta rebuilds the time range', () => {
    const { ref, props } = mountAxis();
    const big = ref.current.state.dragSentinelChangeNumber * 2 + 50;
    act(() => ref.current.handleDrag(evt({ type: 'mousemove' }), { deltaX: -big, x: 100 - big }));
    assert.ok(props.updatePositioning.mock.callCount() > 0);
  });

  it('handleDrag with a small left delta uses simple positioning', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.handleDrag(evt({ type: 'mousemove' }), { deltaX: -5, x: 95 }));
    assert.ok(props.updatePositioningOnSimpleDrag.mock.callCount() > 0);
  });

  it('handleStopDrag treats a moved drag as a position update', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.handleStopDrag(evt(), { x: 9999 }, false));
    assert.ok(props.updatePositioningOnAxisStopDrag.mock.callCount() > 0);
  });

  it('handleStopDrag treats a non-moved drag using existing hover time', () => {
    const { ref, props } = mountAxis();
    const { midPoint } = ref.current.state;
    act(() => ref.current.handleStopDrag(evt(), { x: midPoint }, false));
    assert.ok(props.updatePositioningOnAxisStopDrag.mock.callCount() > 0);
  });

  it('handleStopDrag on a month scale calculates hover time from the front date', () => {
    const { ref, props } = mountAxis({ timeScale: 'month' });
    act(() => ref.current.handleStopDrag(evt(), { x: 9999 }, true));
    assert.ok(props.updatePositioningOnAxisStopDrag.mock.callCount() > 0);
  });
});

describe('TimelineAxis coverage line + granule ranges', () => {
  it('getMatchingCoverageLineDimensions computes visibility and offsets', () => {
    const { ref } = mountAxis({
      frontDate: '2023-05-01T00:00:00.000Z',
      backDate: '2023-05-31T00:00:00.000Z',
      position: 0,
      transformX: 0,
      matchingTimelineCoverage: [
        { startDate: '2023-06-01T00:00:00Z', endDate: '2023-06-10T00:00:00Z' },
        { startDate: '2023-04-01T00:00:00Z', endDate: '2023-05-15T00:00:00Z' },
        { startDate: '2023-05-10T00:00:00Z', endDate: '2023-05-20T00:00:00Z' },
        { startDate: '2023-05-10T00:00:00Z', endDate: '2023-07-01T00:00:00Z' },
      ],
    });
    const dims = ref.current.getMatchingCoverageLineDimensions();
    assert.equal(dims[0].visible, false);
    assert.equal(dims[1].leftOffset, 0);
    assert.equal(dims[2].visible, true);
    assert.ok(dims[3].width > 0);
  });

  it('addTimeRanges spins up a CMR worker for CMR-availability layers', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.addTimeRanges(
      { id: 'L1', cmrAvailability: true, startDate: '2020-01-01' },
      { crs: 'EPSG:4326' },
      null,
    ));
    assert.ok(global.Worker.mock.callCount() > 0);
    act(() => createdWorkers[0].onmessage({ data: [{ startDate: '2020', endDate: '2021' }] }));
    assert.ok(props.addGranuleDateRanges.mock.callCount() > 0);
  });

  it('addTimeRanges spins up a DescribeDomains worker and parses domains', () => {
    const { ref, props } = mountAxis();
    act(() => ref.current.addTimeRanges(
      {
        id: 'L2', dataAvailability: 'dd', startDate: '2020-01-01', endDate: '2021-01-01',
      },
      { crs: 'EPSG:4326' },
      ['2020-01-01', '2021-01-01'],
    ));
    assert.ok(global.Worker.mock.callCount() > 0);
    act(() => createdWorkers[0].onmessage({ data: [{ startDate: '2020', endDate: '2021' }] }));
    assert.ok(props.addGranuleDateRanges.mock.callCount() > 0);
    act(() => createdWorkers[0].onmessage({ data: '<xml/>' }));
    assert.ok(createdWorkers[0].postMessage.mock.callCount() > 0);
  });
});

describe('TimelineAxis componentDidUpdate', () => {
  it('updates the scale when the timescale changes', () => {
    const { ref, rerender } = mountAxis();
    act(() => rerender({ timeScale: 'month' }));
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });

  it('updates the scale when the timescale changes during a wheel zoom', () => {
    const { ref, rerender } = mountAxis();
    act(() => { ref.current.setState({ wheelZoom: true }); });
    act(() => rerender({ timeScale: 'hour' }));
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });

  it('updates the scale when the axis width changes', () => {
    const { props, rerender } = mountAxis();
    props.updatePositioning.mock.resetCalls();
    act(() => rerender({ axisWidth: 1200 }));
    assert.ok(props.updatePositioning.mock.callCount() > 0);
  });

  it('updates the scale when finishing an animate-to-event', () => {
    const { props, rerender } = mountAxis({ isAnimatingToEvent: true });
    props.updatePositioning.mock.resetCalls();
    act(() => rerender({ isAnimatingToEvent: false }));
    assert.ok(props.updatePositioning.mock.callCount() > 0);
  });

  it('updates the date when the end date limit changes', () => {
    const { props, rerender } = mountAxis();
    act(() => rerender({ timelineEndDateLimit: '2031-01-01T00:00:00.000Z' }));
    assert.ok(props.onDateChange.mock.callCount() > 0);
  });

  it('handles the A/B dragger focus switch in compare mode', () => {
    const { ref, rerender } = mountAxis({ isCompareModeActive: true, draggerSelected: 'selected' });
    act(() => rerender({ isCompareModeActive: true, draggerSelected: 'selectedB' }));
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });

  it('handles animation turning on', () => {
    const { ref, rerender } = mountAxis();
    act(() => rerender({ isAnimationPlaying: true }));
    assert.ok(ref.current.state.currentTimeRange.length > 0);
  });

  it('adds time ranges when the active layers change', () => {
    const { rerender } = mountAxis();
    act(() => rerender({
      activeLayers: [{
        id: 'L1', cmrAvailability: true, startDate: '2020-01-01', visible: true,
      }],
    }));
    assert.ok(global.Worker.mock.callCount() > 0);
  });
});
