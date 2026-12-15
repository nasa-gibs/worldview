/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, before, after, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { clearAllMocks, rejects, restoreAllMocks, useFakeTimers } from '#test/mock';
import { render, cleanup, act, waitFor, screen } from '@testing-library/react';

mock.module('./loading-indicator', {
  cache: true,
  exports: {
    default: (() => {
      return function MockLoadingIndicator() {
        return <div data-testid="loading-indicator">Loading...</div>;
      };
    })(),
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Progress: ({ value }) => <div data-testid="progress-bar" data-value={String(value)} />,
  },
});
mock.module('p-queue', {
  cache: true,
  exports: {
    default: (() => {
      class MockPQueue {
        constructor() {
          this.size = 0;
          this.pending = 0;
        }

        add(fn) {
          return fn();
        }

        clear() {}
        onEmpty() {
          return Promise.resolve();
        }
      }

      const Timeout = class TimeoutError extends Error {};

      return {
        __esModule: true,
        default: MockPQueue,
        TimeoutError: Timeout,
      };
    })(),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    default: (() => {
      const mocked = {
        dateAdd: mock.fn((date, interval, delta) => new Date(date.getTime() + 86400000)),
        objectLength: mock.fn((obj) => Object.keys(obj || {}).length),
        toISOStringSeconds: mock.fn((date) => (date ? date.toISOString() : '')),
        parseDateUTC: mock.fn((str) => new Date(str)),
      };

      return {
        __esModule: true,
        default: mocked,
        ...mocked,
      };
    })(),
  },
});
mock.module('../../modules/date/util', {
  cache: true,
  exports: {
    getNextImageryDelta: mock.fn(() => new Date('2026-05-01T00:00:00Z')),
    getValidDateRanges: mock.fn(() => [new Date('2026-05-01T00:00:00Z')]),
  },
});

const PlayQueue = require('./play-queue').default;

const { TimeoutError } = require('p-queue');

const { getValidDateRanges } = require('../../modules/date/util');

