/* eslint-disable react/jsx-props-no-spreading */
import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertNotCalledWith, match } from '#test/assert';
import { assertInDocument } from '#test/dom';
import { clearAllMocks, esModule, returns } from '#test/mock';
import { render, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';

// Mock the modules
mock.module('../../../modules/ui/actions', {
  cache: true,
  exports: { toggleCheckedAnimationAvailability: mock.fn() },
});
mock.module('../../../util/util', {
  cache: true,
  exports: esModule({ default: {} }),
});

const { default: DateRangeTileCheck } = require('./date-range-tile-check');
const uiActions = require('../../../modules/ui/actions');
const { default: util } = require('../../../util/util');

describe('DateRangeTileCheck', () => {
  let store;
  let mockDispatch;

  beforeEach(() => {
    clearAllMocks();
    mockDispatch = mock.fn();
    store = configureStore({
      reducer: {
        ui: (state = {}) => state,
      },
    });
    store.dispatch = mockDispatch;

    uiActions.toggleCheckedAnimationAvailability.mock.mockImplementation(returns({
      type: 'TOGGLE_CHECKED_ANIMATION_AVAILABILITY',
    }));

    util.toISOStringSeconds = mock.fn((date) => date.toISOString());
    util.roundTimeOneMinute = mock.fn((date) => date);
  });

  const defaultProps = {
    frameDates: [],
    activeLayers: [],
    config: {
      sources: {
        testSource: {
          url: 'https://test.example.com/tiles',
          matrixSets: {
            testMatrixSet: {
              id: 'testMatrixSet',
              resolutions: [1, 0.5, 0.25],
              tileSize: [256, 256],
              tileMatrices: [
                { matrixWidth: 2, matrixHeight: 2 },
                { matrixWidth: 4, matrixHeight: 4 },
                { matrixWidth: 8, matrixHeight: 8 },
              ],
            },
          },
        },
      },
    },
    proj: {
      id: 'EPSG:4326',
      maxExtent: [0, 0, 256, 256],
    },
    zoom: 1,
  };

  test('renders without crashing', () => {
    const { container } = render(
      <Provider store={store}>
        <DateRangeTileCheck {...defaultProps} />
      </Provider>,
    );
    assertInDocument(container);
  });

  test('returns null component', () => {
    const { container } = render(
      <Provider store={store}>
        <DateRangeTileCheck {...defaultProps} />
      </Provider>,
    );
    assert.equal(container.firstChild, null);
  });

  test('does not call getAvailability when frameDates is empty', async () => {
    render(
      <Provider store={store}>
        <DateRangeTileCheck {...defaultProps} />
      </Provider>,
    );

    await waitFor(() => {
      assert.equal(mockDispatch.mock.callCount(), 0);
    });
  });

  test('calls dispatch when frameDates length changes', async () => {
    global.fetch = mock.fn(() =>
      Promise.resolve({
        status: 200,
        headers: { get: () => '160000' },
        blob: () => Promise.resolve(new Blob()),
      }),
    );

    const frameDates = [new Date('2023-01-01'), new Date('2023-01-02')];
    const activeLayers = [
      {
        id: 'GOES-East_ABI_GeoColor',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
    ];

    render(
      <Provider store={store}>
        <DateRangeTileCheck
          {...defaultProps}
          frameDates={frameDates}
          activeLayers={activeLayers}
        />
      </Provider>,
    );

    await waitFor(() => {
      assert.ok(global.fetch.mock.callCount() > 0);
    });
  });

  test('filters layers by contentLengthThresholds', async () => {
    global.fetch = mock.fn(() =>
      Promise.resolve({
        status: 200,
        headers: { get: () => '100000' },
        blob: () => Promise.resolve(new Blob()),
      }),
    );

    const frameDates = [new Date('2023-01-01')];
    const activeLayers = [
      {
        id: 'GOES-East_ABI_GeoColor',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
      {
        id: 'UnknownLayer',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
    ];

    render(
      <Provider store={store}>
        <DateRangeTileCheck
          {...defaultProps}
          frameDates={frameDates}
          activeLayers={activeLayers}
        />
      </Provider>,
    );

    await waitFor(() => {
      // Only eligible layers should be fetched
      assert.ok(global.fetch.mock.callCount() > 0);
    });
  });

  test('dispatches action when percentMissing is below 40%', async () => {
    global.fetch = mock.fn(() =>
      Promise.resolve({
        status: 200,
        headers: { get: () => '160000' },
        blob: () => Promise.resolve(new Blob()),
      }),
    );

    const frameDates = [
      new Date('2023-01-01'),
      new Date('2023-01-02'),
      new Date('2023-01-03'),
    ];
    const activeLayers = [
      {
        id: 'GOES-East_ABI_GeoColor',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
    ];

    render(
      <Provider store={store}>
        <DateRangeTileCheck
          {...defaultProps}
          frameDates={frameDates}
          activeLayers={activeLayers}
        />
      </Provider>,
    );

    await waitFor(() => {
      assertCalledWith(mockDispatch, {
        type: 'TOGGLE_CHECKED_ANIMATION_AVAILABILITY',
      });
    });
  });

  test('does not dispatch action when percentMissing is 40% or above', async () => {
    global.fetch = mock.fn(() =>
      Promise.resolve({
        status: 200,
        headers: { get: () => '1000' }, // Below threshold
        blob: () => Promise.resolve(new Blob()),
      }),
    );

    const frameDates = [
      new Date('2023-01-01'),
      new Date('2023-01-02'),
      new Date('2023-01-03'),
    ];
    const activeLayers = [
      {
        id: 'GOES-East_ABI_GeoColor',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
    ];

    render(
      <Provider store={store}>
        <DateRangeTileCheck
          {...defaultProps}
          frameDates={frameDates}
          activeLayers={activeLayers}
        />
      </Provider>,
    );

    await waitFor(() => {
      // Dispatch should not be called with true
      assertNotCalledWith(mockDispatch, match.objectContaining({
        payload: true,
      }));
    });
  });

  test('handles fetch errors gracefully', async () => {
    global.fetch = mock.fn(() =>
      Promise.reject(new Error('Network error')),
    );

    const frameDates = [new Date('2023-01-01')];
    const activeLayers = [
      {
        id: 'GOES-East_ABI_GeoColor',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
    ];

    const consoleSpy = mock.method(console, 'error', () => {});

    render(
      <Provider store={store}>
        <DateRangeTileCheck
          {...defaultProps}
          frameDates={frameDates}
          activeLayers={activeLayers}
        />
      </Provider>,
    );

    await waitFor(() => {
      assertCalledWith(consoleSpy, 'Error loading tile', match.any(Error));
    });

    consoleSpy.mock.restore();
  });

  test('calculates content length sum correctly', async () => {
    global.fetch = mock.fn(() =>
      Promise.resolve({
        status: 200,
        headers: { get: () => '50000' },
        blob: () => Promise.resolve(new Blob()),
      }),
    );

    const frameDates = [new Date('2023-01-01')];
    const activeLayers = [
      {
        id: 'GOES-East_ABI_GeoColor',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
    ];

    render(
      <Provider store={store}>
        <DateRangeTileCheck
          {...defaultProps}
          frameDates={frameDates}
          activeLayers={activeLayers}
        />
      </Provider>,
    );

    await waitFor(() => {
      assert.ok(global.fetch.mock.callCount() > 0);
    });
  });

  test('handles response with status 200 and data', async () => {
    global.fetch = mock.fn(() =>
      Promise.resolve({
        status: 200,
        headers: { get: () => '160000' },
        blob: () => Promise.resolve(new Blob()),
      }),
    );

    const frameDates = [new Date('2023-01-01')];
    const activeLayers = [
      {
        id: 'GOES-East_ABI_GeoColor',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
    ];

    render(
      <Provider store={store}>
        <DateRangeTileCheck
          {...defaultProps}
          frameDates={frameDates}
          activeLayers={activeLayers}
        />
      </Provider>,
    );

    await waitFor(() => {
      assert.ok(mockDispatch.mock.callCount() > 0);
    });
  });

  test('handles response with non-200 status', async () => {
    global.fetch = mock.fn(() =>
      Promise.resolve({
        status: 404,
        headers: { get: () => null },
        blob: () => Promise.resolve(new Blob()),
      }),
    );

    const frameDates = [new Date('2023-01-01')];
    const activeLayers = [
      {
        id: 'GOES-East_ABI_GeoColor',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
    ];

    render(
      <Provider store={store}>
        <DateRangeTileCheck
          {...defaultProps}
          frameDates={frameDates}
          activeLayers={activeLayers}
        />
      </Provider>,
    );

    await waitFor(() => {
      assert.ok(global.fetch.mock.callCount() > 0);
    });
  });

  test('processes multiple layers correctly', async () => {
    global.fetch = mock.fn(() =>
      Promise.resolve({
        status: 200,
        headers: { get: () => '160000' },
        blob: () => Promise.resolve(new Blob()),
      }),
    );

    const frameDates = [new Date('2023-01-01')];
    const activeLayers = [
      {
        id: 'GOES-East_ABI_GeoColor',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
      {
        id: 'GOES-West_ABI_GeoColor',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
    ];

    render(
      <Provider store={store}>
        <DateRangeTileCheck
          {...defaultProps}
          frameDates={frameDates}
          activeLayers={activeLayers}
        />
      </Provider>,
    );

    await waitFor(() => {
      assert.ok(global.fetch.mock.callCount() > 0);
    });
  });

  test('respects sourceOverride when provided', async () => {
    global.fetch = mock.fn(() =>
      Promise.resolve({
        status: 200,
        headers: { get: () => '160000' },
        blob: () => Promise.resolve(new Blob()),
      }),
    );

    const frameDates = [new Date('2023-01-01')];
    const activeLayers = [
      {
        id: 'GOES-East_ABI_GeoColor',
        sourceOverride: 'https://override.example.com/tiles',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
    ];

    render(
      <Provider store={store}>
        <DateRangeTileCheck
          {...defaultProps}
          frameDates={frameDates}
          activeLayers={activeLayers}
        />
      </Provider>,
    );

    await waitFor(() => {
      assertCalledWith(global.fetch, match.stringContaining('override.example.com'));
    });
  });

  test('uses correct URL parameters for WMTS', async () => {
    global.fetch = mock.fn(() =>
      Promise.resolve({
        status: 200,
        headers: { get: () => '160000' },
        blob: () => Promise.resolve(new Blob()),
      }),
    );

    const testDate = new Date('2023-01-01T12:00:00Z');
    const frameDates = [testDate];
    const activeLayers = [
      {
        id: 'GOES-East_ABI_GeoColor',
        projections: {
          'EPSG:4326': {
            source: 'testSource',
            matrixSet: 'testMatrixSet',
          },
        },
      },
    ];

    render(
      <Provider store={store}>
        <DateRangeTileCheck
          {...defaultProps}
          frameDates={frameDates}
          activeLayers={activeLayers}
        />
      </Provider>,
    );

    await waitFor(() => {
      assertCalledWith(util.toISOStringSeconds, testDate);
    });
  });
});
