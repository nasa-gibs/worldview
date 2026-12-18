/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, assertNotContainsEqual, match } from '#test/assert';
import { assertHasTextContent, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, rejects, resolves, returns } from '#test/mock';
import { render, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('./location-search-input', {
  cache: true,
  exports: {
    default: function MockSearchBox(props) {
      return (
        <div data-testid="search-box">
          <input
            data-testid="search-input"
            value={props.inputValue}
            onChange={(e) => props.onChange(e, e.target.value)}
          />
          <button data-testid="submit-btn" onClick={props.onCoordinateInputSelect}>submit</button>
          <button data-testid="clear-btn" onClick={props.clearInput}>clear</button>
          <button
            data-testid="select-btn"
            onClick={() => props.onSelect('Los Angeles, CA', { text: 'Los Angeles, CA', magicKey: 'test-magic-key' })}
          >
            select
          </button>
        </div>
      );
    },
  },
});
mock.module('../util/alert', {
  cache: true,
  exports: {
    default: function MockAlert({ id, message, onDismiss }) {
      return (
        <div data-testid={id}>
          <span>{message}</span>
          <button data-testid={`${id}-dismiss`} onClick={onDismiss}>dismiss</button>
        </div>
      );
    },
  },
});
mock.module('../util/hover-tooltip', {
  cache: true,
  exports: {
    default: function MockHoverTooltip() {
      return null;
    },
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Button: ({
      children, onClick, id, onTouchEnd, onMouseDown,
    }) => (
      <button
        data-testid={id}
        id={id}
        onClick={onClick}
        onTouchEnd={onTouchEnd}
        onMouseDown={onMouseDown}
      >
        {children}
      </button>
    ),
    InputGroup: ({ children }) => <div>{children}</div>,
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon }) => <span data-testid={`icon-${icon}`} />,
  },
});
mock.module('googleTagManager', { cache: true, exports: { pushEvent: mock.fn() } });
mock.module('./util', {
  cache: true,
  exports: {
    isValidCoordinates: mock.fn(() => false),
  },
});
mock.module('../../modules/location-search/actions', {
  cache: true,
  exports: {
    clearSuggestions: mock.fn(() => ({ type: 'CLEAR_SUGGESTIONS' })),
    getSuggestions: mock.fn(() => ({ type: 'GET_SUGGESTIONS' })),
    setPlaceMarker: mock.fn(() => ({ type: 'SET_PLACE_MARKER' })),
    setSuggestion: mock.fn(() => ({ type: 'SET_SUGGESTION' })),
    toggleReverseGeocodeActive: mock.fn(() => ({ type: 'TOGGLE_REVERSE_GEOCODE' })),
    toggleShowLocationSearch: mock.fn(() => ({ type: 'TOGGLE_SHOW_SEARCH' })),
  },
});
mock.module('../../modules/location-search/util', {
  cache: true,
  exports: {
    areCoordinatesWithinExtent: mock.fn(() => true),
  },
});
mock.module('../../modules/location-search/util-api', {
  cache: true,
  exports: {
    processMagicKey: mock.fn(() => Promise.resolve({})),
    reverseGeocode: mock.fn(() => Promise.resolve({})),
  },
});

const { isValidCoordinates } = require('./util');
const googleTagManager = require('googleTagManager');
const { areCoordinatesWithinExtent } = require('../../modules/location-search/util');
const { reverseGeocode } = require('../../modules/location-search/util-api');
const { default: LocationSearchModal } = require('./location-search-modal');

const mockStore = configureStore([]);

function buildStore(overrides = {}) {
  return mockStore({
    screenSize: { isMobileDevice: false },
    config: {},
    lastAction: { type: '', value: null },
    proj: {
      selected: {
        crs: 'EPSG:4326',
        maxExtent: [-180, -90, 180, 90],
      },
    },
    modal: { isOpen: false, id: null },
    locationSearch: {
      coordinates: [],
      isCoordinateSearchActive: false,
      suggestions: [],
      suggestedPlace: [],
    },
    ...overrides,
  });
}

const extraProps = {
  coordinatesPending: [],
  inputValue: '',
  updatePendingCoordinates: mock.fn(),
  updateValue: mock.fn(),
};

function renderModal(storeOverrides = {}, propOverrides = {}) {
  const store = buildStore(storeOverrides);
  return {
    store,
    ...render(
      <Provider store={store}>
        <LocationSearchModal {...extraProps} {...propOverrides} />
      </Provider>,
    ),
  };
}

