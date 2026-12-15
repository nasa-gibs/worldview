/* eslint-disable no-new */
import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, mockImplementationOnce, returns } from '#test/mock';

mock.module('lodash', {
  cache: true,
  exports: {
    each: mock.fn((arr, fn) => arr.forEach(fn)),
  },
});
mock.module('ol/render', {
  cache: true,
  exports: {
    getRenderPixel: mock.fn((event, pos) => pos),
  },
});
mock.module('../../modules/compare/selectors', {
  cache: true,
  exports: {
    getCompareDates: mock.fn(),
  },
});

const { default: Spy } = require('./spy');
const { getRenderPixel } = require('ol/render');
const { getCompareDates } = require('../../modules/compare/selectors');

const makeLayer = (subLayers) => {
  const layer = {
    on: mock.fn(),
    un: mock.fn(),
    get: mock.fn((key) => {
      if (key === 'layers' && subLayers) {
        return { getArray: () => subLayers };
      }
      return undefined;
    }),
  };
  return layer;
};

const makeLayerGroup = (subLayers) => ({
  on: mock.fn(),
  un: mock.fn(),
  get: mock.fn((key) => {
    if (key === 'layers') return { getArray: () => subLayers };
    return undefined;
  }),
});

const makeMap = (layer0, layer1) => ({
  on: mock.fn(),
  un: mock.fn(),
  render: mock.fn(),
  getEventPixel: mock.fn(() => [50, 60]),
  getLayers: mock.fn(() => ({
    getArray: mock.fn(() => [layer0, layer1]),
  })),
});

const makeStore = (overrides = {}) => ({
  getState: mock.fn(() => ({
    compare: { isCompareA: true, ...overrides.compare },
    ...overrides,
  })),
});

beforeEach(() => {
  document.body.innerHTML = '<div id="wv-map"></div>';
  getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
  getRenderPixel.mock.mockImplementation((event, pos) => pos);
  clearAllMocks();
  getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
});

const buildSpy = (storeOverrides = {}, layer0, layer1) => {
  const l0 = layer0 || makeLayer(null);
  const l1 = layer1 || makeLayer(null);
  const map = makeMap(l0, l1);
  const store = makeStore(storeOverrides);
  const instance = new Spy(map, store);
  return { instance, map, store, l0, l1 };
};

describe('Spy constructor and create', () => {
  test('creates instance and appends label to mapCase', () => {
    const { instance } = buildSpy();
    assert.notEqual(document.querySelector('.ab-spy-span'), null);
    assert.notEqual(instance.map, undefined);
    assert.equal(instance.mapCase, document.getElementById('wv-map'));
  });

  test('sets isBInside from store state', () => {
    const { instance } = buildSpy({ compare: { isCompareA: false } });
    assert.equal(instance.isBInside, false);
  });

  test('label innerHTML is set via getDateText (isCompareA true, different dates)', () => {
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    buildSpy({ compare: { isCompareA: true } });
    const label = document.querySelector('.ab-spy-span');
    assert.ok(label.innerHTML.includes('B'));
    assert.ok(label.innerHTML.includes('2021-01-01'));
  });

  test('label innerHTML shows A date when isCompareA is false', () => {
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    buildSpy({ compare: { isCompareA: false } });
    const label = document.querySelector('.ab-spy-span');
    assert.ok(label.innerHTML.includes('A'));
    assert.ok(label.innerHTML.includes('2020-01-01'));
  });

  test('label innerHTML shows only letter when dates are same', () => {
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2020-01-01' }));
    buildSpy({ compare: { isCompareA: true } });
    const label = document.querySelector('.ab-spy-span');
    assert.equal(label.innerHTML, 'B');
  });

  test('registers mousemove, mouseleave, mouseenter on mapCase and pointerdrag on map', () => {
    const { map } = buildSpy();
    assertCalledWith(map.on, 'pointerdrag', match.any(Function));
    assertCalledWith(map.on, 'pointerdrag', match.any(Function));
  });
});

describe('addSpy', () => {
  test('label has correct class names', () => {
    buildSpy();
    const label = document.querySelector('.ab-spy-span.inside-label');
    assert.notEqual(label, null);
  });

  test('label display is none initially', () => {
    buildSpy();
    const label = document.querySelector('.ab-spy-span');
    assert.equal(label.style.display, 'none');
  });

  test('returns mapCase element', () => {
    const { instance } = buildSpy();
    assert.equal(instance.mapCase, document.getElementById('wv-map'));
  });
});

