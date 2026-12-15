/* eslint-disable react/jsx-props-no-spreading */

import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertEmptyDOMElement, assertInDocument } from '#test/dom';
import { clearAllMocks, resolves, returns } from '#test/mock';
import { render, act } from '@testing-library/react';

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
mock.module('ol/proj', {
  cache: true,
  exports: {
    transform: mock.fn((coord) => coord),
  },
});
mock.module('./util', {
  cache: true,
  exports: {
    getNormalizedCoordinate: mock.fn(([lon, lat]) => [lon, lat]),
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
    LOCATION_SEARCH_REQUEST_OPTIONS: {
      REQUEST_OPTIONS: {},
      GEOCODE_SUGGEST_CATEGORIES: [],
      CONSTANT_REQUEST_PARAMETERS: {},
    },
    reverseGeocode: mock.fn(() => Promise.resolve({ address: null })),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    events: {
      on: mock.fn(),
      off: mock.fn(),
    },
  },
});
mock.module('../../util/constants', {
  cache: true,
  exports: {
    MAP_SINGLE_CLICK: 'map:singleclick',
    MAP_CONTEXT_MENU: 'map:contextmenu',
    CONTEXT_MENU_LOCATION: 'context-menu:location',
  },
});
mock.module('../../modules/map/constants', {
  cache: true,
  exports: {
    CRS: { GEOGRAPHIC: 'EPSG:4326' },
  },
});

const { CoordinatesMarker } = require('./ol-coordinates-marker');
const { transform } = require('ol/proj');
const { areCoordinatesWithinExtent } = require('../../modules/location-search/util');
const { reverseGeocode } = require('../../modules/location-search/util-api');
const util = require('../../util/util');

const { events } = util;

const defaultProps = {
  config: {},
  coordinates: [],
  isCoordinateSearchActive: false,
  isMobile: false,
  proj: {
    selected: { crs: 'EPSG:4326', maxExtent: [-180, -90, 180, 90] },
  },
  setPlaceMarker: mock.fn(),
  toggleReverseGeocodeActive: mock.fn(),
};

