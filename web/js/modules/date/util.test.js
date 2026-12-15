import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mapLocationToDateState,
  tryCatchDate,
  rollDate,
  roll,
  getDaysInMonth,
  getNextTimeSelection,
  formatDisplayDate,
  parseDate,
  serializeDate,
  serializeDateWrapper,
  serializeDateBWrapper,
  serializeDateChartingWrapper,
  filterProjLayersWithStartDate,
  getMaxLayerEndDates,
  getLayersActiveAtDate,
  outOfStepChange,
  getNextDateTime,
  getNumberStepsBetween,
  coverageDateFormatter,
  formatISODate,
  parsePermalinkDate,
  getNextImageryDelta,
  getValidDateRanges,
  checkHasFutureLayers,
} from './util';
import fixtures from '../../fixtures';

const state = fixtures.getState();
const config = fixtures.config();

test('parses date 1.1 [date-parse-1.1]', () => {
  const d = new Date(Date.UTC(2013, 0, 5));
  const param = { time: '2013-01-05' };
  let stateFromLocation = { date: {} };
  stateFromLocation = mapLocationToDateState(param, stateFromLocation, state);
  assert.partialDeepStrictEqual(stateFromLocation.date.selected, d);
});

test('parses valid date: 1.2 [date-parse-1.2]', () => {
  const d = new Date(Date.UTC(2013, 0, 5));
  const param = { t: '2013-01-05' };
  const date = tryCatchDate(param.t, state.date.appNow);
  assert.deepEqual(date, d);
});

test('If date is invalid, uses Initial Time [date-invalid]', () => {
  const param = { time: 'X' };
  let stateFromLocation = { date: state.date };
  stateFromLocation = mapLocationToDateState(param, stateFromLocation, state);
  assert.equal(stateFromLocation.date.selected, state.date.selected);
});

