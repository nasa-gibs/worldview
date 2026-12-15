import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';
mock.module('../layers/selectors', {
  cache: true,
  exports: { getActiveLayers: mock.fn(), memoizedAvailable: mock.fn() },
});
mock.module('../../util/cmr', {
  cache: true,
  exports: {
    buildGranulesUrl: mock.fn(),
    buildCollectionsUrl: mock.fn(),
    buildConceptUrl: mock.fn(),
  },
});

const {
  getBaseCmrUrl,
  getGranulesUrl,
  getCollectionsUrl,
  getConceptUrl,
  getValidLayersForHandoffs,
} = require('./selectors');
const { getActiveLayers, memoizedAvailable } = require('../layers/selectors');
const { buildGranulesUrl, buildCollectionsUrl, buildConceptUrl } = require('../../util/cmr');

const mockState = {
  config: {
    features: {
      cmr: {
        url: 'https://cmr.nasa.gov',
      },
    },
  },
  proj: {
    id: 'geographic',
  },
};

describe('getBaseCmrUrl', () => {
  it('returns the CMR base URL from state', () => {
    assert.equal(getBaseCmrUrl(mockState), 'https://cmr.nasa.gov');
  });
});

describe('getGranulesUrl', () => {
  it('returns a function', () => {
    const result = getGranulesUrl(mockState);
    assert.equal(typeof result, 'function');
  });

  it('calls buildGranulesUrl with the base URL and provided params', () => {
    buildGranulesUrl.mock.mockImplementation(() => 'https://cmr.nasa.gov/granules?foo=bar');
    const getUrl = getGranulesUrl(mockState);
    const result = getUrl({ foo: 'bar' });
    assertCalledWith(buildGranulesUrl, 'https://cmr.nasa.gov', { foo: 'bar' });
    assert.equal(result, 'https://cmr.nasa.gov/granules?foo=bar');
  });

  it('calls buildGranulesUrl with empty params by default', () => {
    buildGranulesUrl.mock.mockImplementation(() => 'https://cmr.nasa.gov/granules');
    const getUrl = getGranulesUrl(mockState);
    const result = getUrl();
    assertCalledWith(buildGranulesUrl, 'https://cmr.nasa.gov', {});
    assert.equal(result, 'https://cmr.nasa.gov/granules');
  });
});

describe('getCollectionsUrl', () => {
  it('returns a function', () => {
    const result = getCollectionsUrl(mockState);
    assert.equal(typeof result, 'function');
  });

  it('calls buildCollectionsUrl with the base URL and provided id', () => {
    buildCollectionsUrl.mock.mockImplementation(() => 'https://cmr.nasa.gov/collections/C1000');
    const getUrl = getCollectionsUrl(mockState);
    const result = getUrl('C1000');
    assertCalledWith(buildCollectionsUrl, 'https://cmr.nasa.gov', 'C1000');
    assert.equal(result, 'https://cmr.nasa.gov/collections/C1000');
  });

  it('passes undefined id to buildCollectionsUrl when not provided', () => {
    buildCollectionsUrl.mock.mockImplementation(() => 'https://cmr.nasa.gov/collections/undefined');
    const getUrl = getCollectionsUrl(mockState);
    getUrl(undefined);
    assertCalledWith(buildCollectionsUrl, 'https://cmr.nasa.gov', undefined);
  });
});

describe('getConceptUrl', () => {
  it('returns a function', () => {
    const result = getConceptUrl(mockState);
    assert.equal(typeof result, 'function');
  });

  it('calls buildConceptUrl with the base URL and provided id', () => {
    buildConceptUrl.mock.mockImplementation(() => 'https://cmr.nasa.gov/concepts/T1000');
    const getUrl = getConceptUrl(mockState);
    const result = getUrl('T1000');
    assertCalledWith(buildConceptUrl, 'https://cmr.nasa.gov', 'T1000');
    assert.equal(result, 'https://cmr.nasa.gov/concepts/T1000');
  });

  it('passes undefined id to buildConceptUrl when not provided', () => {
    buildConceptUrl.mock.mockImplementation(() => 'https://cmr.nasa.gov/concepts/undefined');
    const getUrl = getConceptUrl(mockState);
    getUrl(undefined);
    assertCalledWith(buildConceptUrl, 'https://cmr.nasa.gov', undefined);
  });
});

