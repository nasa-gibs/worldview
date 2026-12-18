/* eslint-disable new-cap */
import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, esModule, mockImplementationOnce, returns } from '#test/mock';

// =============================================================================
// Mocks
// =============================================================================

const mockTrigger = mock.fn();

const mockGetPalette = mock.fn();

const mockIsFromActiveCompareRegion = mock.fn();

const mockContainsCoordinate = mock.fn();

mock.module('../util/util', {
  cache: true,
  exports: esModule({
    default: {
      events: { trigger: (...args) => mockTrigger(...args) },
      rgbaToHex: mock.fn((r, g, b, a) => `#${r}${g}${b}${a}`),
    },
  }),
});
mock.module('../util/constants', {
  cache: true,
  exports: {
    MAP_RUNNING_DATA: 'MAP_RUNNING_DATA',
  },
});
mock.module('../modules/palettes/selectors', {
  cache: true,
  exports: {
    getPalette: (...args) => mockGetPalette(...args),
  },
});
mock.module('../modules/compare/util', {
  cache: true,
  exports: {
    isFromActiveCompareRegion: (...args) => mockIsFromActiveCompareRegion(...args),
  },
});
mock.module('ol/extent', {
  cache: true,
  exports: {
    containsCoordinate: (...args) => mockContainsCoordinate(...args),
  },
});

const { default: MapRunningData } = require('./runningdata');

// =============================================================================
// Shared test helpers
// =============================================================================

const buildStore = (overrides = {}) => ({
  getState: mock.fn(returns({
    proj: { id: 'geographic' },
    compare: { active: false },
    sidebar: { isCollapsed: false },
    ...overrides,
  })),
});

const buildMap = ({
  coordinate = [10, 20],
  layers = [],
  features = [],
} = {}) => ({
  getCoordinateFromPixel: mock.fn(returns(coordinate)),
  getAllLayers: mock.fn(returns(layers)),
  forEachFeatureAtPixel: mock.fn((pixel, cb) => {
    features.forEach(({ feature, layer }) => cb(feature, layer));
  }),
});

// A minimal valid raster layer
const buildRasterLayer = ({
  id = 'test-layer',
  hasPalette = true,
  type = 'wmts',
  isVector = false,
  data = [255, 0, 0, 255],
  isCollapsed = false,
  granuleGroup = null,
} = {}) => ({
  isVector,
  getData: mock.fn(returns(data)),
  get: mock.fn((key) => {
    if (key === 'granuleGroup') return granuleGroup;
    if (key === 'extent') return [-180, -90, 180, 90];
    return null;
  }),
  wv: {
    def: {
      id,
      type,
      palette: hasPalette ? { id } : null,
    },
    group: 'active',
  },
});

// A minimal valid vector layer
const buildVectorLayer = ({
  id = 'vector-layer',
  palette = { styleProperty: 'category' },
  colormapType = undefined,
  type = 'vector',
  wrapadjacentdays = false,
  wrapX = false,
  hasPalette = true,
  featureOutside = false,
  inCompareRegion = true,
  isCollapsed = false,
} = {}) => {
  mockContainsCoordinate.mock.mockImplementation(returns(!featureOutside));
  mockIsFromActiveCompareRegion.mock.mockImplementation(returns(inCompareRegion));
  return {
    isVector: true,
    get: mock.fn((key) => {
      if (key === 'extent') return [-180, -90, 180, 90];
      return null;
    }),
    wv: {
      def: {
        id,
        type,
        colormapType,
        palette: hasPalette ? palette : {},
        wrapadjacentdays,
        wrapX,
      },
      group: 'active',
    },
  };
};

const buildFeature = (props = {}) => ({
  getProperties: mock.fn(returns(props)),
});

const buildPaletteLegend = ({
  colors = ['ff0000ff'],
  tooltips = ['category'],
} = {}) => ({
  legend: { colors, tooltips },
});

// =============================================================================
// clearAll
// =============================================================================

describe('clearAll', () => {
  beforeEach(() => clearAllMocks());

  test('does not trigger an event when dataObj is already empty', () => {
    const rd = MapRunningData(null, buildStore());
    rd.clearAll();
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('triggers MAP_RUNNING_DATA with an empty object when dataObj is non-empty', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend()));
    const rd = MapRunningData(null, store);

    const layer = buildRasterLayer();
    const map = buildMap({ layers: [layer] });
    rd.newPoint([0, 0], map);
    mockTrigger.mock.resetCalls();

    rd.clearAll();
    assertCalledWith(mockTrigger, 'MAP_RUNNING_DATA', {});
  });

  test('does not trigger a second time if clearAll is called again on already-empty state', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend()));
    const rd = MapRunningData(null, store);

    const layer = buildRasterLayer();
    const map = buildMap({ layers: [layer] });
    rd.newPoint([0, 0], map);

    rd.clearAll();
    mockTrigger.mock.resetCalls();
    rd.clearAll();
    assert.equal(mockTrigger.mock.callCount(), 0);
  });
});

