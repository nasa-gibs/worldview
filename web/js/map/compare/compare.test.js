import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, esModule } from '#test/mock';

// Jest automocked ./swipe and ./opacity: their default exports are classes.
mock.module('./swipe', { cache: true, exports: esModule({ default: mock.fn() }) });
mock.module('./opacity', { cache: true, exports: esModule({ default: mock.fn() }) });
mock.module('../../modules/compare/actions', {
  cache: true,
  exports: {
    setValue: mock.fn(),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    default: (() => {
      const listeners = {};
      return {
        events: {
          on: mock.fn((event, callback) => {
            listeners[event] = callback;
          }),
          trigger: (event, payload) => {
            if (listeners[event]) listeners[event](payload);
          },
        },
        browser: {
          mobileAndTabletDevice: false,
        },
      };
    })(),
  },
});

const { default: mapCompare } = require('./compare'); // Update with the actual path
const { default: Swipe } = require('./swipe');
const { default: Opacity } = require('./opacity');
const util = require('../../util/util');
const { setValue } = require('../../modules/compare/actions');
const { COMPARE_MOVE_START, COMPARE_MOVE_END } = require('../../util/constants');

describe('mapCompare', () => {
  let store;
  let mapMock;

  beforeEach(() => {
    clearAllMocks();

    store = {
      dispatch: mock.fn(),
      getState: mock.fn(() => ({
        proj: { selected: 'EPSG:3857' },
        compare: { value: 75 },
      })),
    };

    mapMock = {};

    Swipe.mock.mockImplementation(() => ({
      update: mock.fn(),
      destroy: mock.fn(),
      getSwipeOffset: mock.fn(() => 100),
    }));

    Opacity.mock.mockImplementation(() => ({
      update: mock.fn(),
      destroy: mock.fn(),
    }));
  });

  it('initializes and sets up event listeners correctly', () => {
    const instance = mapCompare(store);

    assertCalledWith(util.events.on, COMPARE_MOVE_START, match.any(Function));
    assertCalledWith(util.events.on, COMPARE_MOVE_END, match.any(Function));

    // Trigger START
    util.events.trigger(COMPARE_MOVE_START);
    assert.equal(instance.dragging, true);

    // Trigger END
    util.events.trigger(COMPARE_MOVE_END, 40);
    assert.equal(instance.dragging, false);
    assert.equal(instance.value, 40);
    assertCalledWith(setValue, 40);
    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('creates a new comparison instance', () => {
    const instance = mapCompare(store);
    instance.create(mapMock, 'swipe');

    assert.ok(Swipe.mock.callCount() > 0);
    assert.equal(instance.active, true);
    assert.equal(instance.value, 75);
  });

  it('updates an existing comparison instance if mode and state are the same', () => {
    const instance = mapCompare(store);
    instance.create(mapMock, 'swipe');

    const mockSwipeInstance = Swipe.mock.calls[0].result;

    // Call create again with same mode and state
    instance.create(mapMock, 'swipe');
    assertCalledWith(mockSwipeInstance.update, store);
  });

  it('destroys old instance and creates new one if mode changes', () => {
    const instance = mapCompare(store);
    instance.create(mapMock, 'swipe');

    const mockSwipeInstance = Swipe.mock.calls[0].result;

    instance.create(mapMock, 'opacity');
    assert.ok(mockSwipeInstance.destroy.mock.callCount() > 0);
    assert.ok(Opacity.mock.callCount() > 0);
  });

  it('calls update on comparison if it exists', () => {
    const instance = mapCompare(store);
    instance.create(mapMock, 'swipe');

    const mockSwipeInstance = Swipe.mock.calls[0].result;
    const groupMock = {};
    instance.update(groupMock);

    assertCalledWith(mockSwipeInstance.update, store, groupMock);
  });

  it('returns offset only for swipe mode', () => {
    const instance = mapCompare(store);

    assert.equal(instance.getOffset(), null); // No comparison yet

    instance.create(mapMock, 'opacity');
    assert.equal(instance.getOffset(), null); // Wrong mode

    instance.create(mapMock, 'swipe');
    assert.equal(instance.getOffset(), 100); // Swipe mode
  });

  it('destroys the comparison properly', () => {
    const instance = mapCompare(store);
    instance.create(mapMock, 'swipe');

    const mockSwipeInstance = Swipe.mock.calls[0].result;

    instance.destroy();

    assert.ok(mockSwipeInstance.destroy.mock.callCount() > 0);
    assert.equal(instance.value, 50);
    assertCalledWith(setValue, 50);
    assert.ok(store.dispatch.mock.callCount() > 0);
    assert.equal(instance.active, false);
  });
});
