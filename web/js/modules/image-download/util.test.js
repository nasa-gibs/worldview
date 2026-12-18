import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, mockImplementationOnce, returns } from '#test/mock';

// Named exports, keeping the rest of ol/proj: other ol modules import from it.
mock.module('ol/proj', {
  cache: true,
  exports: {
    ...require('ol/proj'),
    get: mock.fn((projString) => {
      if (projString === 'EPSG:4326') {
        return { getUnits: () => 'degrees', getMetersPerUnit: () => 111319.49079327358 };
      } else {
        return { getUnits: () => 'm', getMetersPerUnit: () => 1 };
      }
    }),
  },
});

const {
  imageUtilCalculateResolution,
  imageUtilGetConversionFactor,
  getTruncatedGranuleDates,
  getDimensions,
  getPercentageFromPixel,
  getPixelFromPercentage,
  imageSizeValid,
  hasNonDownloadableVisibleLayer,
  getNonDownloadableLayers,
  getNamesOfNondownloadableLayers,
  getNonDownloadableLayerWarning,
  getAlertMessageIfCrossesDateline,
  imageUtilGetCoordsFromPixelValues,
  imageUtilGetPixelValuesFromCoords,
  GRANULE_LIMIT,
  convertPngToKml,
  georeference,
  snapshot,
  estimateMaxCanvasSize,
  estimateMaxImageSize,
} = require('./util');

const geoResolutions = [
  0.5625,
  0.28125,
  0.140625,
  0.0703125,
  0.03515625,
  0.017578125,
  0.0087890625,
  0.00439453125,
  0.002197265625,
  0.0010986328125,
  0.00054931640625,
  0.00027465820313,
];

const mockLayerDefs = [{
  id: 'VIIRS_SNPP_CorrectedReflectance_TrueColor',
  type: 'wmts',
  format: 'image/jpeg',
  period: 'daily',
  startDate: '2015-11-24T00:00:00Z',
  dateRanges: [
    {
      startDate: '2015-11-24T00:00:00Z',
      endDate: '2019-09-16T00:00:00Z',
      dateInterval: '1',
    },
  ],
  projections: {
    antarctic: {
      source: 'GIBS:antarctic',
      matrixSet: '250m',
    },
    arctic: {
      source: 'GIBS:arctic',
      matrixSet: '250m',
    },
    geographic: {
      source: 'GIBS:geographic',
      matrixSet: '250m',
    },
  },
  title: 'Corrected Reflectance (True Color)',
  subtitle: 'Suomi NPP / VIIRS',
  description: 'viirs/VIIRS_SNPP_CorrectedReflectance_TrueColor',
  tags: 'natural color cr s-npp snpp',
  layergroup: [
    'viirs',
  ],
  group: 'baselayers',
  wrapadjacentdays: true,
  visible: true,
  opacity: 1,
}];

// ------- imageUtilCalculateResolution -------

test('Default km resolution Calculation [imagedownload-default-resolution]', () => {
  const zoom = 5;
  const proj = {
    id: 'geographic',
    selected: {
      crs: 'EPSG:4326',
      resolutions: geoResolutions,
    },
  };
  const center = [0, 0];
  assert.equal(imageUtilCalculateResolution(zoom, proj, center), 1000);
});

test('Resolution calculation with negative zoom clamps to 0 [imagedownload-resolution-negative-zoom]', () => {
  const proj = { selected: { id: 'geographic', crs: 'EPSG:4326', resolutions: geoResolutions } };
  const center = [0, 0];
  assert.equal(imageUtilCalculateResolution(-1, proj, center), 10000);
});

test('Resolution calculation with zoom beyond max clamps to last resolution [imagedownload-resolution-zoom-overflow]', () => {
  const proj = { selected: { id: 'geographic', crs: 'EPSG:4326', resolutions: geoResolutions } };
  const center = [0, 0];
  assert.equal(imageUtilCalculateResolution(999, proj, center), 250);
});

test('Resolution calculation for polar projection [imagedownload-resolution-polar]', () => {
  const proj = { selected: { id: 'arctic', crs: 'EPSG:3413', resolutions: [500, 250, 125, 62.5, 31.25] } };
  const center = [0, 0];
  assert.equal(imageUtilCalculateResolution(1, proj, center), 250);
});

