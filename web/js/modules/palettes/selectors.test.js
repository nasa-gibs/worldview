import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { assign, cloneDeep } from 'lodash';
import update from 'immutability-helper';
import fixtures from '../../fixtures';
import { addLayer } from '../layers/selectors';
import {
  getRenderedPalette,
  getPalette,
  getPaletteLegend,
  getPaletteLegends,
  getDefaultLegend,
  getCustomPalette,
  getCount,
  getLookup,
  getKey,
  getActivePalettes,
  isPaletteAllowed,
  isActive,
  findIndex,
  setCustomSelector,
  setRange,
  clearCustomSelector,
  initDisabledSelector,
  setDisabledSelector,
  refreshDisabledSelector,
} from './selectors';

const config = fixtures.config();
const baseState = fixtures.getState();

let layers = addLayer('terra-aod', [], config.layers, {}, 0);
layers = addLayer('aqua-cr', layers, config.layers, {}, 1);
const stateWithLayers = update(baseState, {
  layers: { active: { $set: layers } },
});

const buildState = (activePalettes = {}) => update(stateWithLayers, {
  palettes: { active: { $set: activePalettes } },
});

describe('getRenderedPalette', () => {
  test('returns the full rendered palette object when index is undefined', () => {
    const palette = getRenderedPalette('terra-aod', undefined, buildState());
    assert.notEqual(palette, undefined);
    assert.notEqual(palette.maps, undefined);
  });

  test('returns the palette map at the given index', () => {
    const palette = getRenderedPalette('terra-aod', 0, buildState());
    assert.notEqual(palette, undefined);
    assert.notEqual(palette.entries, undefined);
  });

  test('throws an error when the palette does not exist', () => {
    assert.throws(() => getRenderedPalette('non-existent-layer', 0, buildState()));
  });
});

describe('getPalette', () => {
  test('returns rendered palette map when no active palette exists', () => {
    const palette = getPalette('terra-aod', 0, 'active', buildState());
    assert.notEqual(palette, undefined);
    assert.notEqual(palette.entries, undefined);
  });

  test('returns custom active palette when it exists', () => {
    const result = setCustomSelector('terra-aod', 'red-1', 0, 'active', buildState());
    const testState = buildState(result);
    const palette = getPalette('terra-aod', 0, 'active', testState);
    assert.notEqual(palette, undefined);
  });

  test('defaults index to 0 when index is undefined', () => {
    const palette = getPalette('terra-aod', undefined, 'active', buildState());
    assert.notEqual(palette, undefined);
  });

  test('uses compare.activeString when group is not provided', () => {
    const palette = getPalette('terra-aod', 0, undefined, buildState());
    assert.notEqual(palette, undefined);
  });
});

describe('getPaletteLegend', () => {
  test('returns the legend of a palette', () => {
    const legend = getPaletteLegend('terra-aod', 0, 'active', buildState());
    assert.notEqual(legend, undefined);
  });
});

describe('getPaletteLegends', () => {
  test('returns an array of legends for all colormaps', () => {
    const legends = getPaletteLegends('terra-aod', 'active', buildState());
    assert.equal(Array.isArray(legends), true);
    assert.ok(legends.length > 0);
  });
});

describe('getDefaultLegend', () => {
  test('returns the legend from the rendered palette at the given index', () => {
    const legend = getDefaultLegend('terra-aod', 0, buildState());
    assert.notEqual(legend, undefined);
  });
});

describe('getCustomPalette', () => {
  test('returns the custom palette by id', () => {
    const palette = getCustomPalette('red-1', config.palettes.custom);
    assert.notEqual(palette, undefined);
    assert.notEqual(palette.colors, undefined);
  });

  test('throws an error when the custom palette does not exist', () => {
    assert.throws(() => getCustomPalette('non-existent', config.palettes.custom), /Invalid palette: non-existent/);
  });
});

describe('getCount', () => {
  test('returns the number of colormaps for a layer', () => {
    const count = getCount('terra-aod', buildState());
    assert.ok(count > 0);
  });
});

describe('getLookup', () => {
  test('returns lookup from active palette using provided group', () => {
    const result = setCustomSelector('terra-aod', 'red-1', 0, 'active', buildState());
    const testState = buildState(result);
    const lookup = getLookup('terra-aod', 'active', testState);
    assert.notEqual(lookup, undefined);
  });

  test('returns lookup using compare.activeString when group is not provided', () => {
    const result = setCustomSelector('terra-aod', 'red-1', 0, 'active', buildState());
    const testState = buildState(result);
    const lookup = getLookup('terra-aod', undefined, testState);
    assert.notEqual(lookup, undefined);
  });
});

