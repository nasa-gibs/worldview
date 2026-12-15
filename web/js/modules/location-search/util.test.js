import { describe, test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, mockImplementationOnce, returns } from '#test/mock';

mock.module('../../util/local-storage', {
  cache: true,
  exports: {
    keys: { LOCATION_SEARCH_COLLAPSED: 'locationSearchCollapsed' },
    getItem: mock.fn(),
    setItem: mock.fn(),
  },
});
mock.module('../../map/util', {
  cache: true,
  exports: {
    fly: mock.fn(),
  },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    transform: mock.fn((coords) => coords),
  },
});
mock.module('ol/extent', {
  cache: true,
  exports: {
    containsCoordinate: mock.fn(),
  },
});
mock.module('ol/Overlay', { cache: true, exports: { default: mock.fn((opts) => ({ ...opts })) } });
mock.module('react-dom/client', {
  cache: true,
  exports: {
    createRoot: mock.fn(() => ({
      render: mock.fn(),
      unmount: mock.fn(),
    })),
  },
});
mock.module('../../components/location-search/location-marker', {
  cache: true,
  exports: { default: 'LocationMarker' },
});
mock.module('../map/constants', {
  cache: true,
  exports: {
    CRS: { GEOGRAPHIC: 'EPSG:4326' },
    FULL_MAP_EXTENT: [-180, -90, 180, 90],
  },
});

const {
  animateCoordinates,
  areCoordinatesWithinExtent,
  getCoordinatesMarker,
  getLocalStorageCollapseState,
  isLocationSearchFeatureEnabled,
  mapLocationToLocationSearchState,
  serializeCoordinatesWrapper,
  setLocalStorageCollapseState,
} = require('./util');
const safeLocalStorage = require('../../util/local-storage');
const { fly } = require('../../map/util');
const { transform } = require('ol/proj');
const { containsCoordinate } = require('ol/extent');
const { CRS, FULL_MAP_EXTENT } = require('../map/constants');

afterEach(() => {
  clearAllMocks();
  transform.mock.mockImplementation((coords) => coords);
});

describe('getLocalStorageCollapseState', () => {
  test('returns true when localStorage value is collapsed [util-get-local-storage-collapse-state-true]', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => 'collapsed');
    assert.equal(getLocalStorageCollapseState(), true);
  });

  test('returns false when localStorage value is expanded [util-get-local-storage-collapse-state-false]', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => 'expanded');
    assert.equal(getLocalStorageCollapseState(), false);
  });

  test('returns false when localStorage value is null [util-get-local-storage-collapse-state-null]', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    assert.equal(getLocalStorageCollapseState(), false);
  });
});

describe('setLocalStorageCollapseState', () => {
  test('calls safeLocalStorage.setItem with collapsed [util-set-local-storage-collapse-state-collapsed]', () => {
    setLocalStorageCollapseState('collapsed');
    assertCalledWith(safeLocalStorage.setItem, 'locationSearchCollapsed', 'collapsed');
  });

  test('calls safeLocalStorage.setItem with expanded [util-set-local-storage-collapse-state-expanded]', () => {
    setLocalStorageCollapseState('expanded');
    assertCalledWith(safeLocalStorage.setItem, 'locationSearchCollapsed', 'expanded');
  });
});

describe('isLocationSearchFeatureEnabled', () => {
  test('returns true when locationSearch feature and url are present [util-is-location-search-enabled-true]', () => {
    const config = { features: { locationSearch: { url: 'https://example.com/' } } };
    assert.equal(isLocationSearchFeatureEnabled(config), true);
  });

  test('returns false when locationSearch feature is missing [util-is-location-search-enabled-no-feature]', () => {
    const config = { features: {} };
    assert.equal(isLocationSearchFeatureEnabled(config), false);
  });

  test('returns false when locationSearch url is missing [util-is-location-search-enabled-no-url]', () => {
    const config = { features: { locationSearch: {} } };
    assert.equal(isLocationSearchFeatureEnabled(config), false);
  });

  test('returns false when locationSearch url is empty string [util-is-location-search-enabled-empty-url]', () => {
    const config = { features: { locationSearch: { url: '' } } };
    assert.equal(isLocationSearchFeatureEnabled(config), false);
  });
});