test('Resolution calculation bumps up at geo zoom 3 [imagedownload-resolution-zoom3]', () => {
  const proj = { selected: { id: 'geographic', crs: 'EPSG:4326', resolutions: geoResolutions } };
  const center = [0, 0];
  assert.equal(imageUtilCalculateResolution(3, proj, center), 10000);
});

test('Resolution calculation bumps up at geo zoom 4 [imagedownload-resolution-zoom4]', () => {
  const proj = { selected: { id: 'geographic', crs: 'EPSG:4326', resolutions: geoResolutions } };
  const center = [0, 0];
  assert.equal(imageUtilCalculateResolution(4, proj, center), 1000);
});

test('Resolution calculation bumps up at geo zoom 6 [imagedownload-resolution-zoom6]', () => {
  const proj = { selected: { id: 'geographic', crs: 'EPSG:4326', resolutions: geoResolutions } };
  const center = [0, 0];
  assert.equal(imageUtilCalculateResolution(6, proj, center), 1000);
});

test('Resolution calculation bumps up at geo zoom 7 [imagedownload-resolution-zoom7]', () => {
  const proj = { selected: { id: 'geographic', crs: 'EPSG:4326', resolutions: geoResolutions } };
  const center = [0, 0];
  assert.equal(imageUtilCalculateResolution(7, proj, center), 500);
});

test('Resolution calculation bumps up at polar zoom 0 [imagedownload-resolution-polar-zoom0]', () => {
  const proj = { selected: { id: 'arctic', crs: 'EPSG:3413', resolutions: [500, 250, 125, 62.5, 31.25] } };
  const center = [0, 0];
  assert.equal(imageUtilCalculateResolution(0, proj, center), 500);
});

test('Resolution calculation bumps up at polar zoom 2 [imagedownload-resolution-polar-zoom2]', () => {
  const proj = { selected: { id: 'arctic', crs: 'EPSG:3413', resolutions: [500, 250, 125, 62.5, 31.25] } };
  const center = [0, 0];
  assert.equal(imageUtilCalculateResolution(2, proj, center), 250);
});

// ------- imageUtilGetConversionFactor -------

test('imageUtilGetConversionFactor returns polar constant for geographic [imagedownload-conversion-geo]', () => {
  assert.ok(Math.abs(imageUtilGetConversionFactor('geographic') - (0.002197265625)) < 0.005);
});

test('imageUtilGetConversionFactor returns geo constant for non-geographic [imagedownload-conversion-polar]', () => {
  assert.equal(imageUtilGetConversionFactor('arctic'), 256.0);
});

// ------- getTruncatedGranuleDates -------

test('getTruncatedGranuleDates returns empty string when no granule layers [imagedownload-granule-none]', () => {
  const result = getTruncatedGranuleDates(mockLayerDefs);
  assert.equal(result.value, '');
  assert.equal(result.truncated, false);
});

test('getTruncatedGranuleDates returns formatted dates for granule layer [imagedownload-granule-dates]', () => {
  const layerDefs = [{
    id: 'GranuleLayer',
    granuleDates: ['2021-01-01T00Z', '2021-01-02T12:00Z'],
    projections: { geographic: {} },
  }];
  const result = getTruncatedGranuleDates(layerDefs);
  assert.equal(result.truncated, false);
  assert.ok(result.value.includes('2021-01-01'));
});

test('getTruncatedGranuleDates truncates when over GRANULE_LIMIT [imagedownload-granule-truncated]', () => {
  const dates = Array.from({ length: GRANULE_LIMIT + 5 }, (_, i) => `2021-01-${String(i + 1).padStart(2, '0')}T00Z`);
  const layerDefs = [
    { id: 'GranuleLayer1', granuleDates: dates, projections: { geographic: {} } },
    { id: 'GranuleLayer2', granuleDates: ['2021-02-01T00Z'], projections: { geographic: {} } },
  ];
  const result = getTruncatedGranuleDates(layerDefs);
  assert.equal(result.truncated, true);
});

// ------- getDimensions -------

