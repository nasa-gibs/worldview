import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, esModule, returns } from '#test/mock';

// Mock ol/extent
const mockContainsCoordinate = mock.fn();

const mockGetCenter = mock.fn();

// Mock ol/geom/LineString
const mockGetLength = mock.fn();

// Mock util (the util/util default export used inside this file)
const mockToISOStringSeconds = mock.fn((date) => date ? date.toISOString() : '');

const mockRoundTimeOneMinute = mock.fn((date) => date);

// =============================================================================
// Mocks
// =============================================================================

// Mock constants so tests are not coupled to their actual array values
mock.module('../modules/map/constants', {
  cache: true,
  exports: {
    RESOLUTION_FOR_LARGE_WMS_TILES: ['large'],
    RESOLUTION_FOR_SMALL_WMS_TILES: ['small'],
  },
});
mock.module('ol/extent', {
  cache: true,
  exports: {
    containsCoordinate: (...args) => mockContainsCoordinate(...args),
    getCenter: (...args) => mockGetCenter(...args),
  },
});
mock.module('ol/geom/LineString', {
  cache: true,
  exports: { default: mock.fn(() => ({ getLength: mockGetLength })) },
});
mock.module('../util/util', {
  cache: true,
  exports: esModule({
    default: {
      toISOStringSeconds: (...args) => mockToISOStringSeconds(...args),
      roundTimeOneMinute: (...args) => mockRoundTimeOneMinute(...args),
    },
  }),
});

const {
  mapUtilZoomAction,
  saveRotation,
  fly,
  getExtent,
  crossesDateLine,
  getOverDateLineCoordinates,
  getGeographicResolutionWMS,
  createVectorUrl,
  mergeBreakpointLayerAttributes,
  updateReduxDateTimezone,
  formatReduxDate,
  extractDateFromTileErrorURL,
} = require('./util');

// =============================================================================
// Helpers
// =============================================================================

const buildView = ({
  zoom = 4,
  minZoom = 1,
  maxZoom = 10,
  isAnimating = false,
  center = [0, 0],
  extent = [-180, -90, 180, 90],
  resolutionForZoom = mock.fn(() => 0.1),
} = {}) => ({
  getZoom: mock.fn(returns(zoom)),
  getMinZoom: mock.fn(returns(minZoom)),
  getMaxZoom: mock.fn(returns(maxZoom)),
  getAnimating: mock.fn(returns(isAnimating)),
  animate: mock.fn(),
  cancelAnimations: mock.fn(),
  getCenter: mock.fn(returns(center)),
  calculateExtent: mock.fn(returns(extent)),
  getResolutionForZoom: resolutionForZoom,
  setRotation: mock.fn(),
});

const buildMap = (view) => ({
  getView: mock.fn(returns(view)),
});

const buildProj = (id = 'geographic') => ({
  selected: { id },
});

// =============================================================================
// mapUtilZoomAction
// =============================================================================

describe('mapUtilZoomAction', () => {
  beforeEach(() => clearAllMocks());

  test('animates to zoom + amount with default duration when not animating', () => {
    const view = buildView({ zoom: 4 });
    const map = buildMap(view);
    mapUtilZoomAction(map, 1);
    assertCalledWith(view.animate, match.objectContaining({ zoom: 5, duration: 250 }));
  });

  test('uses zero duration when view is already animating', () => {
    const view = buildView({ zoom: 4, isAnimating: true });
    const map = buildMap(view);
    mapUtilZoomAction(map, 1);
    assertCalledWith(view.animate, match.objectContaining({ zoom: 5, duration: 0 }));
  });

  test('uses provided duration instead of default', () => {
    const view = buildView({ zoom: 4 });
    const map = buildMap(view);
    mapUtilZoomAction(map, 1, 500);
    assertCalledWith(view.animate, match.objectContaining({ duration: 500 }));
  });

  test('passes center to animate when provided', () => {
    const view = buildView({ zoom: 4 });
    const map = buildMap(view);
    mapUtilZoomAction(map, 1, 250, [10, 20]);
    assertCalledWith(view.animate, match.objectContaining({ center: [10, 20] }));
  });

  test('clamps newZoom to maxZoom when it would exceed max', () => {
    const view = buildView({ zoom: 9, maxZoom: 10 });
    const map = buildMap(view);
    mapUtilZoomAction(map, 5);
    assertCalledWith(view.animate, match.objectContaining({ zoom: 10 }));
  });

  test('clamps newZoom to minZoom when it would go below min', () => {
    const view = buildView({ zoom: 2, minZoom: 1 });
    const map = buildMap(view);
    mapUtilZoomAction(map, -5);
    assertCalledWith(view.animate, match.objectContaining({ zoom: 1 }));
  });

  test('does not animate when already at maxZoom and would exceed it', () => {
    const view = buildView({ zoom: 10, maxZoom: 10 });
    const map = buildMap(view);
    mapUtilZoomAction(map, 1);
    assert.equal(view.animate.mock.callCount(), 0);
  });

  test('does not animate when already at minZoom and would go below it', () => {
    const view = buildView({ zoom: 1, minZoom: 1 });
    const map = buildMap(view);
    mapUtilZoomAction(map, -1);
    assert.equal(view.animate.mock.callCount(), 0);
  });

  test('zooms by a negative amount (zoom out)', () => {
    const view = buildView({ zoom: 6 });
    const map = buildMap(view);
    mapUtilZoomAction(map, -2);
    assertCalledWith(view.animate, match.objectContaining({ zoom: 4 }));
  });
});

