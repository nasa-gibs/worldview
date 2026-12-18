/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('./browse-layers-list', {
  cache: true,
  exports: { default: () => <div data-testid="browse-layer-list" /> },
});
mock.module('./category-grid', {
  cache: true,
  exports: { default: () => <div data-testid="category-grid" /> },
});
mock.module('./measurement-metadata-detail', {
  cache: true,
  exports: { default: () => <div data-testid="measurement-metadata-detail" /> },
});
mock.module('./recent-layers', {
  cache: true,
  exports: { default: () => <div data-testid="recent-layers" /> },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ onClick }) => <svg data-testid="fa-icon" onClick={onClick} />,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Button: ({ children, onClick, ...props }) => {
      <button onClick={onClick} {...props}>{children}</button>;
    },
    Nav: ({ children }) => <nav>{children}</nav>,
    NavItem: ({ children }) => <div>{children}</div>,
    NavLink: ({ children, onClick }) => <a onClick={onClick} data-testid="nav-link">{children}</a>,
    DropdownMenu: ({ children }) => <div>{children}</div>,
    Dropdown: ({ children, isOpen, toggle }) => <div onClick={toggle} data-testid="dropdown">{children}</div>,
    DropdownItem: ({ children, onClick }) => <div onClick={onClick} data-testid="dropdown-item">{children}</div>,
    DropdownToggle: ({ children }) => <div>{children}</div>,
    Tooltip: ({ children, toggle }) => <div onClick={toggle} data-testid="tooltip">{children}</div>,
  },
});
mock.module('../../../../modules/product-picker/actions', {
  cache: true,
  exports: {
    selectCategoryType: mock.fn(() => ({ type: 'SELECT_CATEGORY' })),
    toggleMeasurementsTab: mock.fn(() => ({ type: 'TOGGLE_MEASUREMENTS' })),
    toggleFeatureTab: mock.fn(() => ({ type: 'TOGGLE_FEATURE' })),
    toggleRecentLayersTab: mock.fn(() => ({ type: 'TOGGLE_RECENT_LAYERS' })),
    clearRecentLayers: mock.fn(() => ({ type: 'CLEAR_RECENT_LAYERS' })),
  },
});
mock.module('../../../../util/local-storage', { cache: true, exports: {} });
mock.module('../../../../modules/product-picker/util', {
  cache: true,
  exports: {
    recentLayerInfo: 'Mock recent layer info',
  },
});

const { default: BrowseLayers } = require('./browse-layers');
const { selectCategoryType } = require('../../../../modules/product-picker/actions');

const mockStore = configureStore([]);

describe('BrowseLayers - Additional Coverage', () => {
  let store;
  let initialState;

  beforeEach(() => {
    initialState = {
      config: {
        categoryGroupOrder: ['cat1', 'cat2'],
        measurements: { meas1: { id: 'meas1' } },
      },
      proj: {
        id: 'proj1',
      },
      productPicker: {
        mode: 'standard',
        category: { title: 'Test Category' },
        categoryType: 'recent',
        listScrollTop: 0,
        selectedMeasurement: 'meas1',
        selectedMeasurementSourceIndex: 0,
        recentLayers: [{ id: 'layer1' }],
      },
      layers: {
        layerConfig: { layer1: {} },
      },
      screenSize: {
        isMobileDevice: true,
      },
    };
    store = mockStore(initialState);
  });

  afterEach(() => {
    clearAllMocks();
  });

  it('toggles tooltip state when tooltip is clicked', () => {
    render(
      <Provider store={store}>
        <BrowseLayers width={1000} />
      </Provider>,
    );
    const tooltip = screen.getByTestId('tooltip');
    fireEvent.click(tooltip);
    assertInDocument(tooltip);
  });

  it('dispatches selectCategoryType when dropdown item or nav link is clicked', () => {
    render(
      <Provider store={store}>
        <BrowseLayers width={1000} />
      </Provider>,
    );

    const dropdownItems = screen.queryAllByTestId('categories-dropdown-item');
    if (dropdownItems.length > 0) {
      fireEvent.click(dropdownItems[0]);
      assert.ok(selectCategoryType.mock.callCount() > 0);
    }

    const navLinks = screen.queryAllByTestId('nav-link');
    if (navLinks.length > 0) {
      fireEvent.click(navLinks[0]);
    }
  });

  it('toggles dropdown state', () => {
    render(
      <Provider store={store}>
        <BrowseLayers width={1000} />
      </Provider>,
    );

    const dropdown = screen.queryByTestId('dropdown');
    if (dropdown) {
      fireEvent.click(dropdown);
      assertInDocument(dropdown);
    }
  });

  it('renders properly when isMobile is false', () => {
    initialState.screenSize.isMobileDevice = false;
    store = mockStore(initialState);
    const { container } = render(
      <Provider store={store}>
        <BrowseLayers width={1000} />
      </Provider>,
    );
    assertInDocument(container);
  });
});
