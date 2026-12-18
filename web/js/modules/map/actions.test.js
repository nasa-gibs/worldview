import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearRotate,
  refreshRotation,
  changeCursor,
  updateMapExtent,
  updateRenderedState,
  updateMapUI,
  fitToLeadingExtent,
} from './actions';
import {
  CLEAR_ROTATE,
  CHANGE_CURSOR,
  REFRESH_ROTATE,
  UPDATE_MAP_EXTENT,
  RENDERED,
  UPDATE_MAP_UI,
  FITTED_TO_LEADING_EXTENT,
} from './constants';

describe('clearRotate', () => {
  test(`returns action with type ${CLEAR_ROTATE} [map-actions-clear-rotate]`, () => {
    assert.deepEqual(clearRotate(), { type: CLEAR_ROTATE });
  });

  test('returns no extra properties [map-actions-clear-rotate-no-extra-props]', () => {
    const action = clearRotate();
    assert.deepEqual(Object.keys(action), ['type']);
  });
});

describe('refreshRotation', () => {
  test(`returns action with type ${REFRESH_ROTATE} and rotation value [map-actions-refresh-rotation]`, () => {
    assert.deepEqual(refreshRotation(45), { type: REFRESH_ROTATE, rotation: 45 });
  });

  test('returns rotation of 0 [map-actions-refresh-rotation-zero]', () => {
    assert.deepEqual(refreshRotation(0), { type: REFRESH_ROTATE, rotation: 0 });
  });

  test('returns negative rotation value [map-actions-refresh-rotation-negative]', () => {
    assert.deepEqual(refreshRotation(-90), { type: REFRESH_ROTATE, rotation: -90 });
  });

  test('returns decimal rotation value [map-actions-refresh-rotation-decimal]', () => {
    assert.deepEqual(refreshRotation(22.5), { type: REFRESH_ROTATE, rotation: 22.5 });
  });

  test('returns rotation of 360 [map-actions-refresh-rotation-full]', () => {
    assert.deepEqual(refreshRotation(360), { type: REFRESH_ROTATE, rotation: 360 });
  });
});

describe('changeCursor', () => {
  test(`returns action with type ${CHANGE_CURSOR} and bool true [map-actions-change-cursor-true]`, () => {
    assert.deepEqual(changeCursor(true), { type: CHANGE_CURSOR, bool: true });
  });

  test(`returns action with type ${CHANGE_CURSOR} and bool false [map-actions-change-cursor-false]`, () => {
    assert.deepEqual(changeCursor(false), { type: CHANGE_CURSOR, bool: false });
  });
});

describe('updateMapExtent', () => {
  test(`returns action with type ${UPDATE_MAP_EXTENT} and extent value [map-actions-update-map-extent]`, () => {
    const extent = [-180, -90, 180, 90];
    assert.deepEqual(updateMapExtent(extent), { type: UPDATE_MAP_EXTENT, extent });
  });

  test('returns action with empty array extent [map-actions-update-map-extent-empty]', () => {
    assert.deepEqual(updateMapExtent([]), { type: UPDATE_MAP_EXTENT, extent: [] });
  });

  test('returns action with undefined extent [map-actions-update-map-extent-undefined]', () => {
    assert.deepEqual(updateMapExtent(undefined), { type: UPDATE_MAP_EXTENT, extent: undefined });
  });

  test('returns action with null extent [map-actions-update-map-extent-null]', () => {
    assert.deepEqual(updateMapExtent(null), { type: UPDATE_MAP_EXTENT, extent: null });
  });
});

describe('updateRenderedState', () => {
  test(`returns action with type ${RENDERED} [map-actions-update-rendered-state]`, () => {
    assert.deepEqual(updateRenderedState(), { type: RENDERED });
  });

  test('returns no extra properties [map-actions-update-rendered-state-no-extra-props]', () => {
    const action = updateRenderedState();
    assert.deepEqual(Object.keys(action), ['type']);
  });
});

describe('updateMapUI', () => {
  test(`returns action with type ${UPDATE_MAP_UI}, ui and rotation [map-actions-update-map-ui]`, () => {
    const ui = { selected: true };
    const rotation = 90;
    assert.deepEqual(updateMapUI(ui, rotation), { type: UPDATE_MAP_UI, ui, rotation });
  });

  test('returns action with rotation of 0 [map-actions-update-map-ui-zero-rotation]', () => {
    const ui = { selected: false };
    assert.deepEqual(updateMapUI(ui, 0), { type: UPDATE_MAP_UI, ui, rotation: 0 });
  });

  test('returns action with null ui [map-actions-update-map-ui-null-ui]', () => {
    assert.deepEqual(updateMapUI(null, 45), { type: UPDATE_MAP_UI, ui: null, rotation: 45 });
  });

  test('returns action with undefined rotation [map-actions-update-map-ui-undefined-rotation]', () => {
    const ui = { selected: true };
    assert.deepEqual(updateMapUI(ui, undefined), { type: UPDATE_MAP_UI, ui, rotation: undefined });
  });

  test('returns action with negative rotation [map-actions-update-map-ui-negative-rotation]', () => {
    const ui = { selected: true };
    assert.deepEqual(updateMapUI(ui, -45), { type: UPDATE_MAP_UI, ui, rotation: -45 });
  });
});

describe('fitToLeadingExtent', () => {
  test(`returns action with type ${FITTED_TO_LEADING_EXTENT} and extent [map-actions-fit-to-leading-extent]`, () => {
    const extent = [-100, -50, 100, 50];
    assert.deepEqual(fitToLeadingExtent(extent), { type: FITTED_TO_LEADING_EXTENT, extent });
  });

  test('returns action with empty array extent [map-actions-fit-to-leading-extent-empty]', () => {
    assert.deepEqual(fitToLeadingExtent([]), { type: FITTED_TO_LEADING_EXTENT, extent: [] });
  });

  test('returns action with null extent [map-actions-fit-to-leading-extent-null]', () => {
    assert.deepEqual(fitToLeadingExtent(null), { type: FITTED_TO_LEADING_EXTENT, extent: null });
  });

  test('returns action with undefined extent [map-actions-fit-to-leading-extent-undefined]', () => {
    assert.deepEqual(
      fitToLeadingExtent(undefined),
      { type: FITTED_TO_LEADING_EXTENT, extent: undefined },
    );
  });
});
