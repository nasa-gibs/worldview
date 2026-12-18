/* eslint-disable no-new */
// swipe.test.js
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertNotCalledWith, match } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';

// ─────────────────────────────────────────────
// Mocks
// ─────────────────────────────────────────────

mock.module('react-dom/client', {
  cache: true,
  exports: {
    createRoot: mock.fn(() => ({ render: mock.fn() })),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => null,
  },
});
mock.module('lodash/round', {
  cache: true,
  exports: { default: mock.fn((val) => Math.round(val)) },
});
mock.module('lodash/each', {
  cache: true,
  exports: { default: mock.fn((collection, fn) => collection.forEach(fn)) },
});
mock.module('ol/render', {
  cache: true,
  exports: {
    getRenderPixel: mock.fn((event, coord) => coord),
  },
});
mock.module('../../modules/compare/selectors', {
  cache: true,
  exports: {
    getCompareDates: mock.fn(),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    events: {
      trigger: mock.fn(),
    },
  },
});
mock.module('../../util/constants', {
  cache: true,
  exports: {
    COMPARE_MOVE_START: 'compare:movestart',
  },
});

const { default: Swipe } = require('./swipe');
const { getCompareDates } = require('../../modules/compare/selectors');
const { getRenderPixel } = require('ol/render');
const util = require('../../util/util');
const { COMPARE_MOVE_START } = require('../../util/constants');

const registeredResizeListeners = [];

const originalAddEventListener = window.addEventListener.bind(window);

const originalRemoveEventListener = window.removeEventListener.bind(window);

// Override addEventListener once, before any tests run
window.addEventListener = (type, handler, ...rest) => {
  if (type === 'resize') {
    registeredResizeListeners.push(handler);
  }
  originalAddEventListener(type, handler, ...rest);
};

window.removeEventListener = (type, handler, ...rest) => {
  if (type === 'resize') {
    const idx = registeredResizeListeners.indexOf(handler);
    if (idx !== -1) registeredResizeListeners.splice(idx, 1);
  }
  originalRemoveEventListener(type, handler, ...rest);
};

// After EVERY test, purge all accumulated resize listeners
afterEach(() => {
  [...registeredResizeListeners].forEach((handler) => {
    originalRemoveEventListener('resize', handler);
  });
  registeredResizeListeners.length = 0;
});

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

/** Creates a mock OL layer with optional sub-layers */
const makeMockLayer = (subLayers = null) => {
  const layer = {
    on: mock.fn(),
    un: mock.fn(),
    get: mock.fn((key) => {
      if (key === 'layers' && subLayers) {
        return { getArray: () => subLayers };
      }
      return null;
    }),
  };
  return layer;
};

/** Creates a mock OL map */
const makeMockMap = (layerGroupsA = [], layerGroupsB = []) => {
  const mapEl = document.createElement('div');
  document.body.appendChild(mapEl);

  return {
    getTargetElement: mock.fn(() => mapEl),
    render: mock.fn(),
    getSize: mock.fn(() => [1000, 800]),
    getLayers: mock.fn(() => ({
      getArray: mock.fn(() => [
        { getLayersArray: mock.fn(() => layerGroupsA) },
        { getLayersArray: mock.fn(() => layerGroupsB) },
      ]),
    })),
  };
};

/** Creates a mock Redux-like store */
const makeMockStore = (dateA = '2023-01-01', dateB = '2023-06-01') => {
  getCompareDates.mock.mockImplementation(returns({ dateA, dateB }));
  return {
    getState: mock.fn(() => ({})),
  };
};

/** Default listener string object for mouse events */
const defaultListenerObj = {
  type: 'default',
  start: 'mousedown',
  move: 'mousemove',
  end: 'mouseup',
};

// ─────────────────────────────────────────────
// Test Suites
// ─────────────────────────────────────────────

