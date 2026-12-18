import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';

mock.module('../../util/local-storage', {
  cache: true,
  exports: {
    keys: { RECENT_LAYERS: 'RECENT_LAYERS' },
    getItem: mock.fn(),
    setItem: mock.fn(),
    removeItem: mock.fn(),
    enabled: true,
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    now: mock.fn(),
  },
});

const {
  getRecentLayers,
  clearRecentLayers,
  clearSingleRecentLayer,
  updateRecentLayers,
  recentLayerInfo,
} = require('./util');
const safeLocalStorage = require('../../util/local-storage');
const util = require('../../util/util');

const PROJ = 'geographic';

const ALL_PROJECTIONS = ['geographic', 'arctic', 'antarctic'];

function makeLayerEntry(id, count, dateAdded) {
  return { id, count, dateAdded };
}

function makeStoredLayers(overrides = {}) {
  return {
    geographic: [],
    arctic: [],
    antarctic: [],
    ...overrides,
  };
}

beforeEach(() => {
  clearAllMocks();
  safeLocalStorage.enabled = true;
  util.now.mock.mockImplementation(returns({ valueOf: () => 1000 }));
});

describe('recentLayerInfo', () => {
  it('is a non-empty string', () => {
    assert.equal(typeof recentLayerInfo, 'string');
    assert.ok(recentLayerInfo.length > 0);
  });

  it('mentions frequency of use', () => {
    assert.match(recentLayerInfo, /frequency of use/i);
  });
});

describe('getRecentLayers', () => {
  it('returns empty array when localStorage returns null', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const result = getRecentLayers({}, PROJ);
    assert.deepEqual(result, []);
  });

  it('returns empty array when proj key does not exist in stored layers', () => {
    safeLocalStorage.getItem.mock.mockImplementation(returns(JSON.stringify({ arctic: [] })));
    const result = getRecentLayers({}, PROJ);
    assert.deepEqual(result, []);
  });

  it('returns mapped layer objects sorted by count descending', () => {
    const stored = makeStoredLayers({
      geographic: [
        makeLayerEntry('layer-a', 2, 500),
        makeLayerEntry('layer-b', 5, 400),
        makeLayerEntry('layer-c', 1, 600),
      ],
    });
    safeLocalStorage.getItem.mock.mockImplementation(returns(JSON.stringify(stored)));
    const layerConfig = {
      'layer-a': { id: 'layer-a', title: 'Layer A' },
      'layer-b': { id: 'layer-b', title: 'Layer B' },
      'layer-c': { id: 'layer-c', title: 'Layer C' },
    };
    const result = getRecentLayers(layerConfig, PROJ);
    assert.equal(result[0].id, 'layer-b');
    assert.equal(result[1].id, 'layer-a');
    assert.equal(result[2].id, 'layer-c');
  });

  it('filters out layers not found in layerConfig', () => {
    const stored = makeStoredLayers({
      geographic: [
        makeLayerEntry('layer-known', 3, 500),
        makeLayerEntry('layer-unknown', 3, 400),
      ],
    });
    safeLocalStorage.getItem.mock.mockImplementation(returns(JSON.stringify(stored)));
    const layerConfig = {
      'layer-known': { id: 'layer-known', title: 'Known' },
    };
    const result = getRecentLayers(layerConfig, PROJ);
    assert.equal(result.length, 1);
    assert.equal(result[0].id, 'layer-known');
  });

  it('sorts by dateAdded ascending when counts are equal', () => {
    const stored = makeStoredLayers({
      geographic: [
        makeLayerEntry('layer-newer', 3, 800),
        makeLayerEntry('layer-older', 3, 200),
      ],
    });
    safeLocalStorage.getItem.mock.mockImplementation(returns(JSON.stringify(stored)));
    const layerConfig = {
      'layer-newer': { id: 'layer-newer' },
      'layer-older': { id: 'layer-older' },
    };
    const result = getRecentLayers(layerConfig, PROJ);
    assert.equal(result[0].id, 'layer-older');
    assert.equal(result[1].id, 'layer-newer');
  });
});

describe('clearRecentLayers', () => {
  it('calls safeLocalStorage.removeItem with the correct key', () => {
    clearRecentLayers();
    assertCalledWith(safeLocalStorage.removeItem, 'RECENT_LAYERS');
  });
});

describe('clearSingleRecentLayer', () => {
  it('removes the layer from all its projections in storage', () => {
    const stored = makeStoredLayers({
      geographic: [makeLayerEntry('layer-1', 1, 100), makeLayerEntry('layer-2', 2, 200)],
      arctic: [makeLayerEntry('layer-1', 1, 100)],
    });
    safeLocalStorage.getItem.mock.mockImplementation(returns(JSON.stringify(stored)));

    const layer = {
      id: 'layer-1',
      projections: { geographic: {}, arctic: {} },
    };

    clearSingleRecentLayer(layer, ALL_PROJECTIONS);

    const saved = JSON.parse(safeLocalStorage.setItem.mock.calls[0].arguments[1]);
    assert.equal(saved.geographic.find((l) => l.id === 'layer-1'), undefined);
    assert.equal(saved.arctic.find((l) => l.id === 'layer-1'), undefined);
    assert.notEqual(saved.geographic.find((l) => l.id === 'layer-2'), undefined);
  });

  it('handles missing projection keys in storage gracefully', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);

    const layer = {
      id: 'layer-1',
      projections: { geographic: {} },
    };

    assert.doesNotThrow(() => clearSingleRecentLayer(layer, ALL_PROJECTIONS));
    assert.ok(safeLocalStorage.setItem.mock.callCount() > 0);
  });
});

