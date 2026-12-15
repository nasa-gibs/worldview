import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createRoot } from 'react-dom/client';
import { act } from 'react';

const mockDispatch = mock.fn();

mock.module('react-redux', {
  cache: true,
  exports: {
    useSelector: mock.fn((selector) => selector({
      settings: { coordinateFormat: 'latlon-dd' },
      screenSize: { isMobileDevice: false },
    })),
    useDispatch: () => mockDispatch,
  },
});

const { default: util } = require('../../util/util');
const { default: OlCoordinates } = require('./ol-coordinates');
const { registerProjections } = require('../../fixtures');
const { MAP_MOUSE_MOVE, MAP_MOUSE_OUT } = require('../../util/constants');

const { events } = util;

let container;

let map;

let root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  registerProjections();
  root = createRoot(container);

  map = {
    getEventPixel: mock.fn(),
    getCoordinateFromPixel: () => [0, 0],
  };
  act(() => {
    root.render(<OlCoordinates show />);
  });
});

afterEach(() => {
  util.setCoordinateFormat('latlon-dd');
  act(() => {
    root.unmount();
  });
  container.remove();
  container = null;
  mockDispatch.mock.resetCalls();
});

test('shows coordinates of (10, 20) when moving the mouse', (t) => {
  map.getCoordinateFromPixel = () => [10, 20];
  act(() => {
    events.trigger(MAP_MOUSE_MOVE, {}, map, 'EPSG:4326');
  });
  t.assert.snapshot(container.innerHTML);
});

test('shows coordinates of (-160, 20) when moving the mouse over wrapped', (t) => {
  map.getCoordinateFromPixel = () => [200, 20];
  act(() => {
    events.trigger(MAP_MOUSE_MOVE, {}, map, 'EPSG:4326');
  });
  t.assert.snapshot(container.innerHTML);
});

test('shows 20°00.000\'N, 10°00.000\'E when set to degrees and minutes format', (t) => {
  util.setCoordinateFormat('latlon-dm');
  map.getCoordinateFromPixel = () => [10, 20];
  act(() => {
    events.trigger(MAP_MOUSE_MOVE, {}, map, 'EPSG:4326');
  });
  t.assert.snapshot(container.innerHTML);
});

test('clears coordinates when mouse moves off the map', (t) => {
  map.getCoordinateFromPixel = () => [10, 20];
  act(() => {
    events.trigger(MAP_MOUSE_MOVE, {}, map, 'EPSG:4326');
    events.trigger(MAP_MOUSE_OUT, {}, map, 'EPSG:4326');
  });
  t.assert.snapshot(container.innerHTML);
});

test('reprojects (0,0) to (-45, 90) for EPSG:3413', (t) => {
  map.getCoordinateFromPixel = () => [0, 0];
  act(() => {
    events.trigger(MAP_MOUSE_MOVE, {}, map, 'EPSG:3413');
  });
  t.assert.snapshot(container.innerHTML);
});

test('clears coordinates when pixel coordinate is null', () => {
  map.getCoordinateFromPixel = () => null;
  act(() => {
    events.trigger(MAP_MOUSE_MOVE, {}, map, 'EPSG:4326');
  });
  assert.equal(container.querySelector('.wv-coords-map'), null);
});

test('clears coordinates when lat is out of bounds (>90)', () => {
  map.getCoordinateFromPixel = () => [0, 5000000];
  act(() => {
    events.trigger(MAP_MOUSE_MOVE, {}, map, 'EPSG:4326');
  });
  assert.equal(container.querySelector('.wv-coords-map'), null);
});

test('clears coordinates when lon is far out of bounds (>250) for geographic', () => {
  map.getCoordinateFromPixel = () => [300, 10];
  act(() => {
    events.trigger(MAP_MOUSE_MOVE, {}, map, 'EPSG:4326');
  });
  assert.equal(container.querySelector('.wv-coords-map'), null);
});

test('does not clear coordinates when mouseOut target has wv-coords-map class', () => {
  map.getCoordinateFromPixel = () => [10, 20];
  act(() => {
    events.trigger(MAP_MOUSE_MOVE, {}, map, 'EPSG:4326');
  });
  const coordsEl = container.querySelector('.wv-coords-map');
  assert.notEqual(coordsEl, null);

  const mockTarget = { classList: { contains: (cls) => cls === 'wv-coords-map' } };
  act(() => {
    events.trigger(MAP_MOUSE_OUT, { relatedTarget: mockTarget });
  });
  assert.notEqual(container.querySelector('.wv-coords-map'), null);
});

test('hides coordinates container on mobile (display none)', () => {
  const { useSelector } = require('react-redux');
  useSelector.mock.mockImplementation((selector) => selector({
    settings: { coordinateFormat: 'latlon-dd' },
    screenSize: { isMobileDevice: true },
  }));

  const mobileContainer = document.createElement('div');
  document.body.appendChild(mobileContainer);
  const mobileRoot = createRoot(mobileContainer);
  act(() => {
    mobileRoot.render(<OlCoordinates show />);
  });
  const coordsCase = mobileContainer.querySelector('#ol-coords-case');
  assert.equal(coordsCase.style.display, 'none');
  act(() => { mobileRoot.unmount(); });
  mobileContainer.remove();

  // Reset mock
  useSelector.mock.mockImplementation((selector) => selector({
    settings: { coordinateFormat: 'latlon-dd' },
    screenSize: { isMobileDevice: false },
  }));
});

test('renders coordinates container element', () => {
  const coordsCase = container.querySelector('#ol-coords-case');
  assert.notEqual(coordsCase, null);
});

test('shows coordinates in dms format when format is set', (t) => {
  util.setCoordinateFormat('latlon-dms');
  map.getCoordinateFromPixel = () => [10, 20];
  act(() => {
    events.trigger(MAP_MOUSE_MOVE, {}, map, 'EPSG:4326');
  });
  t.assert.snapshot(container.innerHTML);
});