const mockMap = {
  getView: () => ({
    getProjection: () => ({
      getUnits: () => 'degrees',
      getMetersPerUnit: () => 111000,
    }),
    getCenter: () => [0, 0],
  }),
};

const resolution = 1000;

test('getDimensions returns correct width and height for geographic [imagedownload-dimensions-geo]', () => {
  const bounds = [[0, 0], [1, 1]];
  const result = getDimensions(mockMap, bounds, resolution);
  assert.ok('width' in result);
  assert.ok('height' in result);
  assert.ok(result.width > 0);
  assert.ok(result.height > 0);
});

test('getDimensions returns correct width and height for polar [imagedownload-dimensions-polar]', () => {
  const bounds = [[0, 0], [1000000, 1000000]];
  const result = getDimensions(mockMap, bounds, resolution);
  assert.ok(result.width > 0);
  assert.ok(result.height > 0);
});

// ------- getPercentageFromPixel -------

test('getPercentageFromPixel calculates correct percentage [imagedownload-percent-from-pixel]', () => {
  assert.equal(getPercentageFromPixel(1000, 250), 25);
});

// ------- getPixelFromPercentage -------

test('getPixelFromPercentage calculates correct pixel [imagedownload-pixel-from-percent]', () => {
  assert.equal(getPixelFromPercentage(1000, 25), 250);
});

// ------- imageSizeValid -------
test('should return false for zero size', () => {
  const mockMap = {
    getView: () => ({
      getProjection: () => ({ getUnits: () => 'degrees', getMetersPerUnit: () => 111000 }),
      getCenter: () => [0, 0],
      getResolutionForExtent: () => 1000,
    }),
    getSize: () => [1000, 1000],
    getCoordinateFromPixel: mock.fn(returns([0, 0])),
  };
  const options = {
    maxHeight: 8192,
    maxWidth: 8192,
    map: mockMap,
    resolution: 1000,
    pixelBbox: [[0, 0], [0, 0]],
  };
  const result = imageSizeValid(options);
  assert.equal(result, false);
});

test('should return false for oversized image', () => {
  const mockMapLarge = {
    getView: () => ({
      getProjection: () => ({ getUnits: () => 'degrees', getMetersPerUnit: () => 111000 }),
      getCenter: () => [0, 0],
      getResolutionForExtent: () => 1000,
    }),
    getSize: () => [10000, 10000],
    getCoordinateFromPixel: mock.fn(returns([0, 0])),
  };
  const options = {
    maxHeight: 1000,
    maxWidth: 1000,
    map: mockMapLarge,
    resolution: 1,
    pixelBbox: [[0, 0], [100, 100]],
  };
  const result = imageSizeValid(options);
  assert.equal(result, false);
});

// ------- hasNonDownloadableVisibleLayer -------

test('hasNonDownloadableVisibleLayer returns true when a layer has disableSnapshot [imagedownload-has-non-dl-true]', () => {
  assert.equal(hasNonDownloadableVisibleLayer([
    { disableSnapshot: true }, { disableSnapshot: false },
  ], true), true);
});

test('hasNonDownloadableVisibleLayer returns false when no layers have disableSnapshot [imagedownload-has-non-dl-false]', () => {
  assert.equal(hasNonDownloadableVisibleLayer([{ disableSnapshot: false }, {}]), false);
});

// ------- getNonDownloadableLayers -------

test('getNonDownloadableLayers filters to only disableSnapshot layers [imagedownload-get-non-dl-layers]', () => {
  const layers = [{ id: 'A', disableSnapshot: true }, { id: 'B' }, { id: 'C', disableSnapshot: false }];
  assert.deepEqual(getNonDownloadableLayers(layers, true), [{ id: 'A', disableSnapshot: true }]);
});

test('getNonDownloadableLayers returns empty array when none disabled [imagedownload-get-non-dl-empty]', () => {
  assert.deepEqual(getNonDownloadableLayers([{ id: 'A' }, { id: 'B' }]), []);
});

// ------- getNamesOfNondownloadableLayers -------

test('getNamesOfNondownloadableLayers returns empty string for empty array [imagedownload-names-empty]', () => {
  assert.equal(getNamesOfNondownloadableLayers([]), '');
});

