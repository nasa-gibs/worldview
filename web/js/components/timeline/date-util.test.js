import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, mockImplementationOnce } from '#test/mock';

mock.module('../../modules/date/util', {
  cache: true,
  exports: {
    formatDisplayDate: mock.fn((date, isSubdaily) => `MOCK_${isSubdaily ? 'subdaily' : 'default'}`),
  },
});

const {
  getIsBetween,
  getDaysInYear,
  getISODateFormatted,
  getDisplayDate,
  removeBackMultipleInPlace,
  removeFrontMultipleInPlace,
} = require('./date-util');
const { formatDisplayDate } = require('../../modules/date/util');

beforeEach(() => {
  clearAllMocks();
});

describe('getIsBetween', () => {
  const front = '2020-01-01T00:00:00Z';
  const back = '2020-12-31T00:00:00Z';

  it('returns true when date is strictly between front and back', () => {
    assert.equal(getIsBetween('2020-06-01T00:00:00Z', front, back), true);
  });

  it('returns true when date equals frontDate (inclusive lower bound)', () => {
    assert.equal(getIsBetween(front, front, back), true);
  });

  it('returns true when date equals backDate (inclusive upper bound)', () => {
    assert.equal(getIsBetween(back, front, back), true);
  });

  it('returns false when date is before frontDate', () => {
    assert.equal(getIsBetween('2019-12-31T00:00:00Z', front, back), false);
  });

  it('returns false when date is after backDate', () => {
    assert.equal(getIsBetween('2021-01-01T00:00:00Z', front, back), false);
  });
});

describe('getDaysInYear', () => {
  it('returns 1 for January 1', () => {
    assert.equal(getDaysInYear('2020-01-01T00:00:00Z'), 1);
  });

  it('returns 2 for January 2', () => {
    assert.equal(getDaysInYear('2020-01-02T00:00:00Z'), 2);
  });

  it('returns 366 for December 31 in a leap year (2020)', () => {
    assert.equal(getDaysInYear('2020-12-31T00:00:00Z'), 366);
  });

  it('returns 365 for December 31 in a non-leap year (2021)', () => {
    assert.equal(getDaysInYear('2021-12-31T00:00:00Z'), 365);
  });

  it('returns 32 for February 1', () => {
    assert.equal(getDaysInYear('2020-02-01T00:00:00Z'), 32);
  });
});

describe('getISODateFormatted', () => {
  it('strips milliseconds and appends Z', () => {
    assert.equal(getISODateFormatted('2020-06-15T12:30:45.123Z'), '2020-06-15T12:30:45Z');
  });

  it('handles midnight UTC correctly', () => {
    assert.equal(getISODateFormatted('2020-01-01T00:00:00.000Z'), '2020-01-01T00:00:00Z');
  });

  it('handles end-of-day time correctly', () => {
    assert.equal(getISODateFormatted('2020-12-31T23:59:59.999Z'), '2020-12-31T23:59:59Z');
  });
});

describe('getDisplayDate', () => {
  it('calls formatDisplayDate with a Date object and isSubdaily=false', () => {
    const result = getDisplayDate('2020-06-01T00:00:00Z', false);
    assertCalledWith(formatDisplayDate, match.any(Date), false);
    assert.equal(result, 'MOCK_default');
  });

  it('calls formatDisplayDate with isSubdaily=true', () => {
    const result = getDisplayDate('2020-06-01T12:00:00Z', true);
    assertCalledWith(formatDisplayDate, match.any(Date), true);
    assert.equal(result, 'MOCK_subdaily');
  });

  it('returns whatever formatDisplayDate returns', () => {
    mockImplementationOnce(formatDisplayDate, () => 'custom-display');
    const result = getDisplayDate('2020-01-01T00:00:00Z', false);
    assert.equal(result, 'custom-display');
  });
});

describe('removeBackMultipleInPlace', () => {
  it('pops num elements from the end of the array', () => {
    const arr = [1, 2, 3, 4, 5];
    removeBackMultipleInPlace(arr, 3);
    assert.deepEqual(arr, [1, 2]);
  });

  it('does nothing when num=0', () => {
    const arr = [1, 2, 3];
    removeBackMultipleInPlace(arr, 0);
    assert.deepEqual(arr, [1, 2, 3]);
  });

  it('removes a single element when num=1', () => {
    const arr = ['a', 'b', 'c'];
    removeBackMultipleInPlace(arr, 1);
    assert.deepEqual(arr, ['a', 'b']);
  });

  it('mutates the original array reference', () => {
    const arr = [10, 20, 30];
    const ref = arr;
    removeBackMultipleInPlace(arr, 2);
    assert.equal(ref, arr);
    assert.deepEqual(ref, [10]);
  });
});

describe('removeFrontMultipleInPlace', () => {
  it('shifts num elements from the front of the array', () => {
    const arr = [1, 2, 3, 4, 5];
    removeFrontMultipleInPlace(arr, 2);
    assert.deepEqual(arr, [3, 4, 5]);
  });

  it('does nothing when num=0', () => {
    const arr = [1, 2, 3];
    removeFrontMultipleInPlace(arr, 0);
    assert.deepEqual(arr, [1, 2, 3]);
  });

  it('removes a single element when num=1', () => {
    const arr = ['a', 'b', 'c'];
    removeFrontMultipleInPlace(arr, 1);
    assert.deepEqual(arr, ['b', 'c']);
  });

  it('mutates the original array reference', () => {
    const arr = [10, 20, 30];
    const ref = arr;
    removeFrontMultipleInPlace(arr, 2);
    assert.equal(ref, arr);
    assert.deepEqual(ref, [30]);
  });
});