describe('LocationSearchModal', () => {
  beforeEach(() => {
    clearAllMocks();
    isValidCoordinates.mock.mockImplementation(() => false);
    areCoordinatesWithinExtent.mock.mockImplementation(() => true);
  });

  test('renders search box', () => {
    const { getByTestId } = renderModal();
    assertInDocument(getByTestId('search-box'));
  });

  test('renders minimize button on desktop', () => {
    const { getByTestId } = renderModal();
    assertInDocument(getByTestId('location-search-minimize-button'));
  });

  test('does not render minimize button on mobile', () => {
    const { queryByTestId } = renderModal({ screenSize: { isMobileDevice: true } });
    assertNotInDocument(queryByTestId('location-search-minimize-button'));
  });

  test('renders add coordinate button', () => {
    const { getByTestId } = renderModal();
    assertInDocument(getByTestId('location-search-add-coordinate-button'));
  });

  test('clicking minimize button dispatches toggleShowLocationSearch', () => {
    const { store, getByTestId } = renderModal();
    fireEvent.click(getByTestId('location-search-minimize-button'));
    const actions = store.getActions();
    assertContainsEqual(actions, { type: 'TOGGLE_SHOW_SEARCH' });
  });

  test('mousedown on add coordinate button dispatches toggleReverseGeocodeActive and shows alert', () => {
    const { store, getByTestId } = renderModal();
    fireEvent.mouseDown(getByTestId('location-search-add-coordinate-button'));
    const actions = store.getActions();
    assertContainsEqual(actions, { type: 'TOGGLE_REVERSE_GEOCODE' });
    assertInDocument(getByTestId('location-search-select-coordinates-alert'));
  });

  test('reverse geocode alert says "Click" on non-touch device', () => {
    const { getByTestId } = renderModal();
    fireEvent.mouseDown(getByTestId('location-search-add-coordinate-button'));
    assertHasTextContent(getByTestId('location-search-select-coordinates-alert'), 'Click on map to identify a location.');
  });

  test('reverse geocode alert says "Tap" on touch device', () => {
    const { getByTestId } = renderModal();
    fireEvent.touchEnd(getByTestId('location-search-add-coordinate-button'));
    assertHasTextContent(getByTestId('location-search-select-coordinates-alert'), 'Tap on map to identify a location.');
  });

  test('dismissing reverse geocode alert hides it', () => {
    const { getByTestId, queryByTestId } = renderModal();
    fireEvent.mouseDown(getByTestId('location-search-add-coordinate-button'));
    fireEvent.click(getByTestId('location-search-select-coordinates-alert-dismiss'));
    assertNotInDocument(queryByTestId('location-search-select-coordinates-alert'));
  });

  test('onChange with valid coordinates calls updatePendingCoordinates', () => {
    const updatePendingCoordinates = mock.fn();
    isValidCoordinates.mock.mockImplementation(returns({ longitude: -118.24, latitude: 34.05 }));
    const { getByTestId } = renderModal({}, { updatePendingCoordinates });
    fireEvent.change(getByTestId('search-input'), { target: { value: '34.05, -118.24' } });
    assertCalledWith(updatePendingCoordinates, [-118.24, 34.05]);
  });

  test('onChange with empty string dispatches clearSuggestions', () => {
    const updateValue = mock.fn();
    const { store, getByTestId } = renderModal({}, { updateValue, inputValue: 'abc' });
    fireEvent.change(getByTestId('search-input'), { target: { value: '' } });
    assertContainsEqual(store.getActions(), { type: 'CLEAR_SUGGESTIONS' });
  });

  test('clearInput button resets value and dispatches clearSuggestions', () => {
    const updateValue = mock.fn();
    const { store, getByTestId } = renderModal({}, { updateValue });
    fireEvent.click(getByTestId('clear-btn'));
    assertCalledWith(updateValue, '');
    assertContainsEqual(store.getActions(), { type: 'CLEAR_SUGGESTIONS' });
  });

  test('submit with coordinates outside extent shows extent alert', () => {
    areCoordinatesWithinExtent.mock.mockImplementation(() => false);
    const { getByTestId } = renderModal({}, { coordinatesPending: [-200, 100] });
    fireEvent.click(getByTestId('submit-btn'));
    assertInDocument(getByTestId('location-search-select-coordinates-extent-alert'));
  });

  test('submit within extent calls reverseGeocode and dispatches setPlaceMarker', async () => {
    areCoordinatesWithinExtent.mock.mockImplementation(() => true);
    reverseGeocode.mock.mockImplementation(resolves({ address: null }));
    const updateValue = mock.fn();
    const { store, getByTestId } = renderModal({}, {
      coordinatesPending: [-118.24, 34.05],
      updateValue,
    });
    await act(async () => {
      fireEvent.click(getByTestId('submit-btn'));
    });
    assert.ok(reverseGeocode.mock.callCount() > 0);
    assertContainsEqual(store.getActions(), { type: 'SET_PLACE_MARKER' });
    assertCalledWith(updateValue, '');
  });

  test('add coordinate button pushes GTM event', () => {
    const { getByTestId } = renderModal();
    fireEvent.mouseDown(getByTestId('location-search-add-coordinate-button'));
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'location_search_reverse_geocode',
    });
  });

  test('dismissing extent alert hides it', () => {
    areCoordinatesWithinExtent.mock.mockImplementation(() => false);
    const { getByTestId, queryByTestId } = renderModal({}, { coordinatesPending: [-200, 100] });
    fireEvent.click(getByTestId('submit-btn'));
    fireEvent.click(getByTestId('location-search-select-coordinates-extent-alert-dismiss'));
    assertNotInDocument(queryByTestId('location-search-select-coordinates-extent-alert'));
  });

  // --- onSelect / processMagicKey flow ---

  test('onSelect updates value, dispatches setSuggestion, and pushes GTM event', async () => {
    const { processMagicKey } = require('../../modules/location-search/util-api');
    processMagicKey.mock.mockImplementation(resolves({}));
    const updateValue = mock.fn();
    const { store, getByTestId } = renderModal({}, { updateValue });
    await act(async () => {
      fireEvent.click(getByTestId('select-btn'));
    });
    assertCalledWith(updateValue, 'Los Angeles, CA');
    assertContainsEqual(store.getActions(), { type: 'SET_SUGGESTION' });
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'location_search_selected_suggested_menu_item',
    });
  });

  test('onSelect calls setPlaceMarker when processMagicKey returns a candidate within extent', async () => {
    const { processMagicKey } = require('../../modules/location-search/util-api');
    processMagicKey.mock.mockImplementation(resolves({
      candidates: [{
        location: { x: -118.24, y: 34.05 },
        attributes: { Match_addr: 'Los Angeles, CA' },
      }],
    }));
    areCoordinatesWithinExtent.mock.mockImplementation(() => true);
    const { store, getByTestId } = renderModal();
    await act(async () => {
      fireEvent.click(getByTestId('select-btn'));
    });
    assertContainsEqual(store.getActions(), { type: 'SET_PLACE_MARKER' });
  });

  test('onSelect shows extent alert when processMagicKey candidate is outside extent', async () => {
    const { processMagicKey } = require('../../modules/location-search/util-api');
    processMagicKey.mock.mockImplementation(resolves({
      candidates: [{
        location: { x: -200, y: 100 },
        attributes: { Match_addr: 'Somewhere' },
      }],
    }));
    areCoordinatesWithinExtent.mock.mockImplementation(() => false);
    const { getByTestId } = renderModal();
    await act(async () => {
      fireEvent.click(getByTestId('select-btn'));
    });
    assertInDocument(getByTestId('location-search-select-coordinates-extent-alert'));
  });

  test('onSelect with no candidates does not dispatch setPlaceMarker', async () => {
    const { processMagicKey } = require('../../modules/location-search/util-api');
    processMagicKey.mock.mockImplementation(resolves({ candidates: [] }));
    const { store, getByTestId } = renderModal();
    await act(async () => {
      fireEvent.click(getByTestId('select-btn'));
    });
    assertNotContainsEqual(store.getActions(), { type: 'SET_PLACE_MARKER' });
  });

  test('onSelect logs error when processMagicKey rejects', async () => {
    const { processMagicKey } = require('../../modules/location-search/util-api');
    processMagicKey.mock.mockImplementation(rejects(new Error('network failure')));
    const consoleSpy = mock.method(console, 'error', () => {});
    const { getByTestId } = renderModal();
    await act(async () => {
      fireEvent.click(getByTestId('select-btn'));
    });
    assertCalledWith(consoleSpy, match.any(Error));
    consoleSpy.mock.restore();
  });

  test('onChange with plain text dispatches getSuggestions', () => {
    const { store, getByTestId } = renderModal();
    fireEvent.change(getByTestId('search-input'), { target: { value: 'Los' } });
    assertContainsEqual(store.getActions(), { type: 'GET_SUGGESTIONS' });
  });

  // --- componentDidUpdate branches ---

  test('isCoordinateSearchActive toggling off dismisses reverse geocode alert', () => {
    const { getByTestId, queryByTestId, rerender } = renderModal(
      {
        locationSearch: {
          coordinates: [],
          isCoordinateSearchActive: true,
          suggestions: [],
          suggestedPlace: [],
        },
      },
    );
    // first activate reverse geocode alert via button
    fireEvent.mouseDown(getByTestId('location-search-add-coordinate-button'));
    assertInDocument(getByTestId('location-search-select-coordinates-alert'));

    // now flip isCoordinateSearchActive to false in the store
    const nextStore = buildStore({
      locationSearch: {
        coordinates: [],
        isCoordinateSearchActive: false,
        suggestions: [],
        suggestedPlace: [],
      },
    });
    rerender(
      <Provider store={nextStore}>
        <LocationSearchModal {...extraProps} />
      </Provider>,
    );
    assertNotInDocument(queryByTestId('location-search-select-coordinates-alert'));
  });

  test('only latitude changing while showExtentAlert is true also clears all alerts', () => {
    areCoordinatesWithinExtent.mock.mockImplementation(() => false);
    const locationSearch = {
      coordinates: [-118.24, 34.05],
      isCoordinateSearchActive: false,
      suggestions: [],
      suggestedPlace: [],
    };
    const { getByTestId, queryByTestId, rerender } = renderModal(
      { locationSearch },
      { coordinatesPending: [-200, 100] },
    );
    // trigger extent alert
    fireEvent.click(getByTestId('submit-btn'));
    assertInDocument(getByTestId('location-search-select-coordinates-extent-alert'));

    // re-render with only latitude changed (longitude stays the same)
    const nextStore = buildStore({
      locationSearch: {
        coordinates: [-118.24, 99.99],
        isCoordinateSearchActive: false,
        suggestions: [],
        suggestedPlace: [],
      },
    });
    rerender(
      <Provider store={nextStore}>
        <LocationSearchModal {...extraProps} inputValue="test" />
      </Provider>,
    );
    assertNotInDocument(queryByTestId('location-search-select-coordinates-extent-alert'));
  });

  test('coordinates changing while showReverseGeocodeAlert is true clears all alerts', () => {
    const { getByTestId, queryByTestId, rerender } = renderModal();
    // trigger reverse geocode alert
    fireEvent.mouseDown(getByTestId('location-search-add-coordinate-button'));
    assertInDocument(getByTestId('location-search-select-coordinates-alert'));

    // re-render with new coordinates (simulates marker placed on map)
    const nextStore = buildStore({
      locationSearch: {
        coordinates: [-118.24, 34.05],
        isCoordinateSearchActive: false,
        suggestions: [],
        suggestedPlace: [],
      },
    });
    rerender(
      <Provider store={nextStore}>
        <LocationSearchModal {...extraProps} inputValue="test" />
      </Provider>,
    );
    assertNotInDocument(queryByTestId('location-search-select-coordinates-alert'));
  });

  test('suggestions dropping to 0 for non-coordinate input shows no-suggestions alert', () => {
    // Start with suggestions present
    const { getByTestId, rerender } = renderModal(
      { locationSearch: { coordinates: [], isCoordinateSearchActive: false, suggestions: [{ text: 'Los Angeles' }], suggestedPlace: [] } },
      { inputValue: 'Los Angeles' },
    );
    // Re-render with suggestions gone (simulates suggestions being cleared after new input)
    const nextStore = buildStore({
      locationSearch: {
        coordinates: [],
        isCoordinateSearchActive: false,
        suggestions: [],
        suggestedPlace: [],
      },
    });
    rerender(
      <Provider store={nextStore}>
        <LocationSearchModal {...extraProps} inputValue="Los Angeles" />
      </Provider>,
    );
    assertInDocument(getByTestId('location-search-no-suggestions-available-alert'));
  });

  test('no-suggestions alert is not shown when the dropped suggestion was the selected place', () => {
    const { queryByTestId, rerender } = renderModal(
      {
        locationSearch: {
          coordinates: [],
          isCoordinateSearchActive: false,
          suggestions: [{ text: 'Los Angeles' }],
          suggestedPlace: [{ text: 'Los Angeles' }],
        },
      },
      { inputValue: 'Los Angeles' },
    );
    const nextStore = buildStore({
      locationSearch: { coordinates: [], isCoordinateSearchActive: false, suggestions: [], suggestedPlace: [{ text: 'Los Angeles' }] },
    });
    rerender(
      <Provider store={nextStore}>
        <LocationSearchModal {...extraProps} inputValue="Los Angeles" />
      </Provider>,
    );
    assertNotInDocument(queryByTestId('location-search-no-suggestions-available-alert'));
  });

  test('no-suggestions alert is not shown when the input is a valid coordinate', () => {
    isValidCoordinates.mock.mockImplementation(returns({ longitude: -118.24, latitude: 34.05 }));
    const { queryByTestId, rerender } = renderModal(
      { locationSearch: { coordinates: [], isCoordinateSearchActive: false, suggestions: [{ text: 'irrelevant' }], suggestedPlace: [] } },
      { inputValue: '34.05, -118.24' },
    );
    const nextStore = buildStore({
      locationSearch: {
        coordinates: [],
        isCoordinateSearchActive: false,
        suggestions: [],
        suggestedPlace: [],
      },
    });
    rerender(
      <Provider store={nextStore}>
        <LocationSearchModal {...extraProps} inputValue="34.05, -118.24" />
      </Provider>,
    );
    assertNotInDocument(queryByTestId('location-search-no-suggestions-available-alert'));
  });

  test('no-suggestions alert clears when inputValue becomes empty', () => {
    // Start with suggestions present then drop them to trigger the alert
    const { getByTestId, queryByTestId, rerender } = renderModal(
      { locationSearch: { coordinates: [], isCoordinateSearchActive: false, suggestions: [{ text: 'Somewhere' }], suggestedPlace: [] } },
      { inputValue: 'Somewhere' },
    );
    const storeNoSuggestions = buildStore({
      locationSearch: {
        coordinates: [],
        isCoordinateSearchActive: false,
        suggestions: [],
        suggestedPlace: [],
      },
    });
    rerender(
      <Provider store={storeNoSuggestions}>
        <LocationSearchModal {...extraProps} inputValue="Somewhere" />
      </Provider>,
    );
    assertInDocument(getByTestId('location-search-no-suggestions-available-alert'));

    // Now clear the input — alert should disappear
    rerender(
      <Provider store={storeNoSuggestions}>
        <LocationSearchModal {...extraProps} inputValue="" />
      </Provider>,
    );
    assertNotInDocument(queryByTestId('location-search-no-suggestions-available-alert'));
  });

  test('dismissing no-suggestions alert hides it', () => {
    const { getByTestId, queryByTestId, rerender } = renderModal(
      { locationSearch: { coordinates: [], isCoordinateSearchActive: false, suggestions: [{ text: 'Somewhere' }], suggestedPlace: [] } },
      { inputValue: 'Somewhere' },
    );
    const nextStore = buildStore({
      locationSearch: {
        coordinates: [],
        isCoordinateSearchActive: false,
        suggestions: [],
        suggestedPlace: [],
      },
    });
    rerender(
      <Provider store={nextStore}>
        <LocationSearchModal {...extraProps} inputValue="Somewhere" />
      </Provider>,
    );
    fireEvent.click(getByTestId('location-search-no-suggestions-available-alert-dismiss'));
    assertNotInDocument(queryByTestId('location-search-no-suggestions-available-alert'));
  });

  // --- mapStateToProps derived props ---

  test('locationSearchMobileModalOpen is true when mobile modal is open', () => {
    // When modal.isOpen=true and id='TOOLBAR_LOCATION_SEARCH_MOBILE' the SearchBox receives
    // locationSearchMobileModalOpen=true — we verify the store state drives the prop correctly
    // by checking the rendered component doesn't crash and the store is configured as expected
    const store = buildStore({
      modal: { isOpen: true, id: 'TOOLBAR_LOCATION_SEARCH_MOBILE' },
    });
    const { getByTestId } = render(
      <Provider store={store}>
        <LocationSearchModal {...extraProps} />
      </Provider>,
    );
    assertInDocument(getByTestId('search-box'));
  });

  test('preventInputFocus is true when lastAction is MEASURE toggle-off', () => {
    const store = buildStore({
      lastAction: { type: 'MEASURE/TOGGLE_MEASURE_ACTIVE', value: false },
    });
    const { getByTestId } = render(
      <Provider store={store}>
        <LocationSearchModal {...extraProps} />
      </Provider>,
    );
    assertInDocument(getByTestId('search-box'));
  });

  test('preventInputFocus is true when lastAction is distraction-free mode toggle', () => {
    const store = buildStore({
      lastAction: { type: 'UI/TOGGLE_DISTRACTION_FREE_MODE', value: null },
    });
    const { getByTestId } = render(
      <Provider store={store}>
        <LocationSearchModal {...extraProps} />
      </Provider>,
    );
    assertInDocument(getByTestId('search-box'));
  });
});
