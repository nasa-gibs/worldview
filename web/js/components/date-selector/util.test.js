import { describe, test, mock } from 'node:test';
import assert from 'node:assert/strict';

// Mock the util.stringInArray used by monthValidation
mock.module('../../util/util', {
  cache: true,
  exports: {
    stringInArray: mock.fn(),
  },
});

const {
  yearValidation,
  monthValidation,
  dayValidation,
  hourValidation,
  minuteValidation,
} = require('./util');
const util = require('../../util/util');

describe('date-selector util validations', () => {
  const baseDate = '2020-02-15T00:00:00Z'; // Feb 15, 2020 (leap year)

  test('yearValidation: valid year calls validate with new date', () => {
    const validate = mock.fn(d => d);
    const result = yearValidation(2025, baseDate, validate);
    assert.equal(result instanceof Date, true);
    assert.equal(result.getUTCFullYear(), 2025);
    assert.equal(validate.mock.callCount(), 1);
  });

  test('yearValidation: invalid year returns null and does not call validate', () => {
    const validate = mock.fn();
    assert.equal(yearValidation(999, baseDate, validate), null);
    assert.equal(validate.mock.callCount(), 0);
  });

  test('monthValidation: numeric month valid calls validate', () => {
    const validate = mock.fn(d => d);
    const res = monthValidation(3, baseDate, validate); // March
    assert.equal(res.getUTCMonth(), 2);
    assert.equal(validate.mock.callCount(), 1);
  });

  test('monthValidation: string month found and day preserved', () => {
    // Simulate util.stringInArray finding index for "March" -> 2
    util.stringInArray.mock.mockImplementation(() => 2);
    const validate = mock.fn(d => d);
    const res = monthValidation('March', baseDate, validate);
    assert.equal(res.getUTCMonth(), 2);
    assert.equal(res.getUTCDate(), 15);
    assert.equal(validate.mock.callCount(), 1);
  });

  test('monthValidation: string month where day overflows returns false', () => {
    // Start from Jan 31 -> moving to Feb should overflow
    const jan31 = '2021-01-31T00:00:00Z';
    // Simulate util returning index 1 (February)
    util.stringInArray.mock.mockImplementation(() => 1);
    const validate = mock.fn();
    const res = monthValidation('February', jan31, validate);
    assert.equal(res, false);
    assert.equal(validate.mock.callCount(), 0);
  });

  test('monthValidation: string month not found returns null', () => {
    util.stringInArray.mock.mockImplementation(() => false);
    const validate = mock.fn();
    assert.equal(monthValidation('NotAMonth', baseDate, validate), null);
    assert.equal(validate.mock.callCount(), 0);
  });

  test('dayValidation: valid day within month calls validate', () => {
    const validate = mock.fn(d => d);
    const res = dayValidation(29, baseDate, validate); // Feb 2020 has 29 days
    assert.equal(res.getUTCDate(), 29);
    assert.equal(validate.mock.callCount(), 1);
  });

  test('dayValidation: day exceeds actual month returns false', () => {
    const validate = mock.fn();
    // Feb 2021 has 28 days
    const feb2021 = '2021-02-05T00:00:00Z';
    assert.equal(dayValidation(29, feb2021, validate), false);
    assert.equal(validate.mock.callCount(), 0);
  });

  test('dayValidation: invalid day returns null', () => {
    const validate = mock.fn();
    assert.equal(dayValidation(0, baseDate, validate), null);
    assert.equal(dayValidation(32, baseDate, validate), null);
    assert.equal(validate.mock.callCount(), 0);
  });

  test('hourValidation: valid hour calls validate', () => {
    const validate = mock.fn(d => d);
    const res = hourValidation(13, baseDate, validate);
    assert.equal(res.getUTCHours(), 13);
    assert.equal(validate.mock.callCount(), 1);
  });

  test('hourValidation: invalid hour returns null', () => {
    const validate = mock.fn();
    assert.equal(hourValidation(24, baseDate, validate), null);
    assert.equal(validate.mock.callCount(), 0);
  });

  test('minuteValidation: valid minute calls validate', () => {
    const validate = mock.fn(d => d);
    const res = minuteValidation(45, baseDate, validate);
    assert.equal(res.getUTCMinutes(), 45);
    assert.equal(validate.mock.callCount(), 1);
  });

  test('minuteValidation: invalid minute returns null', () => {
    const validate = mock.fn();
    assert.equal(minuteValidation(60, baseDate, validate), null);
    assert.equal(validate.mock.callCount(), 0);
  });
});
