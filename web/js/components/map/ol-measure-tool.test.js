import { describe, it, before, after, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertMatches, match } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { createElement } from 'react';
import { render, act } from '@testing-library/react';

let mockDrawCallbacks = {};

mock.module('react-redux', {
  cache: true,
  exports: {
    connect: (mapStateToProps, mapDispatchToProps) => {
      globalThis.measureConnectArgs = { mapStateToProps, mapDispatchToProps };
      return (Component) => Component;
    },
  },
});
mock.module('../measure-tool/util', {
  cache: true,
  exports: {
    transformLineStringArc: mock.fn((g) => g),
    transformPolygonArc: mock.fn((g) => g),
    downloadGeoJSON: mock.fn(),
  },
});
mock.module('../measure-tool/measure-tooltip', {
  cache: true,
  exports: {
    default: (props) => {
      mockTooltipProps = props;
      return null;
    },
  },
});
mock.module('../../modules/location-search/util', {
  cache: true,
  exports: {
    areCoordinatesWithinExtent: mock.fn(() => true),
  },
});
mock.module('ol/Observable', { cache: true, exports: { unByKey: mock.fn() } });
mock.module('ol/proj', { cache: true, exports: { transform: mock.fn((coord) => coord) } });
mock.module('ol/Overlay', { cache: true, exports: { default: mock.fn() } });
mock.module('ol/interaction', {
  cache: true,
  exports: {
    Draw: mock.fn(() => ({
      on: mock.fn((evt, cb) => { mockDrawCallbacks[evt] = cb; }),
      off: mock.fn(),
    })),
  },
});
mock.module('ol/layer', {
  cache: true,
  exports: {
    Vector: mock.fn(() => ({ setMap: mock.fn() })),
  },
});
mock.module('ol/source', {
  cache: true,
  exports: {
    Vector: mock.fn(() => ({ removeFeature: mock.fn(), wrapX: false })),
  },
});
mock.module('ol/style', {
  cache: true,
  exports: {
    Circle: mock.fn(),
    Fill: mock.fn(),
    Stroke: mock.fn(),
    Style: mock.fn(),
  },
});
mock.module('ol/geom', {
  cache: true,
  exports: {
    LineString: mock.fn(),
    Polygon: mock.fn(),
  },
});
mock.module('../../modules/measure/actions', {
  cache: true,
  exports: {
    toggleMeasureActive: mock.fn((v) => ({ type: 'TOGGLE_MEASURE', payload: v })),
    updateMeasurements: mock.fn((m) => ({ type: 'UPDATE_MEASUREMENTS', payload: m })),
  },
});

const { default: OlMeasureTool } = require('./ol-measure-tool');
const { default: util } = require('../../util/util');
const {
  transformLineStringArc,
  transformPolygonArc,
  downloadGeoJSON,
} = require('../measure-tool/util');
const { areCoordinatesWithinExtent } = require('../../modules/location-search/util');
const { unByKey: OlObservableUnByKey } = require('ol/Observable');
const { LineString: OlLineString, Polygon: OlPolygon } = require('ol/geom');
const { Draw: OlDraw } = require('ol/interaction');
const { Vector: OlVectorLayer } = require('ol/layer');
const OlOverlay = require('ol/Overlay');
const {
  MEASURE_DISTANCE,
  MEASURE_AREA,
  MEASURE_CLEAR,
  MEASURE_DOWNLOAD_GEOJSON,
  MAP_DISABLE_CLICK_ZOOM,
  MAP_ENABLE_CLICK_ZOOM,
} = require('../../util/constants');
const { CRS } = require('../../modules/map/constants');

let mockTooltipProps = null;

const { events } = util;

let overlayCount = 0;

let featureCount = 0;

let capturedMeasurements = null;

const makeOlMap = () => ({
  addInteraction: mock.fn(),
  removeInteraction: mock.fn(),
  addOverlay: mock.fn(),
  removeOverlay: mock.fn(),
  on: mock.fn(() => ({ key: 'listener' })),
  un: mock.fn(),
  getCoordinateFromPixel: mock.fn(() => [0, 0]),
});

const makeMap = (olMap) => ({
  rendered: true,
  ui: {
    proj: {
      geographic: olMap,
      arctic: olMap,
      antarctic: olMap,
    },
  },
});

const defaultProjections = [CRS.GEOGRAPHIC, CRS.ARCTIC, CRS.ANTARCTIC];