describe('isActive', () => {
  test('returns the active palette entry when it exists', () => {
    const result = setCustomSelector('terra-aod', 'red-1', 0, 'active', buildState());
    const testState = buildState(result);
    const active = isActive('terra-aod', 'active', testState);
    assert.notEqual(active, undefined);
  });

  test('returns undefined when no active palette entry exists', () => {
    const result = isActive('terra-aod', 'active', buildState());
    assert.equal(result, undefined);
  });

  test('uses compare.activeString when group is not provided', () => {
    const result = isActive('terra-aod', undefined, buildState());
    assert.equal(result, undefined);
  });
});

describe('getKey', () => {
  test('returns empty string when palette is not active', () => {
    const key = getKey('terra-aod', 'active', buildState());
    assert.deepEqual(key, '');
  });

  test('returns palette key when custom palette is active', () => {
    const result = setCustomSelector('terra-aod', 'red-1', 0, 'active', buildState());
    const testState = buildState(result);
    const key = getKey('terra-aod', 'active', testState);
    assert.ok(key.includes('palette=red-1'));
  });

  test('returns key with min when min is set', () => {
    const result = setRange('terra-aod', { min: 1 }, 0, {}, buildState());
    const testState = buildState(result);
    const key = getKey('terra-aod', 'active', testState);
    assert.ok(key.includes('min='));
  });

  test('returns key with max when max is set', () => {
    const result = setRange('terra-aod', { max: 1 }, 0, {}, buildState());
    const testState = buildState(result);
    const key = getKey('terra-aod', 'active', testState);
    assert.ok(key.includes('max='));
  });

  test('returns key with squash when squash is set', () => {
    const result = setRange('terra-aod', { max: 1, squash: true }, 0, {}, buildState());
    const testState = buildState(result);
    const key = getKey('terra-aod', 'active', testState);
    assert.ok(key.includes('squash'));
  });

  test('returns key with noclip when noclip is set', () => {
    const result = setRange('terra-aod', { max: 1, noclip: true }, 0, {}, buildState());
    const testState = buildState(result);
    const key = getKey('terra-aod', 'active', testState);
    assert.ok(key.includes('noclip'));
  });

  test('uses compare.activeString when groupStr is not provided', () => {
    const key = getKey('terra-aod', undefined, buildState());
    assert.deepEqual(key, '');
  });
});

describe('getActivePalettes', () => {
  test('returns the active palettes for the given activeString', () => {
    const result = setCustomSelector('terra-aod', 'red-1', 0, 'active', buildState());
    const testState = buildState(result);
    const active = getActivePalettes(testState, 'active');
    assert.notEqual(active['terra-aod'], undefined);
  });
});

describe('isPaletteAllowed', () => {
  test('returns true for a layer with a non-immutable palette', () => {
    const result = isPaletteAllowed('terra-aod', config);
    assert.equal(result, true);
  });
});

describe('findIndex', () => {
  test('returns the index of a matching value in the palette entries', () => {
    const { values } = config.palettes.rendered['terra-aod'].maps[0].entries;
    const firstValue = values[0];
    const result = findIndex('terra-aod', firstValue, 0, 'active', buildState());
    assert.deepEqual(result, 0);
  });

  test('returns undefined when value is not found', () => {
    const result = findIndex('terra-aod', 'non-existent-value', 0, 'active', buildState());
    assert.equal(result, undefined);
  });
});

describe('setCustomSelector', () => {
  test('sets a custom palette and returns a lookup', () => {
    const result = setCustomSelector('terra-aod', 'red-1', 0, 'active', buildState());
    assert.notEqual(result['terra-aod'], undefined);
    assert.notEqual(result['terra-aod'].lookup, undefined);
    assert.deepEqual(result['terra-aod'].maps[0].custom, 'red-1');
  });

  test('throws an error for an invalid layer', () => {
    assert.throws(() => setCustomSelector('non-existent', 'red-1', 0, 'active', buildState()), /Invalid layer: non-existent/);
  });

  test('returns early when palette and lookup are already set to the same custom id', () => {
    const firstResult = setCustomSelector('terra-aod', 'red-1', 0, 'active', buildState());
    const secondState = buildState(firstResult);
    const secondResult = setCustomSelector('terra-aod', 'red-1', 0, 'active', secondState);
    assert.deepEqual(secondResult['terra-aod'].maps[0].custom, 'red-1');
  });

  test('defaults index to 0 when index is undefined', () => {
    const result = setCustomSelector('terra-aod', 'red-1', undefined, 'active', buildState());
    assert.deepEqual(result['terra-aod'].maps[0].custom, 'red-1');
  });
});

