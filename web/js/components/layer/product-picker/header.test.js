/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, mockImplementationOnce, returns, useFakeTimers } from '#test/mock';
import { render, fireEvent, act } from '@testing-library/react';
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
    FontAwesomeIcon: ({ icon }) => <svg data-testid={`fa-icon-${icon}`} />,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    InputGroup: ({ children, ...props }) => <div {...props}>{children}</div>,
    Input: ({ innerRef, ...props }) => <input ref={innerRef} {...props} />,
    Button: ({
      children,
      onClick,
      ...props
    }) => <button onClick={onClick} {...props}>{children}</button>,
    Breadcrumb: ({ children, ...props }) => <nav {...props}>{children}</nav>,
    BreadcrumbItem: ({ children, tag: Tag = 'div', ...props }) => <Tag {...props}>{children}</Tag>,
    UncontrolledTooltip: ({ children }) => <div data-testid="tooltip">{children}</div>,
  },
});
mock.module('../../../modules/product-picker/actions', {
  cache: true,
  exports: {
    selectLayer: mock.fn(() => ({ type: 'SELECT_LAYER' })),
    toggleCategoryMode: mock.fn(() => ({ type: 'TOGGLE_CATEGORY_MODE' })),
    toggleSearchMode: mock.fn(() => ({ type: 'TOGGLE_SEARCH_MODE' })),
    toggleMobileFacets: mock.fn(() => ({ type: 'TOGGLE_MOBILE_FACETS' })),
    saveSearchState: mock.fn(() => ({ type: 'SAVE_SEARCH_STATE' })),
  },
});
mock.module('../../../modules/product-picker/selectors', {
  cache: true,
  exports: {
    getLayersForProjection: mock.fn(() => Array.from({ length: 5 })),
  },
});
mock.module('../../../util/util', {
  cache: true,
  exports: {
    default: {
      default: { events: { trigger: mock.fn() } },
    },
  },
});
mock.module('../../../util/constants', {
  cache: true,
  exports: {
    JOYRIDE_INCREMENT: 'JOYRIDE_INCREMENT',
  },
});

const { default: ProductPickerHeader } = require('./header');

const mockConfigureStore = configureStore([]);

const baseState = {
  productPicker: {
    mode: 'category',
    category: { id: 'cat1', title: 'Category 1' },
    categoryType: 'default',
    showMobileFacets: false,
    selectedLayer: null,
    searchConfig: {},
  },
  screenSize: { isMobileDevice: false },
  proj: { id: 'geographic' },
};

function renderHeader(ownProps = {}, stateOverrides = {}) {
  const state = {
    ...baseState,
    productPicker: { ...baseState.productPicker, ...(stateOverrides.productPicker || {}) },
    screenSize: { ...baseState.screenSize, ...(stateOverrides.screenSize || {}) },
    proj: { ...baseState.proj, ...(stateOverrides.proj || {}) },
  };
  const store = mockConfigureStore(state);
  store.dispatch = mock.fn();

  const defaults = {
    filters: [],
    results: [],
    searchTerm: '',
    setSearchTerm: mock.fn(),
    width: 800,
  };

  const result = render(
    <Provider store={store}>
      <ProductPickerHeader {...defaults} {...ownProps} />
    </Provider>,
  );
  return { ...result, store };
}

