import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render, act, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('@elastic/react-search-ui', {
  cache: true,
  exports: {
    withSearch: () => (Component) => Component,
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => <span data-testid="fa-icon" />,
  },
});
mock.module('./search-layer-row', {
  cache: true,
  exports: {
    default: ({ layer }) => (
      <div data-testid={`row-${layer.id}`} />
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
mock.module('../../../util/swipe-to-delete', {
  cache: true,
  exports: {
    default: ({ children, onDelete }) => (
      <div data-testid="swipe-delete" onClick={onDelete}>{children}</div>
    ),
  },
});
mock.module('../../../../modules/product-picker/actions', {
  cache: true,
  exports: {
    selectLayer: mock.fn(() => ({ type: 'SELECT_LAYER' })),
    clearSingleRecentLayer: mock.fn(() => ({ type: 'CLEAR_RECENT' })),
  },
});
mock.module('react-infinite-scroller', {
  cache: true,
  exports: {
    default: ({ children }) => (
      <div data-testid="infinite-scroll">{children}</div>
    ),
  },
});

const { default: SearchLayerList } = require('./search-layers-list');
const {
  selectLayer: selectLayerAction,
  clearSingleRecentLayer: clearSingleRecentLayerAction,
} = require('../../../../modules/product-picker/actions');

const mockConfigureStore = configureStore([]);

const baseState = {
  productPicker: { selectedLayer: null, categoryType: 'search' },
  screenSize: { isMobileDevice: false },
};

/**
 * Build a store + render helper.
 * Pass `results` as a direct prop since withSearch is a passthrough mock.
 * The component only populates visibleItems after componentDidUpdate fires
 * (when prevProps.results !== results), so we render with [] first then
 * rerender with the real results to trigger the update cycle.
 */
function renderComponent(ownProps = {}, stateOverrides = {}) {
  const state = {
    ...baseState,
    ...stateOverrides,
    productPicker: {
      ...baseState.productPicker,
      ...(stateOverrides.productPicker || {}),
    },
    screenSize: {
      ...baseState.screenSize,
      ...(stateOverrides.screenSize || {}),
    },
  };
  const store = mockConfigureStore(state);
  store.dispatch = mock.fn();

  const { results = [], selectedLayer, isMobile, recentLayerMode } = ownProps;

  const makeJsx = (r) => (
    <Provider store={store}>
      <SearchLayerList
        results={r}
        selectedLayer={selectedLayer}
        isMobile={isMobile}
        recentLayerMode={recentLayerMode}
      />
    </Provider>
  );

  // Initial render with empty results so state starts clean
  const renderResult = render(makeJsx([]));

  // Rerender with actual results → triggers componentDidUpdate which loads items
  act(() => {
    renderResult.rerender(makeJsx(results));
  });

  return { ...renderResult, store };
}

describe('SearchLayerList', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  // ─── renderNoResults ──────────────────────────────────────────────────────

  describe('renderNoResults — non-recentLayerMode', () => {
    it('shows the no-results div with "No layers found!" when results are empty', () => {
      const { container, getByText } = renderComponent({ results: [] });
      assert.ok(container.querySelector('.no-results'));
      assert.ok(getByText(/No layers found!/));
    });

    it('renders the FontAwesome icon in the no-results view', () => {
      const { getByTestId } = renderComponent({ results: [] });
      assert.ok(getByTestId('fa-icon'));
    });

    it('does not render InfiniteScroll when there are no results', () => {
      const { queryByTestId } = renderComponent({ results: [] });
      assert.equal(queryByTestId('infinite-scroll'), null);
    });
  });

  describe('renderNoResults — recentLayerMode', () => {
    it('shows RecentLayersInfo when results are empty and recentLayerMode is true', () => {
      const { getByTestId } = renderComponent(
        { results: [] },
        { productPicker: { selectedLayer: null, categoryType: 'recent' } },
      );
      assert.ok(getByTestId('recent-layers-info'));
    });

    it('does not show the no-results div in recentLayerMode', () => {
      const { container } = renderComponent(
        { results: [] },
        { productPicker: { selectedLayer: null, categoryType: 'recent' } },
      );
      assert.equal(container.querySelector('.no-results'), null);
    });
  });

  // ─── render with results ─────────────────────────────────────────────────

  describe('render with results', () => {
    it('renders InfiniteScroll when results are present', () => {
      const results = [{ id: 'layer1' }, { id: 'layer2' }];
      const { getByTestId } = renderComponent({ results });
      assert.ok(getByTestId('infinite-scroll'));
    });

    it('renders a SearchLayerRow for each visible item on desktop (non-recentLayerMode)', () => {
      const results = [{ id: 'layer1' }, { id: 'layer2' }];
      const { getByTestId } = renderComponent({ results });
      assert.ok(getByTestId('row-layer1'));
      assert.ok(getByTestId('row-layer2'));
    });

    it('does not render SwipeToDelete on desktop regardless of recentLayerMode', () => {
      const results = [{ id: 'layer1' }];
      const { queryByTestId } = renderComponent(
        { results },
        { productPicker: { selectedLayer: null, categoryType: 'recent' } },
      );
      assert.equal(queryByTestId('swipe-delete'), null);
    });
  });

  // ─── mobile + recentLayerMode ─────────────────────────────────────────────

  describe('mobile + recentLayerMode — SwipeToDelete', () => {
    it('wraps rows in SwipeToDelete when mobile and recentLayerMode', () => {
      const results = [{ id: 'layer1' }];
      const { getByTestId } = renderComponent(
        { results },
        {
          productPicker: { selectedLayer: null, categoryType: 'recent' },
          screenSize: { isMobileDevice: true },
        },
      );
      assert.ok(getByTestId('swipe-delete'));
      assert.ok(getByTestId('row-layer1'));
    });

    it('dispatches clearSingleRecentLayer when SwipeToDelete onDelete fires', () => {
      const layer = { id: 'layer1' };
      const { getByTestId, store } = renderComponent(
        { results: [layer] },
        {
          productPicker: { selectedLayer: null, categoryType: 'recent' },
          screenSize: { isMobileDevice: true },
        },
      );
      fireEvent.click(getByTestId('swipe-delete'));
      assertCalledWith(clearSingleRecentLayerAction, layer);
      assertCalledWith(store.dispatch, { type: 'CLEAR_RECENT' });
    });
  });

  // ─── loadMoreItems ────────────────────────────────────────────────────────

  describe('loadMoreItems', () => {
    it('loads up to 50 items from results into visibleItems on first render', () => {
      const results = Array.from({ length: 60 }, (_, i) => ({ id: `layer${i}` }));
      const { getAllByTestId } = renderComponent({ results });
      const rows = getAllByTestId(/^row-layer/);
      assert.equal(rows.length, 50);
    });

    it('sets hasMoreItems=false when all results fit within the first 50', () => {
      const results = Array.from({ length: 10 }, (_, i) => ({ id: `layer${i}` }));
      const { getAllByTestId } = renderComponent({ results });
      assert.equal(getAllByTestId(/^row-layer/).length, 10);
    });
  });

  // ─── showLayerMetadata ────────────────────────────────────────────────────

  describe('showLayerMetadata', () => {
    it('calls selectLayer(null) when selectedLayer is not in the results list', () => {
      // selectedLayer exists but is absent from results → showLayerMetadata(null)
      const selectedLayer = { id: 'missing-layer' };
      renderComponent(
        { results: [{ id: 'other-layer' }], selectedLayer },
        { productPicker: { selectedLayer, categoryType: 'search' } },
      );
      assertCalledWith(selectLayerAction, null);
    });

    it('calls selectLayer(layer) when no selectedLayer and result is available', () => {
      // componentDidUpdate auto-selects first result when firstLoadAutoSelect is false
      const layer = { id: 'layer1' };
      renderComponent({ results: [layer] });
      assertCalledWith(selectLayerAction, layer);
    });

    it('does NOT re-call selectLayer when layer already selected and has metadata', () => {
      const layer = { id: 'layer1', metadata: '<p>info</p>' };
      renderComponent(
        { results: [layer], selectedLayer: layer },
        { productPicker: { selectedLayer: layer, categoryType: 'search' } },
      );
      // selectedLayer in results and has metadata → no re-select
      assert.equal(selectLayerAction.mock.callCount(), 0);
    });
  });

  // ─── getDerivedStateFromProps ─────────────────────────────────────────────

  describe('getDerivedStateFromProps', () => {
    it('sets firstLoadAutoSelect=true when selectedLayer prop is present', () => {
      const layer = { id: 'layer1', metadata: '<p>info</p>' };
      // selectedLayer already set → getDerivedStateFromProps returns {firstLoadAutoSelect:true}
      // so componentDidUpdate does NOT auto-select; selectLayer is never called
      renderComponent(
        { results: [layer], selectedLayer: layer },
        { productPicker: { selectedLayer: layer, categoryType: 'search' } },
      );
      assert.equal(selectLayerAction.mock.callCount(), 0);
    });
  });

  // ─── componentDidUpdate — auto-select first result ────────────────────────

  describe('componentDidUpdate — auto-select first result', () => {
    it('auto-selects the first result when no selectedLayer and results are present', () => {
      const layer = { id: 'layer1' };
      renderComponent({ results: [layer] });
      assertCalledWith(selectLayerAction, layer);
    });

    it('does not auto-select when results array is empty', () => {
      renderComponent({ results: [] });
      assert.equal(selectLayerAction.mock.callCount(), 0);
    });
  });
});