describe('updateRecentLayers', () => {
  it('does nothing when safeLocalStorage is not enabled', () => {
    safeLocalStorage.enabled = false;
    const layer = { id: 'layer-1', projections: { geographic: {} } };
    updateRecentLayers(layer, ALL_PROJECTIONS);
    assert.equal(safeLocalStorage.setItem.mock.callCount(), 0);
  });

  it('adds a new layer entry with count 1', () => {
    const stored = makeStoredLayers({ geographic: [] });
    safeLocalStorage.getItem.mock.mockImplementation(returns(JSON.stringify(stored)));
    util.now.mock.mockImplementation(returns({ valueOf: () => 12345 }));

    const layer = { id: 'layer-new', projections: { geographic: {} } };
    updateRecentLayers(layer, ALL_PROJECTIONS);

    const saved = JSON.parse(safeLocalStorage.setItem.mock.calls[0].arguments[1]);
    const entry = saved.geographic.find((l) => l.id === 'layer-new');
    assert.notEqual(entry, undefined);
    assert.equal(entry.count, 1);
    assert.equal(entry.dateAdded, 12345);
  });

  it('increments count for an existing layer entry', () => {
    const stored = makeStoredLayers({
      geographic: [makeLayerEntry('layer-existing', 3, 500)],
    });
    safeLocalStorage.getItem.mock.mockImplementation(returns(JSON.stringify(stored)));
    util.now.mock.mockImplementation(returns({ valueOf: () => 9999 }));

    const layer = { id: 'layer-existing', projections: { geographic: {} } };
    updateRecentLayers(layer, ALL_PROJECTIONS);

    const saved = JSON.parse(safeLocalStorage.setItem.mock.calls[0].arguments[1]);
    const entry = saved.geographic.find((l) => l.id === 'layer-existing');
    assert.equal(entry.count, 4);
    assert.equal(entry.dateAdded, 9999);
  });

  it('evicts the oldest lowest-count entry when at MAX (20) layers', () => {
    const layers = Array.from({ length: 20 }, (_, i) => makeLayerEntry(`layer-${i}`, i + 1, (i + 1) * 100));
    layers[0] = makeLayerEntry('layer-0', 1, 50);
    layers[1] = makeLayerEntry('layer-1', 1, 100);

    const stored = makeStoredLayers({ geographic: layers });
    safeLocalStorage.getItem.mock.mockImplementation(returns(JSON.stringify(stored)));
    util.now.mock.mockImplementation(returns({ valueOf: () => 99999 }));

    const layer = { id: 'layer-new', projections: { geographic: {} } };
    updateRecentLayers(layer, ALL_PROJECTIONS);

    const saved = JSON.parse(safeLocalStorage.setItem.mock.calls[0].arguments[1]);
    assert.equal(saved.geographic.length, 20);
    assert.equal(saved.geographic.find((l) => l.id === 'layer-0'), undefined);
    assert.notEqual(saved.geographic.find((l) => l.id === 'layer-new'), undefined);
  });

  it('handles null localStorage (initializes from default object) when adding new layer', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    util.now.mock.mockImplementation(returns({ valueOf: () => 1 }));

    const layer = { id: 'layer-fresh', projections: { geographic: {} } };
    updateRecentLayers(layer, ALL_PROJECTIONS);

    const saved = JSON.parse(safeLocalStorage.setItem.mock.calls[0].arguments[1]);
    assert.notEqual(saved.geographic.find((l) => l.id === 'layer-fresh'), undefined);
  });

  it('updates across multiple projections', () => {
    const stored = makeStoredLayers({ geographic: [], arctic: [] });
    safeLocalStorage.getItem.mock.mockImplementation(returns(JSON.stringify(stored)));
    util.now.mock.mockImplementation(returns({ valueOf: () => 777 }));

    const layer = { id: 'multi-proj-layer', projections: { geographic: {}, arctic: {} } };
    updateRecentLayers(layer, ALL_PROJECTIONS);

    const saved = JSON.parse(safeLocalStorage.setItem.mock.calls[0].arguments[1]);
    assert.notEqual(saved.geographic.find((l) => l.id === 'multi-proj-layer'), undefined);
    assert.notEqual(saved.arctic.find((l) => l.id === 'multi-proj-layer'), undefined);
  });

  it('adds missing projection keys when stored object is incomplete', () => {
    const incomplete = { geographic: [] };
    safeLocalStorage.getItem.mock.mockImplementation(returns(JSON.stringify(incomplete)));
    util.now.mock.mockImplementation(returns({ valueOf: () => 1 }));

    const layer = { id: 'layer-x', projections: { geographic: {} } };
    updateRecentLayers(layer, ALL_PROJECTIONS);

    const saved = JSON.parse(safeLocalStorage.setItem.mock.calls[0].arguments[1]);
    assert.notEqual(saved.arctic, undefined);
    assert.notEqual(saved.antarctic, undefined);
  });
});
