import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, mockImplementationOnce, rejects, resolves, returns } from '#test/mock';
mock.module('./selectors', {
  cache: true,
  exports: { getCollectionsUrl: mock.fn(), getConceptUrl: mock.fn() },
});
mock.module('../../util/cmr', {
  cache: true,
  exports: { cmrFetch: mock.fn() },
});

const {
  selectCollection,
  fetchAvailableTools,
  validateLayersConceptIds,
} = require('./actions');
const {
  SELECT_COLLECTION,
  SET_AVAILABLE_TOOLS,
  SET_VALID_LAYERS_CONCEPTIDS,
} = require('./constants');
const { getCollectionsUrl, getConceptUrl } = require('./selectors');
const { cmrFetch } = require('../../util/cmr');

describe('selectCollection', () => {
  it('returns the correct action object', () => {
    const result = selectCollection('C1234-PODAAC', 'layer-1');
    assert.deepEqual(result, {
      type: SELECT_COLLECTION,
      conceptId: 'C1234-PODAAC',
      layerId: 'layer-1',
    });
  });

  it('handles undefined arguments', () => {
    const result = selectCollection(undefined, undefined);
    assert.deepEqual(result, {
      type: SELECT_COLLECTION,
      conceptId: undefined,
      layerId: undefined,
    });
  });
});

describe('fetchAvailableTools', () => {
  let dispatch;
  let getState;

  beforeEach(() => {
    dispatch = mock.fn();
    mock.method(console, 'error', () => {});
  });

  afterEach(() => {
    clearAllMocks();
  });

  it('dispatches SET_AVAILABLE_TOOLS with tools on success', async () => {
    const mockState = {
      config: {
        features: {
          smartHandoffs: [
            { conceptId: 'T1000', toolName: 'ToolA' },
            { conceptId: 'T2000', toolName: 'ToolB' },
          ],
        },
      },
    };
    getState = mock.fn(returns(mockState));

    getConceptUrl.mock.mockImplementation(() => (conceptId) => `https://cmr.nasa.gov/concept/${conceptId}`);

    mockImplementationOnce(
      cmrFetch,
      resolves({ json: async () => ({ PotentialAction: { actionA: true } }) }),
    );
    mockImplementationOnce(
      cmrFetch,
      resolves({ json: async () => ({ PotentialAction: { actionB: false } }) }),
    );

    await fetchAvailableTools()(dispatch, getState);

    assertCalledWith(dispatch, {
      type: SET_AVAILABLE_TOOLS,
      availableTools: [
        { name: 'ToolA', action: { actionA: true } },
        { name: 'ToolB', action: { actionB: false } },
      ],
      requestFailed: false,
    });
  });

  it('dispatches SET_AVAILABLE_TOOLS with empty tools and requestFailed true on error', async () => {
    const mockState = {
      config: {
        features: {
          smartHandoffs: [{ conceptId: 'T1000', toolName: 'ToolA' }],
        },
      },
    };
    getState = mock.fn(returns(mockState));
    getConceptUrl.mock.mockImplementation(() => () => 'https://cmr.nasa.gov/concept/T1000');
    mockImplementationOnce(cmrFetch, rejects(new Error('Network failure')));

    await fetchAvailableTools()(dispatch, getState);

    assert.ok(console.error.mock.callCount() > 0);
    assertCalledWith(dispatch, {
      type: SET_AVAILABLE_TOOLS,
      availableTools: [],
      requestFailed: true,
    });
  });

  it('dispatches SET_AVAILABLE_TOOLS with empty arrays when smartHandoffs is empty', async () => {
    const mockState = {
      config: {
        features: {
          smartHandoffs: [],
        },
      },
    };
    getState = mock.fn(returns(mockState));
    getConceptUrl.mock.mockImplementation(() => () => '');

    await fetchAvailableTools()(dispatch, getState);

    assertCalledWith(dispatch, {
      type: SET_AVAILABLE_TOOLS,
      availableTools: [],
      requestFailed: false,
    });
  });
});

