/* eslint-disable new-cap */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, match } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';

mock.module('./selectors', {
  cache: true,
  exports: {
    getVectorLayers: mock.fn(),
    setStyleFunction: mock.fn(),
  },
});
mock.module('../compare/util', {
  cache: true,
  exports: {
    isFromActiveCompareRegion: mock.fn(),
  },
});
mock.module('ol/style', {
  cache: true,
  exports: {
    default: (() => {
      const mockStroke = mock.fn(function () {
        this.setColor = mock.fn(); this.setWidth = mock.fn();
      });
      const mockFill = mock.fn(function () {
        this.getColor = mock.fn(() => 'rgba(255,0,0,1)'); this.setColor = mock.fn();
      });
      const mockCircle = mock.fn(function () {
        this.getRadius = mock.fn(() => 5);
        this.getFill = mock.fn(returns(new mockFill()));
      });
      const mockStyle = mock.fn(function (opts) {
        this.opts = opts;
        this.getImage = mock.fn(returns(new mockCircle()));
        this.getFill = mock.fn(returns(new mockFill()));
        this.getStroke = mock.fn(returns(new mockStroke()));
        this.getText = mock.fn(() => null);
      });
      return {
        Stroke: mockStroke,
        Fill: mockFill,
        Circle: mockCircle,
        Style: mockStyle,
      };
    })(),
  },
});

const {
  getVectorStyleAttributeArray,
  getMinValue,
  getMaxValue,
  isConditional,
  adjustCircleRadius,
  selectedCircleStyle,
  selectedPolygonStyle,
  offsetLineStringStyle,
  selectedStyleFunction,
  getConditionalColors,
  getPaletteForStyle,
  isFeatureInRenderableArea,
  onMapClickGetVectorFeatures,
  updateVectorSelection,
} = require('./util');
const { getVectorLayers, setStyleFunction } = require('./selectors');
const { isFromActiveCompareRegion } = require('../compare/util');
const { Style, Circle } = require('ol/style');

