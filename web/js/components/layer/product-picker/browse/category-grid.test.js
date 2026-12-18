import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertInDocument } from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../../../../util/masonry', {
  cache: true,
  exports: {
    default: (props) => (
      <div data-testid="masonry-component" data-options={JSON.stringify(props.options)}>
        {props.children}
      </div>
    ),
  },
});
mock.module('./category-cell', {
  cache: true,
  exports: {
    default: (props) => (
      <div
        data-testid={`category-cell-${props.category.id}`}
        onClick={() => {
          if (props.drawMeasurements) props.drawMeasurements(props.category, 'test-measurement');
          if (props.hasMeasurementSource) props.hasMeasurementSource('test-current');
        }}
      />
    ),
  },
});
mock.module('../../../../modules/product-picker/actions', {
  cache: true,
  exports: {
    showMeasurements: mock.fn(() => ({ type: 'SHOW_MEASUREMENTS' })),
  },
});
mock.module('../../../../modules/product-picker/selectors', {
  cache: true,
  exports: {
    getCategoryConfig: mock.fn(),
  },
});
mock.module('../../../../modules/layers/selectors', {
  cache: true,
  exports: {
    hasMeasurementSource: mock.fn(),
  },
});

const { default: CategoryGrid } = require('./category-grid');
const { getCategoryConfig } = require('../../../../modules/product-picker/selectors');
const { hasMeasurementSource: hasSourceSelector } = require('../../../../modules/layers/selectors');
const {
  showMeasurements: showMeasurementsAction,
} = require('../../../../modules/product-picker/actions');

const mockStore = configureStore([]);

describe('CategoryGrid', () => {
  let store;
  let initialState;

  beforeEach(() => {
    initialState = {
      proj: { id: 'test-proj' },
      config: { measurements: { test: 'data' } },
      productPicker: {
        category: 'test-category',
        categoryType: 'test-type',
        selectedMeasurement: 'test-measurement',
        selectedMeasurementSourceIndex: 1,
      },
    };
    store = mockStore(initialState);
    store.dispatch = mock.fn();
  });

  afterEach(() => {
    clearAllMocks();
  });

  it('renders correctly and orders categories based on placement', () => {
    getCategoryConfig.mock.mockImplementation(returns({
      cat1: { id: 'cat1', title: 'Z', placement: 'last' },
      cat2: { id: 'cat2', title: 'Y' },
      cat3: { id: 'cat3', title: 'X', placement: 'first' },
    }));

    render(
      <Provider store={store}>
        <CategoryGrid />
      </Provider>,
    );

    assertInDocument(screen.getByTestId('masonry-component'));

    const cells = screen.getAllByTestId(/category-cell-/);
    assert.equal(cells.length, 3);

    assert.equal(cells[0].getAttribute('data-testid'), 'category-cell-cat3');
    assert.equal(cells[1].getAttribute('data-testid'), 'category-cell-cat2');
    assert.equal(cells[2].getAttribute('data-testid'), 'category-cell-cat1');
  });

  it('handles undefined categoryConfig safely', () => {
    getCategoryConfig.mock.mockImplementation(() => undefined);

    render(
      <Provider store={store}>
        <CategoryGrid />
      </Provider>,
    );

    const cells = screen.queryAllByTestId(/category-cell-/);
    assert.equal(cells.length, 0);
  });

  it('maps dispatch to props correctly for showMeasurements', () => {
    getCategoryConfig.mock.mockImplementation(returns({
      cat1: { id: 'cat1', title: 'Test' },
    }));

    render(
      <Provider store={store}>
        <CategoryGrid />
      </Provider>,
    );

    const cell = screen.getByTestId('category-cell-cat1');
    fireEvent.click(cell);

    assertCalledWith(showMeasurementsAction, {
      category: match.objectContaining({ id: 'cat1' }),
      selectedMeasurement: 'test-measurement',
    });
    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('maps state to props correctly for hasMeasurementSource', () => {
    getCategoryConfig.mock.mockImplementation(returns({
      cat1: { id: 'cat1', title: 'Test' },
    }));

    render(
      <Provider store={store}>
        <CategoryGrid />
      </Provider>,
    );

    const cell = screen.getByTestId('category-cell-cat1');
    fireEvent.click(cell);

    assertCalledWith(hasSourceSelector, 'test-current', initialState.config, initialState.proj.id);
  });
});