describe('animateCoordinates', () => {
  const map = {};
  const zoom = 5;

  test('calls fly with untransformed coordinates when proj is geographic [util-animate-coordinates-geographic]', () => {
    const proj = { selected: { crs: CRS.GEOGRAPHIC } };
    animateCoordinates(map, proj, [-74, 40], zoom, false);
    assertCalledWith(fly, map, proj, [-74, 40], false, zoom);
  });

  test('calls transform and fly when proj is not geographic [util-animate-coordinates-non-geographic]', () => {
    const proj = { selected: { crs: 'EPSG:3413' } };
    transform.mock.mockImplementation(returns([-300000, 500000]));
    animateCoordinates(map, proj, [-74, 40], zoom, false);
    assertCalledWith(transform, [-74, 40], CRS.GEOGRAPHIC, 'EPSG:3413');
    assertCalledWith(fly, map, proj, [-300000, 500000], false, zoom);
  });

  test('passes isKioskModeActive true to fly [util-animate-coordinates-kiosk-mode]', () => {
    const proj = { selected: { crs: CRS.GEOGRAPHIC } };
    animateCoordinates(map, proj, [10, 20], zoom, true);
    assertCalledWith(fly, map, proj, [10, 20], true, zoom);
  });
});

describe('areCoordinatesWithinExtent', () => {
  test('uses FULL_MAP_EXTENT and raw coordinates for geographic CRS [util-are-coordinates-within-extent-geographic]', () => {
    const proj = { selected: { crs: CRS.GEOGRAPHIC, maxExtent: [-180, -90, 180, 90] } };
    containsCoordinate.mock.mockImplementation(() => true);
    const result = areCoordinatesWithinExtent(proj, [-74, 40]);
    assertCalledWith(containsCoordinate, FULL_MAP_EXTENT, [-74, 40]);
    assert.equal(result, true);
  });

  test('uses maxExtent and transforms coordinates for non-geographic CRS [util-are-coordinates-within-extent-non-geographic]', () => {
    const maxExtent = [-4000000, -4000000, 4000000, 4000000];
    const proj = { selected: { crs: 'EPSG:3413', maxExtent } };
    transform.mock.mockImplementation(returns([-300000, 500000]));
    containsCoordinate.mock.mockImplementation(() => false);
    const result = areCoordinatesWithinExtent(proj, [-74, 40]);
    assertCalledWith(transform, [-74, 40], CRS.GEOGRAPHIC, 'EPSG:3413');
    assertCalledWith(containsCoordinate, maxExtent, [-300000, 500000]);
    assert.equal(result, false);
  });

  test('returns false when coordinate is outside extent [util-are-coordinates-within-extent-false]', () => {
    const proj = { selected: { crs: CRS.GEOGRAPHIC, maxExtent: [-180, -90, 180, 90] } };
    containsCoordinate.mock.mockImplementation(() => false);
    assert.equal(areCoordinatesWithinExtent(proj, [200, 100]), false);
  });
});

describe('serializeCoordinatesWrapper', () => {
  const geographicProj = {
    selected: { crs: CRS.GEOGRAPHIC, maxExtent: [-180, -90, 180, 90] },
  };

  const stateWithMap = (selected = true) => ({
    map: { ui: { selected } },
    proj: geographicProj,
  });

  test('returns joined coordinate string for valid single coordinate in array [util-serialize-coordinates-wrapper-single]', () => {
    containsCoordinate.mock.mockImplementation(() => true);
    const result = serializeCoordinatesWrapper(
      [{ longitude: -74, latitude: 40 }],
      stateWithMap(),
    );
    assert.equal(result, '-74,40');
  });

  test('returns undefined when map.ui.selected is falsy [util-serialize-coordinates-wrapper-no-map]', () => {
    const result = serializeCoordinatesWrapper(
      [{ longitude: -74, latitude: 40 }],
      stateWithMap(false),
    );
    assert.equal(result, undefined);
  });

  test('returns undefined when coordinate is outside extent [util-serialize-coordinates-wrapper-outside-extent]', () => {
    containsCoordinate.mock.mockImplementation(() => false);
    const result = serializeCoordinatesWrapper(
      [{ longitude: -74, latitude: 40 }],
      stateWithMap(),
    );
    assert.equal(result, undefined);
  });

  test('returns joined string for valid array of coordinates [util-serialize-coordinates-wrapper-array]', () => {
    containsCoordinate.mock.mockImplementation(() => true);
    const result = serializeCoordinatesWrapper(
      [{ longitude: -74, latitude: 40 }, { longitude: -118, latitude: 34 }],
      stateWithMap(),
    );
    assert.equal(result, '-74,40+-118,34');
  });

  test('filters out invalid coordinates from array [util-serialize-coordinates-wrapper-array-filter]', () => {
    mockImplementationOnce(containsCoordinate, () => true);
    mockImplementationOnce(containsCoordinate, () => false);
    const result = serializeCoordinatesWrapper(
      [{ longitude: -74, latitude: 40 }, { longitude: 200, latitude: 100 }],
      stateWithMap(),
    );
    assert.equal(result, '-74,40');
  });

  test('returns undefined for empty array of coordinates [util-serialize-coordinates-wrapper-empty-array]', () => {
    const result = serializeCoordinatesWrapper([], stateWithMap());
    assert.equal(result, undefined);
  });
});