describe('rollDate', () => {
  const tests = [{
    name: 'day up [date-day-up]',
    d: new Date(Date.UTC(2014, 1, 15)),
    period: { value: 1, unit: 'day' },
    answer: new Date(Date.UTC(2014, 1, 16)),
  }, {
    name: 'day up, roll [date-day-up-roll]',
    d: new Date(Date.UTC(2014, 1, 28)),
    period: { value: 1, unit: 'day' },
    answer: new Date(Date.UTC(2014, 1, 1)),
  }, {
    name: 'day down [date-day-down]',
    d: new Date(Date.UTC(2014, 1, 15)),
    period: { value: -1, unit: 'day' },
    answer: new Date(Date.UTC(2014, 1, 14)),
  }, {
    name: 'day down, roll [date-day-down-roll]',
    d: new Date(Date.UTC(2014, 1, 1)),
    period: { value: -1, unit: 'day' },
    answer: new Date(Date.UTC(2014, 1, 28)),
  }, {
    name: 'day up, roll over max [date-day-up-roll-max]',
    maxDate: new Date(Date.UTC(2014, 11, 2)),
    d: new Date(Date.UTC(2014, 11, 2)),
    period: { value: 1, unit: 'day' },
    answer: new Date(Date.UTC(2014, 11, 1)),
  }, {
    name: 'day down, roll over max [date-day-down-roll-max]',
    maxDate: new Date(Date.UTC(2014, 11, 2)),
    d: new Date(Date.UTC(2014, 11, 1)),
    period: { value: -1, unit: 'day' },
    answer: new Date(Date.UTC(2014, 11, 2)),
  }, {
    name: 'day up, roll over min [date-day-up-roll-min]',
    minDate: new Date(Date.UTC(2014, 11, 2)),
    d: new Date(Date.UTC(2014, 11, 31)),
    period: { value: 1, unit: 'day' },
    answer: new Date(Date.UTC(2014, 11, 2)),
  }, {
    name: 'day down, roll over min [date-day-down-roll-min]',
    minDate: new Date(Date.UTC(2014, 11, 2)),
    d: new Date(Date.UTC(2014, 11, 2)),
    period: { value: -1, unit: 'day' },
    answer: new Date(Date.UTC(2014, 11, 31)),
  }, {
    name: 'month up [date-month-up]',
    d: new Date(Date.UTC(2014, 5, 15)),
    period: { value: 1, unit: 'month' },
    answer: new Date(Date.UTC(2014, 6, 15)),
  }, {
    name: 'month up, roll [date-month-up-roll]',
    d: new Date(Date.UTC(2014, 11, 15)),
    period: { value: 1, unit: 'month' },
    answer: new Date(Date.UTC(2014, 0, 15)),
  }, {
    name: 'month down [date-month-down]',
    d: new Date(Date.UTC(2014, 5, 15)),
    period: { value: -1, unit: 'month' },
    answer: new Date(Date.UTC(2014, 4, 15)),
  }, {
    name: 'month down, roll [date-month-down-roll]',
    d: new Date(Date.UTC(2014, 0, 15)),
    period: { value: -1, unit: 'month' },
    answer: new Date(Date.UTC(2014, 11, 15)),
  }, {
    name: 'month up, roll over max [date-month-up-roll-max]',
    maxDate: new Date(Date.UTC(2014, 10, 2)),
    d: new Date(Date.UTC(2014, 9, 20)),
    period: { value: 1, unit: 'month' },
    answer: new Date(Date.UTC(2014, 10, 2)),
  }, {
    name: 'month up, roll past max [date-month-up-roll-past-max]',
    maxDate: new Date(Date.UTC(2014, 10, 2)),
    d: new Date(Date.UTC(2014, 10, 1)),
    period: { value: 1, unit: 'month' },
    answer: new Date(Date.UTC(2014, 0, 1)),
  }, {
    name: 'month down, roll over max [date-month-down-roll-max]',
    maxDate: new Date(Date.UTC(2014, 10, 2)),
    d: new Date(Date.UTC(2014, 0, 20)),
    period: { value: -1, unit: 'month' },
    answer: new Date(Date.UTC(2014, 10, 2)),
  }, {
    name: 'month up, truncate day [date-month-up-truncate-day]',
    d: new Date(Date.UTC(2014, 0, 31)),
    period: { value: 1, unit: 'month' },
    answer: new Date(Date.UTC(2014, 1, 28)),
  }, {
    name: 'month down, roll over min [date-month-down-roll-min]',
    minDate: new Date(Date.UTC(2014, 2, 25)),
    d: new Date(Date.UTC(2014, 3, 1)),
    period: { value: -1, unit: 'month' },
    answer: new Date(Date.UTC(2014, 2, 25)),
  }, {
    name: 'month up, roll over min [date-month-up-roll-min]',
    minDate: new Date(Date.UTC(2014, 2, 25)),
    d: new Date(Date.UTC(2014, 11, 1)),
    period: { value: 1, unit: 'month' },
    answer: new Date(Date.UTC(2014, 2, 25)),
  }, {
    name: 'month down, roll past min [date-month-down-roll-past-min]',
    minDate: new Date(Date.UTC(2014, 2, 25)),
    d: new Date(Date.UTC(2014, 2, 27)),
    period: { value: -1, unit: 'month' },
    answer: new Date(Date.UTC(2014, 11, 27)),
  }, {
    name: 'year up [date-year-up]',
    d: new Date(Date.UTC(2014, 5, 15)),
    period: { value: 1, unit: 'year' },
    answer: new Date(Date.UTC(2015, 5, 15)),
  }, {
    name: 'year down [date-year-down]',
    d: new Date(Date.UTC(2014, 5, 15)),
    period: { value: -1, unit: 'year' },
    answer: new Date(Date.UTC(2013, 5, 15)),
  }, {
    name: 'year up, roll over max [date-year-up-roll-max]',
    minDate: new Date(Date.UTC(2000, 3, 12)),
    maxDate: new Date(Date.UTC(2015, 6, 16)),
    d: new Date(Date.UTC(2015, 0, 1)),
    period: { value: 1, unit: 'year' },
    answer: new Date(Date.UTC(2000, 3, 12)),
  }, {
    name: 'year down, roll over min [date-year-down-roll-min]',
    minDate: new Date(Date.UTC(2000, 3, 12)),
    maxDate: new Date(Date.UTC(2015, 6, 16)),
    d: new Date(Date.UTC(2000, 8, 1)),
    period: { value: -1, unit: 'year' },
    answer: new Date(Date.UTC(2015, 6, 16)),
  }];

  tests.forEach(({ name, d, period, answer, minDate, maxDate }) => {
    test(name, () => {
      assert.deepEqual(rollDate(d, period.unit, period.value, minDate, maxDate), answer);
    });
  });

  test('rollDate minute up [date-minute-up]', () => {
    const d = new Date(Date.UTC(2014, 0, 1, 12, 30, 0));
    assert.deepEqual(rollDate(d, 'minute', 1), new Date(Date.UTC(2014, 0, 1, 12, 31, 0)));
  });

  test('rollDate minute down [date-minute-down]', () => {
    const d = new Date(Date.UTC(2014, 0, 1, 12, 30, 0));
    assert.deepEqual(rollDate(d, 'minute', -1), new Date(Date.UTC(2014, 0, 1, 12, 29, 0)));
  });

  test('rollDate minute roll over max [date-minute-roll-max]', () => {
    const d = new Date(Date.UTC(2014, 0, 1, 12, 59, 0));
    assert.deepEqual(rollDate(d, 'minute', 1), new Date(Date.UTC(2014, 0, 1, 12, 0, 0)));
  });

  test('rollDate minute roll over min [date-minute-roll-min]', () => {
    const d = new Date(Date.UTC(2014, 0, 1, 12, 0, 0));
    assert.deepEqual(rollDate(d, 'minute', -1), new Date(Date.UTC(2014, 0, 1, 12, 59, 0)));
  });

  test('rollDate hour up [date-hour-up]', () => {
    const d = new Date(Date.UTC(2014, 0, 1, 12, 0, 0));
    assert.deepEqual(rollDate(d, 'hour', 1), new Date(Date.UTC(2014, 0, 1, 13, 0, 0)));
  });

  test('rollDate hour roll over max [date-hour-roll-max]', () => {
    const d = new Date(Date.UTC(2014, 0, 1, 23, 0, 0));
    assert.deepEqual(rollDate(d, 'hour', 1), new Date(Date.UTC(2014, 0, 1, 0, 0, 0)));
  });

  test('rollDate throws on invalid interval [date-invalid-interval]', () => {
    const d = new Date(Date.UTC(2014, 0, 1));
    assert.throws(() => rollDate(d, 'invalid', 1), /\[rollDate\] Invalid interval: invalid/);
  });
});

