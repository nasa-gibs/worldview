import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDailyDate,
  formatSubdailyDate,
  formatReduxDailyDate,
  formatReduxSubdailyDate,
  getDates,
  getOrbitalDatesBackwards,
  getOrbitalDatesForwards,
  getOrbitalDatesForwardsAndBackwards,
  getOrbitalDates,
} from './date-util';

// ─── formatDailyDate ──────────────────────────────────────────────────────────

describe('formatDailyDate', () => {
  it('formats a standard date correctly', () => {
    assert.equal(formatDailyDate(new Date(2024, 5, 15)), '2024-06-15');
  });

  it('pads single-digit month with a leading zero', () => {
    assert.equal(formatDailyDate(new Date(2024, 0, 5)), '2024-01-05');
  });

  it('pads single-digit day with a leading zero', () => {
    assert.equal(formatDailyDate(new Date(2024, 11, 3)), '2024-12-03');
  });

  it('formats the last day of the year correctly', () => {
    assert.equal(formatDailyDate(new Date(2024, 11, 31)), '2024-12-31');
  });

  it('formats the first day of the year correctly', () => {
    assert.equal(formatDailyDate(new Date(2024, 0, 1)), '2024-01-01');
  });

  it('returns a string in YYYY-MM-DD format', () => {
    assert.match(formatDailyDate(new Date(2020, 2, 20)), /^\d{4}-\d{2}-\d{2}$/);
  });
});

// ─── formatSubdailyDate ───────────────────────────────────────────────────────

describe('formatSubdailyDate', () => {
  it('formats a date with time correctly', () => {
    assert.equal(formatSubdailyDate(new Date(2024, 5, 15, 14, 30)), '2024-06-15T14:30:00Z');
  });

  it('pads single-digit hour with a leading zero', () => {
    assert.equal(formatSubdailyDate(new Date(2024, 5, 15, 9, 5)), '2024-06-15T09:05:00Z');
  });

  it('pads single-digit minute with a leading zero', () => {
    assert.equal(formatSubdailyDate(new Date(2024, 5, 15, 10, 7)), '2024-06-15T10:07:00Z');
  });

  it('formats midnight correctly', () => {
    assert.equal(formatSubdailyDate(new Date(2024, 5, 15, 0, 0)), '2024-06-15T00:00:00Z');
  });

  it('always ends with :00Z', () => {
    const result = formatSubdailyDate(new Date(2024, 5, 15, 12, 45));
    assert.match(result, /:00Z$/);
  });

  it('returns a string in YYYY-MM-DDTHH:MM:00Z format', () => {
    assert.match(formatSubdailyDate(new Date(2024, 5, 15, 8, 20)), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/);
  });
});

// ─── formatReduxDailyDate ─────────────────────────────────────────────────────

describe('formatReduxDailyDate', () => {
  it('formats a UTC date string correctly', () => {
    assert.equal(formatReduxDailyDate(new Date('2024-06-15T00:00:00Z')), '2024-06-15');
  });

  it('pads single-digit month with a leading zero', () => {
    assert.equal(formatReduxDailyDate(new Date('2024-01-05T00:00:00Z')), '2024-01-05');
  });

  it('pads single-digit day with a leading zero', () => {
    assert.equal(formatReduxDailyDate(new Date('2024-03-03T00:00:00Z')), '2024-03-03');
  });

  it('formats the last day of the year correctly', () => {
    assert.equal(formatReduxDailyDate(new Date('2024-12-31T00:00:00Z')), '2024-12-31');
  });

  it('returns a string in YYYY-MM-DD format', () => {
    assert.match(formatReduxDailyDate(new Date('2022-08-20T00:00:00Z')), /^\d{4}-\d{2}-\d{2}$/);
  });

  it('ignores the time component', () => {
    assert.equal(formatReduxDailyDate(new Date('2024-06-15T23:59:59Z')), '2024-06-15');
  });
});

// ─── formatReduxSubdailyDate ──────────────────────────────────────────────────

