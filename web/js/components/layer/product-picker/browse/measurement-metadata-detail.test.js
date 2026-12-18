/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import { assertCalledWith, match } from '#test/assert';
import { assertHasAttribute, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, resolves, returns } from '#test/mock';
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../../info/info', {
  cache: true,
  exports: { default: () => <div data-testid="layer-info" /> },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon }) => <svg data-testid={`fa-icon-${icon}`} />,
  },
});
mock.module('../../../../modules/product-picker/selectors', {
  cache: true,
  exports: {
    getSourcesForProjection: mock.fn(() => []),
  },
});

const { default: MeasurementMetadataDetail } = require('./measurement-metadata-detail');
const { getSourcesForProjection } = require('../../../../modules/product-picker/selectors');

global.fetch = mock.fn();

const mockStore = configureStore([]);

describe('MeasurementMetadataDetail', () => {
  let store;

  beforeEach(() => {
    store = mockStore({
      productPicker: {
        category: { title: 'Test Category' },
        selectedMeasurementSourceIndex: 0,
      },
      layers: {
        layerConfig: {
          layer1: {
            id: 'layer1',
            title: 'Layer 1',
            projections: { 'EPSG:4326': true },
          },
          layer2: {
            id: 'layer2',
            title: 'Layer 2',
            projections: { 'EPSG:4326': true },
          },
        },
      },
      config: {
        features: {
          previewSnapshots: true,
          describeDomains: {
            url: 'https://test.nasa.gov',
          },
        },
      },
      proj: {
        id: 'EPSG:4326',
      },
    });

    fetch.mock.resetCalls();
  });

  afterEach(() => {
    clearAllMocks();
  });

  it('renders no results message when no source is selected on desktop', () => {
    getSourcesForProjection.mock.mockImplementation(returns([]));

    render(
      <Provider store={store}>
        <MeasurementMetadataDetail isMobile={false} />
      </Provider>,
    );

    assertInDocument(screen.getByTestId('fa-icon-map'));
    assertInDocument(screen.getByText('Test Category'));
    assertInDocument(screen.getByText('Select a measurement to view details here!'));
  });

  it('renders no metadata found when no metadata path and no layers', () => {
    getSourcesForProjection.mock.mockImplementation(returns([
      {
        id: 'source1',
        title: 'Source 1',
        description: null,
        settings: [],
      },
    ]));

    render(
      <Provider store={store}>
        <MeasurementMetadataDetail isMobile={false} />
      </Provider>,
    );

    assertInDocument(screen.getByTestId('fa-icon-meteor'));
    assertInDocument(screen.getByText('No metadata found.'));
  });

  it('renders loading message while fetching metadata', () => {
    getSourcesForProjection.mock.mockImplementation(returns([
      {
        id: 'source1',
        title: 'Source 1',
        description: 'test-metadata',
        settings: [],
      },
    ]));

    fetch.mock.mockImplementation(() => new Promise(() => {}));

    render(
      <Provider store={store}>
        <MeasurementMetadataDetail isMobile={false} />
      </Provider>,
    );

    assertInDocument(screen.getByText('Loading metadata ...'));
  });

  it('fetches and displays metadata for desktop', async () => {
    getSourcesForProjection.mock.mockImplementation(returns([
      {
        id: 'source1',
        title: 'Source 1',
        description: 'test-metadata',
        settings: [],
      },
    ]));

    fetch.mock.mockImplementation(resolves({
      text: () => Promise.resolve('<p>Test metadata content</p>'),
    }));

    render(
      <Provider store={store}>
        <MeasurementMetadataDetail isMobile={false} />
      </Provider>,
    );

    await waitFor(() => {
      assertInDocument(screen.getByText('Source 1'));
    });

    assertCalledWith(fetch, 'config/metadata/layers/test-metadata.html', match.any(Object));
  });

  it('fetches and displays metadata for mobile', async () => {
    getSourcesForProjection.mock.mockImplementation(returns([
      {
        id: 'source1',
        title: 'Source 1',
        description: 'test-metadata',
        settings: [],
      },
    ]));

    fetch.mock.mockImplementation(resolves({
      text: () => Promise.resolve('<p>Short metadata</p>'),
    }));

    render(
      <Provider store={store}>
        <MeasurementMetadataDetail isMobile />
      </Provider>,
    );

    await waitFor(() => {
      assertNotInDocument(screen.queryByText('Loading metadata ...'));
    });
  });

  it('renders metadata expander button on mobile when metadata is long', async () => {
    getSourcesForProjection.mock.mockImplementation(returns([
      {
        id: 'source1',
        title: 'Source 1',
        description: 'test-metadata',
        settings: [],
      },
    ]));

    const longMetadata = '<p>' + 'a'.repeat(1100) + '</p>';
    fetch.mock.mockImplementation(resolves({
      text: () => Promise.resolve(longMetadata),
    }));

    render(
      <Provider store={store}>
        <MeasurementMetadataDetail isMobile />
      </Provider>,
    );

    await waitFor(() => {
      assertInDocument(screen.getByText('...'));
    });

    const expandButton = screen.getByRole('button');
    fireEvent.click(expandButton);

    assertInDocument(screen.getByText('^'));
  });

  it('renders metadata expander button on mobile when there are many layers', async () => {
    getSourcesForProjection.mock.mockImplementation(returns([
      {
        id: 'source1',
        title: 'Source 1',
        description: 'test-metadata',
        settings: ['layer1'],
      },
    ]));

    fetch.mock.mockImplementation(resolves({
      text: () => Promise.resolve('<p>Short</p>'),
    }));

    render(
      <Provider store={store}>
        <MeasurementMetadataDetail isMobile />
      </Provider>,
    );

    await waitFor(() => {
      assertInDocument(screen.getByText('...'));
    });

    const expandButton = screen.getByRole('button');
    fireEvent.click(expandButton);

    assertInDocument(screen.getByText('^'));
  });

  it('renders layer descriptions with preview images', async () => {
    getSourcesForProjection.mock.mockImplementation(returns([
      {
        id: 'source1',
        title: 'Source 1',
        description: 'test-metadata',
        settings: ['layer1'],
      },
    ]));

    fetch.mock.mockImplementation(resolves({
      text: () => Promise.resolve('<p>Metadata</p>'),
    }));

    render(
      <Provider store={store}>
        <MeasurementMetadataDetail isMobile={false} />
      </Provider>,
    );

    await waitFor(() => {
      assertInDocument(screen.getByText('Layer 1'));
    });

    assertInDocument(screen.getByTestId('layer-info'));

    const previewImage = screen.getByRole('img');
    assertHasAttribute(previewImage, 'src', 'images/layers/previews/EPSG:4326/layer1.jpg');
  });

  it('filters layers without projections', async () => {
    const storeWithoutProjections = mockStore({
      productPicker: {
        category: { title: 'Test Category' },
        selectedMeasurementSourceIndex: 0,
      },
      layers: {
        layerConfig: {
          layer1: {
            id: 'layer1',
            title: 'Layer 1',
          },
          layer2: {
            id: 'layer2',
            title: 'Layer 2',
            projections: { 'EPSG:4326': true },
          },
        },
      },
      config: {
        features: {
          previewSnapshots: false,
          describeDomains: {
            url: 'https://test.nasa.gov',
          },
        },
      },
      proj: {
        id: 'EPSG:4326',
      },
    });

    getSourcesForProjection.mock.mockImplementation(returns([
      {
        id: 'source1',
        title: 'Source 1',
        description: 'test-metadata',
        settings: ['layer1', 'layer2'],
      },
    ]));

    fetch.mock.mockImplementation(resolves({
      text: () => Promise.resolve('<p>Metadata</p>'),
    }));

    render(
      <Provider store={storeWithoutProjections}>
        <MeasurementMetadataDetail isMobile={false} />
      </Provider>,
    );

    await waitFor(() => {
      assertInDocument(screen.getByText('Layer 2'));
    });

    assertNotInDocument(screen.queryByText('Layer 1'));
  });

  it('filters layers based on selected projection', async () => {
    const storeWithDifferentProjection = mockStore({
      productPicker: {
        category: { title: 'Test Category' },
        selectedMeasurementSourceIndex: 0,
      },
      layers: {
        layerConfig: {
          layer1: {
            id: 'layer1',
            title: 'Layer 1',
            projections: { 'EPSG:3857': true },
          },
          layer2: {
            id: 'layer2',
            title: 'Layer 2',
            projections: { 'EPSG:4326': true },
          },
        },
      },
      config: {
        features: {
          previewSnapshots: false,
          describeDomains: {
            url: 'https://test.nasa.gov',
          },
        },
      },
      proj: {
        id: 'EPSG:4326',
      },
    });

    getSourcesForProjection.mock.mockImplementation(returns([
      {
        id: 'source1',
        title: 'Source 1',
        description: 'test-metadata',
        settings: ['layer1', 'layer2'],
      },
    ]));

    fetch.mock.mockImplementation(resolves({
      text: () => Promise.resolve('<p>Metadata</p>'),
    }));

    render(
      <Provider store={storeWithDifferentProjection}>
        <MeasurementMetadataDetail isMobile={false} />
      </Provider>,
    );

    await waitFor(() => {
      assertInDocument(screen.getByText('Layer 2'));
    });

    assertNotInDocument(screen.queryByText('Layer 1'));
  });

  it('uses default describeDomains URL when not configured', () => {
    const storeWithoutDescribeDomains = mockStore({
      productPicker: {
        category: { title: 'Test Category' },
        selectedMeasurementSourceIndex: 0,
      },
      layers: {
        layerConfig: {},
      },
      config: {
        features: {
          previewSnapshots: false,
        },
      },
      proj: {
        id: 'EPSG:4326',
      },
    });

    getSourcesForProjection.mock.mockImplementation(returns([]));

    render(
      <Provider store={storeWithoutDescribeDomains}>
        <MeasurementMetadataDetail isMobile={false} />
      </Provider>,
    );

    assertInDocument(screen.getByText('Select a measurement to view details here!'));
  });
});
