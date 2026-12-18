import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  smartHandoffReducer,
  initialState,
  getInitialState,
} from './reducer';
import {
  SELECT_COLLECTION,
  SET_AVAILABLE_TOOLS,
  SET_VALID_LAYERS_CONCEPTIDS,
} from './constants';

describe('initialState', () => {
  it('has the correct default shape', () => {
    assert.deepEqual(initialState, {
      conceptId: null,
      layerId: null,
      availableTools: [],
      validatedLayers: [],
      validatedConceptIds: {},
      isLoadingTools: true,
      isValidatingCollections: true,
      requestFailed: false,
    });
  });
});

describe('getInitialState', () => {
  it('merges initialState with configuredTools from config', () => {
    const config = {
      features: {
        smartHandoffs: [{ conceptId: 'T1000', toolName: 'ToolA' }],
      },
    };
    const result = getInitialState(config);
    assert.deepEqual(result, {
      ...initialState,
      configuredTools: config.features.smartHandoffs,
    });
  });

  it('sets configuredTools to an empty array when smartHandoffs is empty', () => {
    const config = { features: { smartHandoffs: [] } };
    const result = getInitialState(config);
    assert.deepEqual(result.configuredTools, []);
  });
});

describe('smartHandoffReducer', () => {
  it('returns initialState when called with no arguments', () => {
    const result = smartHandoffReducer(undefined, {});
    assert.deepEqual(result, initialState);
  });

  it('returns current state for an unknown action type', () => {
    const state = { ...initialState, conceptId: 'C9999' };
    const result = smartHandoffReducer(state, { type: 'UNKNOWN_ACTION' });
    assert.equal(result, state);
  });

  describe('SELECT_COLLECTION', () => {
    it('sets conceptId and layerId from the action', () => {
      const action = {
        type: SELECT_COLLECTION,
        conceptId: 'C1234-PODAAC',
        layerId: 'layer-abc',
      };
      const result = smartHandoffReducer(initialState, action);
      assert.equal(result.conceptId, 'C1234-PODAAC');
      assert.equal(result.layerId, 'layer-abc');
    });

    it('preserves the rest of the state', () => {
      const action = {
        type: SELECT_COLLECTION,
        conceptId: 'C1234-PODAAC',
        layerId: 'layer-abc',
      };
      const result = smartHandoffReducer(initialState, action);
      assert.deepEqual(result.availableTools, initialState.availableTools);
      assert.deepEqual(result.validatedLayers, initialState.validatedLayers);
      assert.equal(result.isLoadingTools, initialState.isLoadingTools);
      assert.equal(result.isValidatingCollections, initialState.isValidatingCollections);
      assert.equal(result.requestFailed, initialState.requestFailed);
    });

    it('overwrites a previously set conceptId and layerId', () => {
      const stateWithSelection = {
        ...initialState,
        conceptId: 'C0000',
        layerId: 'old-layer',
      };
      const action = {
        type: SELECT_COLLECTION,
        conceptId: 'C9999',
        layerId: 'new-layer',
      };
      const result = smartHandoffReducer(stateWithSelection, action);
      assert.equal(result.conceptId, 'C9999');
      assert.equal(result.layerId, 'new-layer');
    });
  });

  describe('SET_AVAILABLE_TOOLS', () => {
    it('sets availableTools, sets isLoadingTools to false, and sets requestFailed', () => {
      const tools = [{ name: 'ToolA', action: {} }];
      const action = {
        type: SET_AVAILABLE_TOOLS,
        availableTools: tools,
        requestFailed: false,
      };
      const result = smartHandoffReducer(initialState, action);
      assert.deepEqual(result.availableTools, tools);
      assert.equal(result.isLoadingTools, false);
      assert.equal(result.requestFailed, false);
    });

    it('sets requestFailed to true when the request failed', () => {
      const action = {
        type: SET_AVAILABLE_TOOLS,
        availableTools: [],
        requestFailed: true,
      };
      const result = smartHandoffReducer(initialState, action);
      assert.equal(result.requestFailed, true);
      assert.equal(result.isLoadingTools, false);
      assert.deepEqual(result.availableTools, []);
    });

    it('preserves the rest of the state', () => {
      const action = {
        type: SET_AVAILABLE_TOOLS,
        availableTools: [],
        requestFailed: false,
      };
      const result = smartHandoffReducer(initialState, action);
      assert.equal(result.conceptId, initialState.conceptId);
      assert.equal(result.layerId, initialState.layerId);
      assert.deepEqual(result.validatedLayers, initialState.validatedLayers);
      assert.equal(result.isValidatingCollections, initialState.isValidatingCollections);
    });
  });

  describe('SET_VALID_LAYERS_CONCEPTIDS', () => {
    it('sets validatedLayers, validatedConceptIds, sets isValidatingCollections to false, and sets requestFailed', () => {
      const validatedLayers = [{ id: 'layer-1' }];
      const validatedConceptIds = { C1000: true, C2000: false };
      const action = {
        type: SET_VALID_LAYERS_CONCEPTIDS,
        validatedLayers,
        validatedConceptIds,
        requestFailed: false,
      };
      const result = smartHandoffReducer(initialState, action);
      assert.deepEqual(result.validatedLayers, validatedLayers);
      assert.deepEqual(result.validatedConceptIds, validatedConceptIds);
      assert.equal(result.isValidatingCollections, false);
      assert.equal(result.requestFailed, false);
    });

    it('sets requestFailed to true when the request failed', () => {
      const action = {
        type: SET_VALID_LAYERS_CONCEPTIDS,
        validatedLayers: [],
        validatedConceptIds: {},
        requestFailed: true,
      };
      const result = smartHandoffReducer(initialState, action);
      assert.equal(result.requestFailed, true);
      assert.equal(result.isValidatingCollections, false);
    });

    it('preserves the rest of the state', () => {
      const action = {
        type: SET_VALID_LAYERS_CONCEPTIDS,
        validatedLayers: [],
        validatedConceptIds: {},
        requestFailed: false,
      };
      const result = smartHandoffReducer(initialState, action);
      assert.equal(result.conceptId, initialState.conceptId);
      assert.equal(result.layerId, initialState.layerId);
      assert.deepEqual(result.availableTools, initialState.availableTools);
      assert.equal(result.isLoadingTools, initialState.isLoadingTools);
    });
  });
});