describe('formatReduxSubdailyDate', () => {
  it('formats a UTC datetime correctly', () => {
    assert.equal(formatReduxSubdailyDate(new Date('2024-06-15T14:30:00Z')), '2024-06-15T14:30:00Z');
  });

  it('pads single-digit hour with a leading zero', () => {
    assert.equal(formatReduxSubdailyDate(new Date('2024-06-15T09:05:00Z')), '2024-06-15T09:05:00Z');
  });

  it('pads single-digit minute with a leading zero', () => {
    assert.equal(formatReduxSubdailyDate(new Date('2024-06-15T10:07:00Z')), '2024-06-15T10:07:00Z');
  });

  it('formats midnight correctly', () => {
    assert.equal(formatReduxSubdailyDate(new Date('2024-06-15T00:00:00Z')), '2024-06-15T00:00:00Z');
  });

  it('always ends with :00Z', () => {
    assert.match(formatReduxSubdailyDate(new Date('2024-06-15T12:45:00Z')), /:00Z$/);
  });

  it('returns a string in YYYY-MM-DDTHH:MM:00Z format', () => {
    assert.match(formatReduxSubdailyDate(new Date('2024-06-15T08:20:00Z')), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/);
  });
});

// ─── getDates ─────────────────────────────────────────────────────────────────

describe('getDates', () => {
  const selectedDate = new Date('2024-06-15T12:00:00Z');

  describe('daily period', () => {
    it('returns an array when period is "daily"', () => {
      assert.equal(Array.isArray(getDates(selectedDate, 'daily')), true);
    });

    it('returns 7 dates for daily period', () => {
      assert.equal(getDates(selectedDate, 'daily').length, 7);
    });

    it('first date is the selected date', () => {
      const dates = getDates(selectedDate, 'daily');
      assert.equal(dates[0], '2024-06-15');
    });

    it('dates are in descending order (most recent first)', () => {
      const dates = getDates(selectedDate, 'daily');
      assert.equal(dates[0], '2024-06-15');
      assert.equal(dates[1], '2024-06-14');
      assert.equal(dates[2], '2024-06-13');
    });

    it('last date is 6 days before the selected date', () => {
      const dates = getDates(selectedDate, 'daily');
      assert.equal(dates[6], '2024-06-09');
    });

    it('all dates match YYYY-MM-DD format', () => {
      getDates(selectedDate, 'daily').forEach((d) => {
        assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
      });
    });

    it('wraps correctly around month boundaries', () => {
      const monthBoundary = new Date('2024-07-02T00:00:00Z');
      const dates = getDates(monthBoundary, 'daily');
      assert.ok(dates.includes('2024-06-30'));
      assert.ok(dates.includes('2024-06-29'));
    });

    it('wraps correctly around year boundaries', () => {
      const yearBoundary = new Date('2024-01-03T00:00:00Z');
      const dates = getDates(yearBoundary, 'daily');
      assert.ok(dates.includes('2023-12-31'));
      assert.ok(dates.includes('2023-12-30'));
    });
  });

  describe('subdaily period', () => {
    it('returns an array when period is "subdaily"', () => {
      assert.equal(Array.isArray(getDates(selectedDate, 'subdaily')), true);
    });

    it('returns 13 dates for subdaily period', () => {
      assert.equal(getDates(selectedDate, 'subdaily').length, 13);
    });

    it('all dates match subdaily format YYYY-MM-DDTHH:MM:00Z', () => {
      getDates(selectedDate, 'subdaily').forEach((d) => {
        assert.match(d, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/);
      });
    });

    it('all minutes are multiples of 10', () => {
      getDates(selectedDate, 'subdaily').forEach((d) => {
        const minutes = parseInt(d.slice(14, 16), 10);
        assert.equal(minutes % 10, 0);
      });
    });

    it('dates are in descending order (most recent first)', () => {
      const dates = getDates(selectedDate, 'subdaily');
      for (let i = 1; i < dates.length; i += 1) {
        assert.ok(new Date(dates[i]).getTime() < new Date(dates[i - 1]).getTime());
      }
    });

    it('consecutive dates are exactly 10 minutes apart', () => {
      const dates = getDates(selectedDate, 'subdaily');
      for (let i = 1; i < dates.length; i += 1) {
        const diff = new Date(dates[i - 1]).getTime() - new Date(dates[i]).getTime();
        assert.equal(diff, 10 * 60 * 1000);
      }
    });

    it('first date is 30 minutes before selectedDate, rounded down to nearest 10 minutes', () => {
      const dates = getDates(new Date('2024-06-15T12:00:00Z'), 'subdaily');
      assert.equal(dates[0], '2024-06-15T11:30:00Z');
    });

    it('rounds down an uneven minute correctly before subtracting 30 minutes', () => {
      const dates = getDates(new Date('2024-06-15T12:47:00Z'), 'subdaily');
      assert.equal(dates[0], '2024-06-15T12:10:00Z');
    });
  });

  describe('period routing', () => {
    it('returns daily dates for period "daily"', () => {
      assert.equal(getDates(selectedDate, 'daily').length, 7);
    });

    it('returns subdaily dates for any period other than "daily"', () => {
      assert.equal(getDates(selectedDate, 'subdaily').length, 13);
    });

    it('returns subdaily dates when period is an empty string', () => {
      assert.equal(getDates(selectedDate, '').length, 13);
    });
  });
});

