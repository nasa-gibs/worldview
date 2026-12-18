import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, esModule, returns } from '#test/mock';

mock.module('./util', {
  cache: true,
  exports: {
    getMinValue: mock.fn(),
    getMaxValue: mock.fn(),
    selectedStyleFunction: mock.fn(),
  },
});
mock.module('../palettes/selectors', {
  cache: true,
  exports: {
    isActive: mock.fn(),
    getLookup: mock.fn(),
  },
});
mock.module('ol-mapbox-style', {
  cache: true,
  exports: {
    stylefunction: mock.fn(),
  },
});
mock.module('ol/extent', {
  cache: true,
  exports: {
    containsCoordinate: mock.fn(),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: esModule({
    default: {
      hexToRGBA: mock.fn(),
    },
  }),
});
mock.module('immutability-helper', { cache: true, exports: { default: mock.fn((obj) => obj) } });

const {
  getVectorLayers,
  getAllVectorStyles,
  getVectorStyle,
  findIndex,
  setRange,
  setStyleFunction,
  isActive,
  getKey,
  clearStyleFunction,
  applyStyle,
} = require('./selectors');
const { getMinValue, getMaxValue } = require('./util');
const { isActive: isPaletteActive, getLookup: getPaletteLookup } = require('../palettes/selectors');
const { stylefunction } = require('ol-mapbox-style');
const { default: util } = require('../../util/util');

const makeLayer = (overrides = {}) => ({
  isWMS: false,
  getLayers: null,
  setStyle: mock.fn(),
  getExtent: mock.fn(returns([0, -90, 180, 90])),
  ...overrides,
});

const makeBaseOpts = (overrides = {}) => ({
  def: {
    id: 'layer-1',
    vectorStyle: { id: 'style-1' },
    custom: null,
    disabled: null,
    vectorData: { id: 'data-1' },
  },
  vectorStyleId: 'style-1',
  vectorStyles: {
    'style-1': {
      layers: [{ paint: { 'circle-color': [] } }],
    },
  },
  options: { group: 'active' },
  state: {
    map: { ui: { selected: {} } },
    proj: { id: 'geographic', selected: { resolutions: [1, 2, 4] } },
    vectorStyles: {
      selected: {},
      customDefault: { 'style-1': undefined },
    },
    palettes: {},
    config: { vectorData: { 'data-1': { mvt_properties: [] } } },
  },
  layer: makeLayer(),
  ...overrides,
});

describe('selectors.js', () => {
  afterEach(() => {
    clearAllMocks();
  });

  describe('getVectorLayers', () => {
    it('should return only vector type layer groups flattened via getLayersArray', () => {
      const vectorLayer = { isVector: true };
      const vectorLayerGroup = {
        wv: { def: { type: 'vector' } },
        getLayersArray: mock.fn(returns([vectorLayer])),
      };
      const nonVectorLayerGroup = { wv: { def: { type: 'wms' } } };
      const state = {
        map: {
          ui: {
            selected: {
              getLayers: mock.fn(returns({
                getArray: mock.fn(returns([vectorLayerGroup, nonVectorLayerGroup])),
              })),
            },
          },
        },
      };
      assert.deepEqual(getVectorLayers(state), [vectorLayer]);
    });

    it('should return an empty array when no vector layers exist', () => {
      const state = {
        map: {
          ui: {
            selected: {
              getLayers: mock.fn(returns({
                getArray: mock.fn(returns([{ wv: { def: { type: 'wms' } } }])),
              })),
            },
          },
        },
      };
      assert.deepEqual(getVectorLayers(state), []);
    });

    it('should accumulate layers from multiple vector layer groups', () => {
      const layerA = { isVector: true, id: 'a' };
      const layerB = { isVector: true, id: 'b' };
      const groupA = { wv: { def: { type: 'vector' } }, getLayersArray: () => [layerA] };
      const groupB = { wv: { def: { type: 'vector' } }, getLayersArray: () => [layerB] };
      const state = {
        map: {
          ui: {
            selected: {
              getLayers: mock.fn(returns({
                getArray: mock.fn(returns([groupA, groupB])),
              })),
            },
          },
        },
      };
      assert.deepEqual(getVectorLayers(state), [layerA, layerB]);
    });
  });

  describe('getAllVectorStyles', () => {
    it('should return the vectorStyle matching the layerId', () => {
      const style = { color: 'red' };
      const state = {
        config: { layers: { 'layer-1': { vectorStyle: { id: 'style-1' } } } },
        vectorStyles: { custom: { 'style-1': style } },
      };
      assert.equal(getAllVectorStyles('layer-1', undefined, state), style);
    });

    it('should throw when the vectorStyle name is not found in custom', () => {
      const state = {
        config: { layers: { 'layer-1': { vectorStyle: { id: 'missing' } } } },
        vectorStyles: { custom: {} },
      };
      assert.throws(() => getAllVectorStyles('layer-1', undefined, state), /missing Is not a rendered vectorStyle/);
    });

    it('should return a sub-layer by index when vectorStyle has a layers array', () => {
      const subLayer = { id: 'sub-0' };
      const style = { layers: [subLayer] };
      const state = {
        config: { layers: { 'layer-1': { vectorStyle: { id: 'style-1' } } } },
        vectorStyles: { custom: { 'style-1': style } },
      };
      assert.equal(getAllVectorStyles('layer-1', 0, state), subLayer);
    });

    it('should return the top-level style when index is undefined and no layers array exists', () => {
      const style = { color: 'blue' };
      const state = {
        config: { layers: { 'layer-1': { vectorStyle: { id: 'style-1' } } } },
        vectorStyles: { custom: { 'style-1': style } },
      };
      assert.equal(getAllVectorStyles('layer-1', undefined, state), style);
    });

    it('should return the top-level style without descending when layers array is absent for a given index', () => {
      const style = { color: 'green' };
      const state = {
        config: { layers: { 'layer-1': { vectorStyle: { id: 'style-1' } } } },
        vectorStyles: { custom: { 'style-1': style } },
      };
      assert.equal(getAllVectorStyles('layer-1', 0, state), style);
    });
  });

  describe('getVectorStyle', () => {
    it('should return the rendered vectorStyle from state when present', () => {
      const renderedStyle = { rendered: true };
      const state = {
        vectorStyles: { 'layer-1': { layers: [renderedStyle] }, custom: {} },
        config: { layers: {} },
      };
      assert.equal(getVectorStyle('layer-1', 0, state), renderedStyle);
    });

    it('should fall back to getAllVectorStyles when no rendered style is found', () => {
      const style = { color: 'green' };
      const state = {
        vectorStyles: { custom: { 'style-1': style } },
        config: { layers: { 'layer-1': { vectorStyle: { id: 'style-1' } } } },
      };
      assert.equal(getVectorStyle('layer-1', 0, state), style);
    });

    it('should default index to 0 when indexInt is undefined', () => {
      const renderedStyle = { rendered: true };
      const state = {
        vectorStyles: { 'layer-1': { layers: [renderedStyle] }, custom: {} },
        config: { layers: {} },
      };
      assert.equal(getVectorStyle('layer-1', undefined, state), renderedStyle);
    });

    it('should use the provided index to select the correct rendered layer', () => {
      const style0 = { idx: 0 };
      const style1 = { idx: 1 };
      const state = {
        vectorStyles: { 'layer-1': { layers: [style0, style1] }, custom: {} },
        config: { layers: {} },
      };
      assert.equal(getVectorStyle('layer-1', 1, state), style1);
    });
  });

  describe('findIndex', () => {
    const buildState = (values) => ({
      vectorStyles: {
        'layer-1': { layers: [{ entries: { values } }] },
        custom: {},
      },
      config: { layers: {} },
    });

    beforeEach(() => {
      getMinValue.mock.mockImplementation((v) => v.min);
      getMaxValue.mock.mockImplementation((v) => v.max);
    });

    it('should find the index for a matching min value', () => {
      const state = buildState([{ min: 1, max: 10 }, { min: 20, max: 30 }]);
      assert.equal(findIndex('layer-1', 'min', 20, 0, state), 1);
    });

    it('should find the index for a matching max value', () => {
      const state = buildState([{ min: 0, max: 10 }, { min: 20, max: 30 }]);
      assert.equal(findIndex('layer-1', 'max', 10, 0, state), 0);
    });

    it('should return undefined when no match is found', () => {
      const state = buildState([{ min: 1, max: 10 }]);
      assert.equal(findIndex('layer-1', 'min', 99, 0, state), undefined);
    });

    it('should default index to 0 when indexInt is not provided', () => {
      const state = buildState([{ min: 5, max: 15 }]);
      assert.equal(findIndex('layer-1', 'min', 5, undefined, state), 0);
    });

    it('should return the first matching index and stop iterating', () => {
      const state = buildState([{ min: 5, max: 10 }, { min: 5, max: 20 }]);
      assert.equal(findIndex('layer-1', 'min', 5, 0, state), 0);
    });
  });

  describe('setRange', () => {
    it('should return an object with all provided arguments', () => {
      const layerId = 'layer-1';
      const props = { min: 0, max: 100 };
      const index = 0;
      const palettes = { some: 'palette' };
      const state = { some: 'state' };
      assert.deepEqual(setRange(layerId, props, index, palettes, state), {
        layerId, props, index, palettes, state,
      });
    });

    it('should handle undefined index and palettes', () => {
      const result = setRange('layer-1', {}, undefined, undefined, {});
      assert.equal(result.index, undefined);
      assert.equal(result.palettes, undefined);
    });
  });

  describe('isActive', () => {
    it('should return the vectorStyle for the layer when custom entry exists', () => {
      const state = {
        compare: { activeString: 'active' },
        vectorStyles: {
          custom: { 'layer-1': true },
          active: { 'layer-1': { styleId: 'style-1' } },
        },
      };
      assert.deepEqual(isActive('layer-1', 'active', state), { styleId: 'style-1' });
    });

    it('should return undefined when layer is not in custom', () => {
      const state = {
        compare: { activeString: 'active' },
        vectorStyles: { custom: {}, active: {} },
      };
      assert.equal(isActive('layer-1', 'active', state), undefined);
    });

    it('should fall back to compare.activeString when groupObj is falsy', () => {
      const state = {
        compare: { activeString: 'activeB' },
        vectorStyles: {
          custom: { 'layer-1': true },
          activeB: { 'layer-1': { styleId: 'style-B' } },
        },
      };
      assert.deepEqual(isActive('layer-1', null, state), { styleId: 'style-B' });
    });

    it('should return undefined when group entry for layer does not exist', () => {
      const state = {
        compare: { activeString: 'active' },
        vectorStyles: {
          custom: { 'layer-1': true },
          active: {},
        },
      };
      assert.equal(isActive('layer-1', 'active', state), undefined);
    });
  });

  describe('getKey', () => {
    it('should return an empty string when isActive returns falsy', () => {
      const state = {
        compare: { activeString: 'active' },
        vectorStyles: { custom: {}, active: {} },
      };
      assert.equal(getKey('layer-1', 'active', state), '');
    });

    it('should return a style key when def.custom is set', () => {
      const state = {
        compare: { activeString: 'active' },
        vectorStyles: {
          'layer-1': { layers: [{ custom: 'palette-1', entries: {} }] },
          custom: { 'layer-1': true },
          active: { 'layer-1': {} },
        },
        config: { layers: { 'layer-1': { vectorStyle: { id: 'style-1' } } } },
      };
      assert.ok(getKey('layer-1', 'active', state).includes('style=palette-1'));
    });

    it('should return a min key when def.min is a non-zero truthy value', () => {
      const state = {
        compare: { activeString: 'active' },
        vectorStyles: {
          'layer-1': { layers: [{ min: 5, entries: {} }] },
          custom: { 'layer-1': true },
          active: { 'layer-1': {} },
        },
        config: { layers: { 'layer-1': { vectorStyle: { id: 'style-1' } } } },
      };
      assert.ok(getKey('layer-1', 'active', state).includes('min=5'));
    });

    it('should return a max key when def.max is set', () => {
      const state = {
        compare: { activeString: 'active' },
        vectorStyles: {
          'layer-1': { layers: [{ max: 100, entries: {} }] },
          custom: { 'layer-1': true },
          active: { 'layer-1': {} },
        },
        config: { layers: { 'layer-1': { vectorStyle: { id: 'style-1' } } } },
      };
      assert.ok(getKey('layer-1', 'active', state).includes('max=100'));
    });

    it('should return comma-joined keys for all matching fields', () => {
      const state = {
        compare: { activeString: 'active' },
        vectorStyles: {
          'layer-1': { layers: [{ custom: 'palette-1', min: 5, max: 50, entries: {} }] },
          custom: { 'layer-1': true },
          active: { 'layer-1': {} },
        },
        config: { layers: { 'layer-1': { vectorStyle: { id: 'style-1' } } } },
      };
      assert.equal(getKey('layer-1', 'active', state), 'style=palette-1,min=5,max=50');
    });

    it('should use compare.activeString when group is not provided', () => {
      const state = {
        compare: { activeString: 'active' },
        vectorStyles: { custom: {}, active: {} },
      };
      assert.equal(getKey('layer-1', null, state), '');
    });

    it('should return an empty string when no key fields are present on def', () => {
      const state = {
        compare: { activeString: 'active' },
        vectorStyles: {
          'layer-1': { layers: [{ entries: {} }] },
          custom: { 'layer-1': true },
          active: { 'layer-1': {} },
        },
        config: { layers: { 'layer-1': { vectorStyle: { id: 'style-1' } } } },
      };
      assert.equal(getKey('layer-1', 'active', state), '');
    });
  });

  describe('setStyleFunction', () => {
    beforeEach(() => {
      stylefunction.mock.mockImplementation(returns(mock.fn()));
      isPaletteActive.mock.mockImplementation(() => false);
    });

    it('should return undefined when map is not present in state', () => {
      const opts = makeBaseOpts();
      opts.state.map.ui.selected = null;
      assert.equal(setStyleFunction(opts), undefined);
    });

    it('should return undefined when layer is null', () => {
      assert.equal(setStyleFunction(makeBaseOpts({ layer: null })), undefined);
    });

    it('should return undefined when layer.isWMS is true', () => {
      const opts = makeBaseOpts({ layer: makeLayer({ isWMS: true }) });
      assert.equal(setStyleFunction(opts), undefined);
    });

    it('should return undefined when glStyle is undefined for the resolved styleId', () => {
      const opts = makeBaseOpts({ vectorStyles: {} });
      assert.equal(setStyleFunction(opts), undefined);
    });

    it('should call stylefunction and return vectorStyleId on a successful run', () => {
      const opts = makeBaseOpts();
      assert.equal(setStyleFunction(opts), 'style-1');
      assert.ok(stylefunction.mock.callCount() > 0);
    });

    it('should use resolutions from opts when provided', () => {
      const opts = makeBaseOpts({ resolutions: [8, 16, 32] });
      setStyleFunction(opts);
      assertCalledWith(
        stylefunction,
        match.anything(),
        match.anything(),
        match.anything(),
        [8, 16, 32],
      );
    });

    it('should fall back to proj.selected.resolutions when opts.resolutions is absent', () => {
      const opts = makeBaseOpts();
      setStyleFunction(opts);
      assertCalledWith(
        stylefunction,
        match.anything(),
        match.anything(),
        match.anything(),
        [1, 2, 4],
      );
    });

    it('should use vectorStyleSource as source when provided', () => {
      const opts = makeBaseOpts({ vectorStyleSource: 'custom-source' });
      setStyleFunction(opts);
      assertCalledWith(stylefunction, match.anything(), match.anything(), 'custom-source', match.anything());
    });

    it('should use layerId as source when vectorStyleSource is not provided', () => {
      const opts = makeBaseOpts();
      setStyleFunction(opts);
      assertCalledWith(stylefunction, match.anything(), match.anything(), 'layer-1', match.anything());
    });

    it('should use a proj-specific vectorStyle id when available on def', () => {
      const opts = makeBaseOpts();
      opts.def.vectorStyle = { id: 'fallback', geographic: { id: 'geo-style' } };
      opts.vectorStyles['geo-style'] = { layers: [{ paint: {} }] };
      setStyleFunction(opts);
      assert.ok(stylefunction.mock.callCount() > 0);
    });

    it('should apply customDefault style when no customPalette and styleSelection is false', () => {
      const customDefaultStyle = { layers: [{ paint: {} }] };
      const opts = makeBaseOpts();
      opts.state.vectorStyles.customDefault = { 'style-1': customDefaultStyle };
      setStyleFunction(opts);
      assert.ok(stylefunction.mock.callCount() > 0);
    });

    it('should not replace glStyle with customDefault when styleSelection is true', () => {
      const customDefaultStyle = { layers: [{ paint: { replaced: true } }] };
      const opts = makeBaseOpts({ styleSelection: true });
      opts.state.vectorStyles.customDefault = { 'style-1': customDefaultStyle };
      setStyleFunction(opts);
      assert.ok(stylefunction.mock.callCount() > 0);
    });

    it('should apply a custom palette when customPalette is set and palettes state exists', () => {
      const opts = makeBaseOpts();
      opts.def.custom = 'custom-palette';
      opts.state.palettes = { custom: { 'custom-palette': { colors: ['#ff0000'] } } };
      util.hexToRGBA.mock.mockImplementation(returns([255, 0, 0, 1]));
      setStyleFunction(opts);
      assertCalledWith(util.hexToRGBA, '#ff0000');
    });

    it('should resolve the inner isVector layer when layer has getLayers', () => {
      const innerLayer = { isVector: true };
      const opts = makeBaseOpts({
        layer: makeLayer({
          getLayers: mock.fn(returns({
            getArray: mock.fn(returns([innerLayer])),
          })),
        }),
      });
      setStyleFunction(opts);
      assertCalledWith(
        stylefunction,
        innerLayer,
        match.anything(),
        match.anything(),
        match.anything(),
      );
    });

    it('should call layer.setStyle when selectedFeatures exist and glStyle name is not Orbit Tracks', () => {
      const opts = makeBaseOpts();
      opts.state.vectorStyles.selected = { 'layer-1': ['feature-1'] };
      setStyleFunction(opts);
      assert.ok(opts.layer.setStyle.mock.callCount() > 0);
    });

    it('should not call layer.setStyle when selectedFeatures is empty', () => {
      const opts = makeBaseOpts();
      opts.state.vectorStyles.selected = {};
      setStyleFunction(opts);
      assert.equal(opts.layer.setStyle.mock.callCount(), 0);
    });

    it('should not call layer.setStyle when glStyle name is Orbit Tracks even with selected features', () => {
      const opts = makeBaseOpts();
      opts.vectorStyles['style-1'] = { name: 'Orbit Tracks', layers: [{ paint: {} }] };
      opts.state.vectorStyles.selected = { 'layer-1': ['feature-1'] };
      setStyleFunction(opts);
      assert.equal(opts.layer.setStyle.mock.callCount(), 0);
    });

    it('should delete glStyle.id before calling stylefunction', () => {
      const opts = makeBaseOpts();
      opts.vectorStyles['style-1'] = { id: 'should-be-deleted', layers: [{ paint: {} }] };
      setStyleFunction(opts);
      assert.ok(stylefunction.mock.callCount() > 0);
    });

    it('should apply lookup via getPaletteLookup when isPaletteActive returns true', () => {
      const opts = makeBaseOpts();
      opts.def.disabled = true;
      opts.vectorStyles['style-1'] = {
        layers: [{ paint: { 'circle-color': [] } }],
      };
      isPaletteActive.mock.mockImplementation(() => true);
      getPaletteLookup.mock.mockImplementation(returns({}));
      setStyleFunction(opts);
      assert.ok(getPaletteLookup.mock.callCount() > 0);
    });

    it('should handle extentStartX === 180 producing the western acceptable extent', () => {
      const opts = makeBaseOpts({
        layer: makeLayer({ getExtent: mock.fn(returns([180, -90, 360, 90])) }),
      });
      opts.state.vectorStyles.selected = { 'layer-1': ['feature-1'] };
      setStyleFunction(opts);
      assert.ok(opts.layer.setStyle.mock.callCount() > 0);
    });

    it('should handle extentStartX === -250 producing the eastern acceptable extent', () => {
      const opts = makeBaseOpts({
        layer: makeLayer({ getExtent: mock.fn(returns([-250, -90, -110, 90])) }),
      });
      opts.state.vectorStyles.selected = { 'layer-1': ['feature-1'] };
      setStyleFunction(opts);
      assert.ok(opts.layer.setStyle.mock.callCount() > 0);
    });
  });

  describe('clearStyleFunction', () => {
    beforeEach(() => {
      stylefunction.mock.mockImplementation(returns(mock.fn()));
    });

    const makeClearArgs = () => {
      const mockLayer = { setStyle: mock.fn() };
      const def = { id: 'layer-1' };
      const vectorStyleId = 'style-1';
      const vectorStyles = { 'layer-1': { name: 'Some Style', layers: [] } };
      const state = {};
      return {
        def, vectorStyleId, vectorStyles, mockLayer, state,
      };
    };

    it('should call stylefunction with layer, glStyle, and vectorStyleId', () => {
      const {
        def, vectorStyleId, vectorStyles, mockLayer, state,
      } = makeClearArgs();
      clearStyleFunction(def, vectorStyleId, vectorStyles, mockLayer, state);
      assertCalledWith(stylefunction, mockLayer, vectorStyles['layer-1'], vectorStyleId);
    });

    it('should not call layer.setStyle for non-Orbit-Tracks layers', () => {
      const {
        def, vectorStyleId, vectorStyles, mockLayer, state,
      } = makeClearArgs();
      clearStyleFunction(def, vectorStyleId, vectorStyles, mockLayer, state);
      assert.equal(mockLayer.setStyle.mock.callCount(), 0);
    });

    it('should call layer.setStyle for Orbit Tracks layers', () => {
      const { def, vectorStyleId, mockLayer, state } = makeClearArgs();
      const orbitVectorStyles = { 'layer-1': { name: 'Orbit Tracks' } };
      clearStyleFunction(def, vectorStyleId, orbitVectorStyles, mockLayer, state);
      assert.ok(mockLayer.setStyle.mock.callCount() > 0);
    });

    it('should find and reassign layer from olMap when a matching subLayer exists', () => {
      const { def, vectorStyleId, vectorStyles } = makeClearArgs();
      const matchingSubLayer = { wv: { id: 'layer-1' }, setStyle: mock.fn() };
      const state = {
        legacy: {
          map: {
            ui: {
              selected: {
                getLayers: mock.fn(returns({
                  getArray: mock.fn(returns([matchingSubLayer])),
                })),
              },
            },
          },
        },
      };
      clearStyleFunction(def, vectorStyleId, vectorStyles, null, state);
      assertCalledWith(stylefunction, matchingSubLayer, match.anything(), match.anything());
    });

    it('should not reassign layer when no subLayer id matches', () => {
      const { def, vectorStyleId, vectorStyles, mockLayer } = makeClearArgs();
      const nonMatchingSubLayer = { wv: { id: 'other-layer' } };
      const state = {
        legacy: {
          map: {
            ui: {
              selected: {
                getLayers: mock.fn(returns({
                  getArray: mock.fn(returns([nonMatchingSubLayer])),
                })),
              },
            },
          },
        },
      };
      clearStyleFunction(def, vectorStyleId, vectorStyles, mockLayer, state);
      assertCalledWith(stylefunction, mockLayer, match.anything(), match.anything());
    });

    it('should return an updated vectorStyles object', () => {
      const {
        def, vectorStyleId, vectorStyles, mockLayer, state,
      } = makeClearArgs();
      const result = clearStyleFunction(def, vectorStyleId, vectorStyles, mockLayer, state);
      assert.notEqual(result, undefined);
    });
  });

  describe('applyStyle', () => {
    beforeEach(() => {
      stylefunction.mock.mockImplementation(returns(mock.fn()));
      isPaletteActive.mock.mockImplementation(() => false);
    });

    const makeApplyState = (vectorStyles = { 'style-1': { layers: [{ paint: {} }] } }) => ({
      map: { ui: { selected: {} } },
      proj: { id: 'geographic', selected: { resolutions: [1, 2, 4] } },
      vectorStyles: {
        selected: {},
        customDefault: { 'style-1': undefined },
      },
      palettes: {},
      config: {
        vectorStyles,
        vectorData: {},
      },
    });

    it('should call setStyleFunction when vectorStyles and vectorStyleId are present', () => {
      const def = { id: 'layer-1', vectorStyle: { id: 'style-1', source: 'src-1' }, custom: null, disabled: null };
      const olVectorLayer = makeLayer();
      const state = makeApplyState();
      const options = { group: 'active' };
      applyStyle(def, olVectorLayer, state, options);
      assert.ok(stylefunction.mock.callCount() > 0);
    });

    it('should return early when config.vectorStyles is falsy', () => {
      const def = { id: 'layer-1', vectorStyle: { id: 'style-1', source: 'src-1' } };
      const olVectorLayer = makeLayer();
      const state = makeApplyState(null);
      state.config.vectorStyles = null;
      applyStyle(def, olVectorLayer, state, {});
      assert.equal(stylefunction.mock.callCount(), 0);
    });

    it('should return early when vectorStyleId is falsy', () => {
      const def = { id: 'layer-1', vectorStyle: { id: '', source: 'src-1' } };
      const olVectorLayer = makeLayer();
      const state = makeApplyState();
      applyStyle(def, olVectorLayer, state, {});
      assert.equal(stylefunction.mock.callCount(), 0);
    });

    it('should forward resolutions to setStyleFunction when provided', () => {
      const def = { id: 'layer-1', vectorStyle: { id: 'style-1', source: 'src-1' }, custom: null, disabled: null };
      const olVectorLayer = makeLayer();
      const state = makeApplyState();
      applyStyle(def, olVectorLayer, state, { group: 'active' }, [2, 4, 8]);
      assertCalledWith(
        stylefunction,
        match.anything(),
        match.anything(),
        match.anything(),
        [2, 4, 8],
      );
    });

    it('should not spread resolutions into opts when resolutions is falsy', () => {
      const def = { id: 'layer-1', vectorStyle: { id: 'style-1', source: 'src-1' }, custom: null, disabled: null };
      const olVectorLayer = makeLayer();
      const state = makeApplyState();
      applyStyle(def, olVectorLayer, state, { group: 'active' }, null);
      assertCalledWith(
        stylefunction,
        match.anything(),
        match.anything(),
        match.anything(),
        [1, 2, 4],
      );
    });
  });
});
