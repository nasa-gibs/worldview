import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mapReducer from './reducers';
import {
  UPDATE_MAP_EXTENT,
  UPDATE_MAP_UI,
  UPDATE_MAP_ROTATION,
  RENDERED,
  FITTED_TO_LEADING_EXTENT,
  CHANGE_CURSOR,
  REFRESH_ROTATE,
} from './constants';

const INITIAL_STATE = {
  ui: { selected: null },
  rotation: 0,
  extent: [],
  rendered: false,
  leadingExtent: [],
  isClickable: false,
};

describe('mapReducer', () => {
  describe('initial state', () => {
    test('returns initial state when called with undefined state and empty action [map-reducer-initial-state]', () => {
      assert.deepEqual(mapReducer(undefined, {}), INITIAL_STATE);
    });

    test('initial state has rotation of 0 [map-reducer-initial-state-rotation]', () => {
      assert.equal(mapReducer(undefined, {}).rotation, 0);
    });

    test('initial state has empty extent [map-reducer-initial-state-extent]', () => {
      assert.deepEqual(mapReducer(undefined, {}).extent, []);
    });

    test('initial state has rendered false [map-reducer-initial-state-rendered]', () => {
      assert.equal(mapReducer(undefined, {}).rendered, false);
    });

    test('initial state has empty leadingExtent [map-reducer-initial-state-leading-extent]', () => {
      assert.deepEqual(mapReducer(undefined, {}).leadingExtent, []);
    });

    test('initial state has isClickable false [map-reducer-initial-state-is-clickable]', () => {
      assert.equal(mapReducer(undefined, {}).isClickable, false);
    });

    test('initial state has ui with selected null [map-reducer-initial-state-ui]', () => {
      assert.deepEqual(mapReducer(undefined, {}).ui, { selected: null });
    });
  });

  describe(`${UPDATE_MAP_EXTENT}`, () => {
    test('sets extent to provided value [map-reducer-update-map-extent]', () => {
      const extent = [-180, -90, 180, 90];
      assert.deepEqual(mapReducer(INITIAL_STATE, { type: UPDATE_MAP_EXTENT, extent }), {
        ...INITIAL_STATE,
        extent,
      });
    });

    test('sets extent to empty array [map-reducer-update-map-extent-empty]', () => {
      const state = { ...INITIAL_STATE, extent: [-180, -90, 180, 90] };
      assert.deepEqual(mapReducer(state, { type: UPDATE_MAP_EXTENT, extent: [] }), {
        ...INITIAL_STATE,
        extent: [],
      });
    });

    test('does not mutate other state properties [map-reducer-update-map-extent-no-mutation]', () => {
      const extent = [-100, -50, 100, 50];
      const result = mapReducer(INITIAL_STATE, { type: UPDATE_MAP_EXTENT, extent });
      assert.equal(result.rotation, INITIAL_STATE.rotation);
      assert.equal(result.rendered, INITIAL_STATE.rendered);
      assert.equal(result.isClickable, INITIAL_STATE.isClickable);
    });
  });

  describe(`${UPDATE_MAP_UI}`, () => {
    test('sets ui and rotation from action [map-reducer-update-map-ui]', () => {
      const ui = { selected: true };
      const rotation = 90;
      assert.deepEqual(mapReducer(INITIAL_STATE, { type: UPDATE_MAP_UI, ui, rotation }), {
        ...INITIAL_STATE,
        ui,
        rotation,
      });
    });

    test('sets rotation to 0 [map-reducer-update-map-ui-zero-rotation]', () => {
      const ui = { selected: false };
      const result = mapReducer(INITIAL_STATE, { type: UPDATE_MAP_UI, ui, rotation: 0 });
      assert.equal(result.rotation, 0);
      assert.deepEqual(result.ui, ui);
    });

    test('sets rotation to negative value [map-reducer-update-map-ui-negative-rotation]', () => {
      const ui = { selected: true };
      const result = mapReducer(INITIAL_STATE, { type: UPDATE_MAP_UI, ui, rotation: -45 });
      assert.equal(result.rotation, -45);
    });

    test('does not mutate other state properties [map-reducer-update-map-ui-no-mutation]', () => {
      const ui = { selected: true };
      const result = mapReducer(INITIAL_STATE, { type: UPDATE_MAP_UI, ui, rotation: 90 });
      assert.deepEqual(result.extent, INITIAL_STATE.extent);
      assert.equal(result.rendered, INITIAL_STATE.rendered);
      assert.equal(result.isClickable, INITIAL_STATE.isClickable);
    });
  });

  describe(`${UPDATE_MAP_ROTATION}`, () => {
    test('sets rotation from action [map-reducer-update-map-rotation]', () => {
      assert.deepEqual(mapReducer(INITIAL_STATE, { type: UPDATE_MAP_ROTATION, rotation: 45 }), {
        ...INITIAL_STATE,
        rotation: 45,
      });
    });

    test('sets rotation to 0 [map-reducer-update-map-rotation-zero]', () => {
      const state = { ...INITIAL_STATE, rotation: 90 };
      assert.deepEqual(mapReducer(state, { type: UPDATE_MAP_ROTATION, rotation: 0 }), {
        ...INITIAL_STATE,
        rotation: 0,
      });
    });

    test('sets rotation to negative value [map-reducer-update-map-rotation-negative]', () => {
      assert.equal(mapReducer(
        INITIAL_STATE, { type: UPDATE_MAP_ROTATION, rotation: -90 },
      ).rotation, -90);
    });

    test('does not mutate other state properties [map-reducer-update-map-rotation-no-mutation]', () => {
      const result = mapReducer(INITIAL_STATE, { type: UPDATE_MAP_ROTATION, rotation: 45 });
      assert.deepEqual(result.extent, INITIAL_STATE.extent);
      assert.equal(result.rendered, INITIAL_STATE.rendered);
      assert.deepEqual(result.ui, INITIAL_STATE.ui);
    });
  });

  describe(`${REFRESH_ROTATE}`, () => {
    test('sets rotation from action identically to UPDATE_MAP_ROTATION [map-reducer-refresh-rotate]', () => {
      assert.deepEqual(mapReducer(INITIAL_STATE, { type: REFRESH_ROTATE, rotation: 180 }), {
        ...INITIAL_STATE,
        rotation: 180,
      });
    });

    test('sets rotation to 0 [map-reducer-refresh-rotate-zero]', () => {
      const state = { ...INITIAL_STATE, rotation: 270 };
      assert.equal(mapReducer(state, { type: REFRESH_ROTATE, rotation: 0 }).rotation, 0);
    });

    test('sets rotation to decimal value [map-reducer-refresh-rotate-decimal]', () => {
      assert.equal(mapReducer(
        INITIAL_STATE, { type: REFRESH_ROTATE, rotation: 22.5 },
      ).rotation, 22.5);
    });

    test('does not mutate other state properties [map-reducer-refresh-rotate-no-mutation]', () => {
      const result = mapReducer(INITIAL_STATE, { type: REFRESH_ROTATE, rotation: 180 });
      assert.equal(result.isClickable, INITIAL_STATE.isClickable);
      assert.equal(result.rendered, INITIAL_STATE.rendered);
      assert.deepEqual(result.leadingExtent, INITIAL_STATE.leadingExtent);
    });
  });

  describe(`${RENDERED}`, () => {
    test('sets rendered to true [map-reducer-rendered]', () => {
      assert.deepEqual(mapReducer(INITIAL_STATE, { type: RENDERED }), {
        ...INITIAL_STATE,
        rendered: true,
      });
    });

    test('rendered stays true when already true [map-reducer-rendered-already-true]', () => {
      const state = { ...INITIAL_STATE, rendered: true };
      assert.equal(mapReducer(state, { type: RENDERED }).rendered, true);
    });

    test('does not mutate other state properties [map-reducer-rendered-no-mutation]', () => {
      const result = mapReducer(INITIAL_STATE, { type: RENDERED });
      assert.equal(result.rotation, INITIAL_STATE.rotation);
      assert.deepEqual(result.extent, INITIAL_STATE.extent);
      assert.equal(result.isClickable, INITIAL_STATE.isClickable);
      assert.deepEqual(result.ui, INITIAL_STATE.ui);
    });
  });

  describe(`${FITTED_TO_LEADING_EXTENT}`, () => {
    test('sets leadingExtent to provided value [map-reducer-fitted-to-leading-extent]', () => {
      const extent = [-100, -50, 100, 50];
      assert.deepEqual(mapReducer(INITIAL_STATE, { type: FITTED_TO_LEADING_EXTENT, extent }), {
        ...INITIAL_STATE,
        leadingExtent: extent,
      });
    });

    test('sets leadingExtent to empty array [map-reducer-fitted-to-leading-extent-empty]', () => {
      const state = { ...INITIAL_STATE, leadingExtent: [-100, -50, 100, 50] };
      assert.deepEqual(mapReducer(state, { type: FITTED_TO_LEADING_EXTENT, extent: [] }), {
        ...INITIAL_STATE,
        leadingExtent: [],
      });
    });

    test('does not mutate other state properties [map-reducer-fitted-to-leading-extent-no-mutation]', () => {
      const extent = [-100, -50, 100, 50];
      const result = mapReducer(INITIAL_STATE, { type: FITTED_TO_LEADING_EXTENT, extent });
      assert.equal(result.rotation, INITIAL_STATE.rotation);
      assert.equal(result.rendered, INITIAL_STATE.rendered);
      assert.equal(result.isClickable, INITIAL_STATE.isClickable);
      assert.deepEqual(result.ui, INITIAL_STATE.ui);
    });
  });

  describe(`${CHANGE_CURSOR}`, () => {
    test('sets isClickable to true [map-reducer-change-cursor-true]', () => {
      assert.deepEqual(mapReducer(INITIAL_STATE, { type: CHANGE_CURSOR, bool: true }), {
        ...INITIAL_STATE,
        isClickable: true,
      });
    });

    test('sets isClickable to false [map-reducer-change-cursor-false]', () => {
      const state = { ...INITIAL_STATE, isClickable: true };
      assert.deepEqual(mapReducer(state, { type: CHANGE_CURSOR, bool: false }), {
        ...INITIAL_STATE,
        isClickable: false,
      });
    });

    test('does not mutate other state properties [map-reducer-change-cursor-no-mutation]', () => {
      const result = mapReducer(INITIAL_STATE, { type: CHANGE_CURSOR, bool: true });
      assert.equal(result.rotation, INITIAL_STATE.rotation);
      assert.equal(result.rendered, INITIAL_STATE.rendered);
      assert.deepEqual(result.extent, INITIAL_STATE.extent);
      assert.deepEqual(result.leadingExtent, INITIAL_STATE.leadingExtent);
      assert.deepEqual(result.ui, INITIAL_STATE.ui);
    });
  });

  describe('default', () => {
    test('returns current state for unknown action type [map-reducer-default]', () => {
      assert.deepEqual(mapReducer(INITIAL_STATE, { type: 'UNKNOWN_ACTION' }), INITIAL_STATE);
    });

    test('returns custom state unchanged for unknown action type [map-reducer-default-custom-state]', () => {
      const customState = {
        ui: { selected: true },
        rotation: 45,
        extent: [-180, -90, 180, 90],
        rendered: true,
        leadingExtent: [-100, -50, 100, 50],
        isClickable: true,
      };
      assert.deepEqual(mapReducer(customState, { type: 'UNKNOWN_ACTION' }), customState);
    });

    test('returns same state reference for unknown action type [map-reducer-default-same-reference]', () => {
      const result = mapReducer(INITIAL_STATE, { type: 'UNKNOWN_ACTION' });
      assert.equal(result, INITIAL_STATE);
    });
  });
});