describe('setRange', () => {
  test('sets min value and produces a lookup', () => {
    const result = setRange('terra-aod', { min: 1 }, 0, {}, buildState());
    assert.notEqual(result['terra-aod'], undefined);
    assert.deepEqual(result['terra-aod'].maps[0].min, 1);
    assert.notEqual(result['terra-aod'].lookup, undefined);
  });

  test('sets max value and produces a lookup', () => {
    const result = setRange('terra-aod', { max: 1 }, 0, {}, buildState());
    assert.deepEqual(result['terra-aod'].maps[0].max, 1);
    assert.notEqual(result['terra-aod'].lookup, undefined);
  });

  test('sets squash and max and produces a lookup', () => {
    const result = setRange('terra-aod', { max: 1, squash: true }, 0, {}, buildState());
    assert.deepEqual(result['terra-aod'].maps[0].squash, true);
    assert.notEqual(result['terra-aod'].lookup, undefined);
  });

  test('sets noclip and max and produces a lookup', () => {
    const result = setRange('terra-aod', { max: 1, noclip: true }, 0, {}, buildState());
    assert.deepEqual(result['terra-aod'].maps[0].noclip, true);
    assert.notEqual(result['terra-aod'].lookup, undefined);
  });

  test('converts min of 0 to undefined and does not produce a lookup', () => {
    const result = setRange('terra-aod', { min: 0 }, 0, {}, buildState());
    assert.equal(result['terra-aod'], undefined);
  });

  test('converts max at last value index to undefined and does not produce a lookup', () => {
    const lastIndex = config.palettes.rendered['terra-aod'].maps[0].entries.values.length - 1;
    const result = setRange('terra-aod', { max: lastIndex }, 0, {}, buildState());
    assert.equal(result['terra-aod'], undefined);
  });

  test('defaults index to 0 when index is undefined', () => {
    const result = setRange('terra-aod', { min: 1 }, undefined, {}, buildState());
    assert.deepEqual(result['terra-aod'].maps[0].min, 1);
  });
});

describe('clearCustomSelector', () => {
  test('clears custom palette and returns palettes without layerId when no threshold', () => {
    const withCustom = setCustomSelector('terra-aod', 'red-1', 0, 'active', buildState());
    const result = clearCustomSelector('terra-aod', 0, withCustom, buildState());
    assert.equal(result['terra-aod'], undefined);
  });

  test('returns original palettes when layer has no active entry', () => {
    const palettes = {};
    const result = clearCustomSelector('terra-aod', 0, palettes, buildState());
    assert.deepEqual(result, palettes);
  });

  test('returns original palettes when no custom is set', () => {
    const terraAOD = assign({}, config.palettes.rendered['terra-aod']);
    const palettes = { 'terra-aod': terraAOD };
    const result = clearCustomSelector('terra-aod', 0, palettes, buildState());
    assert.deepEqual(result, palettes);
  });

  test('defaults index to 0 when index is undefined', () => {
    const withCustom = setCustomSelector('terra-aod', 'red-1', 0, 'active', buildState());
    const result = clearCustomSelector('terra-aod', undefined, withCustom, buildState());
    assert.equal(result['terra-aod'], undefined);
  });
});

describe('initDisabledSelector', () => {
  test('sets disabled array from hyphen-separated string', () => {
    const result = initDisabledSelector('terra-aod', '0-1', 0, {}, buildState());
    assert.notEqual(result, undefined);
  });

  test('sets empty disabled array when disabledStr is empty string', () => {
    const result = initDisabledSelector('terra-aod', '', 0, {}, buildState());
    assert.notEqual(result, undefined);
  });

  test('sets empty disabled array when disabledStr is null', () => {
    const result = initDisabledSelector('terra-aod', null, 0, {}, buildState());
    assert.notEqual(result, undefined);
  });
});

describe('setDisabledSelector', () => {
  test('adds a classIndex to the disabled array when not already present', () => {
    const result = setDisabledSelector('terra-aod', 0, 0, {}, buildState());
    assert.notEqual(result, undefined);
  });

  test('removes a classIndex from the disabled array when already present', () => {
    const firstResult = setDisabledSelector('terra-aod', 0, 0, {}, buildState());
    const firstState = buildState(firstResult);
    const secondResult = setDisabledSelector('terra-aod', 0, 0, firstResult, firstState);
    assert.notEqual(secondResult, undefined);
  });

  test('sets disabled to empty array when classIndex is NaN', () => {
    const result = setDisabledSelector('terra-aod', NaN, 0, {}, buildState());
    assert.notEqual(result, undefined);
  });
});

describe('refreshDisabledSelector', () => {
  test('returns palettes with layerId when min is set and disabled array is non-empty', () => {
    const withMin = setRange('terra-aod', { min: 1 }, 0, {}, buildState());
    const testState = buildState(withMin);
    const result = refreshDisabledSelector('terra-aod', [0], 0, cloneDeep(withMin), testState);
    assert.notEqual(result['terra-aod'], undefined);
    assert.notEqual(result['terra-aod'].lookup, undefined);
  });

  test('returns palettes without layerId when no lookup condition is met', () => {
    const result = refreshDisabledSelector('terra-aod', [], 0, {}, buildState());
    assert.equal(result['terra-aod'], undefined);
  });
});