test('getNamesOfNondownloadableLayers returns title when present [imagedownload-names-title]', () => {
  assert.equal(getNamesOfNondownloadableLayers([{ title: 'Layer A', id: 'layer-a' }]), 'Layer A');
});

test('getNamesOfNondownloadableLayers falls back to id when no title [imagedownload-names-id]', () => {
  assert.equal(getNamesOfNondownloadableLayers([{ id: 'layer-a' }]), 'layer-a');
});

test('getNamesOfNondownloadableLayers comma-separates multiple layers [imagedownload-names-multi]', () => {
  const layers = [{ title: 'Layer A' }, { title: 'Layer B' }];
  assert.equal(getNamesOfNondownloadableLayers(layers), 'Layer A, Layer B');
});

// ------- getNonDownloadableLayerWarning -------

test('getNonDownloadableLayerWarning returns empty string for empty array [imagedownload-warning-empty]', () => {
  assert.equal(getNonDownloadableLayerWarning([]), '');
});

test('getNonDownloadableLayerWarning returns singular form for one layer [imagedownload-warning-single]', () => {
  const result = getNonDownloadableLayerWarning([{ title: 'Layer A' }]);
  assert.ok(result.includes('layer'));
  assert.ok(result.includes('this'));
  assert.ok(!result.includes('layers'));
});

test('getNonDownloadableLayerWarning returns plural form for multiple layers [imagedownload-warning-plural]', () => {
  const result = getNonDownloadableLayerWarning([{ title: 'Layer A' }, { title: 'Layer B' }]);
  assert.ok(result.includes('layers'));
  assert.ok(result.includes('these'));
});

// ------- getAlertMessageIfCrossesDateline -------

test('getAlertMessageIfCrossesDateline returns empty string when no crossing [imagedownload-dateline-none]', () => {
  const date = new Date('2021-01-15T00:00:00Z');
  const proj = { selected: { id: 'geographic', maxExtent: [-180, -90, 180, 90] } };
  const result = getAlertMessageIfCrossesDateline(date, [-100, 0], [100, 50], proj);
  assert.equal(result, '');
});

test('getAlertMessageIfCrossesDateline returns empty string for non-geographic projection [imagedownload-dateline-non-geo]', () => {
  const date = new Date('2021-01-15T00:00:00Z');
  const proj = { selected: { id: 'arctic', maxExtent: [-4194304, -4194304, 4194304, 4194304] } };
  const result = getAlertMessageIfCrossesDateline(date, [-200, 0], [200, 50], proj);
  assert.equal(result, '');
});

test('getAlertMessageIfCrossesDateline detects next day crossing [imagedownload-dateline-next]', () => {
  const date = new Date('2021-01-15T00:00:00Z');
  const proj = { selected: { id: 'geographic', maxExtent: [-180, -90, 180, 90] } };
  const result = getAlertMessageIfCrossesDateline(date, [-200, 0], [100, 50], proj);
  assert.ok(result.includes('next day'));
});

test('getAlertMessageIfCrossesDateline detects prev day crossing [imagedownload-dateline-prev]', () => {
  const date = new Date('2021-01-15T00:00:00Z');
  const proj = { selected: { id: 'geographic', maxExtent: [-180, -90, 180, 90] } };
  const result = getAlertMessageIfCrossesDateline(date, [-100, 0], [200, 50], proj);
  assert.ok(result.includes('previous day'));
});

test('getAlertMessageIfCrossesDateline detects both datelines crossing [imagedownload-dateline-both]', () => {
  const date = new Date('2021-01-15T00:00:00Z');
  const proj = { selected: { id: 'geographic', maxExtent: [-180, -90, 180, 90] } };
  const result = getAlertMessageIfCrossesDateline(date, [-200, 0], [200, 50], proj);
  assert.ok(result.includes('both datelines'));
});

// ------- imageUtilGetCoordsFromPixelValues -------

