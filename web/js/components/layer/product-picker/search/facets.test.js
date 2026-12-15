/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('@elastic/react-search-ui', {
  cache: true,
  exports: {
    withSearch: () => (Component) => Component,
  },
});
mock.module('./filter-chips', {
  cache: true,
  exports: {
    default: ({ filters, facetConfig: fc }) => (
      <div
        data-testid="filter-chips"
        data-filter-count={filters ? filters.length : 0}
        data-facet-config-length={fc ? fc.length : 0}
      />
    ),
  },
});
mock.module('./product-facet', {
  cache: true,
  exports: {
    default: ({ config, data, collapsed, toggleCollapse }) => (
      <div data-testid={`product-facet-${config.field}`} data-collapsed={String(!!collapsed)}>
        <button
          data-testid={`collapse-btn-${config.field}`}
          onClick={() => toggleCollapse(config.field)}
        >
          toggle
        </button>
        <span data-testid={`data-count-${config.field}`}>{data.length}</span>
      </div>
    ),
  },
});
mock.module('../../../../modules/product-picker/actions', {
  cache: true,
  exports: {
    toggleMobileFacets: mock.fn(() => ({ type: 'TOGGLE_MOBILE_FACETS' })),
    collapseFacet: mock.fn(() => ({ type: 'COLLAPSE_FACET' })),
  },
});
mock.module('../../../../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => '2023-05-01'),
  },
});

const { default: Facets } = require('./facets');
const {
  toggleMobileFacets: toggleMobileFacetsAction,
  collapseFacet: collapseFacetAction,
} = require('../../../../modules/product-picker/actions');
const { default: facetConfig } = require('../../../../modules/product-picker/facet-config');

const mockConfigureStore = configureStore([]);

const baseState = {
  screenSize: {
    isMobileDevice: false,
    screenWidth: 1200,
    breakpoints: { small: 768 },
  },
  productPicker: {
    showMobileFacets: false,
    collapsedFacets: {},
  },
};

const baseSearchProps = {
  facets: {},
  filters: [],
  removeFilter: mock.fn(),
  results: [{ id: 'layer1' }],
};

const renderFacets = (searchProps = {}, stateOverrides = {}) => {
  const state = {
    ...baseState,
    ...stateOverrides,
    screenSize: { ...baseState.screenSize, ...(stateOverrides.screenSize || {}) },
    productPicker: { ...baseState.productPicker, ...(stateOverrides.productPicker || {}) },
  };
  const store = mockConfigureStore(state);
  store.dispatch = mock.fn();

  const result = render(
    <Provider store={store}>
      <Facets {...baseSearchProps} {...searchProps} />
    </Provider>,
  );
  return { ...result, store };
};

