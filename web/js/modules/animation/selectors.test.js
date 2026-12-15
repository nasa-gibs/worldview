import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, mockImplementationOnce, returns } from '#test/mock';

mock.module('../../util/util', {
  cache: true,
  exports: {
    dateAdd: mock.fn((date) => {
      const next = new Date(date);
      next.setDate(next.getDate() + 1);
      return next;
    }),
  },
});
mock.module('../layers/selectors', {
  cache: true,
  exports: {
    subdailyLayersActive: mock.fn(() => false),
  },
});
mock.module('../date/util', {
  cache: true,
  exports: {
    formatDisplayDate: mock.fn((date) => date.toISOString()),
    getValidDateRanges: mock.fn(() => []),
  },
});
mock.module('../date/constants', {
  cache: true,
  exports: {
    TIME_SCALE_FROM_NUMBER: {
      1: 'day',
      2: 'month',
    },
  },
});

const { default: getAnimationFrames, MAX_FRAMES } = require('./selectors');
const util = require('../../util/util');
const { subdailyLayersActive } = require('../layers/selectors');
const { formatDisplayDate, getValidDateRanges } = require('../date/util');

const buildState = (overrides = {}) => ({
  animation: { speed: 10 },
  date: {
    customInterval: 1,
    interval: 1,
    customDelta: null,
    delta: 1,
    customSelected: false,
    autoSelected: false,
    ...overrides.date,
  },
  layers: { active: { layers: [] } },
  ...overrides,
});

const buildOptions = (overrides = {}) => ({
  showDates: true,
  startDate: '2023-01-01',
  endDate: '2023-01-03',
  ...overrides,
});

beforeEach(() => {
  clearAllMocks();
  util.dateAdd.mock.mockImplementation((date) => {
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    return next;
  });
});

describe('getAnimationFrames', () => {
  test('returns one frame per date in the range', () => {
    const result = getAnimationFrames(buildOptions(), buildState());
    assert.equal(result.length, 3);
  });

  test('each frame has date, text and delay', () => {
    const [frame] = getAnimationFrames(buildOptions(), buildState());
    assert.ok(frame.date instanceof Date);
    assert.ok('text' in frame);
    assert.ok('delay' in frame);
  });

  test('frames advance in date order', () => {
    const result = getAnimationFrames(buildOptions(), buildState());
    assert.equal(result[0].date < result[1].date, true);
    assert.equal(result[1].date < result[2].date, true);
  });

  test('does not build imagery URLs', () => {
    const [frame] = getAnimationFrames(buildOptions(), buildState());
    assert.ok(!('src' in frame));
  });

  test('delay is calculated from animation speed', () => {
    const result = getAnimationFrames(buildOptions(), buildState());
    assert.equal(result[0].delay, 100);
  });

  test('text is the formatted date when showDates is true', () => {
    const result = getAnimationFrames(buildOptions({ showDates: true }), buildState());
    assert.equal(result[0].text, new Date('2023-01-01').toISOString());
  });

  test('text is empty when showDates is false', () => {
    const result = getAnimationFrames(buildOptions({ showDates: false }), buildState());
    assert.equal(result[0].text, '');
  });

  test('returns a single frame when startDate equals endDate', () => {
    const result = getAnimationFrames(
      buildOptions({ startDate: '2023-01-01', endDate: '2023-01-01' }),
      buildState(),
    );
    assert.equal(result.length, 1);
  });

  test(`returns false when frame count exceeds ${MAX_FRAMES}`, () => {
    const result = getAnimationFrames(
      buildOptions({ startDate: '2023-01-01', endDate: '2023-06-01' }),
      buildState(),
    );
    assert.equal(result, false);
  });

  test(`allows exactly ${MAX_FRAMES} frames`, () => {
    const endDate = new Date('2023-01-01');
    endDate.setDate(endDate.getDate() + MAX_FRAMES - 1);
    const result = getAnimationFrames(
      buildOptions({ startDate: '2023-01-01', endDate: endDate.toISOString() }),
      buildState(),
    );
    assert.equal(result.length, MAX_FRAMES);
  });

  test('uses customDelta when customSelected is true', () => {
    const state = buildState({
      date: {
        customInterval: 1,
        interval: 1,
        customDelta: 5,
        delta: 1,
        customSelected: true,
        autoSelected: false,
      },
    });
    getAnimationFrames(buildOptions(), state);
    assertCalledWith(util.dateAdd, match.any(Date), 'day', 5);
  });

  test('uses delta when customSelected is false', () => {
    const state = buildState({
      date: {
        customInterval: 1,
        interval: 1,
        customDelta: null,
        delta: 3,
        customSelected: false,
        autoSelected: false,
      },
    });
    getAnimationFrames(buildOptions(), state);
    assertCalledWith(util.dateAdd, match.any(Date), 'day', 3);
  });

  test('steps to each date range start when autoSelected is true', () => {
    mockImplementationOnce(getValidDateRanges, returns([
      { startDate: '2023-01-01T00:07:00Z', endDate: '2023-01-01T00:59:00Z' },
      { startDate: '2023-01-01T01:07:00Z', endDate: '2023-01-01T01:59:00Z' },
    ]));
    const state = buildState({
      date: {
        customInterval: 1,
        interval: 1,
        customDelta: null,
        delta: 1,
        customSelected: false,
        autoSelected: true,
      },
    });
    const result = getAnimationFrames(buildOptions(), state);
    assert.deepEqual(result.map(({ date }) => date.toISOString()), [
      new Date('2023-01-01T00:07:00Z').toISOString(),
      new Date('2023-01-01T01:07:00Z').toISOString(),
    ]);
  });

  test('passes subdaily flag to formatDisplayDate', () => {
    mockImplementationOnce(subdailyLayersActive, () => true);
    getAnimationFrames(buildOptions(), buildState());
    assertCalledWith(formatDisplayDate, match.any(Date), true);
  });
});