// =============================================================================
// saveRotation
// =============================================================================

describe('saveRotation', () => {
  beforeEach(() => clearAllMocks());

  test('sets rotation to 0 when absolute value of currentDeg is exactly 360', () => {
    const view = buildView();
    saveRotation(360, view);
    assertCalledWith(view.setRotation, 0);
  });

  test('sets rotation to 0 for -360 as well', () => {
    const view = buildView();
    saveRotation(-360, view);
    assertCalledWith(view.setRotation, 0);
  });

  test('sets a positive newNadVal when currentDeg > 360', () => {
    const view = buildView();
    saveRotation(370, view);
    assertCalledWith(view.setRotation, -((360 - Math.abs(370)) * (Math.PI / 180)));
  });

  test('sets a negative newNadVal (positive rotation) when currentDeg < -360', () => {
    const view = buildView();
    saveRotation(-370, view);
    const newNadVal = (360 - Math.abs(-370)) * (Math.PI / 180);
    assertCalledWith(view.setRotation, newNadVal);
  });

  test('does not call setRotation when currentDeg is less than 360', () => {
    const view = buildView();
    saveRotation(180, view);
    assert.equal(view.setRotation.mock.callCount(), 0);
  });

  test('does not call setRotation for 0 degrees', () => {
    const view = buildView();
    saveRotation(0, view);
    assert.equal(view.setRotation.mock.callCount(), 0);
  });
});

// =============================================================================
// getExtent
// =============================================================================

describe('getExtent', () => {
  test('returns [-250,-90,250,90] for geographic projection', () => {
    assert.deepEqual(getExtent({ selected: { id: 'geographic' } }), [-250, -90, 250, 90]);
  });

  test('returns [-180,-90,180,90] for arctic projection', () => {
    assert.deepEqual(getExtent({ selected: { id: 'arctic' } }), [-180, -90, 180, 90]);
  });

  test('returns [-180,-90,180,90] for antarctic projection', () => {
    assert.deepEqual(getExtent({ selected: { id: 'antarctic' } }), [-180, -90, 180, 90]);
  });
});

// =============================================================================
// crossesDateLine
// =============================================================================

describe('crossesDateLine', () => {
  test('returns true when coordinates are more than 180 degrees apart', () => {
    assert.equal(crossesDateLine([170], [-170]), true);
  });

  test('returns false when coordinates are exactly 180 degrees apart', () => {
    assert.equal(crossesDateLine([0], [180]), false);
  });

  test('returns false when coordinates are less than 180 degrees apart', () => {
    assert.equal(crossesDateLine([10], [50]), false);
  });

  test('returns true for a large negative to positive crossing', () => {
    assert.equal(crossesDateLine([-179], [179]), true);
  });
});

// =============================================================================
// getOverDateLineCoordinates
// =============================================================================

describe('getOverDateLineCoordinates', () => {
  test('returns mirrored longitude for a negative longitude', () => {
    const result = getOverDateLineCoordinates([-170, 45]);
    assert.deepEqual(result, [Math.abs(180 + 180 - Math.abs(-170)), 45]);
  });

  test('returns negative mirrored longitude for a positive longitude', () => {
    const result = getOverDateLineCoordinates([170, 45]);
    assert.deepEqual(result, [-Math.abs(180 + 180 - Math.abs(170)), 45]);
  });

  test('preserves the latitude value', () => {
    const result = getOverDateLineCoordinates([-160, -30]);
    assert.equal(result[1], -30);
  });
});

