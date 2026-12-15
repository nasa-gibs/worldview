import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, mockImplementationOnce, rejects, resolves } from '#test/mock';

mock.module('../brand', {
  cache: true,
  exports: {
    url: mock.fn((url) => `https://example.com${url}`),
  },
});
mock.module('lodash/size', { cache: true, exports: { default: mock.fn() } });

const lodashSize = require('lodash/size');
const { default: config } = require('./load');
const brand = require('../brand');

const mockFetch = mock.fn();

global.fetch = mockFetch;

function mockFetchSuccess(data) {
  mockImplementationOnce(mockFetch, resolves({
    json: mockImplementationOnce(mock.fn(), resolves(data)),
  }));
}

function mockFetchFailure(error) {
  mockImplementationOnce(mockFetch, rejects(error));
}

beforeEach(() => {
  clearAllMocks();
  mock.method(console, 'error', () => {});
});

afterEach(() => {
  console.error.mock.restore();
});

describe('config()', () => {
  describe('when root[attr] already has data', () => {
    it('returns a resolved promise with existing data', async () => {
      lodashSize.mock.mockImplementation(() => 2);
      const root = { layers: ['a', 'b'] };
      const result = await config.config(root, 'layers', '/layers.json');
      assert.deepEqual(result, ['a', 'b']);
      assert.equal(mockFetch.mock.callCount(), 0);
    });

    it('does not fetch when root[attr] has size > 0', () => {
      lodashSize.mock.mockImplementation(() => 1);
      const root = { settings: { key: 'value' } };
      config.config(root, 'settings', '/settings.json');
      assert.equal(mockFetch.mock.callCount(), 0);
    });
  });

  describe('when root[attr] is empty or missing', () => {
    it('fetches from brand.url(url)', async () => {
      lodashSize.mock.mockImplementation(() => 0);
      mockFetchSuccess({ data: 'fetched' });
      const root = {};
      await config.config(root, 'data', '/data.json');
      assertCalledWith(brand.url, '/data.json');
      assertCalledWith(mockFetch, 'https://example.com/data.json');
    });

    it('stores the fetched result on root[attr]', async () => {
      lodashSize.mock.mockImplementation(() => 0);
      const fetchedData = { key: 'value' };
      mockFetchSuccess(fetchedData);
      const root = {};
      await config.config(root, 'myAttr', '/my.json');
      assert.deepEqual(root.myAttr, fetchedData);
    });

    it('returns the fetched result', async () => {
      lodashSize.mock.mockImplementation(() => 0);
      const fetchedData = [1, 2, 3];
      mockFetchSuccess(fetchedData);
      const root = {};
      const result = await config.config(root, 'items', '/items.json');
      assert.deepEqual(result, fetchedData);
    });

    it('logs error and does not throw when fetch fails', async () => {
      lodashSize.mock.mockImplementation(() => 0);
      const error = new Error('Network error');
      mockFetchFailure(error);
      const root = {};
      await config.config(root, 'data', '/fail.json');
      assertCalledWith(console.error, error);
    });

    it('removes the url from configPromises after fetch resolves', async () => {
      lodashSize.mock.mockImplementation(() => 0);
      mockFetchSuccess({ done: true });
      const root = {};
      await config.config(root, 'data', '/cleanup.json');

      lodashSize.mock.mockImplementation(() => 0);
      mockFetchSuccess({ done: true });
      await config.config(root, 'data', '/cleanup.json');

      assert.equal(mockFetch.mock.callCount(), 2);
    });

    it('removes the url from configPromises after fetch fails', async () => {
      lodashSize.mock.mockImplementation(() => 0);
      mockFetchFailure(new Error('fail'));
      const root = {};
      await config.config(root, 'data', '/fail-cleanup.json');

      lodashSize.mock.mockImplementation(() => 0);
      mockFetchSuccess({ recovered: true });
      const result = await config.config(root, 'data', '/fail-cleanup.json');

      assert.equal(mockFetch.mock.callCount(), 2);
      assert.deepEqual(result, { recovered: true });
    });
  });

  describe('brand.url integration', () => {
    it('calls brand.url with the provided url', async () => {
      lodashSize.mock.mockImplementation(() => 0);
      mockFetchSuccess({});
      const root = {};
      await config.config(root, 'attr', '/path/to/resource.json');
      assertCalledWith(brand.url, '/path/to/resource.json');
    });
  });
});