describe('Swipe class', () => {
  let map;
  let store;
  let swipe;

  beforeEach(() => {
    clearAllMocks();
    // Reset jsdom body between tests
    document.body.innerHTML = '';
    map = makeMockMap();
    store = makeMockStore();
    swipe = new Swipe(map, store, defaultListenerObj, 50);
  });

  // ── Constructor ──────────────────────────────

  describe('constructor', () => {
    it('should set percentSwipe from valueOverride / 100', () => {
      // Verify the swipe line is translated to 50% of window width
      const line = document.querySelector('.ab-swipe-line');
      assert.notEqual(line, null);
      const expectedOffset = window.innerWidth * 0.5;
      assert.equal(line.style.transform, `translateX( ${expectedOffset}px)`);
    });

    it('should call create() on construction', () => {
      const line = document.querySelector('.ab-swipe-line');
      assert.notEqual(line, null);
    });

    it('should expose getSwipeOffset function', () => {
      assert.equal(typeof swipe.getSwipeOffset, 'function');
    });

    it('should store a reference to the OL map', () => {
      assert.equal(swipe.map, map);
    });

    it('should register a window resize listener', () => {
      const addEventSpy = mock.method(window, 'addEventListener');
      const map2 = makeMockMap();
      const store2 = makeMockStore();
      new Swipe(map2, store2, defaultListenerObj, 50);
      const resizeCall = addEventSpy.mock.calls.map((call) => call.arguments).find(([event]) => event === 'resize');
      assert.notEqual(resizeCall, undefined);
    });
  });

  // ── create() ────────────────────────────────

  describe('create()', () => {
    it('should read dates from the store via getCompareDates', () => {
      assert.ok(getCompareDates.mock.callCount() > 0);
      assert.equal(swipe.dateA, '2023-01-01');
      assert.equal(swipe.dateB, '2023-06-01');
    });

    it('should append the swipe line element to the map container', () => {
      const mapEl = map.getTargetElement();
      assert.notEqual(mapEl.querySelector('.ab-swipe-line'), null);
    });
  });

  // ── destroy() ───────────────────────────────

  describe('destroy()', () => {
    it('should remove the swipe line from the DOM', () => {
      swipe.destroy();
      const line = document.querySelector('.ab-swipe-line');
      assert.equal(line, null);
    });

    it('should call layer.un() for prerender and postrender on side A layers', () => {
      const layerA = makeMockLayer();
      const layerB = makeMockLayer();
      const mapWithLayers = makeMockMap([layerA], [layerB]);
      const storeWithLayers = makeMockStore();
      const swipeWithLayers = new Swipe(mapWithLayers, storeWithLayers, defaultListenerObj, 50);

      swipeWithLayers.update(storeWithLayers);
      swipeWithLayers.destroy();

      assertCalledWith(layerA.un, 'prerender', match.any(Function));
      assertCalledWith(layerA.un, 'postrender', match.any(Function));
    });

    it('should call layer.un() for prerender and postrender on side B layers', () => {
      const layerA = makeMockLayer();
      const layerB = makeMockLayer();
      const mapWithLayers = makeMockMap([layerA], [layerB]);
      const storeWithLayers = makeMockStore();
      const swipeWithLayers = new Swipe(mapWithLayers, storeWithLayers, defaultListenerObj, 50);

      swipeWithLayers.update(storeWithLayers);
      swipeWithLayers.destroy();

      assertCalledWith(layerB.un, 'prerender', match.any(Function));
      assertCalledWith(layerB.un, 'postrender', match.any(Function));
    });

    it('should reset layersSideA and layersSideB to empty arrays after destroy', () => {
      // After destroy, a subsequent update should not attempt to un-register
      // old layers (no error thrown)
      assert.doesNotThrow(() => swipe.destroy());
    });
  });

  // ── update() ────────────────────────────────

  describe('update()', () => {
    it('should apply event listeners to side A and B layers when dates are unchanged', () => {
      const layerA = makeMockLayer();
      const layerB = makeMockLayer();
      const mapWithLayers = makeMockMap([layerA], [layerB]);
      const storeWithLayers = makeMockStore('2023-01-01', '2023-06-01');
      const swipeWithLayers = new Swipe(mapWithLayers, storeWithLayers, defaultListenerObj, 50);

      swipeWithLayers.update(storeWithLayers);

      assertCalledWith(layerA.on, 'prerender', match.any(Function));
      assertCalledWith(layerA.on, 'postrender', match.any(Function));
      assertCalledWith(layerB.on, 'prerender', match.any(Function));
      assertCalledWith(layerB.on, 'postrender', match.any(Function));
    });

    it('should call destroy() and create() when dates change', () => {
      const destroySpy = mock.method(swipe, 'destroy');
      const createSpy = mock.method(swipe, 'create');

      // Simulate new dates
      getCompareDates.mock.mockImplementation(returns({ dateA: '2024-01-01', dateB: '2024-06-01' }));
      swipe.update(store);

      assert.equal(destroySpy.mock.callCount(), 1);
      assert.equal(createSpy.mock.callCount(), 1);
    });

    it('should not call destroy() when dates are unchanged', () => {
      const destroySpy = mock.method(swipe, 'destroy');

      // Same dates as initial
      getCompareDates.mock.mockImplementation(returns({ dateA: '2023-01-01', dateB: '2023-06-01' }));
      swipe.update(store);

      assert.equal(destroySpy.mock.callCount(), 0);
    });
  });

  // ── applyEventListeners() ───────────────────

  describe('applyEventListeners()', () => {
    it('should call callback directly for a flat (non-group) layer', () => {
      const layer = makeMockLayer();
      const callback = mock.fn();
      swipe.applyEventListeners(layer, callback);
      assertCalledWith(callback, layer);
    });

    it('should recurse into sub-layers for a layer group', () => {
      const subLayer = makeMockLayer();
      const groupLayer = makeMockLayer([subLayer]);
      const callback = mock.fn();

      swipe.applyEventListeners(groupLayer, callback);

      // callback should be applied to the leaf sub-layer, not the group
      assertCalledWith(callback, subLayer);
      assertNotCalledWith(callback, groupLayer);
    });

    it('should handle deeply nested layer groups', () => {
      const deepLeaf = makeMockLayer();
      const midLayer = makeMockLayer([deepLeaf]);
      const topGroup = makeMockLayer([midLayer]);
      const callback = mock.fn();

      swipe.applyEventListeners(topGroup, callback);

      assertCalledWith(callback, deepLeaf);
      assert.equal(callback.mock.callCount(), 1);
    });
  });

  // ── setClipMaskA() ──────────────────────────

  describe('setClipMaskA()', () => {
    it('should call context.save(), beginPath(), and clip()', () => {
      const ctx = {
        save: mock.fn(),
        beginPath: mock.fn(),
        moveTo: mock.fn(),
        lineTo: mock.fn(),
        closePath: mock.fn(),
        clip: mock.fn(),
        restore: mock.fn(),
      };
      const event = { context: ctx };
      swipe.setClipMaskA(event);

      assert.ok(ctx.save.mock.callCount() > 0);
      assert.ok(ctx.beginPath.mock.callCount() > 0);
      assert.ok(ctx.clip.mock.callCount() > 0);
    });

    it('should call getRenderPixel with the correct map size coordinates', () => {
      const ctx = {
        save: mock.fn(),
        beginPath: mock.fn(),
        moveTo: mock.fn(),
        lineTo: mock.fn(),
        closePath: mock.fn(),
        clip: mock.fn(),
      };
      const event = { context: ctx };
      swipe.setClipMaskA(event);

      // percentSwipe = 50/100 = 0.5, mapSize = [1000, 800] → widthSideA = 500
      assertCalledWith(getRenderPixel, event, [0, 0]);
      assertCalledWith(getRenderPixel, event, [0, 800]);
      assertCalledWith(getRenderPixel, event, [500, 800]);
      assertCalledWith(getRenderPixel, event, [500, 0]);
    });
  });

  // ── setClipMaskB() ──────────────────────────

  describe('setClipMaskB()', () => {
    it('should call context.save(), beginPath(), and clip()', () => {
      const ctx = {
        save: mock.fn(),
        beginPath: mock.fn(),
        moveTo: mock.fn(),
        lineTo: mock.fn(),
        closePath: mock.fn(),
        clip: mock.fn(),
      };
      const event = { context: ctx };
      swipe.setClipMaskB(event);

      assert.ok(ctx.save.mock.callCount() > 0);
      assert.ok(ctx.beginPath.mock.callCount() > 0);
      assert.ok(ctx.clip.mock.callCount() > 0);
    });

    it('should call getRenderPixel with the correct side B coordinates', () => {
      const ctx = {
        save: mock.fn(),
        beginPath: mock.fn(),
        moveTo: mock.fn(),
        lineTo: mock.fn(),
        closePath: mock.fn(),
        clip: mock.fn(),
      };
      const event = { context: ctx };
      swipe.setClipMaskB(event);

      // widthSideB = 1000 * 0.5 = 500, mapSize = [1000, 800]
      assertCalledWith(getRenderPixel, event, [500, 0]);
      assertCalledWith(getRenderPixel, event, [500, 800]);
      assertCalledWith(getRenderPixel, event, [1000, 800]);
      assertCalledWith(getRenderPixel, event, [1000, 0]);
    });
  });
});