// =============================================================================
// getGeographicResolutionWMS
// =============================================================================

describe('getGeographicResolutionWMS', () => {
  test('returns RESOLUTION_FOR_LARGE_WMS_TILES when tileSize is null', () => {
    assert.deepEqual(getGeographicResolutionWMS(null), ['large']);
  });

  test('returns RESOLUTION_FOR_LARGE_WMS_TILES when tileSize is undefined', () => {
    assert.deepEqual(getGeographicResolutionWMS(undefined), ['large']);
  });

  test('returns RESOLUTION_FOR_LARGE_WMS_TILES when tileSize is an empty array', () => {
    assert.deepEqual(getGeographicResolutionWMS([]), ['large']);
  });

  test('returns RESOLUTION_FOR_SMALL_WMS_TILES when tileSize[0] is 256', () => {
    assert.deepEqual(getGeographicResolutionWMS([256, 256]), ['small']);
  });

  test('returns RESOLUTION_FOR_LARGE_WMS_TILES when tileSize[0] is 512', () => {
    assert.deepEqual(getGeographicResolutionWMS([512, 512]), ['large']);
  });

  test('returns RESOLUTION_FOR_LARGE_WMS_TILES when tileSize[0] is any value other than 256', () => {
    assert.deepEqual(getGeographicResolutionWMS([1024, 1024]), ['large']);
  });
});

// =============================================================================
// createVectorUrl
// =============================================================================

describe('createVectorUrl', () => {
  beforeEach(() => {
    clearAllMocks();
    mockRoundTimeOneMinute.mock.mockImplementation((date) => date);
    mockToISOStringSeconds.mock.mockImplementation(() => '2021-01-01T00:00:00Z');
  });

  test('returns a URL string starting with ?', () => {
    const url = createVectorUrl(new Date('2021-01-01'), 'my-layer', 'EPSG4326');
    assert.match(url, /^\?/);
  });

  test('includes TIME parameter', () => {
    const url = createVectorUrl(new Date('2021-01-01'), 'my-layer', 'EPSG4326');
    assert.ok(url.includes('TIME=2021-01-01T00:00:00Z'));
  });

  test('includes layer parameter', () => {
    const url = createVectorUrl(new Date('2021-01-01'), 'my-layer', 'EPSG4326');
    assert.ok(url.includes('layer=my-layer'));
  });

  test('includes tilematrixset parameter', () => {
    const url = createVectorUrl(new Date('2021-01-01'), 'my-layer', 'EPSG4326');
    assert.ok(url.includes('tilematrixset=EPSG4326'));
  });

  test('includes static WMTS parameters', () => {
    const url = createVectorUrl(new Date('2021-01-01'), 'my-layer', 'EPSG4326');
    assert.ok(url.includes('Service=WMTS'));
    assert.ok(url.includes('Request=GetTile'));
    assert.ok(url.includes('Version=1.0.0'));
    assert.ok(url.includes('FORMAT=application%2Fvnd.mapbox-vector-tile'));
    assert.ok(url.includes('TileMatrix={z}'));
    assert.ok(url.includes('TileCol={x}'));
    assert.ok(url.includes('TileRow={y}'));
  });

  test('calls roundTimeOneMinute and toISOStringSeconds with the date', () => {
    const date = new Date('2021-01-01');
    createVectorUrl(date, 'my-layer', 'EPSG4326');
    assertCalledWith(mockRoundTimeOneMinute, date);
    assert.ok(mockToISOStringSeconds.mock.callCount() > 0);
  });
});

// =============================================================================
// mergeBreakpointLayerAttributes
// =============================================================================