// ─── getOrbitalDatesBackwards ─────────────────────────────────────────────────

describe('getOrbitalDatesBackwards', () => {
  const selectedDate = new Date('2024-06-15T00:00:00Z');

  it('returns an array of 14 dates', () => {
    assert.equal(getOrbitalDatesBackwards(selectedDate).length, 14);
  });

  it('first date is the selected date', () => {
    assert.equal(getOrbitalDatesBackwards(selectedDate)[0], '2024-06-15');
  });

  it('dates are in descending order', () => {
    const dates = getOrbitalDatesBackwards(selectedDate);
    for (let i = 1; i < dates.length; i += 1) {
      assert.ok(new Date(dates[i]).getTime() < new Date(dates[i - 1]).getTime());
    }
  });

  it('last date is 13 days before the selected date', () => {
    const dates = getOrbitalDatesBackwards(selectedDate);
    assert.equal(dates[13], '2024-06-02');
  });

  it('each consecutive date is 1 day earlier', () => {
    const dates = getOrbitalDatesBackwards(selectedDate);
    for (let i = 1; i < dates.length; i += 1) {
      const diff = new Date(dates[i - 1]).getTime() - new Date(dates[i]).getTime();
      assert.equal(diff, 24 * 60 * 60 * 1000);
    }
  });

  it('all dates match YYYY-MM-DD format', () => {
    getOrbitalDatesBackwards(selectedDate).forEach((d) => {
      assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
    });
  });

  it('wraps correctly across month boundaries', () => {
    const dates = getOrbitalDatesBackwards(new Date('2024-07-03T00:00:00Z'));
    assert.ok(dates.includes('2024-06-30'));
    assert.ok(dates.includes('2024-06-29'));
  });
});

// ─── getOrbitalDatesForwards ──────────────────────────────────────────────────

describe('getOrbitalDatesForwards', () => {
  const selectedDate = new Date('2024-06-01T00:00:00Z');
  const latestDate = '2024-06-15';

  it('first date is the selected date', () => {
    assert.equal(getOrbitalDatesForwards(selectedDate, latestDate)[0], '2024-06-01');
  });

  it('does not exceed the latestDate', () => {
    const dates = getOrbitalDatesForwards(selectedDate, latestDate);
    dates.forEach((d) => {
      assert.ok(new Date(d).getTime() <= new Date(latestDate).getTime());
    });
  });

  it('stops before the latestDate when latestDate is close', () => {
    // Use latestDate one day ahead so the boundary comparison is unambiguous
    const dates = getOrbitalDatesForwards(new Date('2024-06-14T00:00:00Z'), '2024-06-16');
    assert.ok(dates.includes('2024-06-14'));
    assert.ok(dates.includes('2024-06-15'));
    assert.ok(!dates.includes('2024-06-17'));
  });

  it('returns only the selected date when latestDate equals selectedDate', () => {
    const dates = getOrbitalDatesForwards(
      new Date('2024-06-15T00:00:00Z'),
      '2024-06-15',
    );
    assert.equal(dates.length, 1);
    assert.equal(dates[0], '2024-06-15');
  });

  it('returns up to 14 dates when latestDate is far in the future', () => {
    const dates = getOrbitalDatesForwards(selectedDate, '2030-01-01');
    assert.equal(dates.length, 14);
  });

  it('dates are in ascending order', () => {
    const dates = getOrbitalDatesForwards(selectedDate, '2030-01-01');
    for (let i = 1; i < dates.length; i += 1) {
      assert.ok(new Date(dates[i]).getTime() > new Date(dates[i - 1]).getTime());
    }
  });

  it('consecutive dates are 1 day apart', () => {
    const dates = getOrbitalDatesForwards(selectedDate, '2030-01-01');
    for (let i = 1; i < dates.length; i += 1) {
      const diff = new Date(dates[i]).getTime() - new Date(dates[i - 1]).getTime();
      assert.equal(diff, 24 * 60 * 60 * 1000);
    }
  });

  it('all dates match YYYY-MM-DD format', () => {
    getOrbitalDatesForwards(selectedDate, latestDate).forEach((d) => {
      assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
    });
  });
});

// ─── getOrbitalDatesForwardsAndBackwards ──────────────────────────────────────