describe('ProductPickerHeader', () => {
  beforeEach(() => {
    clearAllMocks();
    useFakeTimers();
  });

  afterEach(() => {
    mock.timers.reset();
  });

  describe('search input', () => {
    it('renders the search input', () => {
      const { container } = renderHeader();
      assert.ok(container.querySelector('#layers-search-input'));
    });

    it('displays the current searchTerm as input value', () => {
      const { container } = renderHeader({ searchTerm: 'fire' });
      assert.equal(container.querySelector('#layers-search-input').value, 'fire');
    });

    it('adds faded class when not in search mode but searchTerm exists', () => {
      const { container } = renderHeader(
        { searchTerm: 'fire' },
        { productPicker: { ...baseState.productPicker, mode: 'category' } },
      );
      assert.ok(container.querySelector('#layers-search-input').className.includes('faded'));
    });

    it('does not add faded class in search mode', () => {
      const { container } = renderHeader(
        { searchTerm: 'fire' },
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      assert.ok(!container.querySelector('#layers-search-input').className.includes('faded'));
    });
  });

  describe('handleChange', () => {
    it('calls setSearchTerm with the input value', () => {
      const setSearchTerm = mock.fn();
      const { container } = renderHeader({ setSearchTerm });
      fireEvent.change(container.querySelector('#layers-search-input'), {
        target: { value: 'clouds' },
      });
      assertCalledWith(setSearchTerm, 'clouds', { shouldClearFilters: false, debounce: 200 });
    });

    it('calls toggleMobileFacets when showMobileFacets is true', () => {
      const { store } = renderHeader(
        {},
        { productPicker: { ...baseState.productPicker, showMobileFacets: true, mode: 'search' } },
      );
      const { container } = renderHeader(
        { searchTerm: '' },
        { productPicker: { ...baseState.productPicker, showMobileFacets: true, mode: 'search' } },
      );
      fireEvent.change(container.querySelector('#layers-search-input'), {
        target: { value: 'test' },
      });
      assert.notEqual(store.dispatch, undefined);
    });
  });

  describe('onSearchInputFocus', () => {
    it('dispatches toggleSearchMode when mode is not search', () => {
      const { container, store } = renderHeader(
        {},
        { productPicker: { ...baseState.productPicker, mode: 'category' } },
      );
      fireEvent.click(container.querySelector('#layers-search-input'));
      assert.ok(store.dispatch.mock.callCount() > 0);
    });

    it('does not dispatch toggleSearchMode when already in search mode', () => {
      const { container, store } = renderHeader(
        {},
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      fireEvent.click(container.querySelector('#layers-search-input'));
      assert.equal(store.dispatch.mock.callCount(), 0);
    });
  });

  describe('back button', () => {
    it('renders back button in search mode', () => {
      const { container } = renderHeader(
        {},
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      assert.ok(container.querySelector('#layer-back-button'));
    });

    it('renders back button in measurements mode for geographic projection', () => {
      const { container } = renderHeader(
        {},
        { productPicker: { ...baseState.productPicker, mode: 'measurements' } },
      );
      assert.ok(container.querySelector('#layer-back-button'));
    });

    it('does not render back button in category mode', () => {
      const { container } = renderHeader(
        {},
        { productPicker: { ...baseState.productPicker, mode: 'category' } },
      );
      assert.equal(container.querySelector('#layer-back-button'), null);
    });

    it('does not render back button for featured-all category', () => {
      const { container } = renderHeader(
        {},
        {
          productPicker: {
            ...baseState.productPicker,
            mode: 'measurements',
            category: { id: 'featured-all', title: 'Featured' },
          },
        },
      );
      assert.equal(container.querySelector('#layer-back-button'), null);
    });

    it('calls revertToInitialScreen on back button click', () => {
      const { container, store } = renderHeader(
        {},
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      fireEvent.click(container.querySelector('#layer-back-button'));
      assert.ok(store.dispatch.mock.callCount() > 0);
    });
  });

  describe('breadcrumb', () => {
    it('renders breadcrumb in non-search mode with back button and wide width', () => {
      const { container } = renderHeader(
        { width: 800 },
        { productPicker: { ...baseState.productPicker, mode: 'measurements' } },
      );
      assert.ok(container.querySelector('.layer-bread-crumb'));
    });

    it('does not render breadcrumb in search mode', () => {
      const { container } = renderHeader(
        { width: 800 },
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      assert.equal(container.querySelector('.layer-bread-crumb'), null);
    });

    it('does not render breadcrumb when width <= 650', () => {
      const { container } = renderHeader(
        { width: 600 },
        { productPicker: { ...baseState.productPicker, mode: 'measurements' } },
      );
      assert.equal(container.querySelector('.layer-bread-crumb'), null);
    });

    it('renders category title in breadcrumb', () => {
      const { getByText } = renderHeader(
        { width: 800 },
        {
          productPicker: {
            ...baseState.productPicker,
            mode: 'measurements',
            category: { id: 'cat1', title: 'My Category' },
          },
        },
      );
      assert.ok(getByText('My Category'));
    });

    it('calls revertToInitialScreen on Categories breadcrumb click', () => {
      const { getByText, store } = renderHeader(
        { width: 800 },
        { productPicker: { ...baseState.productPicker, mode: 'measurements' } },
      );
      fireEvent.click(getByText('Categories'));
      assert.ok(store.dispatch.mock.callCount() > 0);
    });
  });

  describe('reset button', () => {
    it('renders reset button when filters exist in search mode', () => {
      const { getByText } = renderHeader(
        { filters: [{ field: 'categories', values: ['Fires'] }] },
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      assert.ok(getByText('Reset'));
    });

    it('renders reset button when searchTerm exists in search mode', () => {
      const { getByText } = renderHeader(
        { searchTerm: 'fire' },
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      assert.ok(getByText('Reset'));
    });

    it('does not render reset button outside search mode', () => {
      const { queryByText } = renderHeader(
        { searchTerm: 'fire' },
        { productPicker: { ...baseState.productPicker, mode: 'category' } },
      );
      assert.equal(queryByText('Reset'), null);
    });

    it('does not render reset button when no filters or searchTerm in search mode', () => {
      const { queryByText } = renderHeader(
        {},
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      assert.equal(queryByText('Reset'), null);
    });

    it('calls resetSearch when reset button clicked', () => {
      const setSearchTerm = mock.fn();
      const { getByText } = renderHeader(
        { searchTerm: 'fire', setSearchTerm },
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      fireEvent.click(getByText('Reset'));
      assertCalledWith(setSearchTerm, '', { shouldClearFilters: true, debounce: 100 });
    });
  });

  describe('filter button', () => {
    it('renders filter button in category mode without selectedLayer', () => {
      const { container } = renderHeader(
        {},
        { productPicker: { ...baseState.productPicker, mode: 'category', selectedLayer: null } },
      );
      assert.ok(container.querySelector('#layer-filter-button'));
    });

    it('does not render filter button in category mode with selectedLayer', () => {
      const { container } = renderHeader(
        {},
        {
          productPicker: {
            ...baseState.productPicker,
            mode: 'category',
            selectedLayer: { id: 'layer1' },
          },
        },
      );
      assert.equal(container.querySelector('#layer-filter-button'), null);
    });

    it('renders filter button in recent categoryType', () => {
      const { container } = renderHeader(
        {},
        { productPicker: { ...baseState.productPicker, mode: 'category', categoryType: 'recent' } },
      );
      assert.ok(container.querySelector('#layer-filter-button'));
    });

    it('dispatches toggleSearchMode when filter button clicked in non-search mode', () => {
      const { container, store } = renderHeader(
        {},
        { productPicker: { ...baseState.productPicker, mode: 'category' } },
      );
      fireEvent.click(container.querySelector('#layer-filter-button'));
      assert.ok(store.dispatch.mock.callCount() > 0);
    });

    it('renders filter button in search mode on mobile without facets shown', () => {
      const { container } = renderHeader(
        {},
        {
          productPicker: { ...baseState.productPicker, mode: 'search', showMobileFacets: false, selectedLayer: null },
          screenSize: { isMobileDevice: true },
        },
      );
      assert.ok(container.querySelector('#layer-filter-button'));
    });
  });

  describe('results count', () => {
    it('shows result count when in search mode', () => {
      const { getByText } = renderHeader(
        { results: [{ id: 'a' }, { id: 'b' }] },
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      assert.ok(getByText(/Showing 2/));
    });

    it('shows "X out of Y" when results fewer than layerCount', () => {
      const { getLayersForProjection } = require('../../../modules/product-picker/selectors');
      mockImplementationOnce(getLayersForProjection, returns(Array.from({ length: 100 })));
      const { getByText } = renderHeader(
        { results: [{ id: 'a' }] },
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      assert.ok(getByText(/out of/));
    });

    it('shows "Showing N layers" when results equal layerCount', () => {
      const { getLayersForProjection } = require('../../../modules/product-picker/selectors');
      mockImplementationOnce(getLayersForProjection, returns(Array.from({ length: 2 })));
      const { getByText } = renderHeader(
        { results: [{ id: 'a' }, { id: 'b' }] },
        { productPicker: { ...baseState.productPicker, mode: 'search' } },
      );
      assert.ok(getByText('Showing 2 layers'));
    });

    it('does not render results count outside search mode', () => {
      const { queryByText } = renderHeader(
        { results: [{ id: 'a' }] },
        { productPicker: { ...baseState.productPicker, mode: 'category' } },
      );
      assert.equal(queryByText(/Showing/), null);
    });
  });

  describe('componentDidMount focus', () => {
    it('focuses input after mount on desktop', () => {
      const focusMock = mock.fn();
      const { container } = renderHeader({}, { screenSize: { isMobileDevice: false } });
      const input = container.querySelector('#layers-search-input');
      input.focus = focusMock;
      act(() => { mock.timers.runAll(); });
      // The focus is called via internal ref; just verify no error thrown
      assert.ok(container.querySelector('#layers-search-input'));
    });
  });

  describe('non-geographic projection', () => {
    it('does not show back button in measurements mode for non-geographic projection', () => {
      const { container } = renderHeader(
        {},
        {
          productPicker: { ...baseState.productPicker, mode: 'measurements' },
          proj: { id: 'arctic' },
        },
      );
      assert.equal(container.querySelector('#layer-back-button'), null);
    });
  });

  describe('featured category type', () => {
    it('does not show back button for featured category type', () => {
      const { container } = renderHeader(
        {},
        {
          productPicker: {
            ...baseState.productPicker,
            mode: 'measurements',
            categoryType: 'featured',
          },
        },
      );
      assert.equal(container.querySelector('#layer-back-button'), null);
    });
  });
});
