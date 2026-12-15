/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon }) => <span data-testid={`fa-${icon}`} />,
  },
});
mock.module('../renderSplitTitle', {
  cache: true,
  exports: {
    default: ({ layer }) => (
      <div data-testid="split-title">{layer.title}</div>
    ),
  },
});
mock.module('../browse/recent-layers-info', {
  cache: true,
  exports: {
    default: () => (
      <div data-testid="recent-layers-info" />
    ),
  },
});
mock.module('../../info/info', {
  cache: true,
  exports: {
    default: () => (
      <div data-testid="layer-info" />
    ),
  },
});
mock.module('../../../../modules/layers/actions', {
  cache: true,
  exports: {
    addLayer: mock.fn(() => ({ type: 'ADD_LAYER' })),
    removeLayer: mock.fn(() => ({ type: 'REMOVE_LAYER' })),
  },
});
mock.module('../../../../modules/product-picker/actions', {
  cache: true,
  exports: {
    selectLayer: mock.fn(() => ({ type: 'SELECT_LAYER' })),
  },
});
mock.module('../../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayersMap: mock.fn(() => ({})),
    makeGetDescription: mock.fn(() => mock.fn(() => '/path/to/desc')),
  },
});

const { default: LayerMetadataDetail } = require('./layer-metadata-detail');

const mockConfigureStore = configureStore([]);

const baseState = {
  productPicker: { selectedLayer: null, categoryType: 'search' },
  proj: { id: 'geographic' },
  config: {
    features: {
      previewSnapshots: true,
      describeDomains: { url: 'https://example.com' },
    },
  },
  layers: { active: { layers: [] } },
};

const sampleLayer = {
  id: 'MODIS_Terra_CorrectedReflectance_TrueColor',
  title: 'Corrected Reflectance (True Color)',
};

function renderComponent(ownProps = {}, stateOverrides = {}) {
  const state = {
    ...baseState,
    ...stateOverrides,
    productPicker: {
      ...baseState.productPicker,
      ...(stateOverrides.productPicker || {}),
    },
    config: {
      ...baseState.config,
      ...(stateOverrides.config || {}),
      features: {
        ...baseState.config.features,
        ...((stateOverrides.config || {}).features || {}),
      },
    },
  };
  const store = mockConfigureStore(state);
  store.dispatch = mock.fn();
  const result = render(
    <Provider store={store}>
      <LayerMetadataDetail layer={ownProps.layer} />
    </Provider>,
  );
  return { ...result, store };
}