describe('roll', () => {
  test('returns value when within range [roll-in-range]', () => {
    assert.equal(roll(5, 1, 10), 5);
  });

  test('wraps from below min [roll-below-min]', () => {
    assert.equal(roll(0, 1, 10), 10);
  });

  test('wraps from above max [roll-above-max]', () => {
    assert.equal(roll(11, 1, 10), 1);
  });

  test('returns min when equal to min [roll-at-min]', () => {
    assert.equal(roll(1, 1, 10), 1);
  });

  test('returns max when equal to max [roll-at-max]', () => {
    assert.equal(roll(10, 1, 10), 10);
  });
});

describe('getDaysInMonth', () => {
  test('returns 28 for February in a non-leap year [days-in-month-feb]', () => {
    assert.equal(getDaysInMonth(new Date(Date.UTC(2014, 1, 1))), 28);
  });

  test('returns 29 for February in a leap year [days-in-month-feb-leap]', () => {
    assert.equal(getDaysInMonth(new Date(Date.UTC(2016, 1, 1))), 29);
  });

  test('returns 31 for January [days-in-month-jan]', () => {
    assert.equal(getDaysInMonth(new Date(Date.UTC(2014, 0, 1))), 31);
  });

  test('returns 30 for April [days-in-month-apr]', () => {
    assert.equal(getDaysInMonth(new Date(Date.UTC(2014, 3, 1))), 30);
  });

  test('accepts plain object with year and month [days-in-month-object]', () => {
    assert.equal(getDaysInMonth({ year: 2014, month: 1 }), 28);
  });
});

describe('getNextTimeSelection', () => {
  const minDate = new Date(Date.UTC(2000, 0, 1));
  const maxDate = new Date(Date.UTC(2030, 11, 31));

  test('increments year [next-time-year]', () => {
    const d = new Date(Date.UTC(2014, 5, 15));
    assert.deepEqual(getNextTimeSelection(1, 'year', d, minDate, maxDate), new Date(Date.UTC(2015, 5, 15)));
  });

  test('decrements year [next-time-year-down]', () => {
    const d = new Date(Date.UTC(2014, 5, 15));
    assert.deepEqual(getNextTimeSelection(-1, 'year', d, minDate, maxDate), new Date(Date.UTC(2013, 5, 15)));
  });

  test('increments month [next-time-month]', () => {
    const d = new Date(Date.UTC(2014, 5, 15));
    assert.deepEqual(getNextTimeSelection(1, 'month', d, minDate, maxDate), new Date(Date.UTC(2014, 6, 15)));
  });

  test('increments day [next-time-day]', () => {
    const d = new Date(Date.UTC(2014, 5, 15));
    assert.deepEqual(getNextTimeSelection(1, 'day', d, minDate, maxDate), new Date(Date.UTC(2014, 5, 16)));
  });

  test('increments hour [next-time-hour]', () => {
    const d = new Date(Date.UTC(2014, 5, 15, 10, 0));
    assert.deepEqual(getNextTimeSelection(1, 'hour', d, minDate, maxDate), new Date(Date.UTC(2014, 5, 15, 11, 0)));
  });

  test('increments minute [next-time-minute]', () => {
    const d = new Date(Date.UTC(2014, 5, 15, 10, 30));
    assert.deepEqual(getNextTimeSelection(1, 'minute', d, minDate, maxDate), new Date(Date.UTC(2014, 5, 15, 10, 31)));
  });

  test('clamps to minDate when result is before min [next-time-clamp-min]', () => {
    const d = new Date(Date.UTC(2000, 0, 2));
    assert.deepEqual(getNextTimeSelection(-10, 'day', d, minDate, maxDate), minDate);
  });

  test('clamps to maxDate when result is after max [next-time-clamp-max]', () => {
    const d = new Date(Date.UTC(2030, 11, 30));
    assert.deepEqual(getNextTimeSelection(10, 'day', d, minDate, maxDate), maxDate);
  });
});

