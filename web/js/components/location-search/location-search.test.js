import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('./location-search-modal', {
  cache: true,
  exports: {
    default: function MockLocationSearchModal() {
      return <div data-testid="location-search-modal" />;
    },
  },
});
mock.module('../../modules/location-search/actions', {
  cache: true,
  exports: {
    toggleShowLocationSearch: mock.fn(() => ({ type: 'TOGGLE_SHOW_SEARCH' })),
  },
});
mock.module('../../modules/location-search/util', {
  cache: true,
  exports: {
    isLocationSearchFeatureEnabled: mock.fn(() => true),
  },
});

const { isLocationSearchFeatureEnabled } = require('../../modules/location-search/util');
const { default: LocationSearch } = require('./location-search');

const mockStore = configureStore([]);

function buildStore(overrides = {}) {
  return mockStore({
    screenSize: { isMobileDevice: false },
    config: { features: { locationSearch: true } },
    modal: { isOpen: false, id: null },
    measure: { isActive: false },
    animation: { gifActive: false },
    locationSearch: { isExpanded: true },
    ui: { isDistractionFreeModeActive: false },
    ...overrides,
  });
}

function renderLocationSearch(storeOverrides = {}) {
  const store = buildStore(storeOverrides);
  return {
    store,
    ...render(
      <Provider store={store}>
        <LocationSearch />
      </Provider>,
    ),
  };
}

describe('LocationSearch', () => {
  beforeEach(() => {
    clearAllMocks();
    isLocationSearchFeatureEnabled.mock.mockImplementation(() => true);
  });

  test('renders LocationSearchModal when feature is enabled and expanded on desktop', () => {
    const { getByTestId } = renderLocationSearch();
    assertInDocument(getByTestId('location-search-modal'));
  });

  test('renders nothing when feature is disabled', () => {
    isLocationSearchFeatureEnabled.mock.mockImplementation(() => false);
    const { queryByTestId } = renderLocationSearch();
    assertNotInDocument(queryByTestId('location-search-modal'));
  });

  test('does not render modal when not expanded on desktop', () => {
    const { queryByTestId } = renderLocationSearch({
      locationSearch: { isExpanded: false },
    });
    assertNotInDocument(queryByTestId('location-search-modal'));
  });

  test('renders modal on mobile regardless of isExpanded', () => {
    const { getByTestId } = renderLocationSearch({
      screenSize: { isMobileDevice: true },
      locationSearch: { isExpanded: false },
    });
    assertInDocument(getByTestId('location-search-modal'));
  });

  test('collapses when measure tool is active on desktop', () => {
    const { queryByTestId } = renderLocationSearch({
      measure: { isActive: true },
      locationSearch: { isExpanded: true },
    });
    assertNotInDocument(queryByTestId('location-search-modal'));
  });

  test('collapses when GIF is active on desktop', () => {
    const { queryByTestId } = renderLocationSearch({
      animation: { gifActive: true },
      locationSearch: { isExpanded: true },
    });
    assertNotInDocument(queryByTestId('location-search-modal'));
  });

  test('collapses when distraction free mode is active on desktop', () => {
    const { queryByTestId } = renderLocationSearch({
      ui: { isDistractionFreeModeActive: true },
      locationSearch: { isExpanded: true },
    });
    assertNotInDocument(queryByTestId('location-search-modal'));
  });

  test('collapses when snapshot modal is open on desktop', () => {
    const { queryByTestId } = renderLocationSearch({
      modal: { isOpen: true, id: 'TOOLBAR_SNAPSHOT' },
      locationSearch: { isExpanded: true },
    });
    assertNotInDocument(queryByTestId('location-search-modal'));
  });

  test('remains visible on mobile even when measure tool is active', () => {
    const { getByTestId } = renderLocationSearch({
      screenSize: { isMobileDevice: true },
      measure: { isActive: true },
    });
    assertInDocument(getByTestId('location-search-modal'));
  });

  test('remains visible on mobile even when GIF is active', () => {
    const { getByTestId } = renderLocationSearch({
      screenSize: { isMobileDevice: true },
      animation: { gifActive: true },
    });
    assertInDocument(getByTestId('location-search-modal'));
  });

  test('remains visible on mobile even when distraction free mode is active', () => {
    const { getByTestId } = renderLocationSearch({
      screenSize: { isMobileDevice: true },
      ui: { isDistractionFreeModeActive: true },
    });
    assertInDocument(getByTestId('location-search-modal'));
  });

  test('remains visible on mobile even when snapshot modal is open', () => {
    const { getByTestId } = renderLocationSearch({
      screenSize: { isMobileDevice: true },
      modal: { isOpen: true, id: 'TOOLBAR_SNAPSHOT' },
    });
    assertInDocument(getByTestId('location-search-modal'));
  });

  test('does not collapse on desktop when modal is open but is not snapshot modal', () => {
    const { getByTestId } = renderLocationSearch({
      modal: { isOpen: true, id: 'SOME_OTHER_MODAL' },
      locationSearch: { isExpanded: true },
    });
    assertInDocument(getByTestId('location-search-modal'));
  });

  test('dispatches toggleShowLocationSearch when re-rendered with changed isMobile while expanded', () => {
    const { toggleShowLocationSearch: mockToggle } = require('../../modules/location-search/actions');
    const store = buildStore({
      locationSearch: { isExpanded: true },
      screenSize: { isMobileDevice: false },
    });
    const { rerender } = render(
      <Provider store={store}>
        <LocationSearch />
      </Provider>,
    );
    const mobileStore = buildStore({
      locationSearch: { isExpanded: true },
      screenSize: { isMobileDevice: true },
    });
    rerender(
      <Provider store={mobileStore}>
        <LocationSearch />
      </Provider>,
    );
    assert.ok(mockToggle.mock.callCount() > 0);
  });
});
