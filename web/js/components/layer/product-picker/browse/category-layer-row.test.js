/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  assertHasClass,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('./measurement-layer-row', {
  cache: true,
  exports: { default: () => <div data-testid="measurement-layer-row" /> },
});
mock.module('./measurement-metadata-detail', {
  cache: true,
  exports: { default: () => <div data-testid="measurement-metadata-detail" /> },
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
    TabContent: ({ children }) => <div>{children}</div>,
    TabPane: ({ children }) => <div>{children}</div>,
    Nav: ({ children }) => <nav>{children}</nav>,
    NavItem: ({ children }) => <div>{children}</div>,
    ListGroup: ({ children }) => <div data-testid="list-group">{children}</div>,
  },
});
mock.module('../../../../modules/layers/util', {
  cache: true,
  exports: {
    getOrbitTrackTitle: mock.fn(() => 'Mock Orbit Title'),
  },
});
mock.module('../../../../modules/product-picker/actions', {
  cache: true,
  exports: {
    selectMeasurement: mock.fn(() => ({ type: 'SELECT_MEASUREMENT' })),
    selectSource: mock.fn(() => ({ type: 'SELECT_SOURCE' })),
  },
});
mock.module('../../../../modules/product-picker/selectors', {
  cache: true,
  exports: {
    getSourcesForProjection: mock.fn(() => [
      {
        id: 'source1',
        title: 'Source 1',
        settings: ['layer1'],
        layergroup: 'Orbital Track',
      },
      {
        id: 'source2',
        title: 'Source 2',
        settings: ['layer2'],
        layergroup: 'Other',
      },
    ]),
  },
});
mock.module('../../../../modules/layers/selectors', {
  cache: true,
  exports: {
    hasMeasurementSetting: mock.fn(() => true),
  },
});

const { default: CategoryLayerRow } = require('./category-layer-row');
const {
  selectMeasurement: selectMeasurementAction,
} = require('../../../../modules/product-picker/actions');

const mockStore = configureStore([]);

window.HTMLElement.prototype.scrollIntoView = mock.fn();

describe('CategoryLayerRow', () => {
  let store;
  let baseProps;

  beforeEach(() => {
    store = mockStore({
      config: {
        layers: {
          layer1: {
            id: 'layer1',
            projections: ['EPSG:4326'],
          },
          layer2: {
            id: 'layer2',
            projections: ['EPSG:4326'],
          },
        },
      },
      productPicker: {
        selectedMeasurement: 'none',
        selectedMeasurementSourceIndex: 0,
      },
      proj: {
        id: 'EPSG:4326',
      },
      screenSize: {
        isMobileDevice: false,
      },
    });
    baseProps = {
      id: 'meas1',
      category: { id: 'cat1' },
      measurement: {
        id: 'meas1',
        title: 'Test Measurement Title',
        subtitle: 'Test Subtitle',
      },
      isSelected: false,
      categoryType: 'standard',
    };
    window.HTMLElement.prototype.scrollIntoView.mock.resetCalls();
  });

  afterEach(() => {
    clearAllMocks();
  });

  it('renders correctly when not selected', () => {
    render(
      <Provider store={store}>
        <CategoryLayerRow {...baseProps} />
      </Provider>,
    );

    assertInDocument(screen.getByText('Test Measurement Title'));
    assertInDocument(screen.getByText('Test Subtitle'));
    assertInDocument(screen.getByTestId('fa-icon-chevron-circle-right'));

    const containerDiv = screen.getByText('Test Measurement Title').closest('.measurement-row');
    assertNotHasClass(containerDiv, 'selected');
  });

  it('renders correctly when selected and hides subtitle', () => {
    const selectedProps = {
      ...baseProps,
      isSelected: true,
      selectedMeasurement: 'meas1',
    };

    render(
      <Provider store={store}>
        <CategoryLayerRow {...selectedProps} />
      </Provider>,
    );

    assertInDocument(screen.getByText('Test Measurement Title'));
    assertNotInDocument(screen.queryByText('Test Subtitle'));
    assertInDocument(screen.getByTestId('fa-icon-chevron-circle-down'));

    const containerDiv = screen.getByText('Test Measurement Title').closest('.measurement-row');
    assertHasClass(containerDiv, 'selected');
  });

  it('scrolls into view on mount if selected and categoryType is not featured', () => {
    const selectedProps = {
      ...baseProps,
      isSelected: true,
      categoryType: 'standard',
    };

    // Create a new store with the selectedMeasurement set to 'meas1'
    const selectedStore = mockStore({
      ...store.getState(),
      productPicker: {
        ...store.getState().productPicker,
        selectedMeasurement: 'meas1',
      },
    });

    render(
      <Provider store={selectedStore}>
        <CategoryLayerRow {...selectedProps} />
      </Provider>,
    );

    assertCalledWith(window.HTMLElement.prototype.scrollIntoView, true);
  });

  it('does not scroll into view if categoryType is featured', () => {
    const selectedProps = {
      ...baseProps,
      selectedMeasurement: 'meas1',
      categoryType: 'featured',
    };

    render(
      <Provider store={store}>
        <CategoryLayerRow {...selectedProps} />
      </Provider>,
    );

    assert.equal(window.HTMLElement.prototype.scrollIntoView.mock.callCount(), 0);
  });

  it('dispatches selectMeasurement when header button is clicked', () => {
    render(
      <Provider store={store}>
        <CategoryLayerRow {...baseProps} />
      </Provider>,
    );

    const button = screen.getByRole('button');
    fireEvent.click(button);

    assertCalledWith(selectMeasurementAction, 'meas1');
    assert.deepEqual(store.getActions(), [{ type: 'SELECT_MEASUREMENT' }]);
  });
});
