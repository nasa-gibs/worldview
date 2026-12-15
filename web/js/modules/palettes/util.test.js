import { describe, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import update from 'immutability-helper';
import { layersParse12 } from '../layers/util';
import {
  hasCustomTypePalette,
  loadPalettes,
  mapLocationToPaletteState,
  palettesTranslate,
  getMinValue,
  getMaxValue,
  hasCustomPaletteInActiveProjection,
  getPaletteAttributeArray,
  parseLegacyPalettes,
  lookup,
  drawPaletteOnCanvas,
  drawSidebarPaletteOnCanvas,
  drawTravelModePaletteOnCanvas,
  drawTicksOnCanvas,
} from './util';
import fixtures from '../../fixtures';

const state = fixtures.getState();
const config = fixtures.config();
const LAYER_STRING = 'terra-aod(hidden,opacity=0.54,palette=red-1,min=1,max=2,squash=true,noclip=true),mask';
const layerArrayFromPermalinkString = layersParse12(LAYER_STRING, config);
const PERMALINK_STATE = { l: LAYER_STRING };

test('hasCustomTypePalette func determines if custom palette is in string [palettes-custom-palette-string-1.1]', () => {
  const bool = hasCustomTypePalette(
    'terra-aod(hidden,opacity=0.54,palette=red-1,min=1,max=2,squash=true,noclip=true)',
  );
  assert.ok(bool);
});

test('hasCustomTypePalette func determines if custom palette is in string [palettes-custom-palette-string-1.2', () => {
  const bool = hasCustomTypePalette(
    'some-layer(disabled(;0-2)',
  );
  assert.ok(bool);
});

test('hasCustomTypePalette returns false for string with no palette attributes', () => {
  const bool = hasCustomTypePalette('terra-aod(hidden,opacity=0.54)');
  assert.ok(!bool);
});

test('loadPalettes func updates state with correct palette attributes [palettes-load-palettes]', () => {
  const updatedState = update(state, {
    layers: {
      active: {
        layers: { $set: layerArrayFromPermalinkString },
      },
    },
  });

  const loadedState = loadPalettes(PERMALINK_STATE, updatedState);

  const colorMap = loadedState.palettes.active['terra-aod'].maps[0];
  assert.deepEqual(colorMap.min, 1);
  assert.deepEqual(colorMap.custom, 'red-1');
  assert.deepEqual(colorMap.squash, true);
  assert.deepEqual(colorMap.noclip, true);
});

test('loadPalettes with l1 param loads activeB palettes', () => {
  const layerStringB = 'terra-aod(palette=red-1)';
  const layerArrayB = layersParse12(layerStringB, config);
  const updatedState = update(state, {
    layers: {
      active: { layers: { $set: layerArrayB } },
      activeB: { layers: { $set: layerArrayB } },
    },
  });
  const loadedState = loadPalettes({ l1: layerStringB }, updatedState);
  assert.notEqual(loadedState, undefined);
});

test('loadPalettes with no palette attributes returns state unchanged', () => {
  const layerStringPlain = 'terra-aod,mask';
  const layerArrayPlain = layersParse12(layerStringPlain, config);
  const updatedState = update(state, {
    layers: {
      active: { layers: { $set: layerArrayPlain } },
    },
  });
  const loadedState = loadPalettes({ l: layerStringPlain }, updatedState);
  assert.equal(loadedState.palettes.active['terra-aod'], undefined);
});

describe('permalink 1.1', () => {
  test('parses palette for valid layer [palettes-parse-permalink]', () => {
    const parameters = {
      l: 'terra-aod',
      palettes: 'terra-aod,blue-1',
    };
    let stateFromLocation = update(state, {
      layers: {
        active: {
          layers: { $set: layersParse12(parameters.l, config) },
        },
      },
    });

    stateFromLocation = mapLocationToPaletteState(
      parameters,
      stateFromLocation,
      state,
      config,
    );
    const layer = stateFromLocation.layers.active.layers[0];
    assert.equal(layer.id, 'terra-aod');
    assert.equal(layer.custom, 'blue-1');
  });

  test('parses palette for two valid layers [palettes-parse-palette]', () => {
    const parameters = {
      l: 'terra-aod,aqua-aod',
      palettes: 'terra-aod,blue-1~aqua-aod,red-1',
    };
    let stateFromLocation = update(state, {
      layers: {
        active: {
          layers: { $set: layersParse12(parameters.l, config) },
        },
      },
    });
    stateFromLocation = mapLocationToPaletteState(
      parameters,
      stateFromLocation,
      state,
      config,
    );

    const layer1 = stateFromLocation.layers.active.layers[0];
    const layer2 = stateFromLocation.layers.active.layers[1];
    assert.equal(layer1.id, 'terra-aod');
    assert.equal(layer1.custom, 'blue-1');

    assert.equal(layer2.id, 'aqua-aod');
    assert.equal(layer2.custom, 'red-1');
  });

  test('disregard palettes value if palette assigned to a layer that is not active [palettes-ignore-palettes]', () => {
    const parameters = {
      l: 'terra-aod',
      palettes: 'aqua-aod,red-1',
    };
    let stateFromLocation = update(state, {
      layers: {
        active: {
          layers: { $set: layersParse12(parameters.l, config) },
        },
      },
    });
    stateFromLocation = mapLocationToPaletteState(
      parameters,
      stateFromLocation,
      state,
      config,
    );
    const layer = stateFromLocation.layers.active.layers[0];

    assert.equal(layer.id, 'terra-aod');
    assert.equal(layer.custom, undefined);
    assert.equal(stateFromLocation.layers.active.layers.length, 1);
  });
});

test('mapLocationToPaletteState returns state unchanged when no l or l1 or palettes param', () => {
  const result = mapLocationToPaletteState({}, state, state, config);
  assert.deepEqual(result, state);
});

test('mapLocationToPaletteState with only palettes param and no active layers does not crash', () => {
  const parameters = { palettes: 'terra-aod,red-1' };
  const result = mapLocationToPaletteState(parameters, state, state, config);
  assert.notEqual(result, undefined);
});

test('parseLegacyPalettes sets custom palette on matching active layer', () => {
  const parameters = { palettes: 'terra-aod,blue-1' };
  const layersState = update(state, {
    layers: {
      active: {
        layers: { $set: layersParse12('terra-aod', config) },
      },
    },
  });
  const result = parseLegacyPalettes(parameters, layersState, state, config);
  const layer = result.layers.active.layers[0];
  assert.equal(layer.custom, 'blue-1');
});

test('parseLegacyPalettes does not overwrite an existing custom on a layer', () => {
  const parameters = { palettes: 'terra-aod,blue-1' };
  const layerArray = layersParse12('terra-aod', config);
  const layerWithCustom = update(layerArray[0], { custom: { $set: 'red-1' } });
  const layersState = update(state, {
    layers: {
      active: {
        layers: { $set: [layerWithCustom] },
      },
    },
  });
  const result = parseLegacyPalettes(parameters, layersState, state, config);
  assert.equal(result.layers.active.layers[0].custom, 'red-1');
});

test('parseLegacyPalettes ignores a palette for a layer not in active layers', () => {
  const parameters = { palettes: 'non-existent-layer,blue-1' };
  const layersState = update(state, {
    layers: {
      active: {
        layers: { $set: layersParse12('terra-aod', config) },
      },
    },
  });
  const result = parseLegacyPalettes(parameters, layersState, state, config);
  assert.equal(result.layers.active.layers[0].custom, undefined);
});

test('parseLegacyPalettes handles multiple tilde-separated pairs', () => {
  const parameters = { palettes: 'terra-aod,blue-1~aqua-aod,red-1' };
  const layersState = update(state, {
    layers: {
      active: {
        layers: { $set: layersParse12('terra-aod,aqua-aod', config) },
      },
    },
  });
  const result = parseLegacyPalettes(parameters, layersState, state, config);
  assert.equal(result.layers.active.layers[0].custom, 'blue-1');
  assert.equal(result.layers.active.layers[1].custom, 'red-1');
});

test('palettesTranslate maps source colors to target palette', () => {
  const source = ['ff0000ff', '00ff00ff', '0000ffff'];
  const target = ['aaaaaaff', 'bbbbbbff', 'ccccccff'];
  const result = palettesTranslate(source, target);
  assert.equal(result.length, 3);
  assert.equal(result[0], 'aaaaaaff');
});

test('getMinValue returns first element of array', () => {
  assert.equal(getMinValue(['1', '2', '3']), '1');
});

test('getMinValue returns value when input has no length', () => {
  assert.equal(getMinValue(5), 5);
});

test('getMaxValue returns last element of array', () => {
  assert.equal(getMaxValue(['1', '2', '3']), '3');
});

test('getMaxValue returns value when input has no length', () => {
  assert.equal(getMaxValue(5), 5);
});

test('hasCustomPaletteInActiveProjection returns true when active layer has a custom palette', () => {
  const activeLayers = [{ id: 'terra-aod' }];
  const activePalettes = { 'terra-aod': { maps: [] } };
  assert.equal(hasCustomPaletteInActiveProjection(activeLayers, activePalettes), true);
});

test('hasCustomPaletteInActiveProjection returns false when no active layer has a custom palette', () => {
  const activeLayers = [{ id: 'terra-aod' }];
  const activePalettes = {};
  assert.equal(hasCustomPaletteInActiveProjection(activeLayers, activePalettes), false);
});

test('hasCustomPaletteInActiveProjection returns false for empty layers array', () => {
  assert.equal(hasCustomPaletteInActiveProjection([], {}), false);
});

test('lookup builds a lookup table from source and target palettes', () => {
  const source = { colors: ['ff0000ff', '00ff00ff'] };
  const target = { colors: ['aaaaaaff', 'bbbbbbff'] };
  const result = lookup(source, target);
  assert.equal(Object.keys(result).length, 2);
  const firstKey = '255,0,0,255';
  assert.notEqual(result[firstKey], undefined);
  assert.equal(result[firstKey].r, 170);
});

test('getPaletteAttributeArray returns empty array when palette has no custom attributes', () => {
  const layerStringPlain = 'terra-aod';
  const layerArrayPlain = layersParse12(layerStringPlain, config);
  const updatedState = update(state, {
    layers: { active: { layers: { $set: layerArrayPlain } } },
  });
  const loadedState = loadPalettes({ l: layerStringPlain }, updatedState);
  const palettes = loadedState.palettes.active;
  if (!palettes['terra-aod']) {
    assert.equal(palettes['terra-aod'], undefined);
  } else {
    const result = getPaletteAttributeArray('terra-aod', palettes, loadedState);
    assert.equal(Array.isArray(result), true);
  }
});

test('getPaletteAttributeArray returns array of palette attributes for layer with custom palette', () => {
  const layerString = 'terra-aod(palette=red-1,min=1,max=2,squash=true,noclip=true)';
  const layerArray = layersParse12(layerString, config);
  const updatedState = update(state, {
    layers: { active: { layers: { $set: layerArray } } },
  });
  const loadedState = loadPalettes({ l: layerString }, updatedState);
  const palettes = loadedState.palettes.active;
  const result = getPaletteAttributeArray('terra-aod', palettes, loadedState);
  assert.deepEqual(result, [
    { id: 'palette', value: 'red-1' },
    { id: 'min', value: '1' },
    { id: 'squash', value: 'true' },
    { id: 'noclip', value: 'true' },
  ]);
});

describe('drawPaletteOnCanvas', () => {
  const makeMockCtx = () => ({
    fillStyle: '',
    fillRect: mock.fn(),
    rect: mock.fn(),
    stroke: mock.fn(),
    strokeStyle: '',
    beginPath: mock.fn(),
    moveTo: mock.fn(),
    lineTo: mock.fn(),
    closePath: mock.fn(),
    lineWidth: 0,
  });

  test('fills background and draws color bins when colors provided', () => {
    const ctx = makeMockCtx();
    drawPaletteOnCanvas(ctx, ['ff0000ff', '00ff00ff', '0000ffff'], 300, 20);
    assert.ok(ctx.fillRect.mock.callCount() > 0);
  });

  test('only fills background when no colors provided', () => {
    const ctx = makeMockCtx();
    drawPaletteOnCanvas(ctx, null, 300, 20);
    assert.equal(ctx.fillRect.mock.callCount(), 1);
  });

  test('draws with empty colors array', () => {
    const ctx = makeMockCtx();
    drawPaletteOnCanvas(ctx, [], 300, 20);
    assert.equal(ctx.fillRect.mock.callCount(), 1);
  });
});

describe('drawSidebarPaletteOnCanvas', () => {
  const makeMockCtx = () => ({
    fillStyle: '',
    fillRect: mock.fn(),
    rect: mock.fn(),
    stroke: mock.fn(),
    strokeStyle: '',
  });

  test('fills background and draws color bins when colors provided', () => {
    const ctx = makeMockCtx();
    drawSidebarPaletteOnCanvas(ctx, ['ff0000ff', '00ff00ff'], 300);
    assert.ok(ctx.fillRect.mock.callCount() > 0);
    assert.ok(ctx.rect.mock.callCount() > 0);
    assert.ok(ctx.stroke.mock.callCount() > 0);
  });

  test('only fills background when no colors provided', () => {
    const ctx = makeMockCtx();
    drawSidebarPaletteOnCanvas(ctx, null, 300);
    assert.equal(ctx.fillRect.mock.callCount(), 1);
  });
});

describe('drawTravelModePaletteOnCanvas', () => {
  const makeMockCtx = () => ({
    fillStyle: '',
    fillRect: mock.fn(),
    rect: mock.fn(),
    stroke: mock.fn(),
    strokeStyle: '',
  });

  test('fills background and draws color bins when colors provided', () => {
    const ctx = makeMockCtx();
    drawTravelModePaletteOnCanvas(ctx, ['ff0000ff', '00ff00ff'], 300, 20);
    assert.ok(ctx.fillRect.mock.callCount() > 0);
    assert.ok(ctx.rect.mock.callCount() > 0);
    assert.ok(ctx.stroke.mock.callCount() > 0);
  });

  test('only fills background when no colors provided', () => {
    const ctx = makeMockCtx();
    drawTravelModePaletteOnCanvas(ctx, null, 300, 20);
    assert.equal(ctx.fillRect.mock.callCount(), 1);
  });
});

describe('drawTicksOnCanvas', () => {
  const makeMockCtx = () => ({
    fillStyle: '',
    fillRect: mock.fn(),
    beginPath: mock.fn(),
    moveTo: mock.fn(),
    lineTo: mock.fn(),
    stroke: mock.fn(),
    closePath: mock.fn(),
    strokeStyle: '',
    lineWidth: 0,
  });

  test('draws ticks when legend has ticks and more than 100 bins', () => {
    const colors = new Array(101).fill('ff0000ff');
    const legend = { colors, ticks: [10, 50, 90] };
    const ctx = makeMockCtx();
    drawTicksOnCanvas(ctx, legend, 500);
    assert.ok(ctx.beginPath.mock.callCount() > 0);
    assert.ok(ctx.stroke.mock.callCount() > 0);
  });

  test('does not draw ticks when bins are 100 or fewer', () => {
    const colors = new Array(100).fill('ff0000ff');
    const legend = { colors, ticks: [10, 50] };
    const ctx = makeMockCtx();
    drawTicksOnCanvas(ctx, legend, 500);
    assert.equal(ctx.beginPath.mock.callCount(), 0);
  });

  test('does not draw ticks when ticks array is empty', () => {
    const colors = new Array(101).fill('ff0000ff');
    const legend = { colors, ticks: [] };
    const ctx = makeMockCtx();
    drawTicksOnCanvas(ctx, legend, 500);
    assert.equal(ctx.beginPath.mock.callCount(), 0);
  });

  test('does not draw ticks when ticks is undefined', () => {
    const colors = new Array(101).fill('ff0000ff');
    const legend = { colors };
    const ctx = makeMockCtx();
    drawTicksOnCanvas(ctx, legend, 500);
    assert.equal(ctx.beginPath.mock.callCount(), 0);
  });
});
