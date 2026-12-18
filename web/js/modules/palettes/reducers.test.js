import { test } from 'node:test';
import assert from 'node:assert/strict';
import update from 'immutability-helper';
import { getInitialPaletteState, paletteReducer, defaultPaletteState } from './reducers';
import fixtures from '../../fixtures';
import {
  SET_THRESHOLD_RANGE_SQUASH_AND_NOCLIP,
  CLEAR_CUSTOM,
  SET_CUSTOM,
  REQUEST_PALETTE_START,
  BULK_PALETTE_RENDERING_SUCCESS,
  BULK_PALETTE_PRELOADING_SUCCESS,
  REQUEST_PALETTE_SUCCESS,
  LOADED_CUSTOM_PALETTES,
  SET_DISABLED_CLASSIFICATION,
} from './constants';
import { INIT_SECOND_LAYER_GROUP, SYNC_SECOND_LAYER_GROUP } from '../layers/constants';

const config = fixtures.config();

test('SET_THRESHOLD_RANGE_SQUASH_AND_NOCLIP action updates active palette Object [palettes-reducer-threshold]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: SET_THRESHOLD_RANGE_SQUASH_AND_NOCLIP,
    layerId: 'terra-aod',
    groupName: 'active',
    palettes: { 'terra-aod': config.palettes.rendered['terra-aod'] },
  });
  assert.deepEqual(initialPaletteState.active['terra-aod'], undefined);
  assert.notEqual(response.active['terra-aod'], undefined);
});

test('BULK_PALETTE_RENDERING_SUCCESS action merges rendered palettes with new palettes from action [palettes-reducer-bulk-render]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const updatedState = update(initialPaletteState, {
    rendered: { $set: { 'test-1': 'test-1' } },
  });
  const response = paletteReducer(updatedState, {
    type: BULK_PALETTE_RENDERING_SUCCESS,
    id: 'test-2',
    rendered: { 'test-2': 'test-2' },
  });
  assert.equal(updatedState.rendered['test-2'], undefined);
  assert.deepEqual(updatedState.rendered['test-1'], 'test-1');
  assert.deepEqual(response.rendered['test-2'], 'test-2');
  assert.deepEqual(response.rendered['test-1'], 'test-1');
});

test('CLEAR_CUSTOM action updates active palette Object [palettes-reducer-clear-custom]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: CLEAR_CUSTOM,
    layerId: 'terra-aod',
    groupName: 'active',
    palettes: { 'terra-aod': config.palettes.rendered['terra-aod'] },
  });
  assert.deepEqual(initialPaletteState.active['terra-aod'], undefined);
  assert.notEqual(response.active['terra-aod'], undefined);
});

test('SET_CUSTOM action updates active palette Object [palettes-reducer-set-custom]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: SET_CUSTOM,
    layerId: 'terra-aod',
    groupName: 'active',
    palettes: { 'terra-aod': config.palettes.rendered['terra-aod'] },
  });
  assert.deepEqual(initialPaletteState.active['terra-aod'], undefined);
  assert.notEqual(response.active['terra-aod'], undefined);
});

test('INIT_SECOND_LAYER_GROUP action updates active palette Object [palettes-reducer-second-layer-group]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const previousState = update(initialPaletteState, {
    active: { $set: { test: 'tests' } },
  });
  const response = paletteReducer(previousState, {
    type: INIT_SECOND_LAYER_GROUP,
    layerId: 'terra-aod',
    groupName: 'active',
    palettes: { 'terra-aod': config.palettes.rendered['terra-aod'] },
  });
  assert.equal(previousState.activeB.test, undefined);
  assert.deepEqual(response.activeB.test, 'tests');
});

test('REQUEST_PALETTE_START action updates active palette Object [palettes-reducer-request-palette]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: REQUEST_PALETTE_START,
    id: 'test',
  });
  assert.equal(initialPaletteState.isLoading.test, undefined);
  assert.ok(response.isLoading.test);
});

test('REQUEST_PALETTE_SUCCESS action updates active palette Object [palettes-reducer-success]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: REQUEST_PALETTE_SUCCESS,
    id: 'test',
    response: 'test-response',
  });
  assert.equal(initialPaletteState.rendered.test, undefined);
  assert.deepEqual(response.rendered.test, 'test-response');
});