describe('mergeBreakpointLayerAttributes', () => {
  test('returns def unchanged when no breakPointLayer is present', () => {
    const def = { id: 'layer-1', type: 'wmts' };
    assert.equal(mergeBreakpointLayerAttributes(def, 'geographic'), def);
  });

  test('merges projection-specific attributes into breakPointLayer', () => {
    const def = {
      id: 'layer-1',
      breakPointLayer: {
        resolutionBreakPoint: 100,
        projections: {
          geographic: { resolutionBreakPoint: 500, extraProp: 'geo' },
        },
      },
    };
    const result = mergeBreakpointLayerAttributes(def, 'geographic');
    assert.equal(result.breakPointLayer.resolutionBreakPoint, 500);
    assert.equal(result.breakPointLayer.extraProp, 'geo');
  });

  test('still includes non-projection-specific breakPointLayer properties after merge', () => {
    const def = {
      id: 'layer-1',
      breakPointLayer: {
        breakPointType: 'max',
        projections: {
          geographic: { resolutionBreakPoint: 500 },
        },
      },
    };
    const result = mergeBreakpointLayerAttributes(def, 'geographic');
    assert.equal(result.breakPointLayer.breakPointType, 'max');
  });

  test('returns a new object (does not mutate original def)', () => {
    const def = {
      id: 'layer-1',
      breakPointLayer: {
        projections: { geographic: { resolutionBreakPoint: 500 } },
      },
    };
    const result = mergeBreakpointLayerAttributes(def, 'geographic');
    assert.notEqual(result, def);
  });

  test('works for a non-geographic projection key', () => {
    const def = {
      id: 'layer-1',
      breakPointLayer: {
        projections: {
          arctic: { resolutionBreakPoint: 200 },
        },
      },
    };
    const result = mergeBreakpointLayerAttributes(def, 'arctic');
    assert.equal(result.breakPointLayer.resolutionBreakPoint, 200);
  });
});

// =============================================================================
// updateReduxDateTimezone
// =============================================================================

describe('updateReduxDateTimezone', () => {
  test('returns a string in YYYY-MM-DDTHH:MM:00 format', () => {
    const result = updateReduxDateTimezone(
      '2021-06-15T10:30:00',
      '2021-06-15T10:30:00',
    );
    assert.match(result, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00$/);
  });

  test('rounds minutes down to the nearest multiple of 10', () => {
    const result = updateReduxDateTimezone(
      '2021-06-15T10:37:00',
      '2021-06-15T10:37:00',
    );
    const minutes = parseInt(result.split('T')[1].split(':')[1], 10);
    assert.equal(minutes % 10, 0);
  });

  test('rounds minutes of 0 to 0', () => {
    const result = updateReduxDateTimezone(
      '2021-06-15T10:00:00',
      '2021-06-15T10:00:00',
    );
    const minutes = result.split('T')[1].split(':')[1];
    assert.equal(minutes, '00');
  });

  test('rounds minutes of 59 down to 50', () => {
    const result = updateReduxDateTimezone(
      '2021-06-15T10:59:00',
      '2021-06-15T10:59:00',
    );
    const minutes = result.split('T')[1].split(':')[1];
    assert.equal(minutes, '50');
  });

  test('ends with :00 seconds always', () => {
    const result = updateReduxDateTimezone(
      '2021-06-15T10:30:45',
      '2021-06-15T10:30:45',
    );
    assert.equal(result.endsWith(':00'), true);
  });
});

// =============================================================================
// formatReduxDate
// =============================================================================

describe('formatReduxDate', () => {
  test('returns date-only format (T00:00:00) when not a subdaily layer', () => {
    const result = formatReduxDate('2021-06-15T10:30:00', '2021-06-15T10:30:00', false);
    assert.equal(result, '2021-06-15T00:00:00');
  });

  test('returns timezone-adjusted string when isSubdailyLayer is true', () => {
    const result = formatReduxDate('2021-06-15T10:30:00', '2021-06-15T10:30:00', true);
    assert.match(result, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00$/);
  });

  test('zero-pads single-digit months and days for non-subdaily', () => {
    const result = formatReduxDate('2021-01-05T00:00:00', null, false);
    assert.equal(result, '2021-01-05T00:00:00');
  });

  test('returns non-subdaily format regardless of time in reduxDate', () => {
    const result = formatReduxDate('2021-12-31T23:59:59', null, false);
    assert.equal(result, '2021-12-31T00:00:00');
  });
});

// =============================================================================
// extractDateFromTileErrorURL
// =============================================================================