// =============================================================================
// newPoint — swipeOffset / compareUi
// =============================================================================

describe('newPoint — compareUi / swipeOffset', () => {
  beforeEach(() => clearAllMocks());

  test('reads swipeOffset from compareUi when compare is active', () => {
    const compareUi = { getOffset: mock.fn(() => 50.7) };
    const store = buildStore({ compare: { active: true } });
    const rd = MapRunningData(compareUi, store);
    const map = buildMap();
    rd.newPoint([0, 0], map);
    assert.ok(compareUi.getOffset.mock.callCount() > 0);
  });

  test('does not call getOffset when compare is inactive', () => {
    const compareUi = { getOffset: mock.fn() };
    const store = buildStore({ compare: { active: false } });
    const rd = MapRunningData(compareUi, store);
    const map = buildMap();
    rd.newPoint([0, 0], map);
    assert.equal(compareUi.getOffset.mock.callCount(), 0);
  });

  test('does not throw when compareUi is null and compare is inactive', () => {
    const store = buildStore({ compare: { active: false } });
    const rd = MapRunningData(null, store);
    assert.doesNotThrow(() => rd.newPoint([0, 0], buildMap()));
  });
});

// =============================================================================
// newPoint — raster layer processing
// =============================================================================

describe('newPoint — raster layers', () => {
  beforeEach(() => clearAllMocks());

  test('adds a raster layer entry and triggers MAP_RUNNING_DATA', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend()));
    const rd = MapRunningData(null, store);

    const layer = buildRasterLayer({ id: 'my-layer', data: [255, 128, 0, 255] });
    const map = buildMap({ layers: [layer] });
    rd.newPoint([0, 0], map);

    assertCalledWith(mockTrigger, 'MAP_RUNNING_DATA', match.objectContaining({ 'my-layer': match.any(Object) }));
  });

  test('stores paletteLegends and paletteHex from rgbaToHex in the layer entry', () => {
    const store = buildStore();
    const paletteLegend = buildPaletteLegend();
    mockGetPalette.mock.mockImplementation(returns(paletteLegend));
    const util = require('../util/util').default;
    util.rgbaToHex.mock.mockImplementation(() => '#ff0000ff');
    const rd = MapRunningData(null, store);

    const layer = buildRasterLayer({ id: 'my-layer', data: [255, 0, 0, 255] });
    const map = buildMap({ layers: [layer] });
    rd.newPoint([0, 0], map);

    assertCalledWith(mockTrigger, 'MAP_RUNNING_DATA', match.objectContaining({
      'my-layer': { paletteLegends: paletteLegend, paletteHex: '#ff0000ff' },
    }));
  });

  test('skips a raster layer when sidebar is collapsed', () => {
    const store = buildStore({ sidebar: { isCollapsed: true } });
    const rd = MapRunningData(null, store);
    const layer = buildRasterLayer();
    const map = buildMap({ layers: [layer] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('skips a raster layer when it has no palette', () => {
    const store = buildStore();
    const rd = MapRunningData(null, store);
    const layer = buildRasterLayer({ hasPalette: false });
    const map = buildMap({ layers: [layer] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('skips a raster layer when isVector is true', () => {
    const store = buildStore();
    const rd = MapRunningData(null, store);
    const layer = buildRasterLayer({ isVector: true });
    const map = buildMap({ layers: [layer] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('skips a raster layer of type granule that has no granuleGroup', () => {
    const store = buildStore();
    const rd = MapRunningData(null, store);
    const layer = buildRasterLayer({ type: 'granule', granuleGroup: null });
    const map = buildMap({ layers: [layer] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('does not skip a granule layer that has a granuleGroup', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend()));
    const rd = MapRunningData(null, store);
    const layer = buildRasterLayer({ type: 'granule', granuleGroup: 'group1' });
    const map = buildMap({ layers: [layer] });
    rd.newPoint([0, 0], map);
    assert.ok(mockTrigger.mock.callCount() > 0);
  });

  test('skips a raster layer when getData returns null', () => {
    const store = buildStore();
    const rd = MapRunningData(null, store);
    const layer = buildRasterLayer({ data: null });
    const map = buildMap({ layers: [layer] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('does not re-trigger when newPoint produces the same data object', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend()));
    const util = require('../util/util').default;
    util.rgbaToHex.mock.mockImplementation(() => '#ff0000ff');
    const rd = MapRunningData(null, store);

    const layer = buildRasterLayer({ id: 'same-layer', data: [255, 0, 0, 255] });
    const map = buildMap({ layers: [layer] });

    rd.newPoint([0, 0], map);
    mockTrigger.mock.resetCalls();
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });
});

// =============================================================================
// newPoint — vector layer processing: shouldNotProcessVectorLayer guards
// =============================================================================

describe('newPoint — vector layer guards (shouldNotProcessVectorLayer)', () => {
  beforeEach(() => clearAllMocks());

  test('skips vector layer when layer has no wv.def', () => {
    const store = buildStore();
    const rd = MapRunningData(null, store);
    const layer = { isVector: true, get: mock.fn(), wv: {} };
    const map = buildMap({ features: [{ feature: buildFeature(), layer }] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('skips vector layer when sidebar is collapsed', () => {
    const store = buildStore({ sidebar: { isCollapsed: true } });
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({ isCollapsed: true });
    const map = buildMap({ features: [{ feature: buildFeature({ category: 'cat1' }), layer }] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('skips vector layer when feature is outside extent', () => {
    const store = buildStore();
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({ featureOutside: true });
    const feature = buildFeature({ category: 'cat1' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('skips vector layer when not in active compare region', () => {
    const store = buildStore();
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({ inCompareRegion: false });
    const feature = buildFeature({ category: 'cat1' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('skips vector layer when palette is empty', () => {
    const store = buildStore();
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({ hasPalette: false });
    const feature = buildFeature({ category: 'cat1' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('does not skip a valid vector layer in geographic projection with wrapadjacentdays', () => {
    const store = buildStore({ proj: { id: 'geographic' } });
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ tooltips: ['cat1'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({ wrapadjacentdays: true });
    const feature = buildFeature({ category: 'cat1' });
    const map = buildMap({
      coordinate: [10, 20],
      features: [{ feature, layer }],
    });
    rd.newPoint([0, 0], map);
    assert.ok(mockTrigger.mock.callCount() > 0);
  });

  test('does not skip a valid vector layer in non-geographic projection', () => {
    const store = buildStore({ proj: { id: 'arctic' } });
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ tooltips: ['cat1'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer();
    const feature = buildFeature({ category: 'cat1' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.ok(mockTrigger.mock.callCount() > 0);
  });
});

// =============================================================================
// newPoint — vector layer processing: color resolution branches
// =============================================================================

describe('newPoint — vector layer color resolution', () => {
  beforeEach(() => clearAllMocks());

  test('early-returns when no identifier, not continuous, and legend has more than one color', () => {
    const store = buildStore();
    const layer = buildVectorLayer({ palette: { styleProperty: null } });
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['ff0000ff', '00ff00ff'], tooltips: ['a', 'b'] })));
    const feature = buildFeature({});
    const map = buildMap({ features: [{ feature, layer }] });
    const rd = MapRunningData(null, store);
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('resolves color by identifier via tooltips.indexOf for a non-AERONET layer', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['ff0000ff', '00ff00ff'], tooltips: ['cat1', 'cat2'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({ palette: { styleProperty: 'category' } });
    const feature = buildFeature({ category: 'cat2' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assertCalledWith(mockTrigger, 'MAP_RUNNING_DATA', match.objectContaining({
      'vector-layer': match.objectContaining({ paletteHex: '00ff00ff' }),
    }));
  });

  test('uses palette.unclassified when featureProps value is falsy', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['aabbccff'], tooltips: ['unknown'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      palette: { styleProperty: 'category', unclassified: 'unknown' },
    });
    const feature = buildFeature({ category: '' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.ok(mockTrigger.mock.callCount() > 0);
  });

  test('early-returns when value is falsy and no unclassified fallback', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend()));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      palette: { styleProperty: 'category', unclassified: null },
    });
    const feature = buildFeature({ category: '' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  // ── AERONET color resolution ──

  test('resolves AERONET color via tooltips.findIndex when color is found', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['aabbccff'], tooltips: ['ab'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      id: 'AERONET_layer',
      palette: { styleProperty: 'value' },
    });
    const feature = buildFeature({ value: 'ab' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.ok(mockTrigger.mock.callCount() > 0);
  });

  test('falls back to secondary getPalette call for AERONET when first color lookup misses', () => {
    const store = buildStore();
    const primaryLegend = buildPaletteLegend({ colors: [undefined], tooltips: ['zz'] });
    const secondaryLegend = {
      legend: {
        colors: ['ddeeffff'],
        tooltips: ['0.0 – 0.5', '0.5 – 1.0'],
      },
    };
    mockImplementationOnce(mockGetPalette, returns(primaryLegend));
    mockImplementationOnce(mockGetPalette, returns(secondaryLegend));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      id: 'AERONET_layer',
      palette: { styleProperty: 'value' },
    });
    const feature = buildFeature({ value: '0.3' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.equal(mockGetPalette.mock.callCount(), 2);
    assert.ok(mockTrigger.mock.callCount() > 0);
  });

  // ── Continuous vector layer color resolution ──

  test('resolves color for continuous vector layer using ≥ tooltip', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['ff0000ff'], tooltips: ['≥ 10'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      palette: { styleProperty: null },
      colormapType: 'continuous',
      type: 'vector',
    });
    const feature = buildFeature({ Value: '15' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assertCalledWith(mockTrigger, 'MAP_RUNNING_DATA', match.objectContaining({
      'vector-layer': match.objectContaining({ paletteHex: 'ff0000ff' }),
    }));
  });

  test('resolves color for continuous vector layer using > tooltip', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['00ff00ff'], tooltips: ['> 5'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      palette: { styleProperty: null },
      colormapType: 'continuous',
      type: 'vector',
    });
    const feature = buildFeature({ Value: '10' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.ok(mockTrigger.mock.callCount() > 0);
  });

  test('resolves color for continuous vector layer using ≤ tooltip', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['0000ffff'], tooltips: ['≤ 20'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      palette: { styleProperty: null },
      colormapType: 'continuous',
      type: 'vector',
    });
    const feature = buildFeature({ Value: '10' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.ok(mockTrigger.mock.callCount() > 0);
  });

  test('resolves color for continuous vector layer using < tooltip', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['ffff00ff'], tooltips: ['< 50'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      palette: { styleProperty: null },
      colormapType: 'continuous',
      type: 'vector',
    });
    const feature = buildFeature({ Value: '25' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.ok(mockTrigger.mock.callCount() > 0);
  });

  test('resolves color for continuous vector layer using range tooltip (n-m)', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['112233ff'], tooltips: ['10-20'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      palette: { styleProperty: null },
      colormapType: 'continuous',
      type: 'vector',
    });
    const feature = buildFeature({ Value: '15' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assertCalledWith(mockTrigger, 'MAP_RUNNING_DATA', match.objectContaining({
      'vector-layer': match.objectContaining({ paletteHex: '112233ff' }),
    }));
  });

  test('early-returns for continuous vector layer when Value is not numeric', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['ff0000ff'], tooltips: ['10-20'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      palette: { styleProperty: null },
      colormapType: 'continuous',
      type: 'vector',
    });
    const feature = buildFeature({ Value: 'not-a-number' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assert.equal(mockTrigger.mock.callCount(), 0);
  });

  test('uses single color directly when legend has exactly one color and no identifier', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['abcdefff'], tooltips: [] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      palette: { styleProperty: null },
      colormapType: undefined,
      type: 'vector',
    });
    const feature = buildFeature({});
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assertCalledWith(mockTrigger, 'MAP_RUNNING_DATA', match.objectContaining({
      'vector-layer': match.objectContaining({ paletteHex: 'abcdefff' }),
    }));
  });

  test('tooltip with no matching operator returns false (color resolves to undefined)', () => {
    const store = buildStore();
    mockGetPalette.mock.mockImplementation(returns(buildPaletteLegend({ colors: ['ff0000ff'], tooltips: ['no match tooltip'] })));
    const rd = MapRunningData(null, store);
    const layer = buildVectorLayer({
      palette: { styleProperty: null },
      colormapType: 'continuous',
      type: 'vector',
    });
    const feature = buildFeature({ Value: '5' });
    const map = buildMap({ features: [{ feature, layer }] });
    rd.newPoint([0, 0], map);
    assertCalledWith(mockTrigger, 'MAP_RUNNING_DATA', match.objectContaining({
      'vector-layer': match.objectContaining({ paletteHex: undefined }),
    }));
  });
});