describe('PlayQueue Component', () => {
  let defaultProps;
  let rafCallbacks;
  let nextRafId;
  let currentTime;
  let viewHandlers;
  let view;
  let selected;

  const flushRaf = (timestamp = currentTime) => {
    const callbacks = Array.from(rafCallbacks.values());
    rafCallbacks.clear();
    callbacks.forEach((cb) => cb(timestamp));
  };

  before(() => {
    rafCallbacks = new Map();
    nextRafId = 1;

    mock.method(window, 'requestAnimationFrame', (cb) => {
      const id = nextRafId++;
      rafCallbacks.set(id, cb);
      return id;
    });

    mock.method(window, 'cancelAnimationFrame', (id) => {
      rafCallbacks.delete(id);
    });

    if (!document.timeline) {
      document.timeline = { currentTime: 1000 };
    }
  });

  beforeEach(() => {
    useFakeTimers();
    currentTime = 1000;
    mock.method(performance, 'now', () => currentTime);

    viewHandlers = {};
    view = {
      on: mock.fn((name, cb) => {
        viewHandlers[name] = cb;
      }),
      un: mock.fn(),
    };
    selected = {
      getView: mock.fn(() => view),
      on: mock.fn((name, cb) => {
        viewHandlers[name] = cb;
      }),
      un: mock.fn(),
    };

    defaultProps = {
      endDate: new Date('2026-05-10T00:00:00Z'),
      isMobile: false,
      isPlaying: true,
      promiseImageryForTime: mock.fn(() => Promise.resolve()),
      selectDate: mock.fn(),
      speed: 10,
      startDate: new Date('2026-05-01T00:00:00Z'),
      togglePlaying: mock.fn(),
      currentDate: new Date('2026-05-01T00:00:00Z'),
      delta: 1,
      interval: 'day',
      isLoopActive: true,
      onClose: mock.fn(),
      numberOfFrames: 10,
      snappedCurrentDate: new Date('2026-05-01T00:00:00Z'),
      isKioskModeActive: false,
      map: {
        ui: {
          selected,
        },
      },
      autoSelected: false,
      layers: [],
    };
  });

  afterEach(() => {
    cleanup();
    clearAllMocks();
    // Fully drain RAF callbacks with a safety limit to prevent infinite loops
    let attempts = 0;
    while (rafCallbacks.size > 0 && attempts < 10) {
      flushRaf();
      attempts++;
    }
    rafCallbacks.clear();
    mock.timers.reset();
  });

  after(() => {
    // Reset state for subsequent test runs
    rafCallbacks.clear();
    nextRafId = 1;
    currentTime = 1000;
    restoreAllMocks();
  });

  const advanceAnimation = async (ms) => {
    currentTime += ms;
    await act(async () => {
      mock.timers.tick(ms);
      flushRaf(currentTime);
      await Promise.resolve();
    });
  };

  const renderPlayQueue = async (props = {}) => {
    let result;

    await act(async () => {
      result = render(<PlayQueue {...defaultProps} {...props} />);
      await Promise.resolve();
    });

    return result;
  };

  it('renders the loading indicator while buffering frames when there is only one frame', async () => {
    await act(async () => {
      render(<PlayQueue {...defaultProps} isPlaying={false} numberOfFrames={1} />);
      await Promise.resolve();
    });

    assertInDocument(screen.getByTestId('loading-indicator'));
  });

  it('updates the loop active ref on prop change without throwing', async () => {
    const { rerender } = await renderPlayQueue({ isLoopActive: false });
    rerender(<PlayQueue {...defaultProps} isLoopActive />);
    assert.equal(defaultProps.togglePlaying.mock.callCount(), 0);
  });

  it('handles speed changes and buffer size calculations on rerender', async () => {
    const { rerender } = await renderPlayQueue({ speed: 0.5 });
    rerender(<PlayQueue {...defaultProps} speed={2} />);
    assert.ok(defaultProps.promiseImageryForTime.mock.callCount() > 0);
  });

  it('cleans up registered event listeners on unmount', async () => {
    const { unmount } = await renderPlayQueue({ isPlaying: false });
    unmount();

    assert.ok(selected.getView.mock.callCount() > 0);
    assertCalledWith(view.un, 'propertychange', match.any(Function));
    assertCalledWith(selected.un, 'moveend', match.any(Function));
  });

  it('handles TimeoutError during imagery preload', async () => {
    // waitFor() can't advance node:test's fake timers (it could Jest's).
    mock.timers.reset();
    const consoleSpy = mock.method(console, 'error', () => {});
    defaultProps.promiseImageryForTime.mock.mockImplementation(rejects(new TimeoutError('Loading timed out')));

    await act(async () => {
      render(<PlayQueue {...defaultProps} />);
      await Promise.resolve();
    });

    await waitFor(() => {
      assertCalledWith(consoleSpy, match.stringContaining('Imagery loading timed out'));
    });

    consoleSpy.mock.restore();
  });

  it('executes the animation loop and advances frames', async () => {
    await renderPlayQueue();

    await advanceAnimation(5000);
    await advanceAnimation(5000);

    assert.ok(defaultProps.selectDate.mock.callCount() > 0);
  });

  it('renders progress bar on mobile when animation starts', async () => {
    // waitFor() can't advance node:test's fake timers (it could Jest's).
    mock.timers.reset();
    await renderPlayQueue({ isMobile: true, speed: 2 });

    await waitFor(() => {
      assertInDocument(screen.queryByTestId('progress-bar'));
    });

    assertHasAttribute(screen.getByTestId('progress-bar'), 'data-value');
  });

  it('uses autoSelected date calculation when enabled', async () => {
    await renderPlayQueue({ autoSelected: true, layers: [{}] });
    assert.ok(getValidDateRanges.mock.callCount() > 0);
  });

  it('selects the startDate immediately when there is only one frame', async () => {
    await renderPlayQueue({ numberOfFrames: 1 });

    assertCalledWith(defaultProps.selectDate, defaultProps.startDate);
    assert.ok(defaultProps.togglePlaying.mock.callCount() > 0);
  });

  it('stops playing and toggles off when loop is disabled and endDate is reached', async () => {
    await renderPlayQueue({ isLoopActive: false, snappedCurrentDate: defaultProps.endDate });

    // Each advance plays one frame here (Jest's fake timers also ran the
    // requestAnimationFrame callbacks, so two advances played them all).
    // Play enough frames to get from startDate to endDate.
    for (let frame = 0; frame < 15 && !defaultProps.togglePlaying.mock.callCount(); frame += 1) {
      await advanceAnimation(5000);
    }

    assert.ok(defaultProps.togglePlaying.mock.callCount() > 0);
  });

  it('loops back to startDate when reaching endDate with loop active', async () => {
    await renderPlayQueue({ isLoopActive: true, snappedCurrentDate: defaultProps.endDate });

    await advanceAnimation(5000);
    await advanceAnimation(5000);

    assert.equal(defaultProps.togglePlaying.mock.callCount(), 0);
    assertCalledWith(defaultProps.selectDate, defaultProps.startDate);
  });
});
