import {
  fetchCmrCache,
  getCmrCacheKey,
  clearCmrCache, // Helper to reset internal Maps between tests if exported
} from './cmr-cache';
import { cmrSearchAfterFetch } from './cmr';

beforeEach(() => {
  fetch.resetMocks();
  if (typeof clearCmrCache === 'function') {
    clearCmrCache();
  }
});

describe('getCmrCacheKey', () => {
  test('generates a stable cache key from parameters', () => {
    const key = getCmrCacheKey('C123-PROVIDER', '2026-10-20/P0Y0M1DT0H0M', '-180,-90,180,90');
    expect(key).toBe('C123-PROVIDER__2026-10-20/P0Y0M1DT0H0M__-180,-90,180,90');
  });
});

describe('fetchCmrCache', () => {
  const testUrl = 'https://cmr.earthdata.nasa.gov/search/granules.json?collection_concept_id=C123-PROVIDER';
  const testKey = 'C123-PROVIDER__2026-10-20__-180,-90,180,90';

  test('fetches from network on initial call and returns entries', async () => {
    const mockEntries = [{ id: 'G1' }, { id: 'G2' }];
    fetch.mockResponseOnce(JSON.stringify({ feed: { entry: mockEntries } }), {
      headers: { 'Cmr-Hits': '2' },
    });

    const result = await fetchCmrCache(testUrl, testKey, cmrSearchAfterFetch);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(result.entries).toEqual(mockEntries);
    expect(result.hits).toBe(2);
  });

  test('serves subsequent calls with the same key from memory cache', async () => {
    const mockEntries = [{ id: 'G1' }];
    fetch.mockResponseOnce(JSON.stringify({ feed: { entry: mockEntries } }), {
      headers: { 'Cmr-Hits': '1' },
    });

    // First call (fetches over network)
    const result1 = await fetchCmrCache(testUrl, testKey, cmrSearchAfterFetch);
    expect(fetch).toHaveBeenCalledTimes(1);

    // Second call with same key (should be served from memory cache)
    const result2 = await fetchCmrCache(testUrl, testKey, cmrSearchAfterFetch);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(result2).toEqual(result1);
  });

  test('deduplicates simultaneous in-flight requests into a single network call', async () => {
    const mockEntries = [{ id: 'G1' }];
    fetch.mockResponseOnce(JSON.stringify({ feed: { entry: mockEntries } }), {
      headers: { 'Cmr-Hits': '1' },
    });

    // Fire two identical requests concurrently before either resolves
    const [result1, result2] = await Promise.all([
      fetchCmrCache(testUrl, testKey, cmrSearchAfterFetch),
      fetchCmrCache(testUrl, testKey, cmrSearchAfterFetch),
    ]);

    expect(fetch).toHaveBeenCalledTimes(1); // Deduped to 1 network request
    expect(result1.entries).toEqual(mockEntries);
    expect(result2.entries).toEqual(mockEntries);
  });

  test('cleans up in-flight tracker when request fails so subsequent attempts can retry', async () => {
    fetch.mockRejectOnce(new Error('Network failure'));

    await expect(
      fetchCmrCache(testUrl, testKey, cmrSearchAfterFetch),
    ).rejects.toThrow('Network failure');

    // Second attempt should initiate a new fetch rather than hanging on old rejected state
    fetch.mockResponseOnce(JSON.stringify({ feed: { entry: [{ id: 'G1' }] } }), {
      headers: { 'Cmr-Hits': '1' },
    });

    const retryResult = await fetchCmrCache(testUrl, testKey, cmrSearchAfterFetch);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(retryResult.entries).toEqual([{ id: 'G1' }]);
  });
});