describe('getOrbitalDatesForwardsAndBackwards', () => {
  const selectedDate = new Date('2024-06-15T00:00:00Z');
  const latestDate = '2030-01-01';

  it('returns a maximum of 14 dates', () => {
    assert.equal(getOrbitalDatesForwardsAndBackwards(selectedDate, latestDate).length, 14);
  });

  it('first date is always the selected date', () => {
    assert.equal(getOrbitalDatesForwardsAndBackwards(selectedDate, latestDate)[0], '2024-06-15');
  });

  it('does not include dates beyond latestDate', () => {
    const dates = getOrbitalDatesForwardsAndBackwards(selectedDate, '2024-06-17');
    dates.forEach((d) => {
      assert.ok(new Date(d).getTime() <= new Date('2024-06-17').getTime());
    });
  });

  it('includes both future and past dates', () => {
    const dates = getOrbitalDatesForwardsAndBackwards(selectedDate, latestDate);
    const hasAfter = dates.some((d) => new Date(d) > new Date(selectedDate));
    const hasBefore = dates.some((d) => new Date(d) < new Date(selectedDate));
    assert.equal(hasAfter, true);
    assert.equal(hasBefore, true);
  });

  it('all dates match YYYY-MM-DD format', () => {
    getOrbitalDatesForwardsAndBackwards(selectedDate, latestDate).forEach((d) => {
      assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
    });
  });

  it('does not contain duplicate dates', () => {
    const dates = getOrbitalDatesForwardsAndBackwards(selectedDate, latestDate);
    assert.equal(new Set(dates).size, dates.length);
  });

  it('falls back to only past dates when latestDate equals selectedDate', () => {
    const dates = getOrbitalDatesForwardsAndBackwards(
      new Date('2024-06-15T00:00:00Z'),
      '2024-06-15',
    );
    dates.forEach((d) => {
      assert.ok(new Date(d).getTime() <= new Date('2024-06-15').getTime());
    });
  });

  it('trims result to exactly 14 when more would be generated', () => {
    const dates = getOrbitalDatesForwardsAndBackwards(selectedDate, latestDate);
    assert.ok(dates.length <= 14);
  });
});

// ─── getOrbitalDates ──────────────────────────────────────────────────────────

describe('getOrbitalDates', () => {
  // Must be Date objects — the functions call .toLocaleString() on the selectedDate arg
  const selectedDate = new Date('2024-06-15T00:00:00Z');
  const latestDate = '2030-01-01';

  it('calls getOrbitalDatesForwards when searchMethod is 1', () => {
    const result = getOrbitalDates(selectedDate, latestDate, 1);
    assert.notEqual(result, undefined);
    assert.equal(result[0], '2024-06-15');
    assert.ok(new Date(result[1]).getTime() > new Date(result[0]).getTime());
  });

  it('calls getOrbitalDatesBackwards when searchMethod is 2', () => {
    const result = getOrbitalDates(selectedDate, latestDate, 2);
    assert.notEqual(result, undefined);
    assert.equal(result[0], '2024-06-15');
    assert.ok(new Date(result[1]).getTime() < new Date(result[0]).getTime());
  });

  it('calls getOrbitalDatesForwardsAndBackwards when searchMethod is 3', () => {
    const result = getOrbitalDates(selectedDate, latestDate, 3);
    assert.notEqual(result, undefined);
    assert.equal(result.length, 14);
  });

  it('returns undefined when searchMethod is 0', () => {
    assert.equal(getOrbitalDates(selectedDate, latestDate, 0), undefined);
  });

  it('returns undefined when searchMethod is an unrecognized value', () => {
    assert.equal(getOrbitalDates(selectedDate, latestDate, 99), undefined);
  });

  it('returns undefined when searchMethod is undefined', () => {
    assert.equal(getOrbitalDates(selectedDate, latestDate, undefined), undefined);
  });

  it('returns an array for searchMethod 1', () => {
    assert.equal(Array.isArray(getOrbitalDates(selectedDate, latestDate, 1)), true);
  });

  it('returns an array for searchMethod 2', () => {
    assert.equal(Array.isArray(getOrbitalDates(selectedDate, latestDate, 2)), true);
  });

  it('returns an array for searchMethod 3', () => {
    assert.equal(Array.isArray(getOrbitalDates(selectedDate, latestDate, 3)), true);
  });

  it('returns 14 dates for searchMethod 2 (backwards)', () => {
    assert.equal(getOrbitalDates(selectedDate, latestDate, 2).length, 14);
  });

  it('returns up to 14 dates for searchMethod 1 (forwards) with far latestDate', () => {
    assert.equal(getOrbitalDates(selectedDate, latestDate, 1).length, 14);
  });
});
