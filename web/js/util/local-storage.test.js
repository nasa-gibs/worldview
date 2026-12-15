/* eslint-disable no-restricted-globals */
// ---------------------------------------------------------------------------
// Helpers — reset module between tests that need different localStorage states
// ---------------------------------------------------------------------------
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { mockImplementationOnce, restoreAllMocks } from '#test/mock';

// local-storage.js checks for a working localStorage when it loads, so load a
// new copy of it each time.
function getFreshModule() {
  delete require.cache[require.resolve('./local-storage')];
  return require('./local-storage').default;
}

// ---------------------------------------------------------------------------
// enabled — localStorage available and functional
// ---------------------------------------------------------------------------

describe('enabled', () => {
  it('is true when localStorage is available and functional', () => {
    const storage = getFreshModule();
    assert.equal(storage.enabled, true);
  });

  it('is false when localStorage.setItem throws', () => {
    mock.method(Storage.prototype, 'setItem', () => {
      throw new Error('Storage disabled');
    });
    const storage = getFreshModule();
    assert.equal(storage.enabled, false);
    restoreAllMocks();
  });

  it('logs a warning when localStorage throws', () => {
    const warnSpy = mock.method(console, 'warn', () => {});
    mock.method(Storage.prototype, 'setItem', () => {
      throw new Error('Storage disabled');
    });
    getFreshModule();
    assertCalledWith(warnSpy, 'Local storage disabled.');
    restoreAllMocks();
  });

  it('is undefined when window.localStorage is falsy', () => {
    const originalLocalStorage = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      value: null,
      configurable: true,
      writable: true,
    });
    const storage = getFreshModule();
    assert.equal(storage.enabled, undefined);
    Object.defineProperty(window, 'localStorage', originalLocalStorage);
  });
});

// ---------------------------------------------------------------------------
// keys
// ---------------------------------------------------------------------------

describe('keys', () => {
  let storage;
  beforeEach(() => { storage = getFreshModule(); });

  it('exports RECENT_LAYERS key', () => {
    assert.equal(storage.keys.RECENT_LAYERS, 'recentLayers');
  });

  it('exports LOCATION_SEARCH_COLLAPSED key', () => {
    assert.equal(storage.keys.LOCATION_SEARCH_COLLAPSED, 'locationSearchState');
  });

  it('exports DISMISSED_EVENT_VIS_ALERT key', () => {
    assert.equal(storage.keys.DISMISSED_EVENT_VIS_ALERT, 'dismissedEventVisibilityAlert');
  });

  it('exports DISMISSED_COMPARE_ALERT key', () => {
    assert.equal(storage.keys.DISMISSED_COMPARE_ALERT, 'dismissedCompareAlert');
  });

  it('exports DISMISSED_DISTRACTION_FREE_ALERT key', () => {
    assert.equal(storage.keys.DISMISSED_DISTRACTION_FREE_ALERT, 'dismissedDistractionFreeAlert');
  });

  it('exports DISSMISSED_DDV_ZOOM_ALERT key', () => {
    assert.equal(storage.keys.DISSMISSED_DDV_ZOOM_ALERT, 'dismissedDDVZoomAlert');
  });

  it('exports DISSMISSED_DDV_LOCATION_ALERT key', () => {
    assert.equal(storage.keys.DISSMISSED_DDV_LOCATION_ALERT, 'dismissedDDVLocationAlert');
  });

  it('exports GLOBAL_TEMPERATURE_UNIT key', () => {
    assert.equal(storage.keys.GLOBAL_TEMPERATURE_UNIT, 'globalTemperatureUnit');
  });

  it('exports HIDE_TOUR key', () => {
    assert.equal(storage.keys.HIDE_TOUR, 'hideTour');
  });

  it('exports HIDE_EDS_WARNING key', () => {
    assert.equal(storage.keys.HIDE_EDS_WARNING, 'hideEDS');
  });

  it('exports SIDEBAR_COLLAPSED key', () => {
    assert.equal(storage.keys.SIDEBAR_COLLAPSED, 'sidebarState');
  });

  it('exports COORDINATE_FORMAT key', () => {
    assert.equal(storage.keys.COORDINATE_FORMAT, 'coordinateFormat');
  });

  it('exports NOTIFICATION_OUTAGE key', () => {
    assert.equal(storage.keys.NOTIFICATION_OUTAGE, 'outage');
  });

  it('exports NOTIFICATION_ALERT key', () => {
    assert.equal(storage.keys.NOTIFICATION_ALERT, 'alert');
  });

  it('exports NOTIFICATION_MSG key', () => {
    assert.equal(storage.keys.NOTIFICATION_MSG, 'message');
  });

  it('exports GROUP_OVERLAYS key', () => {
    assert.equal(storage.keys.GROUP_OVERLAYS, 'groupOverlays');
  });

  it('exports ALWAYS_SHOW_DATELINES key', () => {
    assert.equal(storage.keys.ALWAYS_SHOW_DATELINES, 'alwaysShowDatelines');
  });

  it('exports ALLOW_GRANULE_REORDER key', () => {
    assert.equal(storage.keys.ALLOW_GRANULE_REORDER, 'allowGranuleReorder');
  });
});