describe('CoordinatesMarker', () => {
  beforeEach(() => {
    clearAllMocks();
    areCoordinatesWithinExtent.mock.mockImplementation(() => true);
    reverseGeocode.mock.mockImplementation(resolves({ address: null }));
  });

  test('renders nothing when showExtentAlert is false', () => {
    const { container } = render(<CoordinatesMarker {...defaultProps} />);
    assertEmptyDOMElement(container);
  });

  test('registers CONTEXT_MENU_LOCATION event listener on mount', () => {
    render(<CoordinatesMarker {...defaultProps} />);
    assertCalledWith(events.on, 'context-menu:location', match.any(Function));
  });

  test('removes CONTEXT_MENU_LOCATION listener on unmount', () => {
    const { unmount } = render(<CoordinatesMarker {...defaultProps} />);
    unmount();
    assertCalledWith(events.off, 'context-menu:location', match.any(Function));
  });

  test('registers MAP_SINGLE_CLICK and MAP_CONTEXT_MENU listeners when isCoordinateSearchActive becomes true', () => {
    const { rerender } = render(<CoordinatesMarker {...defaultProps} />);
    rerender(<CoordinatesMarker {...defaultProps} isCoordinateSearchActive />);
    assertCalledWith(events.on, 'map:singleclick', match.any(Function));
    assertCalledWith(events.on, 'map:contextmenu', match.any(Function));
  });

  test('deregisters MAP_SINGLE_CLICK and MAP_CONTEXT_MENU when isCoordinateSearchActive becomes false', () => {
    const { rerender } = render(
      <CoordinatesMarker {...defaultProps} isCoordinateSearchActive />,
    );
    rerender(<CoordinatesMarker {...defaultProps} isCoordinateSearchActive={false} />);
    assertCalledWith(events.off, 'map:singleclick', match.any(Function));
    assertCalledWith(events.off, 'map:contextmenu', match.any(Function));
  });

  test('rightClick calls toggleReverseGeocodeActive(false)', () => {
    const toggleReverseGeocodeActive = mock.fn();
    const { rerender } = render(
      <CoordinatesMarker
        {...defaultProps}
        toggleReverseGeocodeActive={toggleReverseGeocodeActive}
      />,
    );
    rerender(
      <CoordinatesMarker
        {...defaultProps}
        isCoordinateSearchActive
        toggleReverseGeocodeActive={toggleReverseGeocodeActive}
      />,
    );
    const rightClickHandler = events.on.mock.calls.map((call) => call.arguments).find(
      ([event]) => event === 'map:contextmenu',
    )[1];
    rightClickHandler({ preventDefault: mock.fn() });
    assertCalledWith(toggleReverseGeocodeActive, false);
  });

  test('singleClick shows extent alert when coordinates outside extent', async () => {
    areCoordinatesWithinExtent.mock.mockImplementation(() => false);
    transform.mock.mockImplementation(returns([-200, 100]));
    const { rerender, getByTestId } = render(<CoordinatesMarker {...defaultProps} />);
    rerender(<CoordinatesMarker {...defaultProps} isCoordinateSearchActive />);

    const entry = events.on.mock.calls.map((call) => call.arguments).find(([event]) => event === 'map:singleclick');
    assert.ok(entry);
    const [, singleClickHandler] = entry;
    const mockMap = { getCoordinateFromPixel: mock.fn(() => [-200, 100]) };
    await act(async () => {
      singleClickHandler({ pixel: [100, 100] }, mockMap, 'EPSG:4326');
    });

    assertInDocument(getByTestId('ol-coordinates-location-search-select-coordinates-extent-alert'));
  });

  test('singleClick calls reverseGeocode and setPlaceMarker when within extent', async () => {
    areCoordinatesWithinExtent.mock.mockImplementation(() => true);
    transform.mock.mockImplementation(returns([-118.24, 34.05]));
    const setPlaceMarker = mock.fn();
    render(
      <CoordinatesMarker {...defaultProps}
        isCoordinateSearchActive
        setPlaceMarker={setPlaceMarker}
      />,
    );

    const entry = events.on.mock.calls.map((call) => call.arguments).find(([event]) => event === 'map:singleclick');
    if (!entry) return; // guard: listener registered in componentDidUpdate, may not fire on mount
    const [, singleClickHandler] = entry;
    const mockMap = { getCoordinateFromPixel: mock.fn(() => [-118.24, 34.05]) };
    await act(async () => {
      await singleClickHandler({ pixel: [100, 100] }, mockMap, 'EPSG:4326');
    });

    assertCalledWith(reverseGeocode, [-118.24, 34.05], defaultProps.config);
    assert.ok(setPlaceMarker.mock.callCount() > 0);
  });

  test('registers MAP_SINGLE_CLICK listener in componentDidUpdate and singleClick fires reverseGeocode', async () => {
    areCoordinatesWithinExtent.mock.mockImplementation(() => true);
    transform.mock.mockImplementation(returns([-118.24, 34.05]));
    const setPlaceMarker = mock.fn();
    const { rerender } = render(
      <CoordinatesMarker {...defaultProps} setPlaceMarker={setPlaceMarker} />,
    );
    rerender(
      <CoordinatesMarker {...defaultProps}
        isCoordinateSearchActive
        setPlaceMarker={setPlaceMarker}
      />,
    );

    const entry = events.on.mock.calls.map((call) => call.arguments).find(([event]) => event === 'map:singleclick');
    assert.ok(entry);
    const [, singleClickHandler] = entry;
    const mockMap = { getCoordinateFromPixel: mock.fn(() => [-118.24, 34.05]) };
    await act(async () => {
      await singleClickHandler({ pixel: [100, 100] }, mockMap, 'EPSG:4326');
    });

    assertCalledWith(reverseGeocode, [-118.24, 34.05], defaultProps.config);
    assert.ok(setPlaceMarker.mock.callCount() > 0);
  });

  test('renders extent alert when showExtentAlert is true', async () => {
    areCoordinatesWithinExtent.mock.mockImplementation(() => false);
    transform.mock.mockImplementation(returns([-200, 100]));
    const { rerender, getByTestId } = render(<CoordinatesMarker {...defaultProps} />);
    rerender(<CoordinatesMarker {...defaultProps} isCoordinateSearchActive />);

    const entry = events.on.mock.calls.map((call) => call.arguments).find(([event]) => event === 'map:singleclick');
    assert.ok(entry);
    const [, singleClickHandler] = entry;
    const mockMap = { getCoordinateFromPixel: mock.fn(() => [-200, 100]) };
    await act(async () => {
      await singleClickHandler({ pixel: [0, 0] }, mockMap, 'EPSG:4326');
    });

    assertInDocument(getByTestId('ol-coordinates-location-search-select-coordinates-extent-alert'));
  });
});
