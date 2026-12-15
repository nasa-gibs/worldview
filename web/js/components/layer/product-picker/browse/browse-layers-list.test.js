/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { clearAllMocks } from '#test/mock';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('./category-layer-row', {
  cache: true,
  exports: { default: (props) => <div data-testid="category-layer-row" data-id={props.id} /> },
});
mock.module('@elastic/react-search-ui', {
  cache: true,
  exports: {
    withSearch: (mapContextToProps) => (Component) => (props) => {
      const mappedProps = mapContextToProps({ results: [] });
      return <Component {...props} {...mappedProps} />;
    },
  },
});
mock.module('../../../../modules/layers/selectors', {
  cache: true,
  exports: {
    hasMeasurementSource: mock.fn(),
  },
});
mock.module('../../../../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => '2026-05-27'),
  },
});
mock.module('../../../../modules/product-picker/selectors', {
  cache: true,
  exports: {
    getCategoryConfig: mock.fn(() => ({ All: { id: 'all', measurements: [] } })),
  },
});

const { default: BrowseLayerList } = require('./browse-layers-list');

const mockStore = configureStore([]);

describe('BrowseLayerList', () => {
  let store;
  let initialState;

  beforeEach(() => {
    initialState = {
      productPicker: {
        category: {
          id: 'test-category',
          measurements: ['meas1', 'meas2'],
        },
        selectedMeasurement: 'meas1',
        selectedMeasurementSourceIndex: 0,
      },
      proj: {
        id: 'proj1',
      },
      config: {
        measurements: {
          meas1: { id: 'meas1' },
          meas2: { id: 'meas2' },
        },
        layers: {},
      },
    };
  });

  afterEach(() => {
    clearAllMocks();
  });

  it('renders correctly and filters measurements based on hasMeasurementSource', () => {
    const { hasMeasurementSource } = require('../../../../modules/layers/selectors');
    hasMeasurementSource.mock.mockImplementation((current) => current.id === 'meas1');

    store = mockStore(initialState);

    const { container } = render(
      <Provider store={store}>
        <BrowseLayerList />
      </Provider>,
    );

    const rows = container.querySelectorAll('[data-testid="category-layer-row"]');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].getAttribute('data-id'), 'meas1');
  });

  it('uses fallback category config when productPicker category is null', () => {
    const { hasMeasurementSource } = require('../../../../modules/layers/selectors');
    hasMeasurementSource.mock.mockImplementation(() => false);

    initialState.productPicker.category = null;
    store = mockStore(initialState);

    const { container } = render(
      <Provider store={store}>
        <BrowseLayerList />
      </Provider>,
    );

    assert.notEqual(container.querySelector('#all-list'), null);
  });
});