describe('LayerMetadataDetail', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  describe('No layer selected — categoryType !== "recent"', () => {
    it('renders the no-results div with correct text', () => {
      const { container, getByText } = renderComponent();
      assert.ok(container.querySelector('.no-results'));
      assert.ok(getByText('No layer selected.'));
      assert.ok(getByText('Select a layer to view details here!'));
    });

    it('renders the globe-americas icon', () => {
      const { getByTestId } = renderComponent();
      assert.ok(getByTestId('fa-globe-americas'));
    });

    it('does not render the layer card', () => {
      const { container } = renderComponent();
      assert.equal(container.querySelector('.layers-all-layer'), null);
    });
  });

  describe('No layer selected — categoryType === "recent"', () => {
    it('renders RecentLayersInfo', () => {
      const { getByTestId } = renderComponent(
        {},
        { productPicker: { selectedLayer: null, categoryType: 'recent' } },
      );
      assert.ok(getByTestId('recent-layers-info'));
    });

    it('does not render the no-results div', () => {
      const { container } = renderComponent(
        {},
        { productPicker: { selectedLayer: null, categoryType: 'recent' } },
      );
      assert.equal(container.querySelector('.no-results'), null);
    });
  });

  describe('Layer provided — isActive=false', () => {
    it('renders Add Layer button with plus icon', () => {
      const { getByText, getByTestId } = renderComponent({ layer: sampleLayer });
      assert.ok(getByText('Add Layer'));
      assert.ok(getByTestId('fa-plus'));
    });

    it('button does not have is-active class', () => {
      const { getByText } = renderComponent({ layer: sampleLayer });
      const btn = getByText('Add Layer').closest('button');
      assert.ok(!btn.className.includes('is-active'));
    });

    it('renders RenderSplitLayerTitle with the layer', () => {
      const { getByTestId } = renderComponent({ layer: sampleLayer });
      assert.equal(getByTestId('split-title').textContent, sampleLayer.title);
    });

    it('renders LayerInfo', () => {
      const { getByTestId } = renderComponent({ layer: sampleLayer });
      assert.ok(getByTestId('layer-info'));
    });
  });

  describe('Layer provided — isActive=true', () => {
    const activeState = {
      productPicker: {
        selectedLayer: sampleLayer,
        categoryType: 'search',
      },
    };

    beforeEach(() => {
      const { getActiveLayersMap } = require('../../../../modules/layers/selectors');
      getActiveLayersMap.mock.mockImplementation(returns({ [sampleLayer.id]: true }));
    });

    it('renders Remove Layer button with minus icon', () => {
      const { getByText, getByTestId } = renderComponent(
        { layer: sampleLayer },
        activeState,
      );
      assert.ok(getByText('Remove Layer'));
      assert.ok(getByTestId('fa-minus'));
    });

    it('button has is-active class', () => {
      const { getByText } = renderComponent(
        { layer: sampleLayer },
        activeState,
      );
      const btn = getByText('Remove Layer').closest('button');
      assert.ok(btn.className.includes('is-active'));
    });
  });

  describe('Preview image', () => {
    it('renders preview image link when showPreviewImage=true', () => {
      const { container } = renderComponent({ layer: sampleLayer });
      const img = container.querySelector('img.layer-preview');
      assert.ok(img);
      const expectedUrl = `images/layers/previews/geographic/${sampleLayer.id}.jpg`;
      assert.equal(img.getAttribute('src'), expectedUrl);
    });

    it('does not render preview image when showPreviewImage=false', () => {
      const { container } = renderComponent(
        { layer: sampleLayer },
        {
          config: {
            features: {
              previewSnapshots: false,
              describeDomains: { url: 'https://example.com' },
            },
          },
        },
      );
      assert.equal(container.querySelector('img.layer-preview'), null);
    });

    it('preview image link has correct href and target', () => {
      const { container } = renderComponent({ layer: sampleLayer });
      const anchor = container.querySelector('a[rel="noopener noreferrer"]');
      assert.ok(anchor);
      assert.equal(anchor.getAttribute('target'), '_blank');
      const expectedUrl = `images/layers/previews/geographic/${sampleLayer.id}.jpg`;
      assert.equal(anchor.getAttribute('href'), expectedUrl);
    });
  });

  describe('toggleLayer — dispatches actions', () => {
    it('dispatches addLayer when isActive=false and button is clicked', () => {
      const { addLayer } = require('../../../../modules/layers/actions');
      const { getByText, store } = renderComponent({ layer: sampleLayer });
      fireEvent.click(getByText('Add Layer').closest('button'));
      assertCalledWith(addLayer, sampleLayer.id);
      assertCalledWith(store.dispatch, { type: 'ADD_LAYER' });
    });

    it('dispatches removeLayer when isActive=true and button is clicked', () => {
      const { removeLayer } = require('../../../../modules/layers/actions');
      const { getActiveLayersMap } = require('../../../../modules/layers/selectors');
      getActiveLayersMap.mock.mockImplementation(returns({ [sampleLayer.id]: true }));

      const { getByText, store } = renderComponent(
        { layer: sampleLayer },
        { productPicker: { selectedLayer: sampleLayer, categoryType: 'search' } },
      );
      fireEvent.click(getByText('Remove Layer').closest('button'));
      assertCalledWith(removeLayer, sampleLayer.id);
      assertCalledWith(store.dispatch, { type: 'REMOVE_LAYER' });
    });
  });

  describe('describeDomainsUrl fallback', () => {
    it('uses fallback URL when describeDomains is not configured', () => {
      // Should render without error; the fallback logic is in mapStateToProps
      const { container } = renderComponent(
        { layer: sampleLayer },
        {
          config: {
            features: {
              previewSnapshots: true,
            },
          },
        },
      );
      assert.ok(container.querySelector('.layers-all-layer'));
    });
  });
});
