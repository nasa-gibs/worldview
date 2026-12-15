/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertCalledWith,
  assertContainsEqual,
  assertNotCalledWith,
  assertNotContainsEqual,
  match,
} from '#test/assert';
import { clearAllMocks, resolves, returns } from '#test/mock';
import { render, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

// ─── Mocks ────────────────────────────────────────────────────────────────────

mock.module('../../../modules/location-search/util-api', {
  cache: true,
  exports: {
    reverseGeocode: mock.fn(),
  },
});
mock.module('../../../components/location-search/util', {
  cache: true,
  exports: {
    getNormalizedCoordinate: mock.fn((coord) => coord),
  },
});
mock.module('../../../modules/location-search/util', {
  cache: true,
  exports: {
    animateCoordinates: mock.fn(),
    areCoordinatesWithinExtent: mock.fn(() => true),
    getCoordinatesMarker: mock.fn(),
  },
});
mock.module('../../../modules/location-search/actions', {
  cache: true,
  exports: {
    setGeocodeResults: mock.fn((value) => ({ type: 'SET_GEOCODE_RESULTS', value })),
    removeMarker: mock.fn((value) => ({ type: 'REMOVE_MARKER', value })),
  },
});
mock.module('../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayers: mock.fn(() => []),
    getMaxZoomLevelLayerCollection: mock.fn(() => 8),
  },
});

const { default: ConnectedMarkers } = require('./markers');
const { reverseGeocode } = require('../../../modules/location-search/util-api');
const { getNormalizedCoordinate } = require('../../../components/location-search/util');
const {
  animateCoordinates,
  areCoordinatesWithinExtent,
  getCoordinatesMarker,
} = require('../../../modules/location-search/util');
const {
  getActiveLayers,
  getMaxZoomLevelLayerCollection,
} = require('../../../modules/layers/selectors');

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const mockStore = configureMockStore();

const mockMarker = { id: 'marker-1', setMap: mock.fn() };

const mockCoordinatesObject = { id: 'coord-1', longitude: -77.0, latitude: 38.9 };

const mockView = { getZoom: mock.fn(() => 5) };

const mockSelectedMap = {
  getView: mock.fn(() => mockView),
  removeOverlay: mock.fn(),
  addOverlay: mock.fn(),
  renderSync: mock.fn(),
  removeLayer: mock.fn(),
  proj: 'EPSG:4326',
};

function buildMockUi(markers = []) {
  return { markers, selected: mockSelectedMap };
}

// All state that drives mapStateToProps must live in the store.
// activeLayers is filtered by getActiveLayers mock — control it via that mock.
// coordinates, isKioskModeActive, selectedMap, selectedMapMarkers, isMobileDevice
// all come from the store.
function buildStore(overrides = {}) {
  return mockStore({
    locationSearch: { coordinates: [] },
    proj: { id: 'geographic' },
    screenSize: { isMobileDevice: false },
    map: {
      ui: {
        selected: mockSelectedMap,
        markers: [],
      },
    },
    ui: { isKioskModeActive: false },
    layers: { active: [] },
    compare: { activeString: 'active' },
    ...overrides,
  });
}

// Only pass props that are NOT overridden by mapStateToProps/mapDispatchToProps:
// action, config, removeMarker (prop spy, overridden), setGeocodeResults (prop spy, overridden), ui
function buildProps(overrides = {}) {
  return {
    action: { type: '' },
    config: { sources: {} },
    removeMarker: mock.fn(),
    setGeocodeResults: mock.fn(),
    ui: buildMockUi(),
    ...overrides,
  };
}