// ---------------------------------------------------------------------------
// getItem
// ---------------------------------------------------------------------------

describe('getItem()', () => {
  beforeEach(() => localStorage.clear());

  it('returns the stored value when localStorage is enabled', () => {
    const storage = getFreshModule();
    localStorage.setItem('testKey', 'testValue');
    assert.equal(storage.getItem('testKey'), 'testValue');
  });

  it('returns null when key does not exist', () => {
    const storage = getFreshModule();
    assert.equal(storage.getItem('nonexistent'), null);
  });

  it('returns false when localStorage is disabled', () => {
    mockImplementationOnce(mock.method(Storage.prototype, 'setItem'), () => {
      throw new Error('disabled');
    });
    mock.method(console, 'warn', () => {});
    const storage = getFreshModule();
    restoreAllMocks();
    // enabled is false so getItem returns false (false && ...)
    assert.equal(storage.getItem('anyKey'), false);
  });
});

// ---------------------------------------------------------------------------
// setItem
// ---------------------------------------------------------------------------

describe('setItem()', () => {
  beforeEach(() => localStorage.clear());

  it('stores a value in localStorage when enabled', () => {
    const storage = getFreshModule();
    storage.setItem('myKey', 'myValue');
    assert.equal(localStorage.getItem('myKey'), 'myValue');
  });

  it('does not throw when localStorage is disabled', () => {
    mockImplementationOnce(mock.method(Storage.prototype, 'setItem'), () => {
      throw new Error('disabled');
    });
    mock.method(console, 'warn', () => {});
    const storage = getFreshModule();
    restoreAllMocks();
    assert.doesNotThrow(() => storage.setItem('key', 'value'));
  });

  it('does not write to localStorage when disabled', () => {
    mockImplementationOnce(mock.method(Storage.prototype, 'setItem'), () => {
      throw new Error('disabled');
    });
    mock.method(console, 'warn', () => {});
    const storage = getFreshModule();
    restoreAllMocks();
    const setItemSpy = mock.method(Storage.prototype, 'setItem');
    storage.setItem('key', 'value');
    assert.equal(setItemSpy.mock.callCount(), 0);
    setItemSpy.mock.restore();
  });
});

// ---------------------------------------------------------------------------
// removeItem
// ---------------------------------------------------------------------------

describe('removeItem()', () => {
  beforeEach(() => localStorage.clear());

  it('removes a key from localStorage when enabled', () => {
    const storage = getFreshModule();
    localStorage.setItem('removeMe', 'yes');
    storage.removeItem('removeMe');
    assert.equal(localStorage.getItem('removeMe'), null);
  });

  it('does not throw when localStorage is disabled', () => {
    mockImplementationOnce(mock.method(Storage.prototype, 'setItem'), () => {
      throw new Error('disabled');
    });
    mock.method(console, 'warn', () => {});
    const storage = getFreshModule();
    restoreAllMocks();
    assert.doesNotThrow(() => storage.removeItem('key'));
  });

  it('does not call localStorage.removeItem when disabled', () => {
    mockImplementationOnce(mock.method(Storage.prototype, 'setItem'), () => {
      throw new Error('disabled');
    });
    mock.method(console, 'warn', () => {});
    const storage = getFreshModule();
    restoreAllMocks();
    const removeItemSpy = mock.method(Storage.prototype, 'removeItem');
    storage.removeItem('key');
    assert.equal(removeItemSpy.mock.callCount(), 0);
    removeItemSpy.mock.restore();
  });
});