// ─────────────────────────────────────────────
// addLineOverlay / DOM structure tests
// ─────────────────────────────────────────────

describe('addLineOverlay DOM structure', () => {
  beforeEach(() => {
    clearAllMocks();
    document.body.innerHTML = '';
  });

  const buildSwipe = (dateA, dateB, valueOverride = 50) => {
    const map = makeMockMap();
    const store = makeMockStore(dateA, dateB);
    return { swipe: new Swipe(map, store, defaultListenerObj, valueOverride), map };
  };

  it('should render an element with class "ab-swipe-line"', () => {
    buildSwipe('2023-01-01', '2023-06-01');
    assert.notEqual(document.querySelector('.ab-swipe-line'), null);
  });

  it('should render the left label with text "A"', () => {
    buildSwipe('2023-01-01', '2023-06-01');
    const leftLabel = document.querySelector('.left-label');
    assert.ok(leftLabel.textContent.includes('A'));
  });

  it('should render the right label with text "B"', () => {
    buildSwipe('2023-01-01', '2023-06-01');
    const rightLabel = document.querySelector('.right-label');
    assert.ok(rightLabel.textContent.includes('B'));
  });

  it('should show date labels with "show-date-label" class when dates differ', () => {
    buildSwipe('2023-01-01', '2023-06-01');
    const leftLabel = document.querySelector('.left-label');
    const rightLabel = document.querySelector('.right-label');
    assert.ok(leftLabel.classList.contains('show-date-label'));
    assert.ok(rightLabel.classList.contains('show-date-label'));
  });

  it('should include dateA text in the left label when dates differ', () => {
    buildSwipe('2023-01-01', '2023-06-01');
    const leftLabel = document.querySelector('.left-label');
    assert.ok(leftLabel.textContent.includes('2023-01-01'));
  });

  it('should include dateB text in the right label when dates differ', () => {
    buildSwipe('2023-01-01', '2023-06-01');
    const rightLabel = document.querySelector('.right-label');
    assert.ok(rightLabel.textContent.includes('2023-06-01'));
  });

  it('should NOT add "show-date-label" class when dates are the same', () => {
    buildSwipe('2023-01-01', '2023-01-01');
    const leftLabel = document.querySelector('.left-label');
    const rightLabel = document.querySelector('.right-label');
    assert.ok(!leftLabel.classList.contains('show-date-label'));
    assert.ok(!rightLabel.classList.contains('show-date-label'));
  });

  it('should render an element with class "ab-swipe-dragger"', () => {
    buildSwipe('2023-01-01', '2023-06-01');
    assert.notEqual(document.querySelector('.ab-swipe-dragger'), null);
  });

  it('should render an element with class "swipe-dragger-circle"', () => {
    buildSwipe('2023-01-01', '2023-06-01');
    assert.notEqual(document.querySelector('.swipe-dragger-circle'), null);
  });

  it('should set initial translateX to 50% of window.innerWidth when valueOverride is 50', () => {
    buildSwipe('2023-01-01', '2023-06-01', 50);
    const line = document.querySelector('.ab-swipe-line');
    const expectedOffset = window.innerWidth * 0.5;
    assert.equal(line.style.transform, `translateX( ${expectedOffset}px)`);
  });

  it('should set initial translateX to 25% of window.innerWidth when valueOverride is 25', () => {
    buildSwipe('2023-01-01', '2023-06-01', 25);
    const line = document.querySelector('.ab-swipe-line');
    const expectedOffset = window.innerWidth * 0.25;
    assert.equal(line.style.transform, `translateX( ${expectedOffset}px)`);
  });
});