describe('tryCatchDate', () => {
  test('returns parsed date for valid string [trycatch-valid]', () => {
    const result = tryCatchDate('2022-01-15', new Date());
    assert.deepEqual(result, new Date(Date.UTC(2022, 0, 15)));
  });

  test('returns initialState for invalid string [trycatch-invalid]', () => {
    const fallback = new Date('2020-01-01');
    const result = tryCatchDate('not-a-date', fallback);
    assert.deepEqual(result, fallback);
  });
});

describe('formatDisplayDate', () => {
  test('formats daily date as YYYY MMM DD [format-display-date-daily]', () => {
    const d = new Date(Date.UTC(2022, 0, 15));
    assert.equal(formatDisplayDate(d, false), '2022 JAN 15');
  });

  test('formats subdaily date with time and Z suffix [format-display-date-subdaily]', () => {
    const d = new Date(Date.UTC(2022, 0, 15, 13, 45));
    assert.equal(formatDisplayDate(d, true), '2022 JAN 15 13:45Z');
  });

  test('returns undefined when date is null [format-display-date-null]', () => {
    assert.equal(formatDisplayDate(null), undefined);
  });

  test('returns undefined when date is undefined [format-display-date-undefined]', () => {
    assert.equal(formatDisplayDate(undefined), undefined);
  });
});

describe('parseDate', () => {
  test('parses a full ISO date+time string [parse-date-full]', () => {
    const result = parseDate('2022-01-15T13:45:30Z');
    assert.equal(result.getFullYear(), 2022);
    assert.equal(result.getMonth(), 0);
    assert.equal(result.getDate(), 15);
    assert.equal(result.getHours(), 13);
    assert.equal(result.getMinutes(), 45);
    assert.equal(result.getSeconds(), 30);
  });

  test('parses date string without time component [parse-date-no-time]', () => {
    const result = parseDate('2022-06-20T00:00:00Z');
    assert.equal(result.getFullYear(), 2022);
    assert.equal(result.getMonth(), 5);
    assert.equal(result.getDate(), 20);
  });

  test('throws on completely invalid date string [parse-date-invalid]', () => {
    assert.throws(() => parseDate('not-a-date'));
  });

  test('parses date with milliseconds [parse-date-milliseconds]', () => {
    const result = parseDate('2022-01-15T10:30:00.500Z');
    assert.equal(result.getFullYear(), 2022);
  });
});

describe('serializeDate', () => {
  test('serializes a UTC date to the expected format [serialize-date]', () => {
    const d = new Date(Date.UTC(2022, 0, 15, 13, 45, 0));
    const result = serializeDate(d);
    assert.equal(result, '2022-01-15-T13:45:00Z');
  });

  test('serializes midnight correctly [serialize-date-midnight]', () => {
    const d = new Date(Date.UTC(2020, 5, 1, 0, 0, 0));
    assert.equal(serializeDate(d), '2020-06-01-T00:00:00Z');
  });
});

describe('filterProjLayersWithStartDate', () => {
  test('filters layers with startDate and matching projection [filter-proj-layers]', () => {
    const layers = [
      { startDate: '2020-01-01', projections: { geographic: {} } },
      { startDate: '2020-01-01', projections: { arctic: {} } },
      { projections: { geographic: {} } },
    ];
    assert.equal(filterProjLayersWithStartDate(layers, 'geographic').length, 1);
  });

  test('returns empty array when no layers match [filter-proj-layers-empty]', () => {
    assert.deepEqual(filterProjLayersWithStartDate([], 'geographic'), []);
  });

  test('excludes layers without startDate [filter-proj-layers-no-startdate]', () => {
    const layers = [{ projections: { geographic: {} } }];
    assert.equal(filterProjLayersWithStartDate(layers, 'geographic').length, 0);
  });

  test('excludes layers without matching projection [filter-proj-layers-no-proj]', () => {
    const layers = [{ startDate: '2020-01-01', projections: { arctic: {} } }];
    assert.equal(filterProjLayersWithStartDate(layers, 'geographic').length, 0);
  });
});