test('BULK_PALETTE_PRELOADING_SUCCESS action merges tourStoryPalettes [palettes-reducer-bulk-preload]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: BULK_PALETTE_PRELOADING_SUCCESS,
    tourStoryPalettes: { 'story-1': 'story-1' },
  });
  assert.equal(initialPaletteState.tourStoryPalettes['story-1'], undefined);
  assert.deepEqual(response.tourStoryPalettes['story-1'], 'story-1');
});

test('BULK_PALETTE_PRELOADING_SUCCESS action merges with existing tourStoryPalettes [palettes-reducer-bulk-preload-merge]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const stateWithExisting = update(initialPaletteState, {
    tourStoryPalettes: { $set: { 'story-1': 'story-1' } },
  });
  const response = paletteReducer(stateWithExisting, {
    type: BULK_PALETTE_PRELOADING_SUCCESS,
    tourStoryPalettes: { 'story-2': 'story-2' },
  });
  assert.deepEqual(response.tourStoryPalettes['story-1'], 'story-1');
  assert.deepEqual(response.tourStoryPalettes['story-2'], 'story-2');
});

test('BULK_PALETTE_PRELOADING_SUCCESS action with empty tourStoryPalettes [palettes-reducer-bulk-preload-empty]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: BULK_PALETTE_PRELOADING_SUCCESS,
  });
  assert.deepEqual(response.tourStoryPalettes, {});
});

test('BULK_PALETTE_RENDERING_SUCCESS action with empty rendered [palettes-reducer-bulk-render-empty]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: BULK_PALETTE_RENDERING_SUCCESS,
  });
  assert.notEqual(response.rendered, undefined);
});

test('REQUEST_PALETTE_SUCCESS action removes id from isLoading [palettes-reducer-success-loading]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const stateWithLoading = update(initialPaletteState, {
    isLoading: { $set: { test: true } },
  });
  const response = paletteReducer(stateWithLoading, {
    type: REQUEST_PALETTE_SUCCESS,
    id: 'test',
    response: 'test-response',
  });
  assert.ok(stateWithLoading.isLoading.test);
  assert.equal(response.isLoading.test, undefined);
});

test('INIT_SECOND_LAYER_GROUP action does not overwrite existing activeB [palettes-reducer-second-layer-group-no-overwrite]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const previousState = update(initialPaletteState, {
    active: { $set: { 'terra-aod': 'active-value' } },
    activeB: { $set: { 'aqua-cr': 'existing-b-value' } },
  });
  const response = paletteReducer(previousState, {
    type: INIT_SECOND_LAYER_GROUP,
  });
  assert.deepEqual(response.activeB['aqua-cr'], 'existing-b-value');
  assert.equal(response.activeB['terra-aod'], undefined);
});

test('SYNC_SECOND_LAYER_GROUP action merges active into activeB with B taking precedence [palettes-reducer-sync]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const previousState = update(initialPaletteState, {
    active: { $set: { 'terra-aod': 'from-a', 'shared-layer': 'a-value' } },
    activeB: { $set: { 'aqua-cr': 'from-b', 'shared-layer': 'b-value' } },
  });
  const response = paletteReducer(previousState, {
    type: SYNC_SECOND_LAYER_GROUP,
  });
  assert.deepEqual(response.activeB['terra-aod'], 'from-a');
  assert.deepEqual(response.activeB['aqua-cr'], 'from-b');
  assert.deepEqual(response.activeB['shared-layer'], 'b-value');
});

test('SYNC_SECOND_LAYER_GROUP action deep clones active and activeB [palettes-reducer-sync-clone]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const previousState = update(initialPaletteState, {
    active: { $set: { 'terra-aod': { nested: 'value' } } },
    activeB: { $set: {} },
  });
  const response = paletteReducer(previousState, {
    type: SYNC_SECOND_LAYER_GROUP,
  });
  assert.deepEqual(response.activeB['terra-aod'], { nested: 'value' });
  assert.notEqual(response.activeB['terra-aod'], previousState.active['terra-aod']);
});

test('SET_DISABLED_CLASSIFICATION action updates active palette Object [palettes-reducer-disabled-classification]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: SET_DISABLED_CLASSIFICATION,
    layerId: 'terra-aod',
    groupName: 'active',
    palettes: { 'terra-aod': config.palettes.rendered['terra-aod'] },
  });
  assert.deepEqual(initialPaletteState.active['terra-aod'], undefined);
  assert.notEqual(response.active['terra-aod'], undefined);
});