const buildProps = (overrides = {}) => {
  const olMap = overrides.olMap !== undefined ? overrides.olMap : makeOlMap();
  const userUpdate = overrides.updateMeasurements || mock.fn();
  return {
    olMap,
    map: overrides.map !== undefined ? overrides.map : makeMap(olMap),
    crs: CRS.GEOGRAPHIC,
    unitOfMeasure: 'km',
    toggleMeasureActive: mock.fn(),
    projections: defaultProjections,
    proj: { selected: { crs: CRS.GEOGRAPHIC } },
    ...overrides,
    updateMeasurements: (measurements) => {
      capturedMeasurements = measurements;
      userUpdate(measurements);
    },
  };
};

const renderTool = (overrides = {}) => {
  const props = buildProps(overrides);
  let result;
  act(() => {
    result = render(createElement(OlMeasureTool, props));
  });
  return { ...result, props, olMap: props.olMap };
};

const rerenderTool = (rerender, props) => {
  act(() => { rerender(createElement(OlMeasureTool, props)); });
};

const trigger = (eventName, ...args) => {
  act(() => { events.trigger(eventName, ...args); });
};

const makeLineGeometry = (lastCoord = [10, 20]) => {
  const geom = Object.create(OlLineString.prototype);
  geom.on = mock.fn();
  geom.getLastCoordinate = mock.fn(() => lastCoord);
  geom.changed = mock.fn();
  return geom;
};

const makePolygonGeometry = (interiorCoord = [5, 5]) => {
  const geom = Object.create(OlPolygon.prototype);
  geom.on = mock.fn();
  geom.getInteriorPoint = mock.fn(() => ({ getCoordinates: () => interiorCoord }));
  geom.changed = mock.fn();
  return geom;
};

const makeFeature = (geometry) => {
  featureCount += 1;
  return { getGeometry: mock.fn(() => geometry), ol_uid: `feat-${featureCount}` };
};

const originalConsoleError = console.error;

before(() => {
  mock.method(console, 'error', (...args) => {
    const msg = typeof args[0] === 'string' ? args[0] : '';
    if (msg.includes('already been passed to createRoot')) return;
    originalConsoleError(...args);
  });
});

after(() => {
  console.error.mock.restore();
});

beforeEach(() => {
  clearAllMocks();
  mockDrawCallbacks = {};
  mockTooltipProps = null;

  OlOverlay.mock.mockImplementation(() => {
    overlayCount += 1;
    const element = document.createElement('div');
    return {
      ol_uid: `overlay-${overlayCount}`,
      element,
      setOffset: mock.fn(),
      setPosition: mock.fn(),
      getElement: () => element,
    };
  });
});

afterEach(() => {
  if (capturedMeasurements) {
    Object.keys(capturedMeasurements).forEach((key) => {
      capturedMeasurements[key] = {};
    });
  }
});