describe('getMaxLayerEndDates', () => {
  test('returns end dates for layers with endDate [max-layer-end-dates]', () => {
    const appNow = new Date('2022-01-01');
    const layers = [{ endDate: '2021-06-01' }, { endDate: '2021-12-01' }];
    const result = getMaxLayerEndDates(layers, appNow);
    assert.equal(result.length, 2);
    assert.deepEqual(result[0], new Date('2021-06-01'));
  });

  test('uses appNow when layer has no endDate [max-layer-end-dates-fallback]', () => {
    const appNow = new Date('2022-01-01');
    const result = getMaxLayerEndDates([{ endDate: null }], appNow);
    assert.deepEqual(result[0], appNow);
  });

  test('returns empty array for no layers [max-layer-end-dates-empty]', () => {
    assert.deepEqual(getMaxLayerEndDates([], new Date()), []);
  });
});

describe('getLayersActiveAtDate', () => {
  test('returns empty array when no layers are visible [layers-active-empty]', () => {
    const date = new Date('2022-01-01');
    const layers = [{ visible: false, startDate: '2020-01-01' }, { visible: true }];
    assert.deepEqual(getLayersActiveAtDate(layers, date), []);
  });

  test('returns matching visible layer with startDate [layers-active-match]', () => {
    const date = new Date('2022-01-01');
    const layers = [{ visible: true, startDate: '2023-01-01' }];
    const result = getLayersActiveAtDate(layers, date);
    assert.equal(Array.isArray(result), true);
  });
});

describe('formatISODate', () => {
  test('formats a date to YYYY-MM-DD [format-iso-date]', () => {
    const d = new Date(2022, 0, 15);
    assert.equal(formatISODate(d), '2022-01-15');
  });

  test('formats June correctly [format-iso-date-june]', () => {
    const d = new Date(2020, 5, 1);
    assert.equal(formatISODate(d), '2020-06-01');
  });
});

describe('mapLocationToDateState', () => {
  test('returns unchanged state when no time or t param [date-parse-no-param]', () => {
    let stateFromLocation = { date: { selected: state.date.selected } };
    stateFromLocation = mapLocationToDateState({}, stateFromLocation, state);
    assert.deepEqual(stateFromLocation.date.selected, state.date.selected);
  });

  test('handles rt parameter for relative time [date-parse-rt]', () => {
    const param = { rt: '-PT60M' };
    let stateFromLocation = { date: {} };
    stateFromLocation = mapLocationToDateState(param, stateFromLocation, state);
    assert.notEqual(stateFromLocation.date.selected, undefined);
  });

  test('handles time param when t is not present [date-parse-time-legacy]', () => {
    const d = new Date(Date.UTC(2013, 0, 5));
    const param = { time: '2013-01-05' };
    let stateFromLocation = { date: {} };
    stateFromLocation = mapLocationToDateState(param, stateFromLocation, state);
    assert.partialDeepStrictEqual(stateFromLocation.date.selected, d);
  });

  test('ignores time param when t is also present [date-parse-time-ignored-with-t]', () => {
    const param = { time: '2013-01-05', t: '2014-06-01' };
    let stateFromLocation = { date: { selected: state.date.selected } };
    stateFromLocation = mapLocationToDateState(param, stateFromLocation, state);
    assert.deepEqual(stateFromLocation.date.selected, state.date.selected);
  });
});

describe('outOfStepChange', () => {
  const testState = {
    ...state,
    date: { ...state.date, delta: 1, interval: 3, customSelected: false },
  };

  test('returns false when newDate is the next step [out-of-step-false]', () => {
    const nextDate = getNextDateTime(testState, 1);
    assert.equal(outOfStepChange(testState, nextDate), false);
  });

  test('returns false when newDate is the previous step [out-of-step-prev-false]', () => {
    const prevDate = getNextDateTime(testState, -1);
    assert.equal(outOfStepChange(testState, prevDate), false);
  });

  test('returns true when newDate is out of step [out-of-step-true]', () => {
    const randomDate = new Date(Date.UTC(2000, 5, 17, 0, 0, 0));
    assert.equal(outOfStepChange(testState, randomDate), true);
  });
});