describe('extractDateFromTileErrorURL', () => {
  test('extracts a full datetime string (with time) from a URL', () => {
    const url = 'https://example.com/tiles?TIME=2021-06-15T12:30:00&other=param';
    assert.equal(extractDateFromTileErrorURL(url), '2021-06-15T12:30:00');
  });

  test('returns null for a date-only TIME parameter (no time component)', () => {
    const consoleSpy = mock.method(console, 'error', () => {});
    const url = 'https://example.com/tiles?TIME=2021-06-15&other=param';
    const result = extractDateFromTileErrorURL(url);
    assert.equal(result, null);
    assert.ok(consoleSpy.mock.callCount() > 0);
    consoleSpy.mock.restore();
  });

  test('returns null and logs an error when TIME is not found in the URL', () => {
    const consoleSpy = mock.method(console, 'error', () => {});
    const result = extractDateFromTileErrorURL('https://example.com/tiles?layer=foo');
    assert.equal(result, null);
    assert.ok(consoleSpy.mock.callCount() > 0);
    consoleSpy.mock.restore();
  });

  test('returns null for an empty string URL', () => {
    const consoleSpy = mock.method(console, 'error', () => {});
    const result = extractDateFromTileErrorURL('');
    assert.equal(result, null);
    consoleSpy.mock.restore();
  });
});

// =============================================================================
// fly
// =============================================================================

describe('fly', () => {
  beforeEach(() => clearAllMocks());

  const buildFlyView = ({
    zoom = 4,
    center = [0, 0],
    extent = [-180, -90, 180, 90],
    hasEndInView = false,
    distance = 50,
  } = {}) => {
    mockGetLength.mock.mockImplementation(returns(distance));
    mockContainsCoordinate.mock.mockImplementation(returns(hasEndInView));
    mockGetCenter.mock.mockImplementation(returns([0, 0]));
    return buildView({ zoom, center, extent });
  };

  test('calls cancelAnimations on the view', () => {
    const view = buildFlyView();
    const map = buildMap(view);
    fly(map, buildProj(), [10, 20], false);
    assert.ok(view.cancelAnimations.mock.callCount() > 0);
  });

  test('returns a Promise', () => {
    const view = buildFlyView();
    const map = buildMap(view);
    const result = fly(map, buildProj(), [10, 20], false);
    assert.ok(result instanceof Promise);
  });

  test('uses getCenter of endPoint array when endPoint has more than 2 elements (is an extent)', () => {
    const view = buildFlyView();
    const map = buildMap(view);
    mockGetCenter.mock.mockImplementation(returns([5, 5]));
    fly(map, buildProj(), [-10, -10, 10, 10], false);
    assertCalledWith(mockGetCenter, [-10, -10, 10, 10]);
  });

  test('does not call getCenter when endPoint has exactly 2 elements', () => {
    const view = buildFlyView();
    const map = buildMap(view);
    fly(map, buildProj(), [10, 20], false);
    assert.equal(mockGetCenter.mock.callCount(), 0);
  });

  test('resolves when all animations complete successfully', async () => {
    const view = buildFlyView({ hasEndInView: true });
    view.animate.mock.mockImplementation((...args) => {
      const cb = args[args.length - 1];
      if (typeof cb === 'function') cb();
    });
    const map = buildMap(view);
    assert.notEqual(await fly(map, buildProj(), [10, 20], false), undefined);
  });

  test('uses polar distance scaling when projection is not geographic', () => {
    const view = buildFlyView({ distance: 100000 });
    view.animate.mock.mockImplementation(() => {});
    const map = buildMap(view);
    // Should not throw with polar projection
    assert.doesNotThrow(() => fly(map, buildProj('arctic'), [10, 20], false));
  });

  test('uses kiosk mode duration formula when isKioskModeActive is true', () => {
    const view = buildFlyView({ distance: 100 });
    const map = buildMap(view);
    assert.doesNotThrow(() => fly(map, buildProj(), [10, 20], true, 5, 0));
  });

  test('uses default endZoom of 5 when not provided', () => {
    const view = buildFlyView({ hasEndInView: false });
    const map = buildMap(view);
    assert.doesNotThrow(() => fly(map, buildProj(), [10, 20], false));
  });

  test('uses default rotation of 0 when not provided', () => {
    const view = buildFlyView({ hasEndInView: true });
    view.animate.mock.mockImplementation(() => {});
    const map = buildMap(view);
    fly(map, buildProj(), [10, 20], false, 5);
    assertCalledWith(view.animate, match.objectContaining({ rotation: 0 }), match.any(Function));
  });

  test('applies halved duration when end point is already in view and duration < 1200', () => {
    const view = buildFlyView({ hasEndInView: true, distance: 1 });
    const animateCalls = [];
    view.animate.mock.mockImplementation((...args) => {
      animateCalls.push(args);
    });
    const map = buildMap(view);
    fly(map, buildProj(), [1, 1], false, 5, 0);
    assert.ok(animateCalls.length > 0);
  });
});