describe('OlMeasureTool', () => {
  describe('rendering', () => {
    it('renders null (no DOM output)', () => {
      const { container } = renderTool();
      assert.equal(container.firstChild, null);
    });

    it('does not throw when map and olMap are null', () => {
      assert.doesNotThrow(() => renderTool({ map: null, olMap: null }));
    });

    it('does not throw with an empty projections list', () => {
      assert.doesNotThrow(() => renderTool({ projections: [] }));
    });
  });

  describe('event registration', () => {
    it('registers all four measure event handlers when the map is rendered', () => {
      const onSpy = mock.method(events, 'on');
      renderTool();
      const registered = onSpy.mock.calls.map((call) => call.arguments).map(([evt]) => evt);
      assertMatches(registered, match.arrayContaining([
        MEASURE_DISTANCE, MEASURE_AREA, MEASURE_CLEAR, MEASURE_DOWNLOAD_GEOJSON,
      ]));
      onSpy.mock.restore();
    });

    it('does not register handlers when map.rendered is false', () => {
      const olMap = makeOlMap();
      const onSpy = mock.method(events, 'on');
      renderTool({
        olMap,
        map: {
          rendered: false,
          ui: { proj: { geographic: olMap, arctic: olMap, antarctic: olMap } },
        },
      });
      const registered = onSpy.mock.calls.map((call) => call.arguments).map(([evt]) => evt);
      assert.ok(!registered.includes(MEASURE_DISTANCE));
      onSpy.mock.restore();
    });

    it('deregisters the measure event handlers on unmount', () => {
      const offSpy = mock.method(events, 'off');
      const { unmount } = renderTool();
      act(() => { unmount(); });
      const deregistered = offSpy.mock.calls.map((call) => call.arguments).map(([evt]) => evt);
      assertMatches(deregistered, match.arrayContaining([
        MEASURE_DISTANCE, MEASURE_AREA, MEASURE_CLEAR, MEASURE_DOWNLOAD_GEOJSON,
      ]));
      offSpy.mock.restore();
    });
  });

  describe('distance measurement', () => {
    it('adds a Draw interaction of type LineString', () => {
      const { olMap } = renderTool();
      trigger(MEASURE_DISTANCE);
      assert.ok(olMap.addInteraction.mock.callCount() > 0);
      assert.equal(OlDraw.mock.calls.at(-1).arguments[0].type, 'LineString');
    });

    it('activates measure mode and adds the tooltip overlay', () => {
      const toggleMeasureActive = mock.fn();
      const { olMap } = renderTool({ toggleMeasureActive });
      trigger(MEASURE_DISTANCE);
      assertCalledWith(toggleMeasureActive, true);
      assert.ok(olMap.addOverlay.mock.callCount() > 0);
    });

    it('registers a contextmenu listener on the map', () => {
      const { olMap } = renderTool();
      trigger(MEASURE_DISTANCE);
      assertCalledWith(olMap.on, 'contextmenu', match.any(Function));
    });

    it('removes the previous Draw interaction when restarted', () => {
      const { olMap } = renderTool();
      trigger(MEASURE_DISTANCE);
      olMap.removeInteraction.mock.resetCalls();
      trigger(MEASURE_DISTANCE);
      assert.ok(olMap.removeInteraction.mock.callCount() > 0);
    });
  });

  describe('area measurement', () => {
    it('adds a Draw interaction of type Polygon', () => {
      const { olMap } = renderTool();
      trigger(MEASURE_AREA);
      assert.ok(olMap.addInteraction.mock.callCount() > 0);
      assert.equal(OlDraw.mock.calls.at(-1).arguments[0].type, 'Polygon');
    });

    it('activates measure mode', () => {
      const toggleMeasureActive = mock.fn();
      renderTool({ toggleMeasureActive });
      trigger(MEASURE_AREA);
      assertCalledWith(toggleMeasureActive, true);
    });
  });

  describe('Draw condition function', () => {
    it('checks coordinates against the projection extent', () => {
      const { olMap } = renderTool();
      trigger(MEASURE_DISTANCE);
      const { condition } = OlDraw.mock.calls.at(-1).arguments[0];
      const result = condition({ originalEvent: { x: 100, y: 200 } });
      assertCalledWith(olMap.getCoordinateFromPixel, [100, 200]);
      assert.ok(areCoordinatesWithinExtent.mock.callCount() > 0);
      assert.equal(result, true);
    });
  });

  describe('drawstart callback', () => {
    it('disables click-zoom and listens for geometry changes', () => {
      const triggerSpy = mock.method(events, 'trigger');
      renderTool();
      trigger(MEASURE_DISTANCE);

      const geom = makeLineGeometry();
      act(() => { mockDrawCallbacks.drawstart({ feature: makeFeature(geom) }); });

      assertCalledWith(triggerSpy, MAP_DISABLE_CLICK_ZOOM);
      assertCalledWith(geom.on, 'change', match.any(Function));
      triggerSpy.mock.restore();
    });

    it('positions the tooltip at the LineString last coordinate on change', () => {
      const { rerender, props } = renderTool();
      trigger(MEASURE_DISTANCE);
      rerenderTool(rerender, props);

      const overlay = OlOverlay.mock.calls.at(-1).result;
      const lastCoord = [99, 88];
      const geom = makeLineGeometry(lastCoord);
      act(() => { mockDrawCallbacks.drawstart({ feature: makeFeature(geom) }); });

      const changeHandler = geom.on.mock.calls.map((call) => call.arguments).find(([evt]) => evt === 'change')[1];
      act(() => { changeHandler({ target: geom }); });

      assertCalledWith(overlay.setPosition, lastCoord);
    });

    it('positions the tooltip at the Polygon interior point on change', () => {
      const { rerender, props } = renderTool();
      trigger(MEASURE_AREA);
      rerenderTool(rerender, props);

      const overlay = OlOverlay.mock.calls.at(-1).result;
      const interior = [3, 4];
      const geom = makePolygonGeometry(interior);
      act(() => { mockDrawCallbacks.drawstart({ feature: makeFeature(geom) }); });

      const changeHandler = geom.on.mock.calls.map((call) => call.arguments).find(([evt]) => evt === 'change')[1];
      act(() => { changeHandler({ target: geom }); });

      assertCalledWith(overlay.setPosition, interior);
    });
  });

  describe('drawend callback', () => {
    const startAndEnd = () => {
      const userUpdate = mock.fn();
      const toggleMeasureActive = mock.fn();
      const {
        rerender, props,
      } = renderTool({ updateMeasurements: userUpdate, toggleMeasureActive });
      trigger(MEASURE_DISTANCE);
      rerenderTool(rerender, props);

      const overlay = OlOverlay.mock.calls.at(-1).result;
      const triggerSpy = mock.method(events, 'trigger');
      act(() => { mockDrawCallbacks.drawend({ feature: makeFeature(makeLineGeometry()) }); });
      return {
        overlay, userUpdate, toggleMeasureActive, triggerSpy,
      };
    };

    it('offsets the overlay and stores the measurement', () => {
      const { overlay, userUpdate } = startAndEnd();
      assertCalledWith(overlay.setOffset, [0, -7]);
      assert.ok(userUpdate.mock.callCount() > 0);
    });

    it('terminates the draw (deactivates and re-enables click zoom)', () => {
      const { toggleMeasureActive, triggerSpy } = startAndEnd();
      assertCalledWith(toggleMeasureActive, false);
      assertCalledWith(triggerSpy, MAP_ENABLE_CLICK_ZOOM);
      triggerSpy.mock.restore();
    });
  });

  describe('contextmenu (right-click) handling', () => {
    it('terminates the draw and removes the overlay on right-click', () => {
      const toggleMeasureActive = mock.fn();
      const { olMap } = renderTool({ toggleMeasureActive });
      trigger(MEASURE_DISTANCE);

      const contextHandler = olMap.on.mock.calls.map((call) => call.arguments).find(([evt]) => evt === 'contextmenu')[1];
      const preventDefault = mock.fn();
      const triggerSpy = mock.method(events, 'trigger');
      olMap.removeOverlay.mock.resetCalls();
      toggleMeasureActive.mock.resetCalls();

      act(() => { contextHandler({ preventDefault }); });

      assert.ok(preventDefault.mock.callCount() > 0);
      assertCalledWith(toggleMeasureActive, false);
      assert.ok(olMap.removeOverlay.mock.callCount() > 0);
      assert.ok(OlObservableUnByKey.mock.callCount() > 0);
      assertCalledWith(triggerSpy, MAP_ENABLE_CLICK_ZOOM);
      triggerSpy.mock.restore();
    });
  });

  describe('clear measurements', () => {
    it('clears stored measurements and deactivates measure mode', () => {
      const userUpdate = mock.fn();
      const toggleMeasureActive = mock.fn();
      const { olMap } = renderTool({ updateMeasurements: userUpdate, toggleMeasureActive });
      trigger(MEASURE_DISTANCE);
      userUpdate.mock.resetCalls();
      toggleMeasureActive.mock.resetCalls();
      olMap.removeOverlay.mock.resetCalls();

      trigger(MEASURE_CLEAR);

      assert.ok(userUpdate.mock.callCount() > 0);
      assertCalledWith(toggleMeasureActive, false);
      assert.ok(olMap.removeOverlay.mock.callCount() > 0);
    });

    it('tears down the vector layer when one exists', () => {
      renderTool();
      trigger(MEASURE_DISTANCE);
      const layerInstance = OlVectorLayer.mock.calls.at(-1).result;
      trigger(MEASURE_CLEAR);
      assertCalledWith(layerInstance.setMap, null);
    });
  });

  describe('download GeoJSON', () => {
    it('calls downloadGeoJSON for the current projection', () => {
      renderTool();
      trigger(MEASURE_DOWNLOAD_GEOJSON);
      assertCalledWith(downloadGeoJSON, match.anything(), CRS.GEOGRAPHIC);
    });
  });

  describe('styleGeometryFn', () => {
    const getStyleGeometryFn = () => {
      const { Style } = require('ol/style');
      const call = Style.mock.calls.map((call) => call.arguments).find(
        (args) => args[0] && args[0].geometry,
      );
      return call[0].geometry;
    };

    it('applies a great-circle arc to LineString geometry', () => {
      renderTool();
      const fn = getStyleGeometryFn();
      const geom = Object.create(OlLineString.prototype);
      fn({ getGeometry: () => geom });
      assertCalledWith(transformLineStringArc, geom, CRS.GEOGRAPHIC);
    });

    it('applies a great-circle arc to Polygon geometry', () => {
      renderTool();
      const fn = getStyleGeometryFn();
      const geom = Object.create(OlPolygon.prototype);
      fn({ getGeometry: () => geom });
      assertCalledWith(transformPolygonArc, geom, CRS.GEOGRAPHIC);
    });

    it('passes other geometry types through unchanged', () => {
      renderTool();
      const fn = getStyleGeometryFn();
      const geom = { type: 'Point' };
      assert.equal(fn({ getGeometry: () => geom }), geom);
    });
  });

  describe('projection change', () => {
    it('terminates the in-progress draw when the crs changes', () => {
      const olMap = makeOlMap();
      const { rerender, props } = renderTool({ olMap });
      trigger(MEASURE_DISTANCE);
      olMap.removeInteraction.mock.resetCalls();

      rerenderTool(rerender, {
        ...props,
        crs: CRS.ARCTIC,
        proj: { selected: { crs: CRS.ARCTIC } },
      });

      assert.ok(olMap.removeInteraction.mock.callCount() > 0);
    });
  });

  describe('recalculateAllMeasurements', () => {
    it('re-renders stored measurements when the unit of measure changes', () => {
      const { rerender, props } = renderTool({ unitOfMeasure: 'km' });
      trigger(MEASURE_DISTANCE);
      rerenderTool(rerender, props);

      const geom = makeLineGeometry();
      act(() => { mockDrawCallbacks.drawend({ feature: makeFeature(geom) }); });

      assert.doesNotThrow(() => {
        rerenderTool(rerender, { ...props, unitOfMeasure: 'mi' });
      });
      assert.ok(geom.changed.mock.callCount() > 0);
    });
  });

  describe('removing an individual measurement', () => {
    it('removes the feature and overlay via the tooltip onRemove callback', () => {
      const userUpdate = mock.fn();
      const { rerender, props } = renderTool({ updateMeasurements: userUpdate });
      trigger(MEASURE_DISTANCE);
      rerenderTool(rerender, props);

      const { olMap } = props;
      act(() => { mockDrawCallbacks.drawend({ feature: makeFeature(makeLineGeometry()) }); });

      assert.notEqual(mockTooltipProps, null);
      olMap.removeOverlay.mock.resetCalls();
      userUpdate.mock.resetCalls();
      act(() => { mockTooltipProps.onRemove(); });

      assert.ok(olMap.removeOverlay.mock.callCount() > 0);
      assert.ok(userUpdate.mock.callCount() > 0);
    });
  });

  describe('clearing stored measurements', () => {
    it('removes the overlay for each stored measurement', () => {
      const { rerender, props } = renderTool();
      trigger(MEASURE_DISTANCE);
      rerenderTool(rerender, props);

      const overlay = OlOverlay.mock.calls.at(-1).result;
      act(() => { mockDrawCallbacks.drawend({ feature: makeFeature(makeLineGeometry()) }); });

      const { olMap } = props;
      olMap.removeOverlay.mock.resetCalls();
      trigger(MEASURE_CLEAR);

      assertCalledWith(olMap.removeOverlay, overlay);
    });
  });

  describe('projection change with an active tooltip', () => {
    it('removes the tooltip overlay when a tooltip-active element exists', () => {
      const olMap = makeOlMap();
      const { rerender, props } = renderTool({ olMap });
      trigger(MEASURE_DISTANCE);

      const activeEl = document.createElement('div');
      activeEl.className = 'tooltip-active';
      document.body.appendChild(activeEl);
      olMap.removeOverlay.mock.resetCalls();

      rerenderTool(rerender, {
        ...props,
        crs: CRS.ARCTIC,
        proj: { selected: { crs: CRS.ARCTIC } },
      });

      assert.ok(olMap.removeOverlay.mock.callCount() > 0);
      document.body.removeChild(activeEl);
    });
  });

  describe('redux bindings', () => {
    it('mapStateToProps selects the expected slice of state', () => {
      const state = {
        map: { ui: { selected: { id: 'olMap' } }, rendered: true },
        proj: { selected: { crs: CRS.ARCTIC } },
        measure: { unitOfMeasure: 'mi' },
        config: {
          projections: {
            geographic: { crs: CRS.GEOGRAPHIC },
            arctic: { crs: CRS.ARCTIC },
          },
        },
      };
      const result = globalThis.measureConnectArgs.mapStateToProps(state);
      assert.equal(result.crs, CRS.ARCTIC);
      assert.equal(result.unitOfMeasure, 'mi');
      assert.equal(result.olMap, state.map.ui.selected);
      assert.deepEqual(result.projections, [CRS.GEOGRAPHIC, CRS.ARCTIC]);
    });

    it('mapDispatchToProps dispatches the measure actions', () => {
      const dispatch = mock.fn();
      const bound = globalThis.measureConnectArgs.mapDispatchToProps(dispatch);
      bound.toggleMeasureActive(true);
      bound.updateMeasurements({ foo: 'bar' });
      assert.equal(dispatch.mock.callCount(), 2);
    });
  });
});
