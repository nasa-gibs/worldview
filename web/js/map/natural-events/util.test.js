// util.test.js

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, mockImplementationOnce, returns, useFakeTimers } from '#test/mock';

mock.module('ol/Overlay', {
  cache: true,
  exports: {
    default: mock.fn((opts) => ({
      ...opts,
      getId: mock.fn(() => opts.id),
      getPosition: mock.fn(() => opts.position),
    })),
  },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    transform: mock.fn((coords) => coords),
  },
});
mock.module('../util', {
  cache: true,
  exports: {
    mapUtilZoomAction: mock.fn(),
  },
});
mock.module('../../modules/date/util', {
  cache: true,
  exports: {
    formatDisplayDate: mock.fn((date) => `formatted-${date}`),
  },
});
mock.module('../../modules/map/constants', {
  cache: true,
  exports: {
    CRS: { GEOGRAPHIC: 'EPSG:4326' },
  },
});

// ---------------------------------------------------------------------------
// Imports
// ---------------------------------------------------------------------------
const OlOverlay = require('ol/Overlay');
const olProj = require('ol/proj');
const { mapUtilZoomAction } = require('../util');
const { formatDisplayDate } = require('../../modules/date/util');
const { getTrackPoint, getArrows, getTrackLines, getClusterPointEl } = require('./util');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const geographicProj = () => ({ selected: { id: 'geographic', crs: 'EPSG:4326' } });

const polarProj = () => ({ selected: { id: 'arctic', crs: 'EPSG:3413' } });

const buildClusterPoint = (overrides = {}) => ({
  geometry: {
    coordinates: [10, 20],
    magnitudeValue: null,
    magnitudeUnit: null,
    ...overrides.geometry,
  },
  properties: {
    date: '2023-01-01',
    event_id: 'event-1',
    ...overrides.properties,
  },
});

const buildMap = (pixelOverrides = {}) => {
  const view = {
    getRotation: mock.fn(() => 0),
    getZoom: mock.fn(() => 5),
  };
  return {
    getView: mock.fn(() => view),
    getPixelFromCoordinate: mock.fn((coord) => coord),
    getCoordinateFromPixel: mock.fn((pixel) => pixel),
    ...pixelOverrides,
  };
};