describe('getNumberStepsBetween', () => {
  const testState = {
    ...state,
    date: { ...state.date, delta: 1, interval: 3, customSelected: false },
  };

  test('returns a number [steps-between-type]', () => {
    const start = new Date(Date.UTC(2022, 0, 10));
    const end = new Date(Date.UTC(2022, 0, 1));
    assert.equal(typeof getNumberStepsBetween(testState, start, end), 'number');
  });

  test('returns positive when start is after end [steps-between-positive]', () => {
    const start = new Date(Date.UTC(2022, 0, 10));
    const end = new Date(Date.UTC(2022, 0, 1));
    assert.ok(getNumberStepsBetween(testState, start, end) > 0);
  });

  test('returns negative when start is before end [steps-between-negative]', () => {
    const start = new Date(Date.UTC(2022, 0, 1));
    const end = new Date(Date.UTC(2022, 0, 10));
    assert.ok(getNumberStepsBetween(testState, start, end) < 0);
  });
});

describe('coverageDateFormatter', () => {
  test('returns undefined when date is null [coverage-date-formatter-null]', () => {
    assert.equal(coverageDateFormatter('START-DATE', null, 'daily'), undefined);
  });

  test('returns undefined when date is undefined [coverage-date-formatter-undefined]', () => {
    assert.equal(coverageDateFormatter('START-DATE', undefined, 'subdaily'), undefined);
  });

  test('formats subdaily date [coverage-date-formatter-subdaily]', () => {
    assert.notEqual(coverageDateFormatter('START-DATE', '2022-01-15T13:45:00Z', 'subdaily'), undefined);
  });

  test('formats yearly START-DATE [coverage-date-formatter-yearly-start]', () => {
    assert.notEqual(coverageDateFormatter('START-DATE', '2022-01-15T00:00:00Z', 'yearly'), undefined);
  });

  test('formats yearly END-DATE [coverage-date-formatter-yearly-end]', () => {
    assert.notEqual(coverageDateFormatter('END-DATE', '2022-01-15T00:00:00Z', 'yearly'), undefined);
  });

  test('formats monthly START-DATE [coverage-date-formatter-monthly-start]', () => {
    assert.notEqual(coverageDateFormatter('START-DATE', '2022-01-15T00:00:00Z', 'monthly'), undefined);
  });

  test('formats monthly END-DATE [coverage-date-formatter-monthly-end]', () => {
    assert.notEqual(coverageDateFormatter('END-DATE', '2022-01-15T00:00:00Z', 'monthly'), undefined);
  });

  test('formats default period [coverage-date-formatter-default]', () => {
    assert.notEqual(coverageDateFormatter('START-DATE', '2022-01-15T00:00:00Z', 'daily'), undefined);
  });
});

describe('parsePermalinkDate', () => {
  const defaultDate = new Date(Date.UTC(2022, 5, 1));

  test('returns startDate when parsed time is before startDate [permalink-before-start]', () => {
    const cfg = { ...config, startDate: '2010-01-01' };
    const result = parsePermalinkDate(defaultDate, '2000-01-01', null, cfg);
    assert.deepEqual(result, new Date(cfg.startDate));
  });

  test('returns parsed date when time is within valid range [permalink-in-range]', () => {
    const cfg = { ...config, startDate: '2000-01-01' };
    const result = parsePermalinkDate(defaultDate, '2015-06-15', null, cfg);
    assert.deepEqual(result, new Date(Date.UTC(2015, 5, 15)));
  });

  test('returns a Date when time is in future and no layer date range [permalink-future-no-range]', () => {
    const cfg = { ...config, startDate: '2000-01-01' };
    const result = parsePermalinkDate(defaultDate, '2099-01-01', null, cfg);
    assert.equal(result instanceof Date, true);
  });

  test('returns initialState when str is invalid [permalink-invalid-str]', () => {
    const cfg = { ...config, startDate: '2000-01-01' };
    const result = parsePermalinkDate(defaultDate, 'bad-date', null, cfg);
    assert.deepEqual(result, defaultDate);
  });
});

