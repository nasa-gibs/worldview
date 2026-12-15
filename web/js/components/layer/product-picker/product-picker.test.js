/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { esModule, useFakeTimers } from '#test/mock';
import { render, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('@elastic/react-search-ui', {
  cache: true,
  exports: {
    withSearch: () => (Component) => Component,
  },
});
mock.module('./header', {
  cache: true,
  exports: { default: () => <div data-testid="product-picker-header" /> },
});
mock.module('./browse/browse-layers', {
  cache: true,
  exports: {
    default: ({ width }) => (
      <div data-testid="browse-layers" data-width={width} />
    ),
  },
});
mock.module('./search/search-layers', {
  cache: true,
  exports: {
    default: () => (
      <div data-testid="search-layers" />
    ),
  },
});
mock.module('../../../modules/modal/actions', {
  cache: true,
  exports: {
    onToggle: mock.fn(() => ({ type: 'ON_TOGGLE' })),
  },
});
mock.module('../../../modules/product-picker/actions', {
  cache: true,
  exports: {
    saveSearchState: mock.fn(() => ({ type: 'SAVE_SEARCH_STATE' })),
  },
});
mock.module('../../../util/util', {
  cache: true,
  exports: esModule({
    default: { events: { trigger: mock.fn() } },
  }),
});
mock.module('../../../util/constants', {
  cache: true,
  exports: {
    JOYRIDE_INCREMENT: 'JOYRIDE_INCREMENT',
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    ModalBody: ({ children }) => <div data-testid="modal-body">{children}</div>,
    ModalHeader: ({ children, toggle, close }) => (
      <div data-testid="modal-header">
        {close}
        {children}
      </div>
    ),
  },
});

const { default: ProductPicker } = require('./product-picker');

const mockConfigureStore = configureStore([]);

const baseState = {
  productPicker: {
    mode: 'category',
    category: { id: 'cat1', title: 'Category 1' },
    categoryType: 'default',
  },
  screenSize: {
    screenWidth: 1200,
  },
};

function createModalElement() {
  let el = document.getElementById('layer_picker_component');
  if (!el) {
    el = document.createElement('div');
    el.id = 'layer_picker_component';
    document.body.appendChild(el);
  }
  return el;
}

function renderComponent(stateOverrides = {}, ownProps = {}) {
  const state = {
    ...baseState,
    productPicker: { ...baseState.productPicker, ...(stateOverrides.productPicker || {}) },
    screenSize: { ...baseState.screenSize, ...(stateOverrides.screenSize || {}) },
  };
  const store = mockConfigureStore(state);
  store.dispatch = mock.fn();

  const defaults = {
    filters: [],
    searchTerm: '',
  };

  const result = render(
    <Provider store={store}>
      <ProductPicker {...defaults} {...ownProps} />
    </Provider>,
  );
  return { ...result, store };
}

describe('ProductPicker', () => {
  beforeEach(() => {
    useFakeTimers();
    createModalElement();
  });

  afterEach(() => {
    mock.timers.reset();
    const el = document.getElementById('layer_picker_component');
    if (el) el.remove();
  });

  describe('rendering BrowseLayers vs SearchLayers', () => {
    it('renders BrowseLayers when mode is category', () => {
      const { getByTestId } = renderComponent({
        productPicker: { ...baseState.productPicker, mode: 'category' },
      });
      assert.ok(getByTestId('browse-layers'));
    });

    it('renders BrowseLayers when mode is measurements', () => {
      const { getByTestId } = renderComponent({
        productPicker: { ...baseState.productPicker, mode: 'measurements' },
      });
      assert.ok(getByTestId('browse-layers'));
    });

    it('renders SearchLayers when mode is search', () => {
      const { getByTestId } = renderComponent({
        productPicker: { ...baseState.productPicker, mode: 'search' },
      });
      assert.ok(getByTestId('search-layers'));
    });

    it('does not render browse-layers in search mode', () => {
      const { queryByTestId } = renderComponent({
        productPicker: { ...baseState.productPicker, mode: 'search' },
      });
      assert.equal(queryByTestId('browse-layers'), null);
    });
  });

  describe('ModalHeader and close button', () => {
    it('renders the modal header', () => {
      const { getByTestId } = renderComponent();
      assert.ok(getByTestId('modal-header'));
    });

    it('renders ProductPickerHeader inside modal header', () => {
      const { getByTestId } = renderComponent();
      assert.ok(getByTestId('product-picker-header'));
    });

    it('renders a close button', () => {
      const { container } = renderComponent();
      assert.ok(container.querySelector('.layer-btn-close'));
    });

    it('close button dispatches closeModal on click', () => {
      const { container, store } = renderComponent();
      container.querySelector('.layer-btn-close').click();
      assert.ok(store.dispatch.mock.callCount() > 0);
    });

    it('close button has top style offset in search mode', () => {
      const { container } = renderComponent({
        productPicker: { ...baseState.productPicker, mode: 'search' },
      });
      assert.equal(container.querySelector('.layer-btn-close').style.top, '-10px');
    });

    it('close button has no top offset outside search mode', () => {
      const { container } = renderComponent({
        productPicker: { ...baseState.productPicker, mode: 'category' },
      });
      assert.ok(!container.querySelector('.layer-btn-close').style.top);
    });
  });

  describe('setModalClass', () => {
    it('adds category-width class in category mode with non-recent categoryType', () => {
      const modalEl = createModalElement();
      renderComponent({
        productPicker: { ...baseState.productPicker, mode: 'category', categoryType: 'default' },
      });
      assert.equal(modalEl.classList.contains('category-width'), true);
    });

    it('adds browse-search-width class in search mode', () => {
      const modalEl = createModalElement();
      renderComponent({
        productPicker: { ...baseState.productPicker, mode: 'search', categoryType: 'default' },
      });
      assert.equal(modalEl.classList.contains('browse-search-width'), true);
    });

    it('adds browse-search-width for recent category type', () => {
      const modalEl = createModalElement();
      renderComponent({
        productPicker: { ...baseState.productPicker, mode: 'category', categoryType: 'recent' },
      });
      assert.equal(modalEl.classList.contains('browse-search-width'), true);
    });

    it('adds category-width for featured category type in category mode', () => {
      // mode='category' && categoryType !== 'recent' → first branch → category-width
      const modalEl = createModalElement();
      renderComponent({
        productPicker: { ...baseState.productPicker, mode: 'category', categoryType: 'featured' },
      });
      assert.equal(modalEl.classList.contains('category-width'), true);
    });

    it('adds browse-search-width for measurements mode', () => {
      const modalEl = createModalElement();
      renderComponent({
        productPicker: { ...baseState.productPicker, mode: 'measurements', categoryType: 'default' },
      });
      assert.equal(modalEl.classList.contains('browse-search-width'), true);
    });
  });

  describe('componentWillUnmount', () => {
    it('dispatches saveSearchState on unmount', () => {
      const { unmount, store } = renderComponent();
      unmount();
      assertCalledWith(store.dispatch, match.objectContaining({ type: 'SAVE_SEARCH_STATE' }));
    });
  });

  describe('componentDidMount joyride trigger', () => {
    it('triggers JOYRIDE_INCREMENT after 200ms on mount', () => {
      const util = require('../../../util/util').default;
      renderComponent();
      act(() => { mock.timers.tick(200); });
      assertCalledWith(util.events.trigger, 'JOYRIDE_INCREMENT');
    });
  });

  describe('getModalWidth (via mapStateToProps)', () => {
    it('passes computed width to BrowseLayers', () => {
      // screenWidth=1200 → availableWidth=1020, 1020/310=3.29 → sizeMultiplier=3
      // width = 310*3 + (3-1)*10 + 26 = 930+20+26 = 976
      const { getByTestId } = renderComponent({ screenSize: { screenWidth: 1200 } });
      assert.equal(getByTestId('browse-layers').dataset.width, '976');
    });

    it('clamps sizeMultiplier to 1 for very small screen', () => {
      // screenWidth=300 → availableWidth=255, 255/310=0.82 → sizeMultiplier=1
      // width = 310 + 0 + 26 = 336
      const { getByTestId } = renderComponent({ screenSize: { screenWidth: 300 } });
      assert.equal(getByTestId('browse-layers').dataset.width, '336');
    });

    it('clamps sizeMultiplier to 3 for large screen', () => {
      // screenWidth=3000 → availableWidth=2550, 2550/310=8.2 → clamp to 3 → 976
      const { getByTestId } = renderComponent({ screenSize: { screenWidth: 3000 } });
      assert.equal(getByTestId('browse-layers').dataset.width, '976');
    });

    it('computes width=656 for medium screen (sizeMultiplier=2)', () => {
      // screenWidth=800 → availableWidth=680, 680/310=2.19 → sizeMultiplier=2
      // width = 310*2 + (2-1)*10 + 26 = 620+10+26 = 656
      const { getByTestId } = renderComponent({ screenSize: { screenWidth: 800 } });
      assert.equal(getByTestId('browse-layers').dataset.width, '656');
    });
  });
});
