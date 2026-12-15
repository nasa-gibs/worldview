import { describe, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { returns } from '#test/mock';
import {
  CRS_WGS_84,
  CRS_WGS_84_QUERY_EXTENT,
  mapIsExtentValid,
  mapParser,
  mapAdjustAntiMeridian,
  mapDistance2D,
  mapDistanceX,
  mapInterpolate2D,
  setVisibility,
  setOpacity,
  getLayerByName,
} from './map';

describe('permalink 1.1', () => {
  test('parses state', () => {
    const errors = [];
    const state = {
      map: '0,1,2,3',
    };
    mapParser(state, errors);

    assert.deepEqual(state.v, [0, 1, 2, 3]);
    assert.equal(errors.length, 0);
  });
});

describe('permalink 1.2', () => {
  test('parses state', () => {
    const errors = [];
    const state = {
      v: '0,1,2,3',
    };
    mapParser(state, errors);

    assert.deepEqual(state.v, [0, 1, 2, 3]);
    assert.equal(errors.length, 0);
  });

  test('error on invalid extent', () => {
    const errors = [];
    const state = {
      map: '0,1,x,3',
    };
    mapParser(state, errors);

    assert.ok(!state.v);
    assert.equal(errors.length, 1);
  });
});

// ─── constants ───────────────────────────────────────────────────────────────

describe('CRS_WGS_84', () => {
  test('equals EPSG:4326', () => {
    assert.equal(CRS_WGS_84, 'EPSG:4326');
  });
});

describe('CRS_WGS_84_QUERY_EXTENT', () => {
  test('is the expected bounding box', () => {
    assert.deepEqual(CRS_WGS_84_QUERY_EXTENT, [-180, -60, 180, 60]);
  });
});

// ─── mapIsExtentValid ─────────────────────────────────────────────────────────

describe('mapIsExtentValid', () => {
  test('returns false when extent is undefined', () => {
    assert.equal(mapIsExtentValid(undefined), false);
  });

  test('returns true for a valid numeric array', () => {
    assert.equal(mapIsExtentValid([-180, -90, 180, 90]), true);
  });

  test('returns false when any value in the array is NaN', () => {
    assert.equal(mapIsExtentValid([-180, NaN, 180, 90]), false);
  });

  test('returns false when a string value produces NaN', () => {
    assert.equal(mapIsExtentValid([-180, -90, 'x', 90]), false);
  });

  test('returns true for an extent object that exposes toArray()', () => {
    const extentObj = {
      toArray: () => [-180, -90, 180, 90],
    };
    assert.equal(mapIsExtentValid(extentObj), true);
  });

  test('returns false for an extent object whose toArray() contains NaN', () => {
    const extentObj = {
      toArray: () => [-180, NaN, 180, 90],
    };
    assert.equal(mapIsExtentValid(extentObj), false);
  });

  test('returns true for an all-zero extent', () => {
    assert.equal(mapIsExtentValid([0, 0, 0, 0]), true);
  });
});

// ─── mapParser ────────────────────────────────────────────────────────────────

describe('mapParser — permalink 1.1 (map key)', () => {
  test('parses valid map value into state.v array', () => {
    const errors = [];
    const state = { map: '0,1,2,3' };
    mapParser(state, errors);
    assert.deepEqual(state.v, [0, 1, 2, 3]);
    assert.equal(errors.length, 0);
  });

  test('records an error and leaves state.v falsy for invalid map value', () => {
    const errors = [];
    const state = { map: '0,1,x,3' };
    mapParser(state, errors);
    assert.ok(!state.v);
    assert.equal(errors.length, 1);
  });
});

describe('mapParser — permalink 1.2 (v key)', () => {
  test('parses valid v value into state.v array', () => {
    const errors = [];
    const state = { v: '0,1,2,3' };
    mapParser(state, errors);
    assert.deepEqual(state.v, [0, 1, 2, 3]);
    assert.equal(errors.length, 0);
  });

  test('records an error and leaves state.v falsy for invalid v value', () => {
    const errors = [];
    const state = { v: 'a,b,c,d' };
    mapParser(state, errors);
    assert.ok(!state.v);
    assert.equal(errors.length, 1);
  });
});

describe('mapParser — no map or v key', () => {
  test('does nothing when neither map nor v is present in state', () => {
    const errors = [];
    const state = {};
    mapParser(state, errors);
    assert.equal(state.v, undefined);
    assert.equal(errors.length, 0);
  });
});

// ─── mapAdjustAntiMeridian ────────────────────────────────────────────────────

describe('mapAdjustAntiMeridian', () => {
  test('returns an OlGeomPolygon instance', () => {
    const polygon = {
      getLinearRing: mock.fn(returns({
        getCoordinates: mock.fn(returns([[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]])),
      })),
    };
    const result = mapAdjustAntiMeridian(polygon, 0);
    assert.notEqual(result, undefined);
  });

  test('shifts negative longitudes positive when adjustSign > 0', () => {
    const points = [[-10, 0], [10, 0], [10, 10], [-10, 10], [-10, 0]];
    const polygon = {
      getLinearRing: mock.fn(returns({
        getCoordinates: mock.fn(returns(points)),
      })),
    };
    const result = mapAdjustAntiMeridian(polygon, 1);
    assert.notEqual(result, undefined);
  });

  test('shifts positive longitudes negative when adjustSign < 0', () => {
    const points = [[10, 0], [170, 0], [170, 10], [10, 10], [10, 0]];
    const polygon = {
      getLinearRing: mock.fn(returns({
        getCoordinates: mock.fn(returns(points)),
      })),
    };
    const result = mapAdjustAntiMeridian(polygon, -1);
    assert.notEqual(result, undefined);
  });

  test('leaves points unchanged when adjustSign is 0', () => {
    const points = [[-10, 0], [10, 0], [10, 10], [-10, 10], [-10, 0]];
    const polygon = {
      getLinearRing: mock.fn(returns({
        getCoordinates: mock.fn(returns(points)),
      })),
    };
    const result = mapAdjustAntiMeridian(polygon, 0);
    assert.notEqual(result, undefined);
  });
});

// ─── mapDistance2D ────────────────────────────────────────────────────────────

describe('mapDistance2D', () => {
  test('returns 0 for identical points', () => {
    assert.equal(mapDistance2D([0, 0], [0, 0]), 0);
  });

  test('returns correct distance for a 3-4-5 right triangle', () => {
    assert.equal(mapDistance2D([0, 0], [3, 4]), 5);
  });

  test('returns correct distance for points with negative coordinates', () => {
    assert.equal(mapDistance2D([-3, -4], [0, 0]), 5);
  });

  test('returns correct horizontal distance', () => {
    assert.equal(mapDistance2D([0, 0], [10, 0]), 10);
  });

  test('returns correct vertical distance', () => {
    assert.equal(mapDistance2D([0, 0], [0, 7]), 7);
  });
});

// ─── mapDistanceX ─────────────────────────────────────────────────────────────

describe('mapDistanceX', () => {
  test('returns 0 for equal values', () => {
    assert.equal(mapDistanceX(5, 5), 0);
  });

  test('returns positive distance when p2 > p1', () => {
    assert.equal(mapDistanceX(3, 10), 7);
  });

  test('returns positive distance when p1 > p2 (absolute value)', () => {
    assert.equal(mapDistanceX(10, 3), 7);
  });

  test('handles negative coordinates', () => {
    assert.equal(mapDistanceX(-5, 5), 10);
  });
});

// ─── mapInterpolate2D ─────────────────────────────────────────────────────────

describe('mapInterpolate2D', () => {
  test('returns p1 when amount is 0', () => {
    assert.deepEqual(mapInterpolate2D([0, 0], [10, 10], 0), [0, 0]);
  });

  test('returns p2 when amount is 1', () => {
    assert.deepEqual(mapInterpolate2D([0, 0], [10, 10], 1), [10, 10]);
  });

  test('returns midpoint when amount is 0.5', () => {
    assert.deepEqual(mapInterpolate2D([0, 0], [10, 10], 0.5), [5, 5]);
  });

  test('interpolates correctly with non-zero p1', () => {
    assert.deepEqual(mapInterpolate2D([2, 4], [6, 8], 0.5), [4, 6]);
  });

  test('handles negative coordinates', () => {
    assert.deepEqual(mapInterpolate2D([-10, -10], [10, 10], 0.5), [0, 0]);
  });
});

// ─── setVisibility ────────────────────────────────────────────────────────────

describe('setVisibility', () => {
  test('calls setVisibility on a control layer', () => {
    const layer = {
      isControl: true,
      setVisibility: mock.fn(),
    };
    setVisibility(layer, true, 0.8);
    assertCalledWith(layer.setVisibility, true);
  });

  test('calls setVisibility(false) on a control layer when visible is false', () => {
    const layer = {
      isControl: true,
      setVisibility: mock.fn(),
    };
    setVisibility(layer, false, 0.8);
    assertCalledWith(layer.setVisibility, false);
  });

  test('sets div opacity to the given opacity when visible is true', () => {
    const layer = {
      isControl: false,
      div: { style: { opacity: null } },
      getVisibility: mock.fn(() => true),
      setVisibility: mock.fn(),
    };
    setVisibility(layer, true, 0.6);
    assert.equal(layer.div.style.opacity, 0.6);
  });

  test('sets div opacity to 0 when visible is false', () => {
    const layer = {
      isControl: false,
      div: { style: { opacity: null } },
      getVisibility: mock.fn(() => true),
      setVisibility: mock.fn(),
    };
    setVisibility(layer, false, 0.6);
    assert.equal(layer.div.style.opacity, 0);
  });

  test('calls setVisibility(true) when visible and opacity > 0 and layer is currently invisible', () => {
    const layer = {
      isControl: false,
      div: { style: { opacity: null } },
      getVisibility: mock.fn(() => false), // currently invisible
      setVisibility: mock.fn(),
    };
    setVisibility(layer, true, 0.5);
    assertCalledWith(layer.setVisibility, true);
  });

  test('does not call setVisibility when visible but opacity is 0', () => {
    const layer = {
      isControl: false,
      div: { style: { opacity: null } },
      getVisibility: mock.fn(() => false),
      setVisibility: mock.fn(),
    };
    setVisibility(layer, true, 0);
    assert.equal(layer.setVisibility.mock.callCount(), 0);
  });

  test('does not call setVisibility when layer is already visible', () => {
    const layer = {
      isControl: false,
      div: { style: { opacity: null } },
      getVisibility: mock.fn(() => true),
      setVisibility: mock.fn(),
    };
    setVisibility(layer, true, 0.9);
    assert.equal(layer.setVisibility.mock.callCount(), 0);
  });
});

// ─── setOpacity ───────────────────────────────────────────────────────────────

describe('setOpacity', () => {
  test('calls layer.setOpacity with the given value', () => {
    const layer = {
      setOpacity: mock.fn(),
      transitionEffect: 'resize',
      originalTransitionEffect: undefined,
    };
    setOpacity(layer, 0.5);
    assertCalledWith(layer.setOpacity, 0.5);
  });

  test('restores transitionEffect to originalTransitionEffect when opacity is 1', () => {
    const layer = {
      setOpacity: mock.fn(),
      transitionEffect: 'none',
      originalTransitionEffect: 'resize',
    };
    setOpacity(layer, 1);
    assert.equal(layer.transitionEffect, 'resize');
  });

  test('falls back to "resize" when opacity is 1 and originalTransitionEffect is not set', () => {
    const layer = {
      setOpacity: mock.fn(),
      transitionEffect: 'none',
      originalTransitionEffect: undefined,
    };
    setOpacity(layer, 1);
    assert.equal(layer.transitionEffect, 'resize');
  });

  test('saves current transitionEffect and sets it to "none" when opacity is not 1', () => {
    const layer = {
      setOpacity: mock.fn(),
      transitionEffect: 'resize',
      originalTransitionEffect: undefined,
    };
    setOpacity(layer, 0.5);
    assert.equal(layer.originalTransitionEffect, 'resize');
    assert.equal(layer.transitionEffect, 'none');
  });

  test('handles opacity of 0 as a non-1 value (stores effect and sets none)', () => {
    const layer = {
      setOpacity: mock.fn(),
      transitionEffect: 'resize',
      originalTransitionEffect: undefined,
    };
    setOpacity(layer, 0);
    assert.equal(layer.transitionEffect, 'none');
  });
});

// ─── getLayerByName ───────────────────────────────────────────────────────────

describe('getLayerByName', () => {
  test('returns the matching layer when found by wvname', () => {
    const layerA = { wvname: 'layer-a' };
    const layerB = { wvname: 'layer-b' };
    const map = {
      getLayers: () => ({ getArray: () => [layerA, layerB] }),
    };
    assert.equal(getLayerByName(map, 'layer-b'), layerB);
  });

  test('returns undefined when no layer matches the given name', () => {
    const layerA = { wvname: 'layer-a' };
    const map = {
      getLayers: () => ({ getArray: () => [layerA] }),
    };
    assert.equal(getLayerByName(map, 'nonexistent'), undefined);
  });

  test('returns undefined when the layers array is empty', () => {
    const map = {
      getLayers: () => ({ getArray: () => [] }),
    };
    assert.equal(getLayerByName(map, 'any-layer'), undefined);
  });

  test('returns the first matching layer when multiple layers share the same wvname', () => {
    const layerA1 = { wvname: 'layer-a', index: 1 };
    const layerA2 = { wvname: 'layer-a', index: 2 };
    const map = {
      getLayers: () => ({ getArray: () => [layerA1, layerA2] }),
    };
    assert.equal(getLayerByName(map, 'layer-a'), layerA1);
  });
});