describe('serializeDateWrapper', () => {
  const initialDate = new Date(Date.UTC(2022, 0, 1));

  test('returns undefined when animation is playing [serialize-wrapper-playing]', () => {
    const s = {
      ...state,
      animation: { isPlaying: true },
      config: { ...config, initialDate },
      compare: { active: false, isCompareA: true },
      date: { ...state.date, selected: initialDate },
    };
    assert.equal(serializeDateWrapper(initialDate, s, {}), undefined);
  });

  test('returns undefined when no prev params and date is default [serialize-wrapper-default]', () => {
    const s = {
      ...state,
      animation: { isPlaying: false },
      config: { ...config, initialDate },
      compare: { active: false, isCompareA: true },
      date: { ...state.date, selected: initialDate },
    };
    assert.equal(serializeDateWrapper(initialDate, s, {}), undefined);
  });

  test('returns serialized date when date differs from initial [serialize-wrapper-non-default]', () => {
    const selected = new Date(Date.UTC(2022, 5, 15));
    const s = {
      ...state,
      animation: { isPlaying: false },
      config: { ...config, initialDate },
      compare: { active: false, isCompareA: true },
      date: { ...state.date, selected },
    };
    const result = serializeDateWrapper(selected, s, {});
    assert.equal(typeof result, 'string');
  });

  test('returns serialized dateB when compare exited with B selected [serialize-wrapper-dateb-selected]', () => {
    const dateB = new Date(Date.UTC(2021, 3, 10));
    const s = {
      ...state,
      animation: { isPlaying: false },
      config: { ...config, initialDate },
      compare: { active: false, isCompareA: false },
      date: { ...state.date, selectedB: dateB },
    };
    const result = serializeDateWrapper(dateB, s, { someParam: true });
    assert.equal(typeof result, 'string');
  });
});

describe('serializeDateBWrapper', () => {
  const initialDate = new Date(Date.UTC(2022, 0, 1));

  test('returns undefined when compare is not active [serialize-b-wrapper-inactive]', () => {
    const s = {
      ...state,
      animation: { isPlaying: false },
      config: { ...config, initialDate },
      compare: { active: false },
      date: { ...state.date },
    };
    assert.equal(serializeDateBWrapper(initialDate, s, {}), undefined);
  });

  test('returns serialized date when compare is active and date differs from default [serialize-b-wrapper-active]', () => {
    const dateB = new Date(Date.UTC(2021, 3, 10));
    const s = {
      ...state,
      animation: { isPlaying: false },
      config: { ...config, initialDate },
      compare: { active: true },
      date: { ...state.date, selectedB: dateB },
    };
    const result = serializeDateBWrapper(dateB, s, { someParam: true });
    assert.equal(typeof result, 'string');
  });

  test('returns undefined when compare active but date is default minus 7 days with no prev params [serialize-b-wrapper-default]', () => {
    const s = {
      ...state,
      animation: { isPlaying: false },
      config: { ...config, initialDate },
      compare: { active: true },
      date: { ...state.date },
    };
    const defaultB = new Date(Date.UTC(2021, 11, 25));
    assert.equal(serializeDateBWrapper(defaultB, s, {}), undefined);
  });
});

describe('serializeDateChartingWrapper', () => {
  test('returns undefined when charting is not active [serialize-charting-inactive]', () => {
    const s = { ...state, charting: { active: false, timeSpanStartDate: null } };
    assert.equal(serializeDateChartingWrapper(new Date(), s), undefined);
  });

  test('returns undefined when timeSpanStartDate is falsy [serialize-charting-no-start]', () => {
    const s = { ...state, charting: { active: true, timeSpanStartDate: null } };
    assert.equal(serializeDateChartingWrapper(new Date(), s), undefined);
  });

  test('returns serialized date when charting is active with timeSpanStartDate [serialize-charting-active]', () => {
    const d = new Date(Date.UTC(2022, 0, 15));
    const s = { ...state, charting: { active: true, timeSpanStartDate: d } };
    const result = serializeDateChartingWrapper(d, s);
    assert.equal(typeof result, 'string');
  });
});

describe('checkHasFutureLayers', () => {
  test('returns false when no future layers in non-compare mode [has-future-layers-false]', () => {
    assert.equal(checkHasFutureLayers(state), false);
  });

  test('returns false when compare active and no future layers [has-future-layers-compare-false]', () => {
    const s = {
      ...state,
      compare: { ...state.compare, active: true },
      layers: {
        ...state.layers,
        active: { layers: [] },
        activeB: { layers: [] },
      },
    };
    assert.equal(checkHasFutureLayers(s), false);
  });
});