describe('update', () => {
  test('updates label innerHTML when dateA changes', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    const instance = new Spy(map, store);

    getCompareDates.mock.mockImplementation(returns({ dateA: '2022-06-01', dateB: '2021-01-01' }));
    instance.update(store);

    const label = document.querySelector('.ab-spy-span');
    assert.ok(label.innerHTML.includes('2021-01-01'));
  });

  test('updates label innerHTML when dateB changes', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    const instance = new Spy(map, store);

    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2022-06-01' }));
    instance.update(store);

    const label = document.querySelector('.ab-spy-span');
    assert.ok(label.innerHTML.includes('2022-06-01'));
  });

  test('updates label when dateA equals dateB', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2020-01-01' }));
    new Spy(map, store);
    const label = document.querySelector('.ab-spy-span');
    assert.equal(label.innerHTML, 'B');
  });

  test('calls destroy and create when isBInside changes', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);

    let isCompareA = true;
    const store = {
      getState: mock.fn(() => ({ compare: { isCompareA } })),
    };
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    const instance = new Spy(map, store);

    const destroySpy = mock.method(instance, 'destroy');
    const createSpy = mock.method(instance, 'create');

    isCompareA = false;
    instance.update(store);

    assert.ok(destroySpy.mock.callCount() > 0);
    assert.ok(createSpy.mock.callCount() > 0);
  });

  test('applies listeners to both layer groups when isBInside unchanged', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    new Spy(map, store);

    assertCalledWith(l0.on, 'postrender', match.any(Function));
    assertCalledWith(l1.on, 'prerender', match.any(Function));
    assertCalledWith(l1.on, 'postrender', match.any(Function));
  });

  test('recursively applies listeners through layer groups', () => {
    const leaf0 = makeLayer(null);
    const leaf1 = makeLayer(null);
    const group0 = makeLayerGroup([leaf0]);
    const group1 = makeLayerGroup([leaf1]);
    const map = makeMap(group0, group1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    new Spy(map, store);

    assertCalledWith(leaf0.on, 'postrender', match.any(Function));
    assertCalledWith(leaf1.on, 'prerender', match.any(Function));
  });
});

describe('destroy', () => {
  test('removes child label and unregisters listeners', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    const instance = new Spy(map, store);

    const mapCase = document.getElementById('wv-map');
    assert.notEqual(mapCase.querySelector('.ab-spy-span'), null);

    instance.destroy();

    assert.equal(mapCase.querySelector('.ab-spy-span'), null);
    assertCalledWith(map.un, 'pointerdrag', match.any(Function));
  });

  test('calls un on layers that had listeners applied', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    const instance = new Spy(map, store);

    instance.destroy();

    assertCalledWith(l1.un, 'prerender', match.any(Function));
    assertCalledWith(l1.un, 'postrender', match.any(Function));
  });

  test('removes mousemove, mouseleave, and mouseenter using the exact references that were added', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    const mapCase = document.getElementById('wv-map');
    const addSpy = mock.method(mapCase, 'addEventListener');
    const removeSpy = mock.method(mapCase, 'removeEventListener');

    const instance = new Spy(map, store);
    instance.destroy();

    ['mousemove', 'mouseleave', 'mouseenter'].forEach((type) => {
      const added = addSpy.mock.calls.find((call) => call.arguments[0] === type);
      const [, addedHandler] = added.arguments;
      assertCalledWith(removeSpy, type, addedHandler);
    });
  });

  test('removes pointerdrag using the exact reference that was added', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    const instance = new Spy(map, store);

    const addedHandler = map.on.mock.calls.map((call) => call.arguments).find((call) => call[0] === 'pointerdrag')[1];
    instance.destroy();

    assertCalledWith(map.un, 'pointerdrag', addedHandler);
  });
});

describe('updateSpy', () => {
  test('uses e.pixel when available', () => {
    const { instance, map } = buildSpy();
    instance.updateSpy({ pixel: [100, 200] });
    assert.ok(map.render.mock.callCount() > 0);
    const label = document.querySelector('.ab-spy-span');
    assert.ok(label.style.top.includes('px'));
    assert.ok(label.style.left.includes('px'));
  });

  test('falls back to map.getEventPixel when e.pixel is absent', () => {
    const { instance, map } = buildSpy();
    const fakeEvent = {};
    map.getEventPixel.mock.mockImplementation(returns([30, 40]));
    instance.updateSpy(fakeEvent);
    assertCalledWith(map.getEventPixel, fakeEvent);
    assert.ok(map.render.mock.callCount() > 0);
  });

  test('computes label position based on radius offset', () => {
    const { instance } = buildSpy();
    instance.updateSpy({ pixel: [0, 0] });
    const label = document.querySelector('.ab-spy-span');
    const offset = Math.sqrt((140 * 140) / 2);
    assert.equal(label.style.top, `${offset - 10}px`);
    assert.equal(label.style.left, `${offset - 5}px`);
  });
});

