import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { clearAllMocks } from '#test/mock';

mock.module('../layers/util', {
  cache: true,
  exports: {
    hasVectorLayers: mock.fn(),
  },
});

const { alertReducer, defaultAlertState } = require('./reducer');
const {
  DISABLE_VECTOR_ZOOM_ALERT,
  ACTIVATE_VECTOR_ZOOM_ALERT,
  DISABLE_VECTOR_EXCEEDED_ALERT,
  ACTIVATE_VECTOR_EXCEEDED_ALERT,
  ACTIVATE_DDV_ZOOM_ALERT,
  ACTIVATE_DDV_LOCATION_ALERT,
  DEACTIVATE_DDV_ZOOM_ALERT,
  DEACTIVATE_DDV_LOCATION_ALERT,
} = require('./constants');
const { REMOVE_LAYER, REMOVE_GROUP } = require('../layers/constants');
const { UPDATE_MAP_EXTENT } = require('../map/constants');
const { hasVectorLayers } = require('../layers/util');

describe('alertReducer', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  test('Should return the initial state [alert-initial-state]', () => {
    assert.deepEqual(alertReducer(undefined, {}), defaultAlertState);
  });

  test('DISABLE_VECTOR_ZOOM_ALERT should disable vector zoom alert state [alert-disable-vector-zoom]', () => {
    assert.deepEqual(alertReducer(
      { ...defaultAlertState, isVectorZoomAlertPresent: true },
      { type: DISABLE_VECTOR_ZOOM_ALERT },
    ), defaultAlertState);
  });

  test('ACTIVATE_VECTOR_ZOOM_ALERT should enable vector zoom alert state [alert-activate-vector-zoom]', () => {
    const vectorZoomEnabledState = { ...defaultAlertState, isVectorZoomAlertPresent: true };
    assert.deepEqual(alertReducer(
      undefined,
      { type: ACTIVATE_VECTOR_ZOOM_ALERT },
    ), vectorZoomEnabledState);
  });

  test('DISABLE_VECTOR_EXCEEDED_ALERT should disable vector exceeded results alert state [alert-disable-vector-exceed]', () => {
    assert.deepEqual(alertReducer(
      { ...defaultAlertState, isVectorExceededAlertPresent: true },
      { type: DISABLE_VECTOR_EXCEEDED_ALERT },
    ), defaultAlertState);
  });

  test('ACTIVATE_VECTOR_EXCEEDED_ALERT should enable vector exceeded results alert state [alert-activate-vector-exceed]', () => {
    const vectorExceededEnabledState = { ...defaultAlertState, isVectorExceededAlertPresent: true };
    assert.deepEqual(alertReducer(
      undefined,
      { type: ACTIVATE_VECTOR_EXCEEDED_ALERT },
    ), vectorExceededEnabledState);
  });

  test('ACTIVATE_VECTOR_EXCEEDED_ALERT should also disable vector zoom alert [alert-activate-vector-exceed-clears-zoom]', () => {
    const result = alertReducer(
      { ...defaultAlertState, isVectorZoomAlertPresent: true },
      { type: ACTIVATE_VECTOR_EXCEEDED_ALERT },
    );
    assert.equal(result.isVectorExceededAlertPresent, true);
    assert.equal(result.isVectorZoomAlertPresent, false);
  });

  test('UPDATE_MAP_EXTENT should disable vector exceeded alert [alert-update-map-extent]', () => {
    assert.deepEqual(alertReducer(
      { ...defaultAlertState, isVectorExceededAlertPresent: true },
      { type: UPDATE_MAP_EXTENT },
    ), defaultAlertState);
  });

  test('REMOVE_LAYER should return state unchanged when no vector alerts are present [alert-remove-layer-no-alerts]', () => {
    const state = { ...defaultAlertState };
    const result = alertReducer(state, { type: REMOVE_LAYER, layers: [] });
    assert.equal(result, state);
  });

  test('REMOVE_LAYER should clear vector alerts when no vector layers remain [alert-remove-layer-clears-alerts]', () => {
    hasVectorLayers.mock.mockImplementation(() => false);
    const state = { ...defaultAlertState, isVectorZoomAlertPresent: true };
    const result = alertReducer(state, { type: REMOVE_LAYER, layers: [] });
    assert.equal(result.isVectorZoomAlertPresent, false);
    assert.equal(result.isVectorExceededAlertPresent, false);
  });

  test('REMOVE_LAYER should keep alerts when vector layers still exist [alert-remove-layer-keeps-alerts]', () => {
    hasVectorLayers.mock.mockImplementation(() => true);
    const state = { ...defaultAlertState, isVectorZoomAlertPresent: true };
    const result = alertReducer(state, { type: REMOVE_LAYER, layers: [{}] });
    assert.equal(result, state);
  });

  test('REMOVE_GROUP should return state unchanged when no vector alerts are present [alert-remove-group-no-alerts]', () => {
    const state = { ...defaultAlertState };
    const result = alertReducer(state, { type: REMOVE_GROUP, layers: [] });
    assert.equal(result, state);
  });

  test('REMOVE_GROUP should clear vector alerts when no vector layers remain [alert-remove-group-clears-alerts]', () => {
    hasVectorLayers.mock.mockImplementation(() => false);
    const state = { ...defaultAlertState, isVectorExceededAlertPresent: true };
    const result = alertReducer(state, { type: REMOVE_GROUP, layers: [] });
    assert.equal(result.isVectorZoomAlertPresent, false);
    assert.equal(result.isVectorExceededAlertPresent, false);
  });

  test('ACTIVATE_DDV_ZOOM_ALERT should set isDDVZoomAlertPresent and append title [alert-activate-ddv-zoom]', () => {
    const result = alertReducer(undefined, { type: ACTIVATE_DDV_ZOOM_ALERT, title: 'Layer A' });
    assert.equal(result.isDDVZoomAlertPresent, true);
    assert.deepEqual(result.ddvZoomAlerts, ['Layer A']);
  });

  test('ACTIVATE_DDV_LOCATION_ALERT should set isDDVLocationAlertPresent and append title [alert-activate-ddv-location]', () => {
    const result = alertReducer(undefined, { type: ACTIVATE_DDV_LOCATION_ALERT, title: 'Layer B' });
    assert.equal(result.isDDVLocationAlertPresent, true);
    assert.deepEqual(result.ddvLocationAlerts, ['Layer B']);
  });

  test('DEACTIVATE_DDV_ZOOM_ALERT should remove title and set isDDVZoomAlertPresent false when one alert remains [alert-deactivate-ddv-zoom-last]', () => {
    const state = { ...defaultAlertState, isDDVZoomAlertPresent: true, ddvZoomAlerts: ['Layer A'] };
    const result = alertReducer(state, { type: DEACTIVATE_DDV_ZOOM_ALERT, title: 'Layer A' });
    assert.equal(result.isDDVZoomAlertPresent, false);
    assert.deepEqual(result.ddvZoomAlerts, []);
  });

  test('DEACTIVATE_DDV_ZOOM_ALERT should keep isDDVZoomAlertPresent true when multiple alerts remain [alert-deactivate-ddv-zoom-multiple]', () => {
    const state = { ...defaultAlertState, isDDVZoomAlertPresent: true, ddvZoomAlerts: ['Layer A', 'Layer B'] };
    const result = alertReducer(state, { type: DEACTIVATE_DDV_ZOOM_ALERT, title: 'Layer A' });
    assert.equal(result.isDDVZoomAlertPresent, true);
    assert.deepEqual(result.ddvZoomAlerts, ['Layer B']);
  });

  test('DEACTIVATE_DDV_LOCATION_ALERT should remove title and set isDDVLocationAlertPresent false when one alert remains [alert-deactivate-ddv-location-last]', () => {
    const state = { ...defaultAlertState, isDDVLocationAlertPresent: true, ddvLocationAlerts: ['Layer C'] };
    const result = alertReducer(state, { type: DEACTIVATE_DDV_LOCATION_ALERT, title: 'Layer C' });
    assert.equal(result.isDDVLocationAlertPresent, false);
    assert.deepEqual(result.ddvLocationAlerts, []);
  });

  test('DEACTIVATE_DDV_LOCATION_ALERT should keep isDDVLocationAlertPresent true when multiple alerts remain [alert-deactivate-ddv-location-multiple]', () => {
    const state = { ...defaultAlertState, isDDVLocationAlertPresent: true, ddvLocationAlerts: ['Layer C', 'Layer D'] };
    const result = alertReducer(state, { type: DEACTIVATE_DDV_LOCATION_ALERT, title: 'Layer C' });
    assert.equal(result.isDDVLocationAlertPresent, true);
    assert.deepEqual(result.ddvLocationAlerts, ['Layer D']);
  });
});