const defaultHighlightOptions = () => ({
  callbackHighlight: mock.fn(),
  callbackUnhighlight: mock.fn(),
  isHighlighted: false,
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('natural-events/util', () => {
  beforeEach(() => {
    clearAllMocks();
    useFakeTimers();
  });

  afterEach(() => {
    mock.timers.reset();
  });

  // -------------------------------------------------------------------------
  // getTrackPoint
  // -------------------------------------------------------------------------
  describe('getTrackPoint()', () => {
    it('returns an OlOverlay instance', () => {
      const point = getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        defaultHighlightOptions(),
      );
      assert.ok(OlOverlay.mock.callCount() > 0);
      assert.notEqual(point, undefined);
    });

    it('sets the overlay id to eventID + date string', () => {
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        defaultHighlightOptions(),
      );
      const opts = OlOverlay.mock.calls[0].arguments[0];
      assert.equal(opts.id, 'event-12023-01-01');
    });

    it('uses geographic coordinates unchanged when proj is geographic', () => {
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        defaultHighlightOptions(),
      );
      assert.equal(olProj.transform.mock.callCount(), 0);
      const opts = OlOverlay.mock.calls[0].arguments[0];
      assert.deepEqual(opts.position, [10, 20]);
    });

    it('transforms coordinates for polar projections', () => {
      getTrackPoint(
        polarProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        defaultHighlightOptions(),
      );
      assertCalledWith(olProj.transform, [10, 20], 'EPSG:4326', 'EPSG:3413');
    });

    it('sets selected className on overlayEl when isSelected is true', () => {
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        true,
        mock.fn(),
        defaultHighlightOptions(),
      );
      const opts = OlOverlay.mock.calls[0].arguments[0];
      assert.equal(opts.element.className, 'track-marker-case track-marker-case-selected');
    });

    it('sets unselected className on overlayEl when isSelected is false', () => {
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        defaultHighlightOptions(),
      );
      const opts = OlOverlay.mock.calls[0].arguments[0];
      assert.equal(opts.element.className, 'track-marker-case');
    });

    it('calls callback with eventID and date on click', () => {
      const callback = mock.fn();
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        callback,
        defaultHighlightOptions(),
      );
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      overlayEl.onclick();
      assertCalledWith(callback, 'event-1', '2023-01-01');
    });

    it('calls callbackHighlight on mouseenter', () => {
      const callbackHighlight = mock.fn();
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        { ...defaultHighlightOptions(), callbackHighlight },
      );
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      overlayEl.onmouseenter();
      assertCalledWith(callbackHighlight, 'event-1', '2023-01-01');
    });

    it('calls callbackUnhighlight on mouseleave', () => {
      const callbackUnhighlight = mock.fn();
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        { ...defaultHighlightOptions(), callbackUnhighlight },
      );
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      overlayEl.onmouseleave();
      assert.ok(callbackUnhighlight.mock.callCount() > 0);
    });

    it('sets textEl className to selected when isHighlighted is true', () => {
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        { ...defaultHighlightOptions(), isHighlighted: true },
      );
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const textEl = overlayEl.querySelector('span');
      assert.equal(textEl.className, 'track-marker-date track-marker-date-selected');
    });

    it('resets textEl className after 5 seconds when isHighlighted is true', () => {
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        { ...defaultHighlightOptions(), isHighlighted: true },
      );
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const textEl = overlayEl.querySelector('span');
      mock.timers.tick(5000);
      assert.equal(textEl.className, 'track-marker-date');
    });

    it('sets textEl className to track-marker-date when isHighlighted is false', () => {
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        { ...defaultHighlightOptions(), isHighlighted: false },
      );
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const textEl = overlayEl.querySelector('span');
      assert.equal(textEl.className, 'track-marker-date');
    });

    it('sets circleEl height/width/borderRadius when isHighlighted is true', () => {
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        { ...defaultHighlightOptions(), isHighlighted: true },
      );
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const circleEl = overlayEl.querySelector('div');
      assert.equal(circleEl.style.height, '13px');
      assert.equal(circleEl.style.width, '13px');
      assert.equal(circleEl.style.borderRadius, '7px');
    });

    it('leaves circleEl height/width/borderRadius empty when isHighlighted is false', () => {
      getTrackPoint(
        geographicProj(),
        buildClusterPoint(),
        false,
        mock.fn(),
        defaultHighlightOptions(),
      );
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const circleEl = overlayEl.querySelector('div');
      assert.equal(circleEl.style.height, '');
      assert.equal(circleEl.style.width, '');
    });

    it('sets textEl top style to -40px when hasMagnitude is true', () => {
      const point = buildClusterPoint({
        geometry: { coordinates: [10, 20], magnitudeValue: 100, magnitudeUnit: 'kts' },
      });
      getTrackPoint(geographicProj(), point, false, mock.fn(), defaultHighlightOptions());
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const textEl = overlayEl.querySelector('span');
      assert.equal(textEl.style.top, '-40px');
    });

    it('sets textEl top style to -28px when hasMagnitude is false', () => {
      getTrackPoint(geographicProj(), buildClusterPoint(),
        false, mock.fn(), defaultHighlightOptions());
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const textEl = overlayEl.querySelector('span');
      assert.equal(textEl.style.top, '-28px');
    });

    it('appends kts magnitude content without superscript', () => {
      const point = buildClusterPoint({
        geometry: { coordinates: [10, 20], magnitudeValue: 150, magnitudeUnit: 'kts' },
      });
      getTrackPoint(geographicProj(), point, false, mock.fn(), defaultHighlightOptions());
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const magnitudeEl = overlayEl.querySelector('span > div');
      assert.ok(magnitudeEl.textContent.includes('150'));
      assert.ok(magnitudeEl.textContent.includes(' kts'));
    });

    it('appends NM magnitude content with superscript 2', () => {
      const point = buildClusterPoint({
        geometry: { coordinates: [10, 20], magnitudeValue: 200, magnitudeUnit: 'NM' },
      });
      getTrackPoint(geographicProj(), point, false, mock.fn(), defaultHighlightOptions());
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const magnitudeEl = overlayEl.querySelector('span > div');
      assert.ok(magnitudeEl.textContent.includes('200'));
      assert.equal(magnitudeEl.querySelector('sup').textContent, '2');
    });

    it('sets overlayEl id and data-id correctly', () => {
      getTrackPoint(geographicProj(), buildClusterPoint(),
        false, mock.fn(), defaultHighlightOptions());
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      assert.equal(overlayEl.id, 'track-marker-case-2023-01-01');
      assert.equal(overlayEl.dataset.id, 'event-1');
    });

    it('calls formatDisplayDate with the event date', () => {
      getTrackPoint(geographicProj(), buildClusterPoint(),
        false, mock.fn(), defaultHighlightOptions());
      assertCalledWith(formatDisplayDate, '2023-01-01');
    });
  });

  // -------------------------------------------------------------------------
  // getArrows
  // -------------------------------------------------------------------------
  describe('getArrows()', () => {
    it('returns an OlOverlay instance', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([50, 25]));

      getArrows([[10, 20], [0, 0]], map, false);
      assert.ok(OlOverlay.mock.callCount() > 0);
    });

    it('sets arrowEl className to event-track-arrows', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([50, 25]));

      getArrows([[10, 20], [0, 0]], map, false);
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const arrowEl = overlayEl.querySelector('div');
      assert.equal(arrowEl.className, 'event-track-arrows');
    });

    it('sets backgroundSize when isHighlighted is true', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([50, 25]));

      getArrows([[10, 20], [0, 0]], map, true);
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const arrowEl = overlayEl.querySelector('div');
      assert.equal(arrowEl.style.backgroundSize, '200px');
    });

    it('leaves backgroundSize empty when isHighlighted is false', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([50, 25]));

      getArrows([[10, 20], [0, 0]], map, false);
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const arrowEl = overlayEl.querySelector('div');
      assert.equal(arrowEl.style.backgroundSize, '');
    });

    it('computes the rotation angle from coordinate delta and map rotation', () => {
      const map = buildMap();
      map.getView().getRotation.mock.mockImplementation(() => 0);
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 0]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([50, 0]));

      // dxCoord = 10-0=10, dyCoord = 20-0=20 → angle = atan2(20,10) in degrees
      getArrows([[10, 20], [0, 0]], map, false);
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      const expectedAngle = -(Math.atan2(20, 10) * (180 / Math.PI));
      assert.ok(overlayEl.style.transform.includes(`rotate(${expectedAngle}deg)`));
    });

    it('sets overlay id based on midpoint pixel coordinates', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([50, 25]));

      getArrows([[10, 20], [0, 0]], map, false);
      const opts = OlOverlay.mock.calls[0].arguments[0];
      assert.ok(opts.id.includes('arrow'));
    });

    it('calls getCoordinateFromPixel to set the overlay position', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([50, 25]));

      getArrows([[10, 20], [0, 0]], map, false);
      assert.ok(map.getCoordinateFromPixel.mock.callCount() > 0);
    });

    it('sets overlayEl dimensions to 1px × 1px', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([50, 25]));

      getArrows([[10, 20], [0, 0]], map, false);
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      assert.equal(overlayEl.style.width, '1px');
      assert.equal(overlayEl.style.height, '1px');
    });
  });

  // -------------------------------------------------------------------------
  // getTrackLines
  // -------------------------------------------------------------------------
  describe('getTrackLines()', () => {
    it('returns undefined when trackCoords is empty', () => {
      const map = buildMap();
      const result = getTrackLines(map, [], 'event-1', '2023-01-01', mock.fn(), defaultHighlightOptions());
      assert.equal(result, undefined);
    });

    it('returns an OlOverlay when trackCoords has entries', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([0, 0]));

      getTrackLines(
        map,
        [[[0, 0], [10, 10]]],
        'event-1',
        '2023-01-01',
        mock.fn(),
        defaultHighlightOptions(),
      );
      assert.ok(OlOverlay.mock.callCount() > 0);
    });

    it('sets overlay id to event-track-{eventID}', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([0, 0]));

      getTrackLines(
        map,
        [[[0, 0], [10, 10]]],
        'event-1',
        '2023-01-01',
        mock.fn(),
        defaultHighlightOptions(),
      );
      const opts = OlOverlay.mock.calls[0].arguments[0];
      assert.equal(opts.id, 'event-track-event-1');
    });

    it('uses highlighted-track-line class when isHighlighted is true', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([0, 0]));

      getTrackLines(
        map,
        [[[0, 0], [10, 10]]],
        'event-1',
        '2023-01-01',
        mock.fn(),
        { ...defaultHighlightOptions(), isHighlighted: true },
      );
      const opts = OlOverlay.mock.calls[0].arguments[0];
      assert.ok(opts.className.includes('highlighted-track-line'));
    });

    it('uses event-track-line class when isHighlighted is false', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([0, 0]));

      getTrackLines(
        map,
        [[[0, 0], [10, 10]]],
        'event-1',
        '2023-01-01',
        mock.fn(),
        defaultHighlightOptions(),
      );
      const opts = OlOverlay.mock.calls[0].arguments[0];
      assert.equal(opts.className, 'event-track-line');
    });

    it('creates SVG polyline elements for each track segment', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([0, 0]));

      getTrackLines(
        map,
        [[[0, 0], [10, 10]]],
        'event-1',
        '2023-01-01',
        mock.fn(),
        defaultHighlightOptions(),
      );
      const svgEl = OlOverlay.mock.calls[0].arguments[0].element;
      const polylines = svgEl.querySelectorAll('polyline');
      // 3 polylines per segment: outline, click, line
      assert.equal(polylines.length, 3);
    });

    it('sets stroke to yellow on the line polyline when isHighlighted is true', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([0, 0]));

      getTrackLines(
        map,
        [[[0, 0], [10, 10]]],
        'event-1',
        '2023-01-01',
        mock.fn(),
        { ...defaultHighlightOptions(), isHighlighted: true },
      );
      const svgEl = OlOverlay.mock.calls[0].arguments[0].element;
      // Last polyline is the visible line element
      const polylines = svgEl.querySelectorAll('polyline');
      const lineEl = polylines[polylines.length - 1];
      assert.equal(lineEl.style.stroke, 'yellow');
    });

    it('calls callback with eventID and date when clickEl is clicked', () => {
      const callback = mock.fn();
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([0, 0]));

      getTrackLines(
        map,
        [[[0, 0], [10, 10]]],
        'event-1',
        '2023-01-01',
        callback,
        defaultHighlightOptions(),
      );
      const svgEl = OlOverlay.mock.calls[0].arguments[0].element;
      const clickEl = svgEl.querySelector('.clickable-track-line');
      clickEl.onclick();
      assertCalledWith(callback, 'event-1', '2023-01-01');
    });

    it('calls callbackHighlight when clickEl mouseover fires', () => {
      const callbackHighlight = mock.fn();
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([0, 0]));

      getTrackLines(
        map,
        [[[0, 0], [10, 10]]],
        'event-1',
        '2023-01-01',
        mock.fn(),
        { ...defaultHighlightOptions(), callbackHighlight },
      );
      const svgEl = OlOverlay.mock.calls[0].arguments[0].element;
      const clickEl = svgEl.querySelector('.clickable-track-line');
      clickEl.onmouseover();
      assertCalledWith(callbackHighlight, 'event-1', '2023-01-01');
    });

    it('calls callbackUnhighlight when clickEl mouseleave fires', () => {
      const callbackUnhighlight = mock.fn();
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([0, 0]));

      getTrackLines(
        map,
        [[[0, 0], [10, 10]]],
        'event-1',
        '2023-01-01',
        mock.fn(),
        { ...defaultHighlightOptions(), callbackUnhighlight },
      );
      const svgEl = OlOverlay.mock.calls[0].arguments[0].element;
      const clickEl = svgEl.querySelector('.clickable-track-line');
      clickEl.onmouseleave();
      assert.ok(callbackUnhighlight.mock.callCount() > 0);
    });

    it('handles multiple track segments correctly', () => {
      const map = buildMap();
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([50, 25]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([50, 25]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([0, 0]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([50, 25]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([50, 25]));
      mockImplementationOnce(map.getPixelFromCoordinate, returns([100, 50]));
      map.getCoordinateFromPixel.mock.mockImplementation(returns([0, 0]));

      getTrackLines(
        map,
        [[[0, 0], [5, 5]], [[5, 5], [10, 10]]],
        'event-1',
        '2023-01-01',
        mock.fn(),
        defaultHighlightOptions(),
      );
      const svgEl = OlOverlay.mock.calls[0].arguments[0].element;
      const polylines = svgEl.querySelectorAll('polyline');
      assert.equal(polylines.length, 6); // 3 per segment × 2 segments
    });
  });

  // -------------------------------------------------------------------------
  // getClusterPointEl
  // -------------------------------------------------------------------------
  describe('getClusterPointEl()', () => {
    const buildCluster = (overrides = {}) => ({
      geometry: {
        coordinates: [10, 20],
        ...overrides.geometry,
      },
      properties: {
        cluster_id: 'cluster-1',
        point_count_abbreviated: 5,
        startDate: '2023-01-01',
        endDate: '2023-01-10',
        ...overrides.properties,
      },
    });

    const buildPointClusterObj = () => ({
      getClusterExpansionZoom: mock.fn(() => 7),
    });

    it('returns an OlOverlay instance', () => {
      const map = buildMap();
      getClusterPointEl(geographicProj(), buildCluster(), map, buildPointClusterObj());
      assert.ok(OlOverlay.mock.callCount() > 0);
    });

    it('uses geographic coordinates unchanged when proj is geographic', () => {
      const map = buildMap();
      getClusterPointEl(geographicProj(), buildCluster(), map, buildPointClusterObj());
      assert.equal(olProj.transform.mock.callCount(), 0);
      const opts = OlOverlay.mock.calls[0].arguments[0];
      assert.deepEqual(opts.position, [10, 20]);
    });

    it('transforms coordinates for polar projections', () => {
      const map = buildMap();
      getClusterPointEl(polarProj(), buildCluster(), map, buildPointClusterObj());
      assertCalledWith(olProj.transform, [10, 20], 'EPSG:4326', 'EPSG:3413');
    });

    it('sets overlay id to clusterId + startDate + endDate', () => {
      const map = buildMap();
      getClusterPointEl(geographicProj(), buildCluster(), map, buildPointClusterObj());
      const opts = OlOverlay.mock.calls[0].arguments[0];
      assert.equal(opts.id, 'cluster-12023-01-012023-01-10');
    });

    it('sets the cluster className to event-track-cluster-point', () => {
      const map = buildMap();
      getClusterPointEl(geographicProj(), buildCluster(), map, buildPointClusterObj());
      const opts = OlOverlay.mock.calls[0].arguments[0];
      assert.equal(opts.className, 'event-track-cluster-point');
    });

    it('assigns small size class for point count < 10', () => {
      const map = buildMap();
      getClusterPointEl(
        geographicProj(),
        buildCluster({ properties: { point_count_abbreviated: 5 } }),
        map,
        buildPointClusterObj(),
      );
      const opts = OlOverlay.mock.calls[0].arguments[0];
      const circleEl = opts.element.querySelector('div');
      assert.ok(circleEl.className.includes('cluster-marker-small'));
    });

    it('assigns medium size class for point count between 10 and 19', () => {
      const map = buildMap();
      getClusterPointEl(
        geographicProj(),
        buildCluster({ properties: { point_count_abbreviated: 15 } }),
        map,
        buildPointClusterObj(),
      );
      const opts = OlOverlay.mock.calls[0].arguments[0];
      const circleEl = opts.element.querySelector('div');
      assert.ok(circleEl.className.includes('cluster-marker-medium'));
    });

    it('assigns large size class for point count >= 20', () => {
      const map = buildMap();
      getClusterPointEl(
        geographicProj(),
        buildCluster({ properties: { point_count_abbreviated: 25 } }),
        map,
        buildPointClusterObj(),
      );
      const opts = OlOverlay.mock.calls[0].arguments[0];
      const circleEl = opts.element.querySelector('div');
      assert.ok(circleEl.className.includes('cluster-marker-large'));
    });

    it('calls mapUtilZoomAction with correct args when circleEl is clicked', () => {
      const map = buildMap();
      const view = map.getView();
      view.getZoom.mock.mockImplementation(() => 4);
      const pointClusterObj = buildPointClusterObj();
      pointClusterObj.getClusterExpansionZoom.mock.mockImplementation(() => 7);

      getClusterPointEl(geographicProj(), buildCluster(), map, pointClusterObj);
      const circleEl = OlOverlay.mock.calls[0].arguments[0].element.querySelector('div');
      circleEl.onclick();

      assertCalledWith(mapUtilZoomAction, map, 7 - 4, 450, [10, 20]);
    });

    it('calls formatDisplayDate for startDate and endDate', () => {
      const map = buildMap();
      getClusterPointEl(geographicProj(), buildCluster(), map, buildPointClusterObj());
      assertCalledWith(formatDisplayDate, '2023-01-01');
      assertCalledWith(formatDisplayDate, '2023-01-10');
    });

    it('sets the correct class names on overlayEl and textEl', () => {
      const map = buildMap();
      getClusterPointEl(geographicProj(), buildCluster(), map, buildPointClusterObj());
      const overlayEl = OlOverlay.mock.calls[0].arguments[0].element;
      assert.equal(overlayEl.className, 'cluster-track-marker-case track-marker-case');
      const textEl = overlayEl.querySelector('span');
      assert.equal(textEl.className, 'cluster-track-marker-date track-marker-date');
    });
  });
});