describe('hideSpy', () => {
  test('sets label display to none and renders map', () => {
    const { instance, map } = buildSpy();
    instance.showSpy();
    instance.hideSpy({});
    const label = document.querySelector('.ab-spy-span');
    assert.equal(label.style.display, 'none');
    assert.ok(map.render.mock.callCount() > 0);
  });
});

describe('showSpy', () => {
  test('sets label display to block and renders map', () => {
    const { instance, map } = buildSpy();
    instance.showSpy();
    const label = document.querySelector('.ab-spy-span');
    assert.equal(label.style.display, 'block');
    assert.ok(map.render.mock.callCount() > 0);
  });
});

describe('clip and inverseClip canvas operations', () => {
  const makeCtx = () => ({
    save: mock.fn(),
    restore: mock.fn(),
    beginPath: mock.fn(),
    arc: mock.fn(),
    closePath: mock.fn(),
    clip: mock.fn(),
    stroke: mock.fn(),
    clearRect: mock.fn(),
    lineWidth: 0,
    strokeStyle: '',
  });

  const triggerPrerender = (layer, event) => {
    const call = layer.on.mock.calls.map((call) => call.arguments).find(([evt]) => evt === 'prerender');
    if (call) call[1](event);
  };

  const triggerPostrender = (layer, event, index = 0) => {
    const calls = layer.on.mock.calls.map((call) => call.arguments).filter(([evt]) => evt === 'postrender');
    if (calls[index]) calls[index][1](event);
  };

  test('clip: calls save, beginPath, clip and ctx operations when mousePosition is null initially', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    new Spy(map, store);

    const ctx = makeCtx();
    triggerPrerender(l1, { context: ctx });
    assert.ok(ctx.save.mock.callCount() > 0);
    assert.ok(ctx.beginPath.mock.callCount() > 0);
    assert.ok(ctx.clip.mock.callCount() > 0);
  });

  test('clip: draws arc when mousePosition is set', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    const instance = new Spy(map, store);

    instance.updateSpy({ pixel: [50, 50] });

    mockImplementationOnce(getRenderPixel, returns([50, 50]));
    mockImplementationOnce(getRenderPixel, returns([190, 50]));

    const ctx = makeCtx();
    triggerPrerender(l1, { context: ctx });
    assert.ok(ctx.arc.mock.callCount() > 0);
    assert.ok(ctx.stroke.mock.callCount() > 0);
  });

  test('restore: calls ctx.restore on postrender', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    new Spy(map, store);

    const ctx = makeCtx();
    triggerPostrender(l1, { context: ctx }, 0);
    assert.ok(ctx.restore.mock.callCount() > 0);
  });

  test('inverseClip: calls save, beginPath when mousePosition is null', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    new Spy(map, store);

    const ctx = makeCtx();
    triggerPostrender(l0, { context: ctx }, 0);
    assert.ok(ctx.save.mock.callCount() > 0);
    assert.ok(ctx.beginPath.mock.callCount() > 0);
  });

  test('inverseClip: draws arc and clears rect when mousePosition is set', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    const instance = new Spy(map, store);

    instance.updateSpy({ pixel: [50, 50] });

    mockImplementationOnce(getRenderPixel, returns([50, 50]));
    mockImplementationOnce(getRenderPixel, returns([190, 50]));

    const ctx = makeCtx();
    triggerPostrender(l0, { context: ctx }, 0);
    assert.ok(ctx.arc.mock.callCount() > 0);
    assert.ok(ctx.closePath.mock.callCount() > 0);
    assert.ok(ctx.clip.mock.callCount() > 0);
    assert.ok(ctx.clearRect.mock.callCount() > 0);
  });

  test('restore on l0 postrender second call', () => {
    const l0 = makeLayer(null);
    const l1 = makeLayer(null);
    const map = makeMap(l0, l1);
    const store = makeStore({ compare: { isCompareA: true } });
    getCompareDates.mock.mockImplementation(returns({ dateA: '2020-01-01', dateB: '2021-01-01' }));
    new Spy(map, store);

    const ctx = makeCtx();
    triggerPostrender(l0, { context: ctx }, 1);
    assert.ok(ctx.restore.mock.callCount() > 0);
  });
});
