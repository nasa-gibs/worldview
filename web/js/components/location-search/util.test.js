import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';

mock.module('../../util/util', {
  cache: true,
  exports: {
    getCoordinateFormat: mock.fn(() => 'latlon-dd'),
    formatCoordinate: mock.fn((coord) => `${coord[1]}, ${coord[0]}`),
  },
});

const { isValidCoordinates, getNormalizedCoordinate, getFormattedCoordinates } = require('./util');
const util = require('../../util/util');

describe('isValidCoordinates', () => {
  test('returns a truthy CoordinateParser object for valid decimal degree coordinates', () => {
    const result = isValidCoordinates('34.05, -118.24');
    assert.ok(result);
  });

  test('returns a truthy object for DMS coordinates', () => {
    const result = isValidCoordinates('34°3\'0"N 118°14\'24"W');
    assert.ok(result);
  });

  test('returns false for empty string', () => {
    assert.equal(isValidCoordinates(''), false);
  });

  test('returns false for plain text', () => {
    assert.equal(isValidCoordinates('New York'), false);
  });

  test('returns false for a single number', () => {
    assert.equal(isValidCoordinates('45'), false);
  });

  test('returns false for unparseable partial input', () => {
    assert.equal(isValidCoordinates('34.'), false);
  });
});

describe('getNormalizedCoordinate', () => {
  test('returns unchanged coordinates when longitude is within [-180, 180]', () => {
    assert.deepEqual(getNormalizedCoordinate([-118.24, 34.05]), [-118.24, 34.05]);
  });

  test('returns unchanged coordinates for longitude exactly at 180', () => {
    assert.deepEqual(getNormalizedCoordinate([180, 0]), [180, 0]);
  });

  test('normalizes longitude greater than 180', () => {
    const [lon] = getNormalizedCoordinate([200, 10]);
    assert.ok(Math.abs(lon - (-160)) < 0.005);
  });

  test('normalizes negative longitude less than -180', () => {
    const [lon] = getNormalizedCoordinate([-200, 10]);
    assert.ok(Math.abs(lon - (160)) < 0.005);
  });

  test('normalizes longitude of 360 to 0', () => {
    const [lon] = getNormalizedCoordinate([360, 0]);
    assert.ok(Math.abs(lon - (0)) < 0.005);
  });

  test('preserves latitude unchanged', () => {
    const [, lat] = getNormalizedCoordinate([200, 45]);
    assert.equal(lat, 45);
  });
});

describe('getFormattedCoordinates', () => {
  beforeEach(() => {
    clearAllMocks();
    util.getCoordinateFormat.mock.mockImplementation(() => 'latlon-dd');
    util.formatCoordinate.mock.mockImplementation((coord) => `${coord[1]}, ${coord[0]}`);
  });

  test('calls util.formatCoordinate with normalized, fixed coordinates', () => {
    getFormattedCoordinates([34.05678, -118.24567]);
    assertCalledWith(util.formatCoordinate, [-118.2457, 34.0568], 'latlon-dd');
  });

  test('returns formatted string from util.formatCoordinate', () => {
    util.formatCoordinate.mock.mockImplementation(() => '34.0568, -118.2457');
    const result = getFormattedCoordinates([34.05678, -118.24567]);
    assert.equal(result, '34.0568, -118.2457');
  });

  test('normalizes longitude before formatting', () => {
    // input: [latitude=10, longitude=200] — lon 200 should normalize to -160
    getFormattedCoordinates([10, 200]);
    assert.ok(Math.abs(util.formatCoordinate.mock.calls[0].arguments[0][0] - (-160)) < 0.005);
  });

  test('truncates coordinates to 4 decimal places', () => {
    // input: [latitude, longitude]
    getFormattedCoordinates([34.123456789, -118.987654321]);
    assert.equal(util.formatCoordinate.mock.calls[0].arguments[0][0], -118.9877);
    assert.equal(util.formatCoordinate.mock.calls[0].arguments[0][1], 34.1235);
  });
});