// ─────────────────────────────────────────────
// dragLine / mouse & touch interaction tests
// ─────────────────────────────────────────────

describe('dragLine interactions', () => {
  let map;
  let line;

  beforeEach(() => {
    clearAllMocks();
    document.body.innerHTML = '';
    map = makeMockMap();
    const store = makeMockStore();
    new Swipe(map, store, defaultListenerObj, 50);
    line = document.querySelector('.ab-swipe-line');

    window.dispatchEvent(new MouseEvent('mouseup'));
  });

  it('should add mousemove listener to window on mousedown', () => {
    const addEventSpy = mock.method(window, 'addEventListener');
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    const moveCall = addEventSpy.mock.calls.map((call) => call.arguments).find(([event]) => event === 'mousemove');
    assert.notEqual(moveCall, undefined);
  });

  it('should add mouseup listener to window on mousedown', () => {
    const addEventSpy = mock.method(window, 'addEventListener');
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    const endCall = addEventSpy.mock.calls.map((call) => call.arguments).find(([event]) => event === 'mouseup');
    assert.notEqual(endCall, undefined);
  });

  it('should add touchmove listener to window on touchstart', () => {
    const addEventSpy = mock.method(window, 'addEventListener');
    line.dispatchEvent(new TouchEvent('touchstart', { bubbles: true }));
    const moveCall = addEventSpy.mock.calls.map((call) => call.arguments).find(([event]) => event === 'touchmove');
    assert.notEqual(moveCall, undefined);
  });

  it('should trigger COMPARE_MOVE_START on first mousemove', () => {
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 400 }));
    assertCalledWith(util.events.trigger, COMPARE_MOVE_START);
  });

  it('should trigger COMPARE_MOVE_START only once during a single drag', () => {
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 400 }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 500 }));
    window.dispatchEvent(new MouseEvent('mouseup'));

    const moveStartCalls = util.events.trigger.mock.calls.map((call) => call.arguments).filter(
      ([evt]) => evt === COMPARE_MOVE_START,
    );
    assert.equal(moveStartCalls.length, 1);
  });

  it('should clamp swipe offset to SWIPE_PADDING (30) when dragged to x=0', () => {
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 0 }));
    const updatedLine = document.querySelector('.ab-swipe-line');
    assert.equal(updatedLine.style.transform, 'translateX( 30px)');
  });

  it('should clamp swipe offset to (windowWidth - SWIPE_PADDING) when dragged beyond right edge', () => {
    const windowWidth = window.innerWidth;
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: windowWidth + 100 }));
    const updatedLine = document.querySelector('.ab-swipe-line');
    assert.equal(updatedLine.style.transform, `translateX( ${windowWidth - 30}px)`);
  });

  it('should call map.render() on mousemove', () => {
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 400 }));
    assert.ok(map.render.mock.callCount() > 0);
  });

  it('should trigger compare:moveend on mouseup', () => {
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 400 }));
    window.dispatchEvent(new MouseEvent('mouseup'));
    assertCalledWith(util.events.trigger, 'compare:moveend', match.any(Number));
  });

  it('should remove mousemove and mouseup listeners from window after mouseup', () => {
    const removeEventSpy = mock.method(window, 'removeEventListener');
    line.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    window.dispatchEvent(new MouseEvent('mouseup'));
    assertCalledWith(removeEventSpy, 'mousemove', match.any(Function));
    assertCalledWith(removeEventSpy, 'mouseup', match.any(Function));
  });
});