describe('Facets', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  describe('showFacets visibility', () => {
    it('renders null when desktop, no results, and showMobileFacets is false', () => {
      const { container } = renderFacets({ results: [] });
      assert.equal(container.firstChild, null);
    });

    it('renders null when mobile with results but showMobileFacets is false', () => {
      const { container } = renderFacets(
        { results: [{ id: 'layer1' }] },
        {
          screenSize: { isMobileDevice: true, screenWidth: 400, breakpoints: { small: 768 } },
          productPicker: { showMobileFacets: false, collapsedFacets: {} },
        },
      );
      assert.equal(container.firstChild, null);
    });

    it('renders content when desktop with results', () => {
      const { getByTestId } = renderFacets({ results: [{ id: 'layer1' }] });
      assert.ok(getByTestId('filter-chips'));
    });

    it('renders content when mobile and showMobileFacets is true even with no results', () => {
      const { getByTestId } = renderFacets(
        { results: [] },
        {
          screenSize: { isMobileDevice: true, screenWidth: 400, breakpoints: { small: 768 } },
          productPicker: { showMobileFacets: true, collapsedFacets: {} },
        },
      );
      assert.ok(getByTestId('filter-chips'));
    });
  });

  describe('CSS class names', () => {
    it('uses facet-container class on desktop', () => {
      const { container } = renderFacets();
      assert.equal(container.firstChild.className, 'facet-container');
    });

    it('uses mobile class when isMobile is true', () => {
      const { container } = renderFacets(
        {},
        {
          screenSize: { isMobileDevice: true, screenWidth: 1200, breakpoints: { small: 768 } },
          productPicker: { showMobileFacets: true, collapsedFacets: {} },
        },
      );
      assert.equal(container.firstChild.className, 'facet-container-mobile facet-container');
    });

    it('uses mobile class when screenWidth is less than breakpoints.small', () => {
      const { container } = renderFacets(
        {},
        {
          screenSize: { isMobileDevice: false, screenWidth: 500, breakpoints: { small: 768 } },
        },
      );
      assert.equal(container.firstChild.className, 'facet-container-mobile facet-container');
    });
  });

  describe('FilterChips', () => {
    it('renders FilterChips with the filters prop', () => {
      const filters = [{ field: 'categories', values: ['Fires'] }];
      const { getByTestId } = renderFacets({ filters });
      assert.equal(getByTestId('filter-chips').dataset.filterCount, '1');
    });

    it('passes facetConfig to FilterChips', () => {
      const { getByTestId } = renderFacets();
      assert.equal(getByTestId('filter-chips').dataset.facetConfigLength, String(facetConfig.length));
    });
  });

  describe('ProductFacet rendering', () => {
    it('renders a ProductFacet for each entry in facetConfig', () => {
      renderFacets();
      facetConfig.forEach((config) => {
        assert.ok(document.querySelector(`[data-testid="product-facet-${config.field}"]`));
      });
    });

    it('passes facet data when available for a field', () => {
      const data = [{ value: 'Always', count: 10 }];
      const facets = { coverage: [{ data }] };
      const { getByTestId } = renderFacets({ facets });
      assert.equal(getByTestId('data-count-coverage').textContent, String(data.length));
    });

    it('passes empty array when facet field is absent from facets', () => {
      const { getByTestId } = renderFacets({ facets: {} });
      assert.equal(getByTestId('data-count-coverage').textContent, '0');
    });

    it('passes empty array when facet entry exists but has no items', () => {
      const { getByTestId } = renderFacets({ facets: { coverage: [] } });
      assert.equal(getByTestId('data-count-coverage').textContent, '0');
    });

    it('passes collapsed=true when field is collapsed in collapsedFacets', () => {
      const { getByTestId } = renderFacets(
        {},
        { productPicker: { showMobileFacets: false, collapsedFacets: { coverage: true } } },
      );
      assert.equal(getByTestId('product-facet-coverage').dataset.collapsed, 'true');
    });

    it('passes collapsed=false when field is not in collapsedFacets', () => {
      const { getByTestId } = renderFacets(
        {},
        { productPicker: { showMobileFacets: false, collapsedFacets: {} } },
      );
      assert.equal(getByTestId('product-facet-coverage').dataset.collapsed, 'false');
    });
  });

  describe('Apply button', () => {
    it('does not render Apply button on desktop', () => {
      const { queryByText } = renderFacets();
      assert.equal(queryByText('Apply'), null);
    });

    it('renders Apply button when mobile and showMobileFacets is true', () => {
      const { getByText } = renderFacets(
        { results: [] },
        {
          screenSize: { isMobileDevice: true, screenWidth: 400, breakpoints: { small: 768 } },
          productPicker: { showMobileFacets: true, collapsedFacets: {} },
        },
      );
      assert.ok(getByText('Apply'));
    });

    it('dispatches toggleMobileFacets when Apply button is clicked', () => {
      const { getByText, store } = renderFacets(
        { results: [] },
        {
          screenSize: { isMobileDevice: true, screenWidth: 400, breakpoints: { small: 768 } },
          productPicker: { showMobileFacets: true, collapsedFacets: {} },
        },
      );
      fireEvent.click(getByText('Apply'));
      assert.ok(toggleMobileFacetsAction.mock.callCount() > 0);
      assertCalledWith(store.dispatch, { type: 'TOGGLE_MOBILE_FACETS' });
    });
  });

  describe('toggleCollapseFacet dispatch', () => {
    it('dispatches collapseFacet with the correct field when a facet collapse is toggled', () => {
      const { getByTestId, store } = renderFacets();
      fireEvent.click(getByTestId('collapse-btn-coverage'));
      assertCalledWith(collapseFacetAction, 'coverage');
      assertCalledWith(store.dispatch, { type: 'COLLAPSE_FACET' });
    });
  });
});