describe('getValidLayersForHandoffs', () => {
  afterEach(() => {
    clearAllMocks();
  });

  const makeLayer = (overrides = {}) => ({
    id: 'layer-1',
    projections: { geographic: {} },
    disableSmartHandoff: false,
    conceptIds: [{ type: 'STD', value: 'C1000', version: '1' }],
    ...overrides,
  });

  it('returns layers that are available, in projection, not disabled, and have valid conceptIds', () => {
    const layer = makeLayer();
    getActiveLayers.mock.mockImplementation(returns([layer]));
    memoizedAvailable.mock.mockImplementation(returns(() => true));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, [layer]);
  });

  it('excludes layers that are not available', () => {
    const layer = makeLayer();
    getActiveLayers.mock.mockImplementation(returns([layer]));
    memoizedAvailable.mock.mockImplementation(returns(() => false));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, []);
  });

  it('excludes layers not in the current projection', () => {
    const layer = makeLayer({ projections: { arctic: {} } });
    getActiveLayers.mock.mockImplementation(returns([layer]));
    memoizedAvailable.mock.mockImplementation(returns(() => true));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, []);
  });

  it('excludes layers with disableSmartHandoff set to true', () => {
    const layer = makeLayer({ disableSmartHandoff: true });
    getActiveLayers.mock.mockImplementation(returns([layer]));
    memoizedAvailable.mock.mockImplementation(returns(() => true));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, []);
  });

  it('excludes layers with no conceptIds', () => {
    const layer = makeLayer({ conceptIds: undefined });
    getActiveLayers.mock.mockImplementation(returns([layer]));
    memoizedAvailable.mock.mockImplementation(returns(() => true));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, []);
  });

  it('excludes layers with an empty conceptIds array', () => {
    const layer = makeLayer({ conceptIds: [] });
    getActiveLayers.mock.mockImplementation(returns([layer]));
    memoizedAvailable.mock.mockImplementation(returns(() => true));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, []);
  });

  it('excludes layers where all conceptIds are missing type', () => {
    const layer = makeLayer({ conceptIds: [{ value: 'C1000', version: '1' }] });
    getActiveLayers.mock.mockImplementation(returns([layer]));
    memoizedAvailable.mock.mockImplementation(returns(() => true));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, []);
  });

  it('excludes layers where all conceptIds are missing value', () => {
    const layer = makeLayer({ conceptIds: [{ type: 'STD', version: '1' }] });
    getActiveLayers.mock.mockImplementation(returns([layer]));
    memoizedAvailable.mock.mockImplementation(returns(() => true));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, []);
  });

  it('excludes layers where all conceptIds are missing version', () => {
    const layer = makeLayer({ conceptIds: [{ type: 'STD', value: 'C1000' }] });
    getActiveLayers.mock.mockImplementation(returns([layer]));
    memoizedAvailable.mock.mockImplementation(returns(() => true));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, []);
  });

  it('includes a layer if at least one conceptId has all required fields', () => {
    const layer = makeLayer({
      conceptIds: [
        { type: 'STD', value: 'C1000', version: '1' },
        { value: 'C2000' },
      ],
    });
    getActiveLayers.mock.mockImplementation(returns([layer]));
    memoizedAvailable.mock.mockImplementation(returns(() => true));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, [layer]);
  });

  it('filters multiple layers correctly', () => {
    const validLayer = makeLayer({ id: 'layer-valid' });
    const invalidLayer = makeLayer({ id: 'layer-invalid', disableSmartHandoff: true });
    getActiveLayers.mock.mockImplementation(returns([validLayer, invalidLayer]));
    memoizedAvailable.mock.mockImplementation(returns(() => true));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, [validLayer]);
  });

  it('returns an empty array when there are no active layers', () => {
    getActiveLayers.mock.mockImplementation(returns([]));
    memoizedAvailable.mock.mockImplementation(returns(() => true));

    const result = getValidLayersForHandoffs(mockState);
    assert.deepEqual(result, []);
  });
});