describe('mapLocationToLocationSearchState', () => {
  const baseState = {
    screenSize: { isMobileDevice: false },
  };
  const baseStoreFromLocation = {
    locationSearch: { coordinates: [], isExpanded: true },
  };

  beforeEach(() => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
  });

  test('parses single coordinate from s parameter [util-map-location-to-state-single]', () => {
    const result = mapLocationToLocationSearchState(
      { s: '-74,40' },
      baseStoreFromLocation,
      baseState,
    );
    assert.equal(result.locationSearch.coordinates.length, 1);
    assert.equal(result.locationSearch.coordinates[0].longitude, -74);
    assert.equal(result.locationSearch.coordinates[0].latitude, 40);
  });

  test('parses multiple coordinates from s parameter separated by + [util-map-location-to-state-multiple]', () => {
    const result = mapLocationToLocationSearchState(
      { s: '-74,40+-118,34,1' },
      baseStoreFromLocation,
      baseState,
    );
    assert.equal(result.locationSearch.coordinates.length, 2);
    assert.equal(result.locationSearch.coordinates[0].longitude, -74);
    assert.equal(result.locationSearch.coordinates[0].isHidden, false);
    assert.equal(result.locationSearch.coordinates[1].longitude, -118);
    assert.equal(result.locationSearch.coordinates[1].isHidden, true);
  });

  test('returns empty coordinates array when s parameter is absent [util-map-location-to-state-no-s]', () => {
    const result = mapLocationToLocationSearchState(
      {},
      baseStoreFromLocation,
      baseState,
    );
    assert.deepEqual(result.locationSearch.coordinates, []);
  });

  test('sets isExpanded to true when not mobile and not collapsed in localStorage [util-map-location-to-state-expanded]', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const result = mapLocationToLocationSearchState(
      { s: '-74,40' },
      baseStoreFromLocation,
      { screenSize: { isMobileDevice: false } },
    );
    assert.equal(result.locationSearch.isExpanded, true);
  });

  test('sets isExpanded to false when isMobileDevice is true [util-map-location-to-state-mobile]', () => {
    const result = mapLocationToLocationSearchState(
      { s: '-74,40' },
      baseStoreFromLocation,
      { screenSize: { isMobileDevice: true } },
    );
    assert.equal(result.locationSearch.isExpanded, false);
  });

  test('sets isExpanded to false when localStorage is collapsed [util-map-location-to-state-collapsed]', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => 'collapsed');
    const result = mapLocationToLocationSearchState(
      { s: '-74,40' },
      baseStoreFromLocation,
      { screenSize: { isMobileDevice: false } },
    );
    assert.equal(result.locationSearch.isExpanded, false);
  });

  test('each parsed coordinate has an id property [util-map-location-to-state-coordinate-id]', () => {
    const result = mapLocationToLocationSearchState(
      { s: '-74,40' },
      baseStoreFromLocation,
      baseState,
    );
    assert.ok('id' in result.locationSearch.coordinates[0]);
  });
});

describe('getCoordinatesMarker', () => {
  const coordinatesObject = { id: 1234, longitude: -74, latitude: 40 };
  const results = { address: { LongLabel: 'New York, NY' } };
  const removeMarker = mock.fn();

  test('returns a marker object for geographic projection [util-get-coordinates-marker-geographic]', () => {
    const proj = { selected: { crs: CRS.GEOGRAPHIC } };
    const marker = getCoordinatesMarker(
      proj, coordinatesObject, results, removeMarker, false, false,
    );
    assert.notEqual(marker, undefined);
  });

  test('calls transform for non-geographic projection [util-get-coordinates-marker-non-geographic]', () => {
    const proj = { selected: { crs: 'EPSG:3413' } };
    transform.mock.mockImplementation(returns([-300000, 500000]));
    getCoordinatesMarker(proj, coordinatesObject, results, removeMarker, false, false);
    assertCalledWith(transform, [-74, 40], CRS.GEOGRAPHIC, 'EPSG:3413');
  });

  test('returns marker with correct id [util-get-coordinates-marker-id]', () => {
    const proj = { selected: { crs: CRS.GEOGRAPHIC } };
    const marker = getCoordinatesMarker(
      proj, coordinatesObject, results, removeMarker, false, false,
    );
    assert.equal(marker.id, coordinatesObject.id);
  });

  test('passes isMobile and dialogVisible to pin props [util-get-coordinates-marker-props]', () => {
    const { createRoot } = require('react-dom/client');
    const proj = { selected: { crs: CRS.GEOGRAPHIC } };
    getCoordinatesMarker(proj, coordinatesObject, results, removeMarker, true, true);
    assert.ok(createRoot.mock.callCount() > 0);
  });
});
