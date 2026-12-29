/**
 * cmr-cache.js
 * Provides in-flight request deduplication and memory caching for CMR queries.
 */

const inFlightRequests = new Map();

// In-memory cache holding resolved CMR query results)
const MAX_CACHE_ENTRIES = 50;
const memoryCache = new Map();

/**
 * Generates a cache key from query parameters
 */
export const getCmrCacheKey = (conceptId, temporal, bbox) => {
  return `${conceptId}__${temporal}__${bbox}`;
};

/**
 * Fetches footprints through the cache layer.
 * @param {string} url - The CMR request URL
 * @param {string} cacheKey - The unique key representing this query
 * @param {Function} fetcher - The pagination fetch function (e.g. cmrSearchAfterFetch)
 */
export const fetchCmrCache = async (url, cacheKey, fetcher) => {
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey);
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const requestPromise = (async () => {
    try {
      const result = await fetcher(url);

      if (memoryCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = memoryCache.keys().next().value;
        memoryCache.delete(oldestKey);
      }
      memoryCache.set(cacheKey, result);

      return result;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, requestPromise);
  return requestPromise;
};

export const clearCmrCache = () => {
  memoryCache.clear();
  inFlightRequests.clear();
};