test('SET_DISABLED_CLASSIFICATION action updates activeB when groupName is activeB [palettes-reducer-disabled-classification-b]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: SET_DISABLED_CLASSIFICATION,
    layerId: 'terra-aod',
    groupName: 'activeB',
    palettes: { 'terra-aod': config.palettes.rendered['terra-aod'] },
  });
  assert.deepEqual(initialPaletteState.activeB['terra-aod'], undefined);
  assert.notEqual(response.activeB['terra-aod'], undefined);
});

test('CLEAR_CUSTOM action with no palettes sets empty object [palettes-reducer-clear-custom-empty]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: CLEAR_CUSTOM,
    groupName: 'active',
  });
  assert.deepEqual(response.active, {});
});

test('SET_CUSTOM action updates activeB when groupName is activeB [palettes-reducer-set-custom-b]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: SET_CUSTOM,
    layerId: 'terra-aod',
    groupName: 'activeB',
    palettes: { 'terra-aod': config.palettes.rendered['terra-aod'] },
  });
  assert.deepEqual(initialPaletteState.activeB['terra-aod'], undefined);
  assert.notEqual(response.activeB['terra-aod'], undefined);
});

test('LOADED_CUSTOM_PALETTES action updates custom palettes [palettes-reducer-loaded-custom]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const newCustom = { 'my-custom': { colors: ['ff0000ff'] } };
  const response = paletteReducer(initialPaletteState, {
    type: LOADED_CUSTOM_PALETTES,
    custom: newCustom,
  });
  assert.deepEqual(response.custom['my-custom'], { colors: ['ff0000ff'] });
});

test('LOADED_CUSTOM_PALETTES action with no custom sets empty object [palettes-reducer-loaded-custom-empty]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const stateWithCustom = update(initialPaletteState, {
    custom: { $set: { 'red-1': config.palettes.custom['red-1'] } },
  });
  const response = paletteReducer(stateWithCustom, {
    type: LOADED_CUSTOM_PALETTES,
  });
  assert.deepEqual(response.custom, {});
});

test('default case returns existing state unchanged [palettes-reducer-default]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: 'UNKNOWN_ACTION_TYPE',
  });
  assert.equal(response, initialPaletteState);
});

test('paletteReducer uses defaultPaletteState when no state is provided [palettes-reducer-default-state]', () => {
  const response = paletteReducer(undefined, { type: 'UNKNOWN_ACTION_TYPE' });
  assert.deepEqual(response, defaultPaletteState);
});

test('getInitialPaletteState returns defaultPaletteState shape when config is empty [palettes-reducer-initial-empty]', () => {
  const response = getInitialPaletteState({});
  assert.deepEqual(response.rendered, {});
  assert.deepEqual(response.custom, {});
  assert.deepEqual(response.active, {});
  assert.deepEqual(response.activeB, {});
  assert.deepEqual(response.isLoading, {});
  assert.deepEqual(response.tourStoryPalettes, {});
});

test('getInitialPaletteState populates rendered and custom from config [palettes-reducer-initial-config]', () => {
  const response = getInitialPaletteState(config);
  assert.deepEqual(response.rendered, config.palettes.rendered);
  assert.deepEqual(response.custom, config.palettes.custom);
});

test('groupName defaults to active when not provided in action [palettes-reducer-groupname-default]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: SET_CUSTOM,
    layerId: 'terra-aod',
    palettes: { 'terra-aod': config.palettes.rendered['terra-aod'] },
  });
  assert.notEqual(response.active['terra-aod'], undefined);
  assert.equal(response.activeB['terra-aod'], undefined);
});

test('SET_THRESHOLD_RANGE_SQUASH_AND_NOCLIP action updates activeB when groupName is activeB [palettes-reducer-threshold-b]', () => {
  const initialPaletteState = getInitialPaletteState(config);
  const response = paletteReducer(initialPaletteState, {
    type: SET_THRESHOLD_RANGE_SQUASH_AND_NOCLIP,
    layerId: 'terra-aod',
    groupName: 'activeB',
    palettes: { 'terra-aod': config.palettes.rendered['terra-aod'] },
  });
  assert.deepEqual(initialPaletteState.activeB['terra-aod'], undefined);
  assert.notEqual(response.activeB['terra-aod'], undefined);
});
