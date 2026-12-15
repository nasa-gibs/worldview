import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  cmrFetch,
  cmrSearchAfterFetch,
  buildGranulesUrl,
  buildCollectionsUrl,
  buildConceptUrl,
  getConceptIds,
  fetchGranulesAcrossConcepts,
  CMR_CLIENT_ID,
} from './cmr';
import { mockFetch } from '#test/fetch';

let fetchMock;

beforeEach(() => {
  fetchMock = mockFetch();
  fetchMock.mockResponse(JSON.stringify({ feed: { entry: [] } }), {
    headers: { 'Cmr-Hits': '0' },
  });
});

describe('cmrFetch', () => {
  test('includes Client-Id header', async () => {
    await cmrFetch('https://cmr.earthdata.nasa.gov/search/granules.json');
    assert.equal(fetch.mock.callCount(), 1);
    const [, options] = fetch.mock.calls[0].arguments;
    assert.equal(options.headers['Client-Id'], CMR_CLIENT_ID);
  });

  test('merges additional headers', async () => {
    await cmrFetch('https://cmr.earthdata.nasa.gov/search/granules.json', {
      headers: { 'Cmr-Search-After': 'abc123' },
    });
    const [, options] = fetch.mock.calls[0].arguments;
    assert.equal(options.headers['Client-Id'], CMR_CLIENT_ID);
    assert.equal(options.headers['Cmr-Search-After'], 'abc123');
  });

  test('passes through cache option', async () => {
    await cmrFetch('https://cmr.earthdata.nasa.gov/search/granules.json', {
      cache: 'force-cache',
    });
    const [, options] = fetch.mock.calls[0].arguments;
    assert.equal(options.cache, 'force-cache');
  });

  test('returns the Response object', async () => {
    const response = await cmrFetch('https://cmr.earthdata.nasa.gov/search/granules.json');
    assert.notEqual(response, undefined);
    const data = await response.json();
    assert.deepEqual(data.feed.entry, []);
  });
});

describe('cmrSearchAfterFetch', () => {
  test('returns entries from single page', async () => {
    const entries = [{ id: '1', time_start: '2024-01-01' }];
    fetchMock.mockResponseOnce(JSON.stringify({ feed: { entry: entries } }), {
      headers: { 'Cmr-Hits': '1' },
    });

    const result = await cmrSearchAfterFetch('https://cmr.earthdata.nasa.gov/search/granules.json');
    assert.deepEqual(result.entries, entries);
    assert.equal(result.hits, 1);
    assert.equal(fetch.mock.callCount(), 1);
  });

  test('paginates using Cmr-Search-After header', async () => {
    const page1 = [{ id: '1' }, { id: '2' }];
    const page2 = [{ id: '3' }];

    fetchMock.mockResponseOnce(JSON.stringify({ feed: { entry: page1 } }), {
      headers: { 'Cmr-Hits': '3', 'Cmr-Search-After': 'token123' },
    });
    fetchMock.mockResponseOnce(JSON.stringify({ feed: { entry: page2 } }), {
      headers: { 'Cmr-Hits': '3' },
    });

    const result = await cmrSearchAfterFetch('https://cmr.earthdata.nasa.gov/search/granules.json');
    assert.deepEqual(result.entries, [...page1, ...page2]);
    assert.equal(result.hits, 3);
    assert.equal(fetch.mock.callCount(), 2);

    const [, secondCallOptions] = fetch.mock.calls[1].arguments;
    assert.equal(secondCallOptions.headers['Cmr-Search-After'], 'token123');
  });

  test('terminates when no more entries', async () => {
    fetchMock.mockResponseOnce(JSON.stringify({ feed: { entry: [] } }), {
      headers: { 'Cmr-Hits': '0' },
    });

    const result = await cmrSearchAfterFetch('https://cmr.earthdata.nasa.gov/search/granules.json');
    assert.deepEqual(result.entries, []);
    assert.equal(fetch.mock.callCount(), 1);
  });
});