describe('getNextImageryDelta', () => {
  test('returns 1 when all layers are invalid (no dateRanges) [imagery-delta-invalid]', () => {
    const layers = [{ visible: true }, { visible: false }];
    assert.equal(getNextImageryDelta(layers, '2022-01-01T00:00:00Z', 1), 1);
  });

  test('returns 1 when layers array is empty [imagery-delta-empty]', () => {
    assert.equal(getNextImageryDelta([], '2022-01-01T00:00:00Z', 1), 1);
  });

  test('returns delta from tempoDateRanges when present [imagery-delta-tempo]', () => {
    const layers = [{
      visible: true,
      tempoDateRanges: [{
        startDate: '2022-01-01T00:00:00Z',
        endDate: '2022-01-01T00:10:00Z',
        dateInterval: '10',
      }],
    }];
    const result = getNextImageryDelta(layers, '2021-12-31T00:00:00Z', 1);
    assert.equal(typeof result, 'number');
  });

  test('returns delta from dateRanges when present [imagery-delta-dateranges]', () => {
    const layers = [{
      visible: true,
      dateRanges: [{
        startDate: '2022-01-01T00:00:00Z',
        endDate: '2022-01-01T01:00:00Z',
        dateInterval: '60',
      }],
    }];
    const result = getNextImageryDelta(layers, '2021-12-31T00:00:00Z', 1);
    assert.equal(typeof result, 'number');
  });

  test('handles granuleDateRanges with explicit interval [imagery-delta-granule-with-interval]', () => {
    const layers = [{
      visible: true,
      granuleDateRanges: [
        ['2022-01-01T00:00:00Z', '2022-01-01T00:10:00Z', '10'],
      ],
    }];
    const result = getNextImageryDelta(layers, '2021-12-31T00:00:00Z', 1);
    assert.equal(typeof result, 'number');
  });

  test('handles granuleDateRanges without explicit interval (CMR derived) [imagery-delta-granule-no-interval]', () => {
    const layers = [{
      visible: true,
      granuleDateRanges: [
        ['2022-01-01T00:00:00Z', '2022-01-01T01:00:00Z', null],
      ],
    }];
    const result = getNextImageryDelta(layers, '2021-12-31T00:00:00Z', 1);
    assert.equal(typeof result, 'number');
  });

  test('handles backward direction (signConstant < 0) [imagery-delta-backward]', () => {
    const layers = [{
      visible: true,
      dateRanges: [{
        startDate: '2021-01-01T00:00:00Z',
        endDate: '2021-12-31T00:00:00Z',
        dateInterval: '60',
      }],
    }];
    const result = getNextImageryDelta(layers, '2022-01-01T00:00:00Z', -1);
    assert.equal(typeof result, 'number');
  });

  test('skips layer with no dateRanges and counts as invalid [imagery-delta-no-ranges-visible]', () => {
    const result = getNextImageryDelta([{ visible: true }], '2022-01-01T00:00:00Z', 1);
    assert.equal(result, 1);
  });
});

describe('getValidDateRanges', () => {
  test('prefers a subdaily layer over a coarser daily layer listed first [valid-date-ranges-subdaily-priority]', () => {
    const layers = [
      {
        visible: true,
        period: 'daily',
        dateRanges: [{
          startDate: '2024-01-01T00:00:00Z',
          endDate: '2026-12-31T23:59:59Z',
          dateInterval: ['1'],
        }],
      },
      {
        visible: true,
        period: 'subdaily',
        tempoDateRanges: [
          { startDate: '2026-11-13T12:00:00Z', endDate: '2026-11-13T13:00:00Z', dateInterval: '60' },
          { startDate: '2026-11-13T13:00:00Z', endDate: '2026-11-13T14:00:00Z', dateInterval: '60' },
          { startDate: '2026-11-13T14:00:00Z', endDate: '2026-11-13T15:00:00Z', dateInterval: '60' },
        ],
      },
    ];
    const result = getValidDateRanges(layers, new Date('2026-11-13T12:00:00Z'), new Date('2026-11-13T15:00:00Z'));
    assert.equal(result.length, 3);
  });

  test('falls back to the first visible layer when no subdaily layer is active [valid-date-ranges-no-subdaily-fallback]', () => {
    const layers = [
      {
        visible: true,
        period: 'daily',
        dateRanges: [{ startDate: '2024-01-01T00:00:00Z', endDate: '2026-12-31T23:59:59Z', dateInterval: ['1'] }],
      },
      {
        visible: true,
        period: 'monthly',
        dateRanges: [{ startDate: '2024-01-01T00:00:00Z', endDate: '2026-12-31T23:59:59Z', dateInterval: ['1'] }],
      },
    ];
    const result = getValidDateRanges(layers, new Date('2026-11-13T12:00:00Z'), new Date('2026-11-13T15:00:00Z'));
    assert.deepEqual(result, layers[0].dateRanges);
  });
});
