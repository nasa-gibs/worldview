/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertContainsEqual } from '#test/assert';
import { assertHasAttribute, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../search/search-layers-list', {
  cache: true,
  exports: {
    default: ({ results }) => (
      <div data-testid="search-layer-list">
        {results && results.map((r) => <div key={r.id}>{r.id}</div>)}
      </div>
    ),
  },
});
mock.module('../search/layer-metadata-detail', {
  cache: true,
  exports: {
    default: ({ layer }) => (
      <div data-testid="layer-metadata-detail">
        {layer && layer.id}
      </div>
    ),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, id }) => <svg data-testid={`fa-icon-${icon}`} id={id} />,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Button: ({ children, onClick, id }) => (
      <button onClick={onClick} id={id}>
        {children}
      </button>
    ),
    Tooltip: ({ children, toggle, isOpen }) => (
      <div data-testid="tooltip" onClick={toggle} data-is-open={isOpen}>
        {children}
      </div>
    ),
  },
});
mock.module('../../../../modules/product-picker/actions', {
  cache: true,
  exports: {
    clearRecentLayers: mock.fn(() => ({ type: 'CLEAR_RECENT_LAYERS' })),
  },
});
mock.module('../../../../modules/product-picker/util', {
  cache: true,
  exports: {
    recentLayerInfo: 'This is recent layer info text.',
  },
});

const { default: RecentLayersList } = require('./recent-layers');
const {
  clearRecentLayers: clearRecentLayersAction,
} = require('../../../../modules/product-picker/actions');

const mockStore = configureStore([]);

describe('RecentLayersList', () => {
  let store;

  beforeEach(() => {
    global.innerWidth = 1024;
    store = mockStore({
      screenSize: {
        isMobileDevice: false,
      },
      productPicker: {
        selectedLayer: null,
        showMobileFacets: false,
        recentLayers: [{ id: 'layer1' }, { id: 'layer2' }],
      },
    });
  });

  afterEach(() => {
    clearAllMocks();
  });

  it('renders without crashing', () => {
    render(
      <Provider store={store}>
        <RecentLayersList />
      </Provider>,
    );

    assertInDocument(screen.getByTestId('search-layer-list'));
  });

  it('renders the header with title and clear button on desktop when there are recent layers', () => {
    render(
      <Provider store={store}>
        <RecentLayersList />
      </Provider>,
    );

    assertInDocument(screen.getByText('Recently Used Layers'));
    assertInDocument(screen.getByText('Clear List'));
  });

  it('does not render the header on mobile', () => {
    const mobileStore = mockStore({
      screenSize: {
        isMobileDevice: true,
      },
      productPicker: {
        selectedLayer: null,
        showMobileFacets: false,
        recentLayers: [{ id: 'layer1' }],
      },
    });

    render(
      <Provider store={mobileStore}>
        <RecentLayersList />
      </Provider>,
    );

    assertNotInDocument(screen.queryByText('Recently Used Layers'));
    assertNotInDocument(screen.queryByText('Clear List'));
  });

  it('does not render the header when there are no recent layers', () => {
    const emptyStore = mockStore({
      screenSize: {
        isMobileDevice: false,
      },
      productPicker: {
        selectedLayer: null,
        showMobileFacets: false,
        recentLayers: [],
      },
    });

    render(
      <Provider store={emptyStore}>
        <RecentLayersList />
      </Provider>,
    );

    assertNotInDocument(screen.queryByText('Recently Used Layers'));
    assertNotInDocument(screen.queryByText('Clear List'));
  });

  it('calls clearRecentLayers action when Clear List button is clicked', () => {
    render(
      <Provider store={store}>
        <RecentLayersList />
      </Provider>,
    );

    const clearButton = screen.getByText('Clear List');
    fireEvent.click(clearButton);

    assert.ok(clearRecentLayersAction.mock.callCount() > 0);
    assertContainsEqual(store.getActions(), { type: 'CLEAR_RECENT_LAYERS' });
  });

  it('renders SearchLayerList with recent layers', () => {
    render(
      <Provider store={store}>
        <RecentLayersList />
      </Provider>,
    );

    const searchLayerList = screen.getByTestId('search-layer-list');
    assertInDocument(searchLayerList);
    assertInDocument(screen.getByText('layer1'));
    assertInDocument(screen.getByText('layer2'));
  });

  it('renders LayerMetadataDetail when selectedLayer exists and there are recent layers', () => {
    const storeWithSelectedLayer = mockStore({
      screenSize: {
        isMobileDevice: false,
      },
      productPicker: {
        selectedLayer: { id: 'selected-layer' },
        showMobileFacets: false,
        recentLayers: [{ id: 'layer1' }],
      },
    });

    render(
      <Provider store={storeWithSelectedLayer}>
        <RecentLayersList />
      </Provider>,
    );

    const metadataDetail = screen.getByTestId('layer-metadata-detail');
    assertInDocument(metadataDetail);
    assertInDocument(screen.getByText('selected-layer'));
  });

  it('does not render LayerMetadataDetail when selectedLayer is null and smallView is true', () => {
    global.innerWidth = 800;

    const smallViewStore = mockStore({
      screenSize: {
        isMobileDevice: false,
      },
      productPicker: {
        selectedLayer: null,
        showMobileFacets: false,
        recentLayers: [{ id: 'layer1' }],
      },
    });

    render(
      <Provider store={smallViewStore}>
        <RecentLayersList />
      </Provider>,
    );

    assertNotInDocument(screen.queryByTestId('layer-metadata-detail'));
  });

  it('renders LayerMetadataDetail when not smallView even without selectedLayer', () => {
    global.innerWidth = 1200;

    render(
      <Provider store={store}>
        <RecentLayersList />
      </Provider>,
    );

    const metadataDetail = screen.getByTestId('layer-metadata-detail');
    assertInDocument(metadataDetail);
  });

  it('does not render LayerMetadataDetail when there are no recent layers', () => {
    const emptyStore = mockStore({
      screenSize: {
        isMobileDevice: false,
      },
      productPicker: {
        selectedLayer: { id: 'selected-layer' },
        showMobileFacets: false,
        recentLayers: [],
      },
    });

    render(
      <Provider store={emptyStore}>
        <RecentLayersList />
      </Provider>,
    );

    assertNotInDocument(screen.queryByTestId('layer-metadata-detail'));
  });

  it('toggles tooltip visibility when tooltip is clicked', () => {
    render(
      <Provider store={store}>
        <RecentLayersList />
      </Provider>,
    );

    const tooltip = screen.getByTestId('tooltip');
    assertHasAttribute(tooltip, 'data-is-open', 'false');

    fireEvent.click(tooltip);
    assertHasAttribute(tooltip, 'data-is-open', 'true');

    fireEvent.click(tooltip);
    assertHasAttribute(tooltip, 'data-is-open', 'false');
  });

  it('renders the tooltip with recentLayerInfo text', () => {
    render(
      <Provider store={store}>
        <RecentLayersList />
      </Provider>,
    );

    assertInDocument(screen.getByText('This is recent layer info text.'));
  });

  it('renders the question-circle icon', () => {
    render(
      <Provider store={store}>
        <RecentLayersList />
      </Provider>,
    );

    assertInDocument(screen.getByTestId('fa-icon-question-circle'));
  });
});