describe('buildGranulesUrl', () => {
  const baseUrl = 'https://cmr.earthdata.nasa.gov/search/';

  test('builds URL with conceptId and pageSize', () => {
    const url = buildGranulesUrl(baseUrl, {
      conceptId: 'C123-PROVIDER',
      pageSize: 500,
    });
    assert.ok(url.includes('granules.json'));
    assert.ok(url.includes('collection_concept_id=C123-PROVIDER'));
    assert.ok(url.includes('pageSize=500'));
  });

  test('builds URL with temporal from startDate and endDate', () => {
    const url = buildGranulesUrl(baseUrl, {
      startDate: '2024-01-01T00:00:00Z',
      endDate: '2024-01-02T00:00:00Z',
    });
    assert.ok(url.includes('temporal=2024-01-01T00%3A00%3A00Z%2C2024-01-02T00%3A00%3A00Z'));
  });

  test('builds URL with raw temporal param', () => {
    const url = buildGranulesUrl(baseUrl, {
      temporal: 'P0Y0M0DT0H0M/2024-01-01T00:00:00Z',
    });
    assert.ok(url.includes('temporal=P0Y0M0DT0H0M'));
  });

  test('builds URL with bbox', () => {
    const url = buildGranulesUrl(baseUrl, {
      bbox: '-180,-90,180,90',
    });
    assert.ok(url.includes('bounding_box=-180%2C-90%2C180%2C90'));
  });

  test('builds URL with sortKey and pageNum', () => {
    const url = buildGranulesUrl(baseUrl, {
      sortKey: '-start_date',
      pageNum: 2,
    });
    assert.ok(url.includes('sort_key=-start_date'));
    assert.ok(url.includes('page_num=2'));
  });

  test('omits undefined params', () => {
    const url = buildGranulesUrl(baseUrl, { pageSize: 100 });
    assert.ok(!url.includes('bounding_box'));
    assert.ok(!url.includes('shortName'));
    assert.ok(!url.includes('temporal'));
  });
});

describe('buildCollectionsUrl', () => {
  test('builds collections URL with concept_id', () => {
    const url = buildCollectionsUrl('https://cmr.earthdata.nasa.gov/search/', 'C123-PROVIDER');
    assert.equal(url, 'https://cmr.earthdata.nasa.gov/search/collections.json?concept_id=C123-PROVIDER');
  });
});

describe('buildConceptUrl', () => {
  test('builds concept URL', () => {
    const url = buildConceptUrl('https://cmr.earthdata.nasa.gov/search/', 'C123-PROVIDER');
    assert.equal(url, 'https://cmr.earthdata.nasa.gov/search/concepts/C123-PROVIDER');
  });
});

describe('getConceptIds', () => {
  test('maps conceptIds entries to their value', () => {
    const layer = {
      conceptIds: [
        { value: 'C1-VALIDATED' },
        { value: 'C2-PROVISIONAL' },
      ],
    };
    assert.deepEqual(getConceptIds(layer), ['C1-VALIDATED', 'C2-PROVISIONAL']);
  });

  test('falls back to collectionConceptID when conceptIds is absent', () => {
    assert.deepEqual(getConceptIds({ collectionConceptID: 'C123-PROVIDER' }), ['C123-PROVIDER']);
  });

  test('returns an empty array when neither is present', () => {
    assert.deepEqual(getConceptIds({}), []);
  });
});

describe('fetchGranulesAcrossConcepts', () => {
  const baseUrl = 'https://cmr.earthdata.nasa.gov/search/';

  test('queries each concept ID and merges entries', async () => {
    fetchMock.mockResponseOnce(JSON.stringify({ feed: { entry: [{ id: 'G1' }] } }), { init: { status: 200 } });
    fetchMock.mockResponseOnce(JSON.stringify({ feed: { entry: [{ id: 'G2' }] } }), { init: { status: 200 } });

    const result = await fetchGranulesAcrossConcepts(baseUrl, ['C1-VALIDATED', 'C2-PROVISIONAL'], { pageSize: 25 });

    assert.equal(fetch.mock.callCount(), 2);
    assert.ok(fetch.mock.calls[0].arguments[0].includes('collection_concept_id=C1-VALIDATED'));
    assert.ok(fetch.mock.calls[1].arguments[0].includes('collection_concept_id=C2-PROVISIONAL'));
    assert.equal(result.ok, true);
    assert.deepEqual(result.entries, [{ id: 'G1' }, { id: 'G2' }]);
  });

  test('uses the surviving concept ID when another request rejects', async () => {
    fetchMock.mockRejectOnce(new Error('network error'));
    fetchMock.mockResponseOnce(JSON.stringify({ feed: { entry: [{ id: 'G2' }] } }), { init: { status: 200 } });

    const result = await fetchGranulesAcrossConcepts(baseUrl, ['C1-VALIDATED', 'C2-PROVISIONAL'], {});

    assert.equal(result.ok, true);
    assert.deepEqual(result.entries, [{ id: 'G2' }]);
  });

  test('reports not ok when every concept ID fails', async () => {
    fetchMock.mockResponseOnce('', { status: 500 });
    fetchMock.mockRejectOnce(new Error('network error'));

    const result = await fetchGranulesAcrossConcepts(baseUrl, ['C1-VALIDATED', 'C2-PROVISIONAL'], {});

    assert.equal(result.ok, false);
  });
});