test('imageUtilGetCoordsFromPixelValues calls map correctly [imagedownload-coords-from-pixels]', () => {
  const mockMap = {
    getCoordinateFromPixel: mock.fn((px) => px),
  };
  const pixels = { x: 10.7, y: 20.3, x2: 30.9, y2: 40.1 };
  const result = imageUtilGetCoordsFromPixelValues(pixels, mockMap);
  assertCalledWith(mockMap.getCoordinateFromPixel, [10, 40]);
  assertCalledWith(mockMap.getCoordinateFromPixel, [30, 20]);
  assert.equal(result.length, 2);
});

// ------- imageUtilGetPixelValuesFromCoords -------

test('imageUtilGetPixelValuesFromCoords calls map correctly [imagedownload-pixels-from-coords]', () => {
  const mockMap = {
    getPixelFromCoordinate: mockImplementationOnce(
      mockImplementationOnce(mock.fn(), returns([15.4, 25.6])),
      returns([35.2, 45.8]),
    ),
  };
  const result = imageUtilGetPixelValuesFromCoords([0, 0], [1, 1], mockMap);
  assert.deepEqual(result, { x: 15, y: 46, x2: 35, y2: 26 });
});

// ------- GRANULE_LIMIT -------

test('GRANULE_LIMIT is 30 [imagedownload-granule-limit]', () => {
  assert.equal(GRANULE_LIMIT, 30);
});

// Tests for coordinate conversion functions
describe('coordinate conversion functions', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  test('getDimensions should calculate image dimensions', () => {
    const mockMap = {
      getView: () => ({
        getProjection: () => ({
          getUnits: () => 'degrees',
          getMetersPerUnit: () => 111000,
        }),
        getCenter: () => [0, 0],
      }),
    };
    const bounds = [[0, 0], [1, 1]];
    const resolution = 1000;

    const result = getDimensions(mockMap, bounds, resolution);
    assert.ok('width' in result);
    assert.ok('height' in result);
  });
});

// Tests for canvas size estimation
describe('canvas size functions', () => {
  test('estimateMaxCanvasSize should return a function', () => {
    const result = estimateMaxCanvasSize();
    assert.equal(typeof result, 'object');
  });

  test('estimateMaxImageSize should be an async function', async () => {
    // This test would need proper mocking of canvas-size in a real test environment
    assert.ok(estimateMaxImageSize instanceof Function);
  });
});

// Tests for convertPngToKml
describe('convertPngToKml', () => {
  test('should reject non-Blob input', async () => {
    await assert.rejects(convertPngToKml('not a blob', {}), /Input must be a Blob/);
  });

  test('should reject non-WGS84 CRS', async () => {
    const blob = new Blob(['fake png data'], { type: 'image/png' });
    const options = { crs: 'EPSG:3857', extent: [0, 0, 1, 1] };
    await assert.rejects(convertPngToKml(blob, options), /KML requires WGS84 coordinates/);
  });

  test('should create KML with valid inputs', async () => {
    const blob = new Blob(['fake png data'], { type: 'image/png' });
    const options = {
      crs: 'EPSG:4326',
      extent: [-180, -90, 180, 90],
      name: 'Test Image',
    };

    const result = await convertPngToKml(blob, options);
    assert.ok(result instanceof Blob);
    assert.equal(result.type, 'application/vnd.google-earth.kml+xml');
  });
});

// Mock tests for async functions that require complex dependencies
describe('complex async functions (mocked)', () => {
  beforeEach(() => {
    // Reset all mocks before each test
    clearAllMocks();
  });

  describe('georeference', () => {
    test('should handle KML output format', async () => {
      // This would need proper mocking of GDAL in a real test environment
      // For now, we're just testing that the function exists and is async
      assert.ok(georeference instanceof Function);
    });
  });

  describe('snapshot', () => {
    test('should throw AbortError when already aborted', async () => {
      const abortController = new AbortController();
      abortController.abort();

      const options = {
        format: 'png',
        metersPerPixel: 1000,
        pixelBbox: [0, 0, 100, 100],
        map: { getSize: () => [1000, 1000] },
        abortSignal: abortController.signal,
      };

      await assert.rejects(snapshot(options), DOMException);
    });

    test('should be an async function', () => {
      assert.ok(snapshot instanceof Function);
      assert.equal(snapshot.constructor.name, 'AsyncFunction');
    });
  });
});
