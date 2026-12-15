import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { getCompareDates } from './selectors';

const selectedDate = new Date(Date.UTC(2022, 0, 15));
const selectedBDate = new Date(Date.UTC(2021, 5, 20));

const baseState = {
  date: {
    selected: selectedDate,
    selectedB: selectedBDate,
  },
};

describe('getCompareDates', () => {
  test('returns an object with dateA and dateB keys [compare-selector-keys]', () => {
    const result = getCompareDates(baseState);
    assert.ok('dateA' in result);
    assert.ok('dateB' in result);
  });

  test('returns string values for dateA and dateB [compare-selector-string-values]', () => {
    const result = getCompareDates(baseState);
    assert.equal(typeof result.dateA, 'string');
    assert.equal(typeof result.dateB, 'string');
  });

  test('dateA reflects the selected date [compare-selector-date-a]', () => {
    const result = getCompareDates(baseState);
    assert.equal(result.dateA, '2022 JAN 15');
  });

  test('dateB reflects the selectedB date [compare-selector-date-b]', () => {
    const result = getCompareDates(baseState);
    assert.equal(result.dateB, '2021 JUN 20');
  });

  test('returns updated dateA when selected changes [compare-selector-date-a-updated]', () => {
    const newState = {
      date: {
        selected: new Date(Date.UTC(2020, 2, 10)),
        selectedB: selectedBDate,
      },
    };
    const result = getCompareDates(newState);
    assert.equal(result.dateA, '2020 MAR 10');
  });

  test('returns updated dateB when selectedB changes [compare-selector-date-b-updated]', () => {
    const newState = {
      date: {
        selected: selectedDate,
        selectedB: new Date(Date.UTC(2019, 11, 25)),
      },
    };
    const result = getCompareDates(newState);
    assert.equal(result.dateB, '2019 DEC 25');
  });

  test('memoizes result when state has not changed [compare-selector-memoized]', () => {
    const result1 = getCompareDates(baseState);
    const result2 = getCompareDates(baseState);
    assert.equal(result1, result2);
  });

  test('returns new result when state changes [compare-selector-not-memoized-on-change]', () => {
    const result1 = getCompareDates(baseState);
    const changedState = {
      date: {
        selected: new Date(Date.UTC(2023, 6, 4)),
        selectedB: selectedBDate,
      },
    };
    const result2 = getCompareDates(changedState);
    assert.notEqual(result1, result2);
    assert.equal(result2.dateA, '2023 JUL 04');
  });

  test('handles same date for both selected and selectedB [compare-selector-same-dates]', () => {
    const sameDate = new Date(Date.UTC(2022, 3, 1));
    const sameState = {
      date: {
        selected: sameDate,
        selectedB: sameDate,
      },
    };
    const result = getCompareDates(sameState);
    assert.equal(result.dateA, result.dateB);
  });

  test('result contains only dateA and dateB keys [compare-selector-shape]', () => {
    const result = getCompareDates(baseState);
    assert.deepEqual(Object.keys(result), ['dateA', 'dateB']);
  });
});
