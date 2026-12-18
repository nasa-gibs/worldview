import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';

mock.module('./reducers', {
  cache: true,
  exports: {
    initialChartingState: {
      active: false,
      activeLayer: undefined,
      aoiActive: true,
      aoiSelected: false,
      aoiCoordinates: [],
      chartRequestInProgress: false,
      timeSpanSelection: 'range',
      timeSpanStartDate: undefined,
      timeSpanEndDate: undefined,
      fromButton: false,
      isChartOpen: false,
    },
  },
});
mock.module('../date/util', {
  cache: true,
  exports: {
    formatDisplayDate: mock.fn((date) => `formatted-${date}`),
  },
});

const { mapLocationToChartingState, getFormattedMonthAbbrevDates } = require('./util');
const { initialChartingState } = require('./reducers');
const { formatDisplayDate } = require('../date/util');

const baseState = {
  charting: {
    active: false,
    aoiActive: false,
    aoiSelected: false,
    timeSpanSelection: 'range',
  },
};

describe('mapLocationToChartingState', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  it('resets charting to initialChartingState when cha is not "true"', () => {
    const result = mapLocationToChartingState({}, baseState);
    assert.deepEqual(result.charting, initialChartingState);
  });

  it('resets charting to initialChartingState when cha is a non-"true" string', () => {
    const result = mapLocationToChartingState({ cha: 'false' }, baseState);
    assert.deepEqual(result.charting, initialChartingState);
  });

  it('sets charting.active to true when cha is "true"', () => {
    const result = mapLocationToChartingState({ cha: 'true' }, baseState);
    assert.equal(result.charting.active, true);
  });

  it('sets timeSpanSelection to "date" when cha is "true" and cht2 is absent', () => {
    const result = mapLocationToChartingState({ cha: 'true' }, baseState);
    assert.equal(result.charting.timeSpanSelection, 'date');
  });

  it('does not override timeSpanSelection when cht2 is present', () => {
    const result = mapLocationToChartingState({ cha: 'true', cht2: '2024-12-31' }, baseState);
    assert.notEqual(result.charting.timeSpanSelection, 'date');
  });

  it('sets aoiActive and aoiSelected to true when cha is "true" and chc is present', () => {
    const result = mapLocationToChartingState({ cha: 'true', chc: 'someCoords' }, baseState);
    assert.equal(result.charting.aoiActive, true);
    assert.equal(result.charting.aoiSelected, true);
  });

  it('does not set aoiSelected when chc is absent', () => {
    const result = mapLocationToChartingState({ cha: 'true' }, baseState);
    assert.equal(result.charting.aoiSelected, false);
  });

  it('sets active, aoiActive, aoiSelected, and timeSpanSelection to "date" when cha is "true" and chc present and cht2 absent', () => {
    const result = mapLocationToChartingState({ cha: 'true', chc: 'coords' }, baseState);
    assert.equal(result.charting.active, true);
    assert.equal(result.charting.aoiActive, true);
    assert.equal(result.charting.aoiSelected, true);
    assert.equal(result.charting.timeSpanSelection, 'date');
  });

  it('sets active and aoiActive/aoiSelected but preserves timeSpanSelection when cha "true", chc present, cht2 present', () => {
    const result = mapLocationToChartingState({ cha: 'true', chc: 'coords', cht2: '2024-01-01' }, baseState);
    assert.equal(result.charting.active, true);
    assert.equal(result.charting.aoiActive, true);
    assert.equal(result.charting.aoiSelected, true);
    assert.equal(result.charting.timeSpanSelection, 'range');
  });

  it('returns the original state object structure with charting nested', () => {
    const result = mapLocationToChartingState({ cha: 'true' }, baseState);
    assert.ok('charting' in result);
  });

  it('does not mutate the original stateFromLocationObj', () => {
    const original = { ...baseState, charting: { ...baseState.charting } };
    mapLocationToChartingState({ cha: 'true', chc: 'x', cht2: 'y' }, baseState);
    assert.deepEqual(baseState, original);
  });
});

describe('getFormattedMonthAbbrevDates', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  it('returns formatted dateA and dateB', () => {
    const result = getFormattedMonthAbbrevDates('2024-01-01', '2024-06-30');
    assert.deepEqual(result, {
      dateA: 'formatted-2024-01-01',
      dateB: 'formatted-2024-06-30',
    });
  });

  it('calls formatDisplayDate with the selected date', () => {
    getFormattedMonthAbbrevDates('2024-01-01', '2024-06-30');
    assertCalledWith(formatDisplayDate, '2024-01-01');
  });

  it('calls formatDisplayDate with the selectedB date', () => {
    getFormattedMonthAbbrevDates('2024-01-01', '2024-06-30');
    assertCalledWith(formatDisplayDate, '2024-06-30');
  });

  it('calls formatDisplayDate exactly twice', () => {
    getFormattedMonthAbbrevDates('2024-01-01', '2024-06-30');
    assert.equal(formatDisplayDate.mock.callCount(), 2);
  });

  it('handles undefined arguments without throwing', () => {
    assert.doesNotThrow(() => getFormattedMonthAbbrevDates(undefined, undefined));
  });

  it('returns dateA as formatted-undefined when selected is undefined', () => {
    const result = getFormattedMonthAbbrevDates(undefined, undefined);
    assert.equal(result.dateA, 'formatted-undefined');
    assert.equal(result.dateB, 'formatted-undefined');
  });
});
