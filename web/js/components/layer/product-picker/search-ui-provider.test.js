/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('@elastic/react-search-ui', {
  cache: true,
  exports: {
    SearchProvider: ({ children, config }) => (
      <div data-testid="search-provider" data-has-config={!!config}>
        {children}
      </div>
    ),
  },
});
mock.module('./product-picker', {
  cache: true,
  exports: {
    default: () => (
      <div data-testid="product-picker" />
    ),
  },
});
mock.module('../../../modules/product-picker/actions', {
  cache: true,
  exports: {
    initState: mock.fn(() => ({ type: 'INIT_STATE' })),
  },
});

const { default: SearchUiProvider } = require('./search-ui-provider');

const mockConfigureStore = configureStore([]);

function renderComponent(searchConfig = null) {
  const state = {
    productPicker: { searchConfig },
  };
  const store = mockConfigureStore(state);
  store.dispatch = mock.fn();

  const result = render(
    <Provider store={store}>
      <SearchUiProvider />
    </Provider>,
  );
  return { ...result, store };
}

describe('SearchUiProvider', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  describe('when searchConfig is null', () => {
    it('renders nothing when searchConfig is null', () => {
      const { container } = renderComponent(null);
      assert.equal(container.firstChild, null);
    });

    it('does not render SearchProvider when searchConfig is null', () => {
      const { queryByTestId } = renderComponent(null);
      assert.equal(queryByTestId('search-provider'), null);
    });

    it('does not render ProductPicker when searchConfig is null', () => {
      const { queryByTestId } = renderComponent(null);
      assert.equal(queryByTestId('product-picker'), null);
    });
  });

  describe('when searchConfig is provided', () => {
    const mockConfig = { apiConnector: {}, searchQuery: {} };

    it('renders SearchProvider when searchConfig is set', () => {
      const { getByTestId } = renderComponent(mockConfig);
      assert.ok(getByTestId('search-provider'));
    });

    it('renders ProductPicker inside SearchProvider', () => {
      const { getByTestId } = renderComponent(mockConfig);
      assert.ok(getByTestId('product-picker'));
    });

    it('passes searchConfig to SearchProvider', () => {
      const { getByTestId } = renderComponent(mockConfig);
      assert.equal(getByTestId('search-provider').dataset.hasConfig, 'true');
    });
  });

  describe('componentDidMount', () => {
    it('dispatches initState on mount', () => {
      const { store } = renderComponent(null);
      assertCalledWith(store.dispatch, { type: 'INIT_STATE' });
    });

    it('dispatches initState even when searchConfig is provided', () => {
      const { store } = renderComponent({ apiConnector: {} });
      assertCalledWith(store.dispatch, { type: 'INIT_STATE' });
    });

    it('calls initState action creator', () => {
      const { initState } = require('../../../modules/product-picker/actions');
      renderComponent(null);
      assert.ok(initState.mock.callCount() > 0);
    });
  });
});