// ─────────────────────────────────────────────
// Window resize tests
// ─────────────────────────────────────────────

describe('window resize handler', () => {
  it('should rebuild the swipe line in the DOM when resized', () => {
    document.body.innerHTML = '';
    const map = makeMockMap();
    const store = makeMockStore();
    new Swipe(map, store, defaultListenerObj, 50);

    assert.notEqual(document.querySelector('.ab-swipe-line'), null);
    window.dispatchEvent(new Event('resize'));
    assert.notEqual(document.querySelector('.ab-swipe-line'), null);
  });

  it('should NOT rebuild the swipe line if it was already removed before resize', () => {
    document.body.innerHTML = '';
    const map = makeMockMap();
    const store = makeMockStore();
    const swipe = new Swipe(map, store, defaultListenerObj, 50);

    swipe.destroy();
    assert.equal(document.querySelector('.ab-swipe-line'), null);
    window.dispatchEvent(new Event('resize'));
    assert.equal(document.querySelector('.ab-swipe-line'), null);
  });

  it('should remove the resize listener it registered when destroyed', () => {
    document.body.innerHTML = '';
    const map = makeMockMap();
    const store = makeMockStore();
    const swipe = new Swipe(map, store, defaultListenerObj, 50);

    assert.equal(registeredResizeListeners.length, 1);
    const addedHandler = registeredResizeListeners[0];

    swipe.destroy();

    assert.ok(!registeredResizeListeners.includes(addedHandler));
  });
});
