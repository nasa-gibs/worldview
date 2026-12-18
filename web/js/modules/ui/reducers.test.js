import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import uiReducers, { uiState } from './reducers';
import {
  TOGGLE_DISTRACTION_FREE_MODE,
  TOGGLE_KIOSK_MODE,
  SET_ERROR_TILES,
  DISPLAY_STATIC_MAP,
  CLEAR_ERROR_TILES,
  READY_FOR_KIOSK_ANIMATION,
  CHECK_ANIMATION_AVAILABILITY,
  SET_EIC_MEASUREMENT_COMPLETE,
  SET_EIC_MEASUREMENT_ABORTED,
  SET_TRAVELING_HYPERWALL,
  SET_EIC_LEGACY,
} from './constants';

describe('uiReducers', () => {
  it('returns the initial state when no action is provided', () => {
    assert.deepEqual(uiReducers(undefined, {}), uiState);
  });

  it('returns the existing state for an unknown action type', () => {
    const currentState = { ...uiState, eic: 'sa' };
    assert.deepEqual(uiReducers(currentState, { type: 'UNKNOWN_ACTION' }), currentState);
  });

  it('toggles isDistractionFreeModeActive from false to true on TOGGLE_DISTRACTION_FREE_MODE', () => {
    const state = { ...uiState, isDistractionFreeModeActive: false };
    const result = uiReducers(state, { type: TOGGLE_DISTRACTION_FREE_MODE });
    assert.equal(result.isDistractionFreeModeActive, true);
  });

  it('toggles isDistractionFreeModeActive from true to false on TOGGLE_DISTRACTION_FREE_MODE', () => {
    const state = { ...uiState, isDistractionFreeModeActive: true };
    const result = uiReducers(state, { type: TOGGLE_DISTRACTION_FREE_MODE });
    assert.equal(result.isDistractionFreeModeActive, false);
  });

  it('sets isKioskModeActive to true on TOGGLE_KIOSK_MODE', () => {
    const result = uiReducers(uiState, { type: TOGGLE_KIOSK_MODE, isActive: true });
    assert.equal(result.isKioskModeActive, true);
  });

  it('sets isKioskModeActive to false on TOGGLE_KIOSK_MODE', () => {
    const state = { ...uiState, isKioskModeActive: true };
    const result = uiReducers(state, { type: TOGGLE_KIOSK_MODE, isActive: false });
    assert.equal(result.isKioskModeActive, false);
  });

  it('sets errorTiles on SET_ERROR_TILES', () => {
    const errorTiles = { tile1: true, tile2: false };
    const result = uiReducers(uiState, { type: SET_ERROR_TILES, errorTiles });
    assert.deepEqual(result.errorTiles, errorTiles);
  });

  it('replaces errorTiles on SET_ERROR_TILES with new values', () => {
    const state = { ...uiState, errorTiles: { tile1: true } };
    const errorTiles = { tile2: true };
    const result = uiReducers(state, { type: SET_ERROR_TILES, errorTiles });
    assert.deepEqual(result.errorTiles, { tile2: true });
  });

  it('clears errorTiles on CLEAR_ERROR_TILES', () => {
    const state = { ...uiState, errorTiles: { tile1: true } };
    const result = uiReducers(state, { type: CLEAR_ERROR_TILES, errorTiles: {} });
    assert.deepEqual(result.errorTiles, {});
  });

  it('sets displayStaticMap to true on DISPLAY_STATIC_MAP', () => {
    const result = uiReducers(uiState, { type: DISPLAY_STATIC_MAP, isActive: true });
    assert.equal(result.displayStaticMap, true);
  });

  it('sets displayStaticMap to false on DISPLAY_STATIC_MAP', () => {
    const state = { ...uiState, displayStaticMap: true };
    const result = uiReducers(state, { type: DISPLAY_STATIC_MAP, isActive: false });
    assert.equal(result.displayStaticMap, false);
  });

  it('sets readyForKioskAnimation to true on READY_FOR_KIOSK_ANIMATION', () => {
    const result = uiReducers(uiState, { type: READY_FOR_KIOSK_ANIMATION, toggleAnimation: true });
    assert.equal(result.readyForKioskAnimation, true);
  });

  it('sets readyForKioskAnimation to false on READY_FOR_KIOSK_ANIMATION', () => {
    const state = { ...uiState, readyForKioskAnimation: true };
    const result = uiReducers(state, { type: READY_FOR_KIOSK_ANIMATION, toggleAnimation: false });
    assert.equal(result.readyForKioskAnimation, false);
  });

  it('sets animationAvailabilityChecked to true on CHECK_ANIMATION_AVAILABILITY', () => {
    const result = uiReducers(uiState, { type: CHECK_ANIMATION_AVAILABILITY, toggleCheck: true });
    assert.equal(result.animationAvailabilityChecked, true);
  });

  it('sets animationAvailabilityChecked to false on CHECK_ANIMATION_AVAILABILITY', () => {
    const state = { ...uiState, animationAvailabilityChecked: true };
    const result = uiReducers(state, { type: CHECK_ANIMATION_AVAILABILITY, toggleCheck: false });
    assert.equal(result.animationAvailabilityChecked, false);
  });

  it('sets eicMeasurementComplete to true on SET_EIC_MEASUREMENT_COMPLETE', () => {
    const result = uiReducers(uiState, { type: SET_EIC_MEASUREMENT_COMPLETE });
    assert.equal(result.eicMeasurementComplete, true);
  });

  it('does not modify other state properties on SET_EIC_MEASUREMENT_COMPLETE', () => {
    const result = uiReducers(uiState, { type: SET_EIC_MEASUREMENT_COMPLETE });
    assert.equal(result.eicMeasurementAborted, false);
    assert.equal(result.isKioskModeActive, false);
  });

  it('sets eicMeasurementAborted to true on SET_EIC_MEASUREMENT_ABORTED', () => {
    const result = uiReducers(uiState, { type: SET_EIC_MEASUREMENT_ABORTED });
    assert.equal(result.eicMeasurementAborted, true);
  });

  it('does not modify other state properties on SET_EIC_MEASUREMENT_ABORTED', () => {
    const result = uiReducers(uiState, { type: SET_EIC_MEASUREMENT_ABORTED });
    assert.equal(result.eicMeasurementComplete, false);
    assert.equal(result.isKioskModeActive, false);
  });

  it('sets travelMode on SET_TRAVELING_HYPERWALL', () => {
    const result = uiReducers(uiState, { type: SET_TRAVELING_HYPERWALL, travelMode: 'hyperwall' });
    assert.equal(result.travelMode, 'hyperwall');
  });

  it('sets travelMode to empty string on SET_TRAVELING_HYPERWALL', () => {
    const state = { ...uiState, travelMode: 'hyperwall' };
    const result = uiReducers(state, { type: SET_TRAVELING_HYPERWALL, travelMode: '' });
    assert.equal(result.travelMode, '');
  });

  it('sets eicLegacy to true on SET_EIC_LEGACY', () => {
    const result = uiReducers(uiState, { type: SET_EIC_LEGACY, isLegacy: true });
    assert.equal(result.eicLegacy, true);
  });

  it('sets eicLegacy to false on SET_EIC_LEGACY', () => {
    const state = { ...uiState, eicLegacy: true };
    const result = uiReducers(state, { type: SET_EIC_LEGACY, isLegacy: false });
    assert.equal(result.eicLegacy, false);
  });

  it('does not mutate the original state', () => {
    const state = { ...uiState };
    const frozen = Object.freeze(state);
    assert.doesNotThrow(() => uiReducers(frozen, { type: TOGGLE_DISTRACTION_FREE_MODE }));
  });

  it('preserves unrelated state properties when handling an action', () => {
    const state = { ...uiState, eic: 'sa', scenario: 'test-scenario' };
    const result = uiReducers(state, { type: SET_EIC_LEGACY, isLegacy: true });
    assert.equal(result.eic, 'sa');
    assert.equal(result.scenario, 'test-scenario');
  });
});