describe('util.js', () => {
  afterEach(() => {
    clearAllMocks();
  });

  describe('getVectorStyleAttributeArray', () => {
    it('should return an empty array when no attributes are set', () => {
      assert.deepEqual(getVectorStyleAttributeArray({}), []);
    });

    it('should include a style entry when custom is set', () => {
      const result = getVectorStyleAttributeArray({ custom: 'my-palette' });
      assertContainsEqual(result, { id: 'style', value: 'my-palette' });
    });

    it('should include a min entry when min is set to a truthy value', () => {
      const result = getVectorStyleAttributeArray({ min: 5 });
      assertContainsEqual(result, { id: 'min', value: 5 });
    });

    it('should include a max entry when max is set', () => {
      const result = getVectorStyleAttributeArray({ max: 100 });
      assertContainsEqual(result, { id: 'max', value: 100 });
    });

    it('should include all three entries when all attributes are set', () => {
      const result = getVectorStyleAttributeArray({ custom: 'pal', min: 1, max: 99 });
      assert.equal(result.length, 3);
      assertContainsEqual(result, { id: 'style', value: 'pal' });
      assertContainsEqual(result, { id: 'min', value: 1 });
      assertContainsEqual(result, { id: 'max', value: 99 });
    });

    it('should not include min when min is 0 (falsy)', () => {
      const result = getVectorStyleAttributeArray({ min: 0 });
      assert.equal(result.find((e) => e.id === 'min'), undefined);
    });

    it('should use id "style" for the custom key entry', () => {
      const result = getVectorStyleAttributeArray({ custom: 'x' });
      assert.equal(result[0].id, 'style');
    });
  });

  describe('getMinValue', () => {
    it('should return the first element of an array', () => {
      assert.equal(getMinValue([10, 20, 30]), 10);
    });

    it('should return the value directly when not an array', () => {
      assert.equal(getMinValue(42), 42);
    });

    it('should return the first element of a single-element array', () => {
      assert.equal(getMinValue([7]), 7);
    });

    it('should return the value when it is 0', () => {
      assert.equal(getMinValue(0), 0);
    });
  });

  describe('getMaxValue', () => {
    it('should return the last element of an array', () => {
      assert.equal(getMaxValue([10, 20, 30]), 30);
    });

    it('should return the value directly when not an array', () => {
      assert.equal(getMaxValue(99), 99);
    });

    it('should return the only element of a single-element array', () => {
      assert.equal(getMaxValue([5]), 5);
    });

    it('should return the value when it is 0', () => {
      assert.equal(getMaxValue(0), 0);
    });
  });

  describe('isConditional', () => {
    it('should return true when the first element is "case"', () => {
      assert.equal(isConditional(['case', 'a', 'b']), true);
    });

    it('should return false when the first element is not "case"', () => {
      assert.equal(isConditional(['match', 'a', 'b']), false);
    });

    it('should return false when the item is not an array', () => {
      assert.equal(isConditional('case'), false);
    });

    it('should return false for an empty array', () => {
      assert.equal(isConditional([]), false);
    });

    it('should return false for null', () => {
      assert.equal(isConditional(null), false);
    });
  });

  describe('adjustCircleRadius', () => {
    it('should return a new Style with radius scaled by 0.6', () => {
      const mockImage = { getRadius: mock.fn(() => 10), getFill: mock.fn(() => 'fill') };
      const style = { getImage: mock.fn(returns(mockImage)) };
      const result = adjustCircleRadius(style);
      assertCalledWith(Circle, match.objectContaining({ radius: 6 }));
      assert.ok(Style.mock.callCount() > 0);
      assert.notEqual(result, undefined);
    });
  });

  describe('selectedCircleStyle', () => {
    it('should return a new Style when fill is present', () => {
      const mockFillInstance = { getColor: mock.fn(() => 'rgba(255,0,0,1)') };
      const mockImage = {
        getRadius: mock.fn(() => 5),
        getFill: mock.fn(returns(mockFillInstance)),
      };
      const style = { getImage: mock.fn(returns(mockImage)) };
      const result = selectedCircleStyle(style, 3);
      assertCalledWith(Circle, match.objectContaining({ radius: 15 }));
      assert.notEqual(result, undefined);
    });

    it('should return the original style when fill is null', () => {
      const mockImage = {
        getRadius: mock.fn(() => 5),
        getFill: mock.fn(() => null),
      };
      const style = { getImage: mock.fn(returns(mockImage)) };
      const result = selectedCircleStyle(style);
      assert.equal(result, style);
    });

    it('should use default size of 2 when size is not provided', () => {
      const mockFillInstance = { getColor: mock.fn(() => 'rgba(0,0,255,1)') };
      const mockImage = {
        getRadius: mock.fn(() => 4),
        getFill: mock.fn(returns(mockFillInstance)),
      };
      const style = { getImage: mock.fn(returns(mockImage)) };
      selectedCircleStyle(style);
      assertCalledWith(Circle, match.objectContaining({ radius: 8 }));
    });
  });

  describe('selectedPolygonStyle', () => {
    it('should set stroke color to white and width to 0.5 and return the style', () => {
      const mockStrokeInstance = { setColor: mock.fn(), setWidth: mock.fn() };
      const mockFillInstance = { getColor: mock.fn(() => 'rgba(0,0,0,1)'), setColor: mock.fn() };
      const style = {
        getFill: mock.fn(returns(mockFillInstance)),
        getStroke: mock.fn(returns(mockStrokeInstance)),
      };
      const result = selectedPolygonStyle(style);
      assertCalledWith(mockStrokeInstance.setColor, 'white');
      assertCalledWith(mockStrokeInstance.setWidth, 0.5);
      assert.equal(result, style);
    });

    it('should update the fill color with 0.5 opacity', () => {
      const mockStrokeInstance = { setColor: mock.fn(), setWidth: mock.fn() };
      const mockFillInstance = { getColor: mock.fn(() => 'rgba(10,20,30,1)'), setColor: mock.fn() };
      const style = {
        getFill: mock.fn(returns(mockFillInstance)),
        getStroke: mock.fn(returns(mockStrokeInstance)),
      };
      selectedPolygonStyle(style);
      assertCalledWith(mockFillInstance.setColor, 'rgba(10,20,30,0.5)');
    });
  });

  describe('offsetLineStringStyle', () => {
    it('should call setOffsetX(25) on text when present', () => {
      const mockText = { setOffsetX: mock.fn() };
      const style = { getText: mock.fn(returns(mockText)) };
      offsetLineStringStyle({}, [style]);
      assertCalledWith(mockText.setOffsetX, 25);
    });

    it('should not throw when style has no text', () => {
      const style = { getText: mock.fn(() => null) };
      assert.doesNotThrow(() => offsetLineStringStyle({}, [style]));
    });

    it('should return the mapped array of styles', () => {
      const style = { getText: mock.fn(() => null) };
      const result = offsetLineStringStyle({}, [style]);
      assert.deepEqual(result, [style]);
    });

    it('should process multiple styles', () => {
      const mockText = { setOffsetX: mock.fn() };
      const styleA = { getText: mock.fn(returns(mockText)) };
      const styleB = { getText: mock.fn(() => null) };
      offsetLineStringStyle({}, [styleA, styleB]);
      assert.equal(mockText.setOffsetX.mock.callCount(), 1);
    });
  });

  describe('selectedStyleFunction', () => {
    it('should return the styleArray unchanged when its length is not 1', () => {
      const styleArray = ['a', 'b'];
      assert.equal(selectedStyleFunction({}, styleArray), styleArray);
    });

    it('should call selectedCircleStyle path for Point geometry', () => {
      const mockFillInstance = { getColor: mock.fn(() => 'rgba(0,0,0,1)') };
      const mockImage = {
        getRadius: mock.fn(() => 5),
        getFill: mock.fn(returns(mockFillInstance)),
      };
      const style = { getImage: mock.fn(returns(mockImage)) };
      const feature = { getGeometry: mock.fn(returns({ getType: mock.fn(() => 'Point') })) };
      const result = selectedStyleFunction(feature, [style], 2);
      assert.equal(result.length, 1);
    });

    it('should call selectedPolygonStyle path for Polygon geometry', () => {
      const mockStrokeInstance = { setColor: mock.fn(), setWidth: mock.fn() };
      const mockFillInstance = { getColor: mock.fn(() => 'rgba(0,0,0,1)'), setColor: mock.fn() };
      const style = {
        getFill: mock.fn(returns(mockFillInstance)),
        getStroke: mock.fn(returns(mockStrokeInstance)),
        getImage: mock.fn(() => null),
      };
      const feature = { getGeometry: mock.fn(returns({ getType: mock.fn(() => 'Polygon') })) };
      const result = selectedStyleFunction(feature, [style]);
      assert.equal(result.length, 1);
    });

    it('should return the style unchanged for unsupported geometry types', () => {
      const style = { getImage: mock.fn() };
      const feature = { getGeometry: mock.fn(returns({ getType: mock.fn(() => 'LineString') })) };
      const result = selectedStyleFunction(feature, [style]);
      assert.equal(result[0], style);
    });
  });

  describe('getConditionalColors', () => {
    it('should extract colors and labels from a valid conditional expression', () => {
      const properColor = ['case', [null, null, 'Label A'], '#ff0000'];
      const result = getConditionalColors(properColor);
      assert.ok(result.colors.includes('#ff0000'));
      assert.ok(result.labels.includes('Label A'));
    });

    it('should add a Default label for an odd trailing element', () => {
      const input = ['case', [null, null, 'Cat'], '#aabbcc', '#ffffff'];
      const result = getConditionalColors(input);
      assert.ok(result.labels.includes('Default'));
      assert.ok(result.colors.includes('#ffffff'));
    });

    it('should warn for an irregular pair (non-string second)', () => {
      const consoleSpy = mock.method(console, 'warn', () => {});
      const input = ['case', 42, 43];
      getConditionalColors(input);
      assertCalledWith(consoleSpy, 'Irregular conditional');
      consoleSpy.mock.restore();
    });

    it('should return empty arrays for an input with only the case keyword removed', () => {
      const input = ['case'];
      const result = getConditionalColors(input);
      assert.deepEqual(result.colors, []);
      assert.deepEqual(result.labels, []);
    });
  });

  describe('getPaletteForStyle', () => {
    it('should return a classification palette for a non-conditional line-color', () => {
      const layer = { id: 'layer-1', title: 'My Layer' };
      const styleObj = { layers: [{ paint: { 'line-color': '#ff0000' } }] };
      const result = getPaletteForStyle(layer, styleObj);
      assert.equal(result.length, 1);
      assert.equal(result[0].type, 'classification');
      assert.ok(result[0].colors.includes('#ff0000'));
      assert.ok(result[0].tooltips.includes('My Layer'));
      assert.equal(result[0].id, 'layer-10_legend');
    });

    it('should use circle-color when line-color is absent', () => {
      const layer = { id: 'layer-2', title: 'Circle Layer' };
      const styleObj = { layers: [{ paint: { 'circle-color': '#00ff00' } }] };
      const result = getPaletteForStyle(layer, styleObj);
      assert.ok(result[0].colors.includes('#00ff00'));
    });

    it('should use fill-color when line-color and circle-color are absent', () => {
      const layer = { id: 'layer-3', title: 'Fill Layer' };
      const styleObj = { layers: [{ paint: { 'fill-color': '#0000ff' } }] };
      const result = getPaletteForStyle(layer, styleObj);
      assert.ok(result[0].colors.includes('#0000ff'));
    });

    it('should extract conditional colors when the color is a conditional expression', () => {
      const layer = { id: 'layer-4', title: 'Cond Layer' };
      const color = ['case', [null, null, 'Cat A'], '#aabbcc', '#ffffff'];
      const styleObj = { layers: [{ paint: { 'line-color': color } }] };
      const result = getPaletteForStyle(layer, styleObj);
      assert.ok(result[0].colors.length > 0);
    });

    it('should include the layer title and id in the result', () => {
      const layer = { id: 'abc', title: 'ABC Layer' };
      const styleObj = { layers: [{ paint: { 'line-color': '#123456' } }] };
      const result = getPaletteForStyle(layer, styleObj);
      assert.equal(result[0].title, 'ABC Layer');
      assert.equal(result[0].id, 'abc0_legend');
    });
  });

  describe('isFeatureInRenderableArea', () => {
    it('should use acceptableExtent bounds when provided', () => {
      assert.equal(isFeatureInRenderableArea(10, 0, [-180, -90, 180, 90]), true);
    });

    it('should return false when lon is outside acceptableExtent', () => {
      assert.equal(isFeatureInRenderableArea(200, 0, [-180, -90, 180, 90]), false);
    });

    it('should return true for wrap=-1 when lon is between 180 and 250', () => {
      assert.equal(isFeatureInRenderableArea(200, -1, null), true);
    });

    it('should return false for wrap=-1 when lon is not in range', () => {
      assert.equal(isFeatureInRenderableArea(100, -1, null), false);
    });

    it('should return true for wrap=1 when lon is between -250 and -180', () => {
      assert.equal(isFeatureInRenderableArea(-200, 1, null), true);
    });

    it('should return false for wrap=1 when lon is not in range', () => {
      assert.equal(isFeatureInRenderableArea(-100, 1, null), false);
    });

    it('should return false when wrap is 0 and no acceptableExtent', () => {
      assert.equal(isFeatureInRenderableArea(10, 0, null), false);
    });
  });

  describe('onMapClickGetVectorFeatures', () => {
    const makeState = (overrides = {}) => ({
      config: {},
      compare: { activeString: 'active' },
      screenSize: { screenWidth: 1200, screenHeight: 800, isMobileDevice: false },
      ...overrides,
    });

    const makeMap = (features = []) => ({
      forEachFeatureAtPixel: mock.fn((pixels, cb) => {
        features.forEach((pair) => cb(pair[0], pair[1]));
      }),
    });

    it('should return all required keys in the result object', () => {
      const map = makeMap();
      const result = onMapClickGetVectorFeatures([100, 200], map, makeState(), 0, 445);
      assert.ok('selected' in result);
      assert.ok('metaArray' in result);
      assert.ok('offsetLeft' in result);
      assert.ok('offsetTop' in result);
      assert.ok('isCoordinatesMarker' in result);
      assert.ok('modalShouldFollowClicks' in result);
      assert.ok('exceededLengthLimit' in result);
    });

    it('should return isCoordinatesMarker true when the coordinates marker feature is clicked', () => {
      const markerFeature = { getId: mock.fn(() => 'coordinates-map-marker') };
      const map = makeMap([[markerFeature, {}]]);
      const result = onMapClickGetVectorFeatures([100, 200], map, makeState(), 0, 445);
      assert.equal(result.isCoordinatesMarker, true);
    });

    it('should set exceededLengthLimit when more than desktop limit features are at pixel', () => {
      const makeFeat = () => ({
        getId: mock.fn(() => null),
        getGeometry: mock.fn(returns({ getType: mock.fn(() => 'Point') })),
        getProperties: mock.fn(returns({})),
      });
      const makeLayerWv = (id) => ({
        wv: {
          def: {
            id,
            title: `Layer ${id}`,
            vectorData: { id: 'vd1' },
            clickDisabledFeatures: [],
            modalShouldFollowClicks: false,
          },
          group: 'active',
        },
      });
      isFromActiveCompareRegion.mock.mockImplementation(() => true);
      const featurePairs = Array.from({ length: 13 }, (_, i) => {
        const f = makeFeat();
        f.getId.mock.mockImplementation(returns(`feature-${i}`));
        return [f, makeLayerWv(`layer-${i}`)];
      });
      const map = makeMap(featurePairs);
      const state = makeState({
        config: {
          vectorData: { vd1: { mvt_properties: [] } },
        },
      });
      const result = onMapClickGetVectorFeatures([100, 200], map, state, 0, 445);
      assert.equal(result.exceededLengthLimit, true);
    });

    it('should compute offsetLeft and offsetTop from pixel position', () => {
      const map = makeMap();
      const result = onMapClickGetVectorFeatures([600, 400], map, makeState(), 0, 445);
      assert.equal(typeof result.offsetLeft, 'number');
      assert.equal(typeof result.offsetTop, 'number');
    });

    it('should use mobile limits when isMobileDevice is true', () => {
      const map = makeMap();
      const result = onMapClickGetVectorFeatures(
        [100, 200],
        map,
        makeState({ screenSize: { screenWidth: 400, screenHeight: 700, isMobileDevice: true } }),
        0,
        250,
      );
      assert.ok('exceededLengthLimit' in result);
    });
  });

  describe('updateVectorSelection', () => {
    const makeState = (layers = []) => ({
      config: {
        vectorStyles: {},
        layers: layers.reduce((acc, l) => ({ ...acc, [l.id]: l }), {}),
      },
      map: {
        ui: {
          selected: {
            getLayers: mock.fn(returns({ getArray: mock.fn(returns([])) })),
          },
        },
      },
    });

    beforeEach(() => {
      getVectorLayers.mock.mockImplementation(returns([]));
    });

    it('should call setStyleFunction for each key in selectionObj', () => {
      const layerDef = { id: 'layer-1', vectorStyle: { id: 'style-1' } };
      const state = makeState([layerDef]);
      const olLayer = { wv: { id: 'layer-1' } };
      getVectorLayers.mock.mockImplementation(returns([olLayer]));
      updateVectorSelection({ 'layer-1': ['f1'] }, {}, [layerDef], 'select', state);
      assert.ok(setStyleFunction.mock.callCount() > 0);
    });

    it('should call setStyleFunction for each key in lastSelectionObj', () => {
      const layerDef = { id: 'layer-1', vectorStyle: { id: 'style-1' } };
      const state = makeState([layerDef]);
      const olLayer = { wv: { id: 'layer-1' } };
      getVectorLayers.mock.mockImplementation(returns([olLayer]));
      updateVectorSelection({}, { 'layer-1': ['f1'] }, [layerDef], 'deselect', state);
      assert.ok(setStyleFunction.mock.callCount() > 0);
    });

    it('should not call setStyleFunction when def is not found in layers', () => {
      const state = makeState([]);
      updateVectorSelection({ 'missing-layer': ['f1'] }, {}, [], 'select', state);
      assert.equal(setStyleFunction.mock.callCount(), 0);
    });

    it('should delete matching keys from lastSelection when they appear in selectionObj', () => {
      const layerDef = { id: 'layer-1', vectorStyle: { id: 'style-1' } };
      const state = makeState([layerDef]);
      const olLayer = { wv: { id: 'layer-1' } };
      getVectorLayers.mock.mockImplementation(returns([olLayer]));
      const lastSelection = { 'layer-1': ['f1'] };
      updateVectorSelection({ 'layer-1': ['f2'] }, lastSelection, [layerDef], 'select', state);
      assert.equal(lastSelection['layer-1'], undefined);
    });
  });
});
