import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialCompareState, compareReducer } from './reducers';
import * as CONSTANTS from './constants';

test('CHANGE_STATE update active state and activeString [compare-reducer-change-state]', () => {
  const response = compareReducer(initialCompareState, {
    type: CONSTANTS.CHANGE_STATE,
  });
  assert.deepEqual(initialCompareState.activeString, 'active');
  assert.ok(initialCompareState.isCompareA);
  assert.deepEqual(response.activeString, 'activeB');
  assert.ok(!response.isCompareA);
});

test('CHANGE_STATE toggles back to isCompareA=true and activeString=active [compare-reducer-change-state-back]', () => {
  const stateB = { ...initialCompareState, isCompareA: false, activeString: 'activeB' };
  const response = compareReducer(stateB, { type: CONSTANTS.CHANGE_STATE });
  assert.ok(response.isCompareA);
  assert.deepEqual(response.activeString, 'active');
});

test('TOGGLE_ON_OFF toggles compare feature on and off [compare-reducer-toggle]', () => {
  const response = compareReducer(initialCompareState, {
    type: CONSTANTS.TOGGLE_ON_OFF,
  });
  assert.ok(!initialCompareState.active);
  assert.ok(response.active);
});

test('TOGGLE_ON_OFF sets bStatesInitiated to true [compare-reducer-toggle-bstates]', () => {
  const response = compareReducer(initialCompareState, { type: CONSTANTS.TOGGLE_ON_OFF });
  assert.equal(response.bStatesInitiated, true);
});

test('TOGGLE_ON_OFF when active=true stores lastExitALayerIds from action [compare-reducer-toggle-exit-layers]', () => {
  const activeState = { ...initialCompareState, active: true };
  const layerIds = ['layer1', 'layer2'];
  const response = compareReducer(activeState, {
    type: CONSTANTS.TOGGLE_ON_OFF,
    lastExitALayerIds: layerIds,
  });
  assert.equal(response.active, false);
  assert.deepEqual(response.lastExitALayerIds, layerIds);
});

test('TOGGLE_ON_OFF when active=false does not set lastExitALayerIds [compare-reducer-toggle-no-exit-layers]', () => {
  const response = compareReducer(initialCompareState, {
    type: CONSTANTS.TOGGLE_ON_OFF,
    lastExitALayerIds: ['layer1'],
  });
  assert.equal(response.lastExitALayerIds, undefined);
});

test('CHANGE_MODE updates mode [compare-reducer-change-mode]', () => {
  const response = compareReducer(initialCompareState, {
    type: CONSTANTS.CHANGE_MODE,
    mode: 'new-mode',
  });
  assert.deepEqual(initialCompareState.mode, 'swipe');
  assert.deepEqual(response.mode, 'new-mode');
});

test('CHANGE_MODE resets value to 50 [compare-reducer-change-mode-resets-value]', () => {
  const stateWithValue = { ...initialCompareState, value: 75 };
  const response = compareReducer(stateWithValue, {
    type: CONSTANTS.CHANGE_MODE,
    mode: 'opacity',
  });
  assert.deepEqual(response.value, 50);
});

test('CHANGE_VALUE updates value [compare-reducer-change-value]', () => {
  const response = compareReducer(initialCompareState, {
    type: CONSTANTS.CHANGE_VALUE,
    value: 80,
  });
  assert.deepEqual(response.value, 80);
});

test('CHANGE_VALUE updates value to 0 [compare-reducer-change-value-zero]', () => {
  const response = compareReducer(initialCompareState, {
    type: CONSTANTS.CHANGE_VALUE,
    value: 0,
  });
  assert.deepEqual(response.value, 0);
});

test('default case returns existing state unchanged [compare-reducer-default]', () => {
  const response = compareReducer(initialCompareState, { type: 'UNKNOWN_ACTION' });
  assert.deepEqual(response, initialCompareState);
});

test('compareReducer uses initialCompareState when no state is provided [compare-reducer-default-state]', () => {
  const response = compareReducer(undefined, { type: 'UNKNOWN_ACTION' });
  assert.deepEqual(response, initialCompareState);
});
