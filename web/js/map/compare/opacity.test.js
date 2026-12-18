import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, returns, useFakeTimers } from '#test/mock';

mock.module('react-dom/client', {
  cache: true,
  exports: {
    createRoot: mock.fn(),
  },
});
mock.module('../../components/compare/opacity-slider', {
  cache: true,
  exports: { default: () => <div data-testid="opacity-slider" /> },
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

const { createRoot } = require('react-dom/client');
const { default: Opacity } = require('./opacity');
// Adjust the import path if necessary
const { getCompareDates } = require('../../modules/compare/selectors');
const util = require('../../util/util');
const { COMPARE_MOVE_END } = require('../../util/constants');

describe('Opacity Compare Class', () => {
  let mockMap;
  let mockStore;
  let mockFirstLayer;
  let mockSecondLayer;
  let mockRoot;

  beforeEach(() => {
    clearAllMocks();
    useFakeTimers();

    // Setup DOM
    document.body.innerHTML = '<div id="wv-map"></div>';

    // Mock createRoot returns
    mockRoot = {
      render: mock.fn(),
      unmount: mock.fn(),
    };
    createRoot.mock.mockImplementation(returns(mockRoot));

    // Mock Layers
    mockFirstLayer = { setOpacity: mock.fn() };
    mockSecondLayer = { setOpacity: mock.fn() };

    // Mock Map
    mockMap = {
      getLayers: mock.fn(() => ({
        getArray: mock.fn(() => [mockFirstLayer, mockSecondLayer]),
      })),
    };

    // Mock Store
    mockStore = {
      getState: mock.fn(() => ({})),
    };

    // Mock Selectors
    getCompareDates.mock.mockImplementation(returns({ dateA: '2023-01-01', dateB: '2023-01-02' }));
  });

  afterEach(() => {
    mock.timers.reset();
  });

  it('initializes correctly and sets initial layer opacities', () => {
    const opacityInstance = new Opacity(mockMap, mockStore, {}, 75);

    assertCalledWith(createRoot, opacityInstance.sliderCase);
    assert.ok(getCompareDates.mock.callCount() > 0);
    assert.equal(opacityInstance.dateA, '2023-01-01');
    assert.equal(opacityInstance.dateB, '2023-01-02');

    // oninput is called during create
    assertCalledWith(mockFirstLayer.setOpacity, 0.25); // 1 - 0.75
    assertCalledWith(mockSecondLayer.setOpacity, 0.75);
    assertCalledWith(util.events.trigger, COMPARE_MOVE_END, 75);
  });

  it('uses default value if valueOverride is not provided', () => {
    // eslint-disable-next-line no-unused-vars
    const opacityInstance = new Opacity(mockMap, mockStore, {});

    assertCalledWith(mockFirstLayer.setOpacity, 0.5);
    assertCalledWith(mockSecondLayer.setOpacity, 0.5);
  });

  it('updates dates and re-renders on update()', () => {
    const opacityInstance = new Opacity(mockMap, mockStore, {}, 50);

    getCompareDates.mock.mockImplementation(returns({ dateA: '2023-02-01', dateB: '2023-02-02' }));
    opacityInstance.update(mockStore);

    assert.equal(opacityInstance.dateA, '2023-02-01');
    assert.equal(opacityInstance.dateB, '2023-02-02');
    assert.equal(mockRoot.render.mock.callCount(), 2); // 1 for create, 1 for update
  });

  it('renders slider into the DOM map container', () => {
    const opacityInstance = new Opacity(mockMap, mockStore, {}, 50);
    const mapCase = document.getElementById('wv-map');

    assert.equal(mapCase.contains(opacityInstance.sliderCase), true);
    assert.ok(mockRoot.render.mock.callCount() > 0);
  });

  it('adjusts opacities and triggers event on oninput()', () => {
    const opacityInstance = new Opacity(mockMap, mockStore, {}, 50);

    opacityInstance.oninput(30);

    assertCalledWith(mockFirstLayer.setOpacity, 0.7); // 1 - 0.3
    assertCalledWith(mockSecondLayer.setOpacity, 0.3);
    assertCalledWith(util.events.trigger, COMPARE_MOVE_END, 30);
  });

  it('destroys correctly and unmounts react root asynchronously', () => {
    const opacityInstance = new Opacity(mockMap, mockStore, {}, 50);
    const mapCase = document.getElementById('wv-map');

    assert.equal(mapCase.contains(opacityInstance.sliderCase), true);

    opacityInstance.destroy();

    // Immediate state changes
    assert.equal(opacityInstance.isDestroyed, true);
    assert.equal(opacityInstance.root, null);

    // Render should abort if destroyed
    opacityInstance.renderSlider([mockFirstLayer, mockSecondLayer]);
    assert.equal(mockRoot.render.mock.callCount(), 1); // Only the initial render from constructor

    // DOM and unmount handled in setTimeout
    mock.timers.runAll();

    assert.ok(mockRoot.unmount.mock.callCount() > 0);
    assert.equal(mapCase.contains(opacityInstance.sliderCase), false);
  });

  it('prevents multiple destruction calls', () => {
    const opacityInstance = new Opacity(mockMap, mockStore, {}, 50);

    opacityInstance.destroy();
    opacityInstance.destroy(); // Second call

    mock.timers.runAll();
    assert.equal(mockRoot.unmount.mock.callCount(), 1);
  });
});
