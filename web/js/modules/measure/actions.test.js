import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHANGE_UNITS,
  UPDATE_MEASUREMENTS,
  TOGGLE_MEASURE_ACTIVE,
} from './constants';

import {
  changeUnits,
  toggleMeasureActive,
  updateMeasurements,
} from './actions';

describe('Measure modules actions', () => {
  test('changeUnits returns action with type CHANGE_UNITS and value [measure-actions-change-units]', () => {
    assert.deepEqual(changeUnits('miles'), { type: CHANGE_UNITS, value: 'miles' });
  });

  test('toggleMeasureActive returns action with type TOGGLE_MEASURE_ACTIVE and value [measure-actions-toggle-measure-active]', () => {
    assert.deepEqual(toggleMeasureActive(true), { type: TOGGLE_MEASURE_ACTIVE, value: true });
  });

  test('updateMeasurements returns action with type UPDATE_MEASUREMENTS and value [measure-actions-update-measurements]', () => {
    const measurements = { EPSG4326: { distance: 100 } };
    assert.deepEqual(
      updateMeasurements(measurements),
      { type: UPDATE_MEASUREMENTS, value: measurements },
    );
  });
});