function renderComponent(props, store) {
  const s = store ?? buildStore();
  const utils = render(
    <Provider store={s}>
      <ConnectedMarkers {...props} />
    </Provider>,
  );
  return { ...utils, store: s };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Markers', () => {
  beforeEach(() => {
    clearAllMocks();
    getCoordinatesMarker.mock.mockImplementation(returns(mockMarker));
    areCoordinatesWithinExtent.mock.mockImplementation(() => true);
    reverseGeocode.mock.mockImplementation(resolves({ address: 'Washington, DC' }));
    getNormalizedCoordinate.mock.mockImplementation((coord) => coord);
    getActiveLayers.mock.mockImplementation(returns([]));
    getMaxZoomLevelLayerCollection.mock.mockImplementation(() => 8);
  });

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders null (no DOM output)', () => {
      const { container } = renderComponent(buildProps());
      assert.equal(container.firstChild, null);
    });
  });

  // ── useEffect: ui.selected.proj (handleActiveMapMarker) ───────────────────

  describe('useEffect: ui.selected.proj (handleActiveMapMarker)', () => {
    it('does NOT call reverseGeocode when ui.selected is null', async () => {
      const props = buildProps({ ui: { markers: [], selected: null } });
      renderComponent(props);
      await act(async () => {});
      assert.equal(reverseGeocode.mock.callCount(), 0);
    });

    it('does NOT call reverseGeocode when ui.selected has no proj', async () => {
      const selectedNoProj = { ...mockSelectedMap, proj: undefined };
      const props = buildProps({ ui: { markers: [], selected: selectedNoProj } });
      renderComponent(props);
      await act(async () => {});
      assert.equal(reverseGeocode.mock.callCount(), 0);
    });

    it('does NOT call reverseGeocode when coordinates is empty', async () => {
      const store = buildStore({ locationSearch: { coordinates: [] } });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assert.equal(reverseGeocode.mock.callCount(), 0);
    });

    it('calls reverseGeocode for each coordinate within extent', async () => {
      const coords = [
        { id: 'c1', longitude: -77, latitude: 38 },
        { id: 'c2', longitude: -80, latitude: 35 },
      ];
      const store = buildStore({ locationSearch: { coordinates: coords } });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assert.equal(reverseGeocode.mock.callCount(), 2);
    });

    it('does NOT call reverseGeocode for coordinates outside extent', async () => {
      areCoordinatesWithinExtent.mock.mockImplementation(() => false);
      const store = buildStore({
        locationSearch: { coordinates: [{ id: 'c1', longitude: -77, latitude: 38 }] },
      });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assert.equal(reverseGeocode.mock.callCount(), 0);
    });

    it('calls areCoordinatesWithinExtent with the correct proj and coord', async () => {
      const coord = { id: 'c1', longitude: -77, latitude: 38 };
      const store = buildStore({ locationSearch: { coordinates: [coord] } });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assertCalledWith(areCoordinatesWithinExtent, { id: 'geographic' }, [-77, 38]);
    });

    it('calls getNormalizedCoordinate with the coordinate pair', async () => {
      const coord = { id: 'c1', longitude: -77, latitude: 38 };
      const store = buildStore({ locationSearch: { coordinates: [coord] } });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assertCalledWith(getNormalizedCoordinate, [-77, 38]);
    });

    it('calls removeAllCoordinatesMarkers before processing coordinates', async () => {
      const existingMarker = { setMap: mock.fn() };
      const ui = buildMockUi([existingMarker]);
      const store = buildStore({ locationSearch: { coordinates: [] } });
      renderComponent(buildProps({ ui }), store);
      await act(async () => {});
      assertCalledWith(existingMarker.setMap, null);
      assertCalledWith(mockSelectedMap.removeOverlay, existingMarker);
    });

    it('calls addOverlay on ui.selected with the marker after reverseGeocode', async () => {
      const coord = { id: 'c1', longitude: -77, latitude: 38 };
      const store = buildStore({ locationSearch: { coordinates: [coord] } });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assertCalledWith(mockSelectedMap.addOverlay, mockMarker);
    });

    it('calls renderSync on ui.selected after adding the marker', async () => {
      const coord = { id: 'c1', longitude: -77, latitude: 38 };
      const store = buildStore({ locationSearch: { coordinates: [coord] } });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assert.ok(mockSelectedMap.renderSync.mock.callCount() > 0);
    });

    it('dispatches SET_GEOCODE_RESULTS with reverseGeocode results', async () => {
      const mockResults = { address: 'Washington, DC' };
      reverseGeocode.mock.mockImplementation(resolves(mockResults));
      const coord = { id: 'c1', longitude: -77, latitude: 38 };
      const store = buildStore({ locationSearch: { coordinates: [coord] } });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SET_GEOCODE_RESULTS' }));
    });

    it('does NOT call addOverlay when getCoordinatesMarker returns null', async () => {
      getCoordinatesMarker.mock.mockImplementation(() => null);
      const coord = { id: 'c1', longitude: -77, latitude: 38 };
      const store = buildStore({ locationSearch: { coordinates: [coord] } });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assert.equal(mockSelectedMap.addOverlay.mock.callCount(), 0);
    });

    it('does NOT dispatch SET_GEOCODE_RESULTS when reverseGeocode resolves with null', async () => {
      reverseGeocode.mock.mockImplementation(resolves(null));
      const coord = { id: 'c1', longitude: -77, latitude: 38 };
      const store = buildStore({ locationSearch: { coordinates: [coord] } });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assertNotContainsEqual(store.getActions(), match.objectContaining({ type: 'SET_GEOCODE_RESULTS' }));
    });

    it('pushes marker to ui.markers', async () => {
      const coord = { id: 'c1', longitude: -77, latitude: 38 };
      const ui = buildMockUi([]);
      const store = buildStore({ locationSearch: { coordinates: [coord] } });
      renderComponent(buildProps({ ui }), store);
      await act(async () => {});
      assert.ok(ui.markers.includes(mockMarker));
    });

    it('calls getCoordinatesMarker with correct arguments', async () => {
      const coord = { id: 'c1', longitude: -77, latitude: 38 };
      const results = { address: 'Test' };
      reverseGeocode.mock.mockImplementation(resolves(results));
      const store = buildStore({ locationSearch: { coordinates: [coord] } });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assertCalledWith(getCoordinatesMarker, { id: 'geographic' }, coord, results, match.any(Function), match.any(Function), false, true);
    });
  });

  // ── useEffect: action dispatch ────────────────────────────────────────────

  describe('useEffect: action type routing', () => {
    describe('LOCATION_SEARCH/REMOVE_MARKER', () => {
      it('calls setMap(null) on the matching marker', () => {
        const markerToRemove = { id: 'coord-1', setMap: mock.fn() };
        // selectedMapMarkers comes from map.ui.markers in the store
        const store = buildStore({
          map: { ui: { selected: mockSelectedMap, markers: [markerToRemove] } },
        });
        const props = buildProps({
          action: {
            type: 'LOCATION_SEARCH/REMOVE_MARKER',
            coordinates: mockCoordinatesObject,
          },
        });
        renderComponent(props, store);
        assertCalledWith(markerToRemove.setMap, null);
      });

      it('calls selectedMap.removeOverlay with the matching marker', () => {
        const markerToRemove = { id: 'coord-1', setMap: mock.fn() };
        const store = buildStore({
          map: { ui: { selected: mockSelectedMap, markers: [markerToRemove] } },
        });
        const props = buildProps({
          action: {
            type: 'LOCATION_SEARCH/REMOVE_MARKER',
            coordinates: mockCoordinatesObject,
          },
        });
        renderComponent(props, store);
        assertCalledWith(mockSelectedMap.removeOverlay, markerToRemove);
      });

      it('does NOT call setMap on a marker with a different id', () => {
        const otherMarker = { id: 'other-id', setMap: mock.fn() };
        const store = buildStore({
          map: { ui: { selected: mockSelectedMap, markers: [otherMarker] } },
        });
        const props = buildProps({
          action: {
            type: 'LOCATION_SEARCH/REMOVE_MARKER',
            coordinates: mockCoordinatesObject,
          },
        });
        renderComponent(props, store);
        assert.equal(otherMarker.setMap.mock.callCount(), 0);
      });
    });

    describe('LOCATION_SEARCH/SET_MARKER', () => {
      it('calls flyToMarker (animateCoordinates) when flyToExistingMarker is true', () => {
        const props = buildProps({
          action: {
            type: 'LOCATION_SEARCH/SET_MARKER',
            flyToExistingMarker: true,
            coordinates: mockCoordinatesObject,
          },
        });
        renderComponent(props);
        assert.ok(animateCoordinates.mock.callCount() > 0);
      });

      it('calls animateCoordinates with correct arguments when flyToExistingMarker is true', () => {
        const props = buildProps({
          action: {
            type: 'LOCATION_SEARCH/SET_MARKER',
            flyToExistingMarker: true,
            coordinates: mockCoordinatesObject,
          },
        });
        renderComponent(props);
        assertCalledWith(animateCoordinates, mockSelectedMap, { id: 'geographic' }, [-77, 38.9], 8, false);
      });

      it('calls addMarkerAndUpdateStore when flyToExistingMarker is false', () => {
        const mockResults = { address: 'DC' };
        const props = buildProps({
          action: {
            type: 'LOCATION_SEARCH/SET_MARKER',
            flyToExistingMarker: false,
            reverseGeocodeResults: mockResults,
            isCoordinatesSearchActive: true,
            coordinates: mockCoordinatesObject,
          },
        });
        renderComponent(props);
        assertCalledWith(getCoordinatesMarker, { id: 'geographic' }, mockCoordinatesObject, mockResults, match.any(Function), match.any(Function), false, true);
      });

      it('calls addOverlay and renderSync when flyToExistingMarker is false', () => {
        const mockResults = { address: 'DC' };
        const props = buildProps({
          action: {
            type: 'LOCATION_SEARCH/SET_MARKER',
            flyToExistingMarker: false,
            reverseGeocodeResults: mockResults,
            isCoordinatesSearchActive: true,
            coordinates: mockCoordinatesObject,
          },
        });
        renderComponent(props);
        assertCalledWith(mockSelectedMap.addOverlay, mockMarker);
        assert.ok(mockSelectedMap.renderSync.mock.callCount() > 0);
      });

      it('calls flyToMarker when isCoordinatesSearchActive is true', () => {
        const mockResults = { address: 'DC' };
        const props = buildProps({
          action: {
            type: 'LOCATION_SEARCH/SET_MARKER',
            flyToExistingMarker: false,
            reverseGeocodeResults: mockResults,
            isCoordinatesSearchActive: true,
            coordinates: mockCoordinatesObject,
          },
        });
        renderComponent(props);
        assert.ok(animateCoordinates.mock.callCount() > 0);
      });

      it('does NOT call flyToMarker when isCoordinatesSearchActive is false', () => {
        const mockResults = { address: 'DC' };
        const props = buildProps({
          action: {
            type: 'LOCATION_SEARCH/SET_MARKER',
            flyToExistingMarker: false,
            reverseGeocodeResults: mockResults,
            isCoordinatesSearchActive: false,
            coordinates: mockCoordinatesObject,
          },
        });
        renderComponent(props);
        assert.equal(animateCoordinates.mock.callCount(), 0);
      });

      it('dispatches SET_GEOCODE_RESULTS when flyToExistingMarker is false', () => {
        const mockResults = { address: 'DC' };
        const store = buildStore();
        const props = buildProps({
          action: {
            type: 'LOCATION_SEARCH/SET_MARKER',
            flyToExistingMarker: false,
            reverseGeocodeResults: mockResults,
            isCoordinatesSearchActive: false,
            coordinates: mockCoordinatesObject,
          },
        });
        renderComponent(props, store);
        assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SET_GEOCODE_RESULTS' }));
      });

      it('returns undefined when reverseGeocodeResults is null', () => {
        const props = buildProps({
          action: {
            type: 'LOCATION_SEARCH/SET_MARKER',
            flyToExistingMarker: false,
            reverseGeocodeResults: null,
            isCoordinatesSearchActive: false,
            coordinates: mockCoordinatesObject,
          },
        });
        assert.doesNotThrow(() => renderComponent(props));
        assert.equal(mockSelectedMap.addOverlay.mock.callCount(), 0);
      });
    });

    describe('LOCATION_SEARCH/TOGGLE_DIALOG_VISIBLE', () => {
      it('calls addMarkerAndUpdateStore with showDialog=false and no geocodeResults', () => {
        const props = buildProps({
          action: { type: 'LOCATION_SEARCH/TOGGLE_DIALOG_VISIBLE' },
        });
        renderComponent(props);
        assert.equal(mockSelectedMap.addOverlay.mock.callCount(), 0);
      });

      it('does not throw for TOGGLE_DIALOG_VISIBLE action', () => {
        const props = buildProps({
          action: { type: 'LOCATION_SEARCH/TOGGLE_DIALOG_VISIBLE' },
        });
        assert.doesNotThrow(() => renderComponent(props));
      });
    });

    describe('unknown action type', () => {
      it('does nothing for an unknown action type', () => {
        const props = buildProps({ action: { type: 'UNKNOWN_ACTION' } });
        renderComponent(props);
        assert.equal(mockSelectedMap.addOverlay.mock.callCount(), 0);
        assert.equal(animateCoordinates.mock.callCount(), 0);
      });
    });
  });

  // ── removeCoordinatesMarker ────────────────────────────────────────────────

  describe('removeCoordinatesMarker', () => {
    it('calls setMap(null) on each marker matching coordinatesObject.id', () => {
      const matchingMarker = { id: 'coord-1', setMap: mock.fn() };
      const nonMatchingMarker = { id: 'coord-2', setMap: mock.fn() };
      const store = buildStore({
        map: { ui: { selected: mockSelectedMap, markers: [matchingMarker, nonMatchingMarker] } },
      });
      const props = buildProps({
        action: {
          type: 'LOCATION_SEARCH/REMOVE_MARKER',
          coordinates: { id: 'coord-1' },
        },
      });
      renderComponent(props, store);
      assertCalledWith(matchingMarker.setMap, null);
      assert.equal(nonMatchingMarker.setMap.mock.callCount(), 0);
    });

    it('calls selectedMap.removeOverlay only for the matching marker', () => {
      const matchingMarker = { id: 'coord-1', setMap: mock.fn() };
      const nonMatchingMarker = { id: 'coord-2', setMap: mock.fn() };
      const store = buildStore({
        map: { ui: { selected: mockSelectedMap, markers: [matchingMarker, nonMatchingMarker] } },
      });
      const props = buildProps({
        action: {
          type: 'LOCATION_SEARCH/REMOVE_MARKER',
          coordinates: { id: 'coord-1' },
        },
      });
      renderComponent(props, store);
      assertCalledWith(mockSelectedMap.removeOverlay, matchingMarker);
      assertNotCalledWith(mockSelectedMap.removeOverlay, nonMatchingMarker);
    });
  });

  // ── flyToMarker ────────────────────────────────────────────────────────────

  describe('flyToMarker', () => {
    it('calls animateCoordinates with isKioskModeActive flag from the store', () => {
      const store = buildStore({ ui: { isKioskModeActive: true } });
      const props = buildProps({
        action: {
          type: 'LOCATION_SEARCH/SET_MARKER',
          flyToExistingMarker: true,
          coordinates: mockCoordinatesObject,
        },
      });
      renderComponent(props, store);
      assertCalledWith(
        animateCoordinates,
        match.anything(),
        match.anything(),
        match.anything(),
        match.anything(),
        true,
      );
    });
  });

  // ── mapStateToProps ────────────────────────────────────────────────────────

  describe('mapStateToProps', () => {
    it('reads coordinates from locationSearch state', async () => {
      const coord = { id: 'c1', longitude: -77, latitude: 38 };
      const store = buildStore({ locationSearch: { coordinates: [coord] } });
      renderComponent(buildProps(), store);
      await act(async () => {});
      assert.ok(reverseGeocode.mock.callCount() > 0);
    });

    it('reads isKioskModeActive from ui state', () => {
      const store = buildStore({ ui: { isKioskModeActive: true } });
      const props = buildProps({
        action: {
          type: 'LOCATION_SEARCH/SET_MARKER',
          flyToExistingMarker: true,
          coordinates: mockCoordinatesObject,
        },
      });
      renderComponent(props, store);
      assertCalledWith(
        animateCoordinates,
        match.anything(),
        match.anything(),
        match.anything(),
        match.anything(),
        true,
      );
    });

    it('reads selectedMap from map.ui.selected', () => {
      const store = buildStore();
      const props = buildProps({
        action: {
          type: 'LOCATION_SEARCH/SET_MARKER',
          flyToExistingMarker: true,
          coordinates: mockCoordinatesObject,
        },
      });
      renderComponent(props, store);
      assert.ok(mockView.getZoom.mock.callCount() > 0);
    });

    it('reads selectedMapMarkers from map.ui.markers', () => {
      const markerToRemove = { id: 'coord-1', setMap: mock.fn() };
      const store = buildStore({
        map: { ui: { selected: mockSelectedMap, markers: [markerToRemove] } },
      });
      const props = buildProps({
        action: {
          type: 'LOCATION_SEARCH/REMOVE_MARKER',
          coordinates: mockCoordinatesObject,
        },
      });
      renderComponent(props, store);
      assertCalledWith(markerToRemove.setMap, null);
    });
  });

  // ── mapDispatchToProps ─────────────────────────────────────────────────────

  describe('mapDispatchToProps', () => {
    it('dispatches SET_GEOCODE_RESULTS when setGeocodeResults is called', () => {
      const mockResults = { address: 'DC' };
      const store = buildStore();
      const props = buildProps({
        action: {
          type: 'LOCATION_SEARCH/SET_MARKER',
          flyToExistingMarker: false,
          reverseGeocodeResults: mockResults,
          isCoordinatesSearchActive: false,
          coordinates: mockCoordinatesObject,
        },
      });
      renderComponent(props, store);
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SET_GEOCODE_RESULTS' }));
    });

    it('dispatches REMOVE_MARKER when the remove callback from getCoordinatesMarker is invoked', () => {
      const mockResults = { address: 'DC' };
      const store = buildStore();
      const props = buildProps({
        action: {
          type: 'LOCATION_SEARCH/SET_MARKER',
          flyToExistingMarker: false,
          reverseGeocodeResults: mockResults,
          isCoordinatesSearchActive: false,
          coordinates: mockCoordinatesObject,
        },
      });
      renderComponent(props, store);
      const removeFn = getCoordinatesMarker.mock.calls[0].arguments[3];
      removeFn();
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'REMOVE_MARKER' }));
    });
  });
});