describe('validateLayersConceptIds', () => {
  let dispatch;
  let getState;

  beforeEach(() => {
    dispatch = mock.fn();
    mock.method(console, 'error', () => {});
  });

  afterEach(() => {
    clearAllMocks();
  });

  it('dispatches SET_VALID_LAYERS_CONCEPTIDS with valid layers on success', async () => {
    const mockState = {
      smartHandoffs: {
        validatedConceptIds: {},
      },
    };
    getState = mock.fn(returns(mockState));

    const layers = [
      { id: 'layer-1', conceptIds: [{ value: 'C1000' }, { value: 'C2000' }] },
    ];

    getCollectionsUrl.mock.mockImplementation(() => (id) => `https://cmr.nasa.gov/collections/${id}`);

    mockImplementationOnce(cmrFetch, resolves({ json: async () => ({ feed: { entry: [{ id: 'C1000' }] } }) }));
    mockImplementationOnce(cmrFetch, resolves({ json: async () => ({ feed: { entry: [] } }) }));

    await validateLayersConceptIds(layers)(dispatch, getState);

    assertCalledWith(dispatch, {
      type: SET_VALID_LAYERS_CONCEPTIDS,
      validatedLayers: [layers[0]],
      validatedConceptIds: { C1000: true, C2000: false },
      requestFailed: false,
    });
  });

  it('skips fetching for already validated concept IDs', async () => {
    const mockState = {
      smartHandoffs: {
        validatedConceptIds: { C1000: true },
      },
    };
    getState = mock.fn(returns(mockState));

    const layers = [
      { id: 'layer-1', conceptIds: [{ value: 'C1000' }] },
    ];

    getCollectionsUrl.mock.mockImplementation(() => (id) => `https://cmr.nasa.gov/collections/${id}`);

    await validateLayersConceptIds(layers)(dispatch, getState);

    assert.equal(cmrFetch.mock.callCount(), 0);
    assertCalledWith(dispatch, {
      type: SET_VALID_LAYERS_CONCEPTIDS,
      validatedLayers: [layers[0]],
      validatedConceptIds: { C1000: true },
      requestFailed: false,
    });
  });

  it('excludes layers with no valid concept IDs', async () => {
    const mockState = {
      smartHandoffs: {
        validatedConceptIds: {},
      },
    };
    getState = mock.fn(returns(mockState));

    const layers = [
      { id: 'layer-1', conceptIds: [{ value: 'C9999' }] },
    ];

    getCollectionsUrl.mock.mockImplementation(() => (id) => `https://cmr.nasa.gov/collections/${id}`);
    mockImplementationOnce(cmrFetch, resolves({ json: async () => ({ feed: { entry: [] } }) }));

    await validateLayersConceptIds(layers)(dispatch, getState);

    assertCalledWith(dispatch, {
      type: SET_VALID_LAYERS_CONCEPTIDS,
      validatedLayers: [],
      validatedConceptIds: { C9999: false },
      requestFailed: false,
    });
  });

  it('handles layers with no conceptIds array', async () => {
    const mockState = {
      smartHandoffs: {
        validatedConceptIds: {},
      },
    };
    getState = mock.fn(returns(mockState));

    const layers = [{ id: 'layer-no-ids' }];

    getCollectionsUrl.mock.mockImplementation(() => (id) => `https://cmr.nasa.gov/collections/${id}`);

    await validateLayersConceptIds(layers)(dispatch, getState);

    assert.equal(cmrFetch.mock.callCount(), 0);
    assertCalledWith(dispatch, {
      type: SET_VALID_LAYERS_CONCEPTIDS,
      validatedLayers: [],
      validatedConceptIds: {},
      requestFailed: false,
    });
  });

  it('handles layers with conceptIds containing falsy values', async () => {
    const mockState = {
      smartHandoffs: {
        validatedConceptIds: {},
      },
    };
    getState = mock.fn(returns(mockState));

    const layers = [{ id: 'layer-1', conceptIds: [{ value: null }, { value: '' }] }];

    getCollectionsUrl.mock.mockImplementation(() => (id) => `https://cmr.nasa.gov/collections/${id}`);

    await validateLayersConceptIds(layers)(dispatch, getState);

    assert.equal(cmrFetch.mock.callCount(), 0);
    assertCalledWith(dispatch, {
      type: SET_VALID_LAYERS_CONCEPTIDS,
      validatedLayers: [],
      validatedConceptIds: {},
      requestFailed: false,
    });
  });

  it('dispatches SET_VALID_LAYERS_CONCEPTIDS with requestFailed true on error', async () => {
    const mockState = {
      smartHandoffs: {
        validatedConceptIds: {},
      },
    };
    getState = mock.fn(returns(mockState));

    const layers = [{ id: 'layer-1', conceptIds: [{ value: 'C1000' }] }];

    getCollectionsUrl.mock.mockImplementation(() => () => 'https://cmr.nasa.gov/collections/C1000');
    mockImplementationOnce(cmrFetch, rejects(new Error('Fetch error')));

    await validateLayersConceptIds(layers)(dispatch, getState);

    assert.ok(console.error.mock.callCount() > 0);
    assertCalledWith(dispatch, {
      type: SET_VALID_LAYERS_CONCEPTIDS,
      validatedLayers: [],
      validatedConceptIds: {},
      requestFailed: true,
    });
  });

  it('handles feed.entry missing from response gracefully', async () => {
    const mockState = {
      smartHandoffs: {
        validatedConceptIds: {},
      },
    };
    getState = mock.fn(returns(mockState));

    const layers = [{ id: 'layer-1', conceptIds: [{ value: 'C3000' }] }];

    getCollectionsUrl.mock.mockImplementation(() => (id) => `https://cmr.nasa.gov/collections/${id}`);
    mockImplementationOnce(cmrFetch, resolves({ json: async () => ({}) }));

    await validateLayersConceptIds(layers)(dispatch, getState);

    assertCalledWith(dispatch, {
      type: SET_VALID_LAYERS_CONCEPTIDS,
      validatedLayers: [],
      validatedConceptIds: { C3000: false },
      requestFailed: false,
    });
  });
});
