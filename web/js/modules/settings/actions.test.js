import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';

mock.module('../../util/local-storage', {
  cache: true,
  exports: {
    keys: {
      GLOBAL_TEMPERATURE_UNIT: 'GLOBAL_TEMPERATURE_UNIT',
      ALWAYS_SHOW_DATELINES: 'ALWAYS_SHOW_DATELINES',
      COORDINATE_FORMAT: 'COORDINATE_FORMAT',
    },
    setItem: mock.fn(),
    removeItem: mock.fn(),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    events: {
      trigger: mock.fn(),
    },
  },
});
mock.module('../../util/constants', {
  cache: true,
  exports: {
    LOCATION_SEARCH_COORDINATE_FORMAT: 'LOCATION_SEARCH_COORDINATE_FORMAT',
  },
});

const {
  changeTemperatureUnit,
  changeDatelineVisibility,
  changeCoordinateFormat,
} = require('./actions');
const {
  CHANGE_TEMPERATURE_UNIT,
  CHANGE_DATELINE_VISIBILITY,
  CHANGE_COORDINATE_FORMAT,
} = require('./constants');
const safeLocalStorage = require('../../util/local-storage');
const util = require('../../util/util');
const { LOCATION_SEARCH_COORDINATE_FORMAT } = require('../../util/constants');

const { events } = util;

const { GLOBAL_TEMPERATURE_UNIT, ALWAYS_SHOW_DATELINES, COORDINATE_FORMAT } = safeLocalStorage.keys;

beforeEach(() => {
  clearAllMocks();
});

describe('changeTemperatureUnit', () => {
  test('returns correct action type and value when value is provided', () => {
    const result = changeTemperatureUnit('celsius');
    assert.deepEqual(result, { type: CHANGE_TEMPERATURE_UNIT, value: 'celsius' });
  });

  test('calls setItem when value is truthy', () => {
    changeTemperatureUnit('fahrenheit');
    assertCalledWith(safeLocalStorage.setItem, GLOBAL_TEMPERATURE_UNIT, 'fahrenheit');
    assert.equal(safeLocalStorage.removeItem.mock.callCount(), 0);
  });

  test('calls removeItem when value is falsy (undefined)', () => {
    changeTemperatureUnit(undefined);
    assertCalledWith(safeLocalStorage.removeItem, GLOBAL_TEMPERATURE_UNIT);
    assert.equal(safeLocalStorage.setItem.mock.callCount(), 0);
  });

  test('calls removeItem when value is null', () => {
    changeTemperatureUnit(null);
    assertCalledWith(safeLocalStorage.removeItem, GLOBAL_TEMPERATURE_UNIT);
    assert.equal(safeLocalStorage.setItem.mock.callCount(), 0);
  });

  test('calls removeItem when value is empty string', () => {
    changeTemperatureUnit('');
    assertCalledWith(safeLocalStorage.removeItem, GLOBAL_TEMPERATURE_UNIT);
    assert.equal(safeLocalStorage.setItem.mock.callCount(), 0);
  });

  test('returns value as undefined when no value is provided', () => {
    const result = changeTemperatureUnit(undefined);
    assert.deepEqual(result, { type: CHANGE_TEMPERATURE_UNIT, value: undefined });
  });
});

describe('changeDatelineVisibility', () => {
  test('returns correct action type and value when value is provided', () => {
    const result = changeDatelineVisibility(true);
    assert.deepEqual(result, { type: CHANGE_DATELINE_VISIBILITY, value: true });
  });

  test('calls setItem when value is truthy', () => {
    changeDatelineVisibility(true);
    assertCalledWith(safeLocalStorage.setItem, ALWAYS_SHOW_DATELINES, true);
    assert.equal(safeLocalStorage.removeItem.mock.callCount(), 0);
  });

  test('calls removeItem when value is falsy (false)', () => {
    changeDatelineVisibility(false);
    assertCalledWith(safeLocalStorage.removeItem, ALWAYS_SHOW_DATELINES);
    assert.equal(safeLocalStorage.setItem.mock.callCount(), 0);
  });

  test('calls removeItem when value is null', () => {
    changeDatelineVisibility(null);
    assertCalledWith(safeLocalStorage.removeItem, ALWAYS_SHOW_DATELINES);
    assert.equal(safeLocalStorage.setItem.mock.callCount(), 0);
  });

  test('calls removeItem when value is undefined', () => {
    changeDatelineVisibility(undefined);
    assertCalledWith(safeLocalStorage.removeItem, ALWAYS_SHOW_DATELINES);
    assert.equal(safeLocalStorage.setItem.mock.callCount(), 0);
  });

  test('returns falsy value in action when value is falsy', () => {
    const result = changeDatelineVisibility(false);
    assert.deepEqual(result, { type: CHANGE_DATELINE_VISIBILITY, value: false });
  });
});

describe('changeCoordinateFormat', () => {
  test('returns correct action type and value', () => {
    const result = changeCoordinateFormat('DD');
    assert.deepEqual(result, { type: CHANGE_COORDINATE_FORMAT, value: 'DD' });
  });

  test('calls setItem with correct key and value', () => {
    changeCoordinateFormat('DMS');
    assertCalledWith(safeLocalStorage.setItem, COORDINATE_FORMAT, 'DMS');
  });

  test('triggers LOCATION_SEARCH_COORDINATE_FORMAT event', () => {
    changeCoordinateFormat('DDM');
    assertCalledWith(events.trigger, LOCATION_SEARCH_COORDINATE_FORMAT);
  });

  test('calls setItem before triggering event', () => {
    const callOrder = [];
    safeLocalStorage.setItem.mock.mockImplementation(() => callOrder.push('setItem'));
    events.trigger.mock.mockImplementation(() => callOrder.push('trigger'));

    changeCoordinateFormat('DD');
    assert.deepEqual(callOrder, ['setItem', 'trigger']);
  });

  test('returns correct value for different format strings', () => {
    const result = changeCoordinateFormat('DDM');
    assert.deepEqual(result, { type: CHANGE_COORDINATE_FORMAT, value: 'DDM' });
  });
});
