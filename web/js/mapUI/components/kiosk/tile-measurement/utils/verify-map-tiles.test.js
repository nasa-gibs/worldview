import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';

// Keep the rest of ol/proj: other ol modules import from it.
mock.module('ol/proj', {
  cache: true,
  exports: {
    ...require('ol/proj'),
    transformExtent: mock.fn((extent) => extent),
  },
});
// Stand-in for Jest's automock of the class.
mock.module('ol/layer/Tile', { cache: true, exports: { default: mock.fn(function MockTileLayer() {}) } });

const { default: countTilesForSpecifiedLayers } = require('./verify-map-tiles');
const { transformExtent } = require('ol/proj');
const TileLayer = require('ol/layer/Tile');

// ─── Canvas mock setup ────────────────────────────────────────────────────────

function buildMockContext(pixelData) {
  return {
    drawImage: mock.fn(),
    getImageData: mock.fn(() => ({ data: pixelData })),
  };
}

function buildMockCanvas(ctx) {
  return {
    getContext: mock.fn(() => ctx),
    width: 0,
    height: 0,
  };
}

// ─── Tile / TileGrid / Source / Layer factories ───────────────────────────────

function buildMockTile(state, imageOverride) {
  const defaultImage = { complete: true, naturalWidth: 1, width: 2, height: 2 };
  const tile = {
    getState: mock.fn(() => state),
    getImage: mock.fn(() => imageOverride ?? defaultImage),
    tileCoord: [0, 0, 0],
  };
  tile.getTileCoord = mock.fn(() => tile.tileCoord);
  return tile;
}

function buildMockTileGrid(tiles = []) {
  return {
    getZForResolution: mock.fn(() => 5),
    forEachTileCoord: mock.fn((extent, z, cb) => {
      tiles.forEach((tile, i) => cb([z, i, 0]));
    }),
  };
}

function buildMockSource(tiles = [], projectionOverride = null) {
  const tileGrid = buildMockTileGrid(tiles);
  const tileMap = {};
  tiles.forEach((tile, i) => { tileMap[i] = tile; });

  return {
    getProjection: mock.fn(() => projectionOverride),
    getTileGridForProjection: mock.fn(() => tileGrid),
    getTile: mock.fn((z, x) => tileMap[x] ?? tiles[x]),
    sourceTiles: tiles,
  };
}

function buildMockTileCache(tiles = []) {
  return {
    forEach: mock.fn((cb) => tiles.forEach((tile) => cb(tile))),
  };
}

function buildMockTileLayer(source, id = 'test-layer-id') {
  const layer = new TileLayer();
  layer.getSource = mock.fn(() => source);
  layer.wv = { id };
  const tiles = source.sourceTiles ?? [];
  tiles.forEach((tile, i) => { tile.tileCoord = [5, i, 0]; });
  const tileCache = buildMockTileCache(tiles);
  layer.getRenderer = mock.fn(() => ({ getTileCache: mock.fn(() => tileCache) }));
  return layer;
}

function buildMockView(projectionCode = 'EPSG:4326') {
  const projection = { getCode: mock.fn(() => projectionCode) };
  return {
    calculateExtent: mock.fn(() => [-180, -90, 180, 90]),
    getZoom: mock.fn(() => 5),
    getProjection: mock.fn(() => projection),
    getResolutionForZoom: mock.fn(() => 0.5),
  };
}

function buildMockMap(layers = [], viewOverride) {
  const view = viewOverride ?? buildMockView();
  return {
    getView: mock.fn(() => view),
    getSize: mock.fn(() => [800, 600]),
    getLayers: mock.fn(() => ({
      getArray: mock.fn(() => layers),
    })),
  };
}

function buildUi(map) {
  return { selected: map };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('countTilesForSpecifiedLayers', () => {
  let mockCtx;
  let mockCanvas;

  beforeEach(() => {
    clearAllMocks();
    mock.method(console, 'log', () => {});
    mock.method(console, 'error', () => {});

    // Default: multi-color (valid) image — 2×2 with 4 different colored pixels
    mockCtx = buildMockContext(new Uint8ClampedArray([
      255, 0, 0, 255,
      0, 255, 0, 255,
      0, 0, 255, 255,
      255, 255, 0, 255,
    ]));
    mockCanvas = buildMockCanvas(mockCtx);
    mock.method(document, 'createElement', (tag) => {
      if (tag === 'canvas') return mockCanvas;
      return {};
    });

    // Make TileLayer instances recognizable via instanceof
    TileLayer.mock.mockImplementation(function MockTileLayer() {});
  });

  afterEach(() => {
    console.log.mock.restore();
    console.error.mock.restore();
    document.createElement.mock.restore();
  });

  // ── Return shape ───────────────────────────────────────────────────────────

  describe('return shape', () => {
    it('returns an object with all six expected keys', async () => {
      const map = buildMockMap([]);
      const result = countTilesForSpecifiedLayers(buildUi(map), []);
      await Promise.resolve();
      assert.ok('totalExpectedTileCount' in result);
      assert.ok('totalLoadedTileCount' in result);
      assert.ok('totalTilesLoadedWithBadImage' in result);
      assert.ok('totalErrorTiles' in result);
      assert.ok('totalEmptyTiles' in result);
      assert.ok('totalOtherTileStates' in result);
    });

    it('returns all zeros when there are no matching layers', async () => {
      const map = buildMockMap([]);
      const result = countTilesForSpecifiedLayers(buildUi(map), ['some-layer']);
      await Promise.resolve();
      assert.equal(result.totalExpectedTileCount, 0);
      assert.equal(result.totalLoadedTileCount, 0);
      assert.equal(result.totalTilesLoadedWithBadImage, 0);
      assert.equal(result.totalErrorTiles, 0);
      assert.equal(result.totalEmptyTiles, 0);
      assert.deepEqual(result.totalOtherTileStates, []);
    });
  });

  // ── Layer filtering ────────────────────────────────────────────────────────

  describe('layer filtering', () => {
    it('only processes layers whose wv.id is in layersToCheck', async () => {
      const tileA = buildMockTile(4);
      const tileB = buildMockTile(4);
      const sourceA = buildMockSource([tileA]);
      const sourceB = buildMockSource([tileB]);
      const layerA = buildMockTileLayer(sourceA, 'layer-a');
      const layerB = buildMockTileLayer(sourceB, 'layer-b');
      const map = buildMockMap([layerA, layerB]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalExpectedTileCount, 1);
    });

    it('processes multiple matching layers', async () => {
      const tileA = buildMockTile(4);
      const tileB = buildMockTile(4);
      const sourceA = buildMockSource([tileA]);
      const sourceB = buildMockSource([tileB]);
      const layerA = buildMockTileLayer(sourceA, 'layer-a');
      const layerB = buildMockTileLayer(sourceB, 'layer-b');
      const map = buildMockMap([layerA, layerB]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a', 'layer-b']);
      await Promise.resolve();
      assert.equal(result.totalExpectedTileCount, 2);
    });

    it('excludes layers without a wv property', async () => {
      const tile = buildMockTile(4);
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      delete layer.wv;
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalExpectedTileCount, 0);
    });

    it('excludes layers with wv but no id', async () => {
      const tile = buildMockTile(4);
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      layer.wv = {};
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalExpectedTileCount, 0);
    });

    it('returns all zeros when layersToCheck is empty', async () => {
      const tile = buildMockTile(4);
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), []);
      await Promise.resolve();
      assert.equal(result.totalExpectedTileCount, 0);
    });
  });

  // ── LayerGroup (getLayers) ─────────────────────────────────────────────────

  describe('LayerGroup processing', () => {
    it('recurses into LayerGroup sub-layers', async () => {
      const tile = buildMockTile(4);
      const source = buildMockSource([tile]);
      const subLayer = buildMockTileLayer(source, 'layer-a');

      const layerGroup = {
        wv: { id: 'layer-a' },
        getLayers: mock.fn(() => ({ getArray: mock.fn(() => [subLayer]) })),
      };
      const map = buildMockMap([layerGroup]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalExpectedTileCount, 1);
    });

    it('recurses into nested LayerGroups', async () => {
      const tile = buildMockTile(4);
      const source = buildMockSource([tile]);
      const subLayer = buildMockTileLayer(source, 'layer-a');

      const innerGroup = {
        wv: { id: 'inner' },
        getLayers: mock.fn(() => ({ getArray: mock.fn(() => [subLayer]) })),
      };
      const outerGroup = {
        wv: { id: 'layer-a' },
        getLayers: mock.fn(() => ({ getArray: mock.fn(() => [innerGroup]) })),
      };
      const map = buildMockMap([outerGroup]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalExpectedTileCount, 1);
    });

    it('calls console.error for layers that are neither TileLayer nor LayerGroup', async () => {
      const unknownLayer = { wv: { id: 'layer-a' } };
      const map = buildMockMap([unknownLayer]);

      countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assertCalledWith(console.error, 'Layer is not an instance of a TileLayer or LayerGroup');
    });
  });

  // ── Tile state counting ────────────────────────────────────────────────────

  describe('tile state counting', () => {
    it('increments totalExpectedTileCount for every tile', async () => {
      const tiles = [buildMockTile(0), buildMockTile(0), buildMockTile(0)];
      const source = buildMockSource(tiles);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalExpectedTileCount, 3);
    });

    it('counts state 3 tiles as errorTiles', async () => {
      const tiles = [buildMockTile(3), buildMockTile(3)];
      const source = buildMockSource(tiles);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalErrorTiles, 2);
    });

    it('counts state 4 tiles as emptyTiles', async () => {
      const tiles = [buildMockTile(4), buildMockTile(4), buildMockTile(4)];
      const source = buildMockSource(tiles);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalEmptyTiles, 3);
    });

    it('pushes state 0 (IDLE) into totalOtherTileStates', async () => {
      const tiles = [buildMockTile(0)];
      const source = buildMockSource(tiles);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.ok(result.totalOtherTileStates.includes(0));
    });

    it('pushes state 1 (LOADING) into totalOtherTileStates', async () => {
      const tiles = [buildMockTile(1)];
      const source = buildMockSource(tiles);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.ok(result.totalOtherTileStates.includes(1));
    });

    it('pushes state 5 (ABORT) into totalOtherTileStates', async () => {
      const tiles = [buildMockTile(5)];
      const source = buildMockSource(tiles);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.ok(result.totalOtherTileStates.includes(5));
    });

    it('accumulates otherTileStates from multiple tiles', async () => {
      const tiles = [buildMockTile(0), buildMockTile(1), buildMockTile(5)];
      const source = buildMockSource(tiles);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.deepEqual(result.totalOtherTileStates, [0, 1, 5]);
    });
  });

  // ── Tile state 2 (LOADED) and checkTileImage ───────────────────────────────

  describe('tile state 2 (LOADED) and checkTileImage', () => {
    it('increments totalLoadedTileCount when state is 2 and image is invalid (multi-color)', async () => {
      // Multi-color pixel data — checkTileImage returns false (not single color, not transparent)
      mockCtx.getImageData.mock.mockImplementation(returns({
        data: new Uint8ClampedArray([
          255, 0, 0, 255,
          0, 255, 0, 255,
        ]),
      }));
      const tile = buildMockTile(2);
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalLoadedTileCount, 1);
      assert.equal(result.totalTilesLoadedWithBadImage, 0);
    });

    it('increments totalTilesLoadedWithBadImage when state is 2 and image is single-color', async () => {
      // Single-color pixel data — checkTileImage returns true
      mockCtx.getImageData.mock.mockImplementation(returns({
        data: new Uint8ClampedArray([
          255, 0, 0, 255,
          255, 0, 0, 255,
        ]),
      }));
      const tile = buildMockTile(2);
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalTilesLoadedWithBadImage, 1);
      assert.equal(result.totalLoadedTileCount, 0);
    });

    it('increments totalTilesLoadedWithBadImage when state is 2 and image is fully transparent', async () => {
      // All-transparent pixel data — checkTileImage returns true
      mockCtx.getImageData.mock.mockImplementation(returns({
        data: new Uint8ClampedArray([
          0, 0, 0, 0,
          0, 0, 0, 0,
        ]),
      }));
      const tile = buildMockTile(2);
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalTilesLoadedWithBadImage, 1);
    });

    it('counts loaded tile with invalid image (image.complete is false) as totalLoadedTileCount', async () => {
      const tile = buildMockTile(2, { complete: false, naturalWidth: 0, width: 2, height: 2 });
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalLoadedTileCount, 1);
      assert.equal(result.totalTilesLoadedWithBadImage, 0);
    });

    it('counts loaded tile with naturalWidth 0 as totalLoadedTileCount', async () => {
      const tile = buildMockTile(2, { complete: true, naturalWidth: 0, width: 2, height: 2 });
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalLoadedTileCount, 1);
      assert.equal(result.totalTilesLoadedWithBadImage, 0);
    });

    it('calls console.log("Image invalid.") when image is not complete', async () => {
      const tile = buildMockTile(2, { complete: false, naturalWidth: 0, width: 2, height: 2 });
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assertCalledWith(console.log, 'Image invalid.');
    });
  });

  // ── processTileLayer internals ─────────────────────────────────────────────

  describe('processTileLayer internals', () => {
    it('calls transformExtent with the view extent and projections', async () => {
      const tile = buildMockTile(4);
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      const view = buildMockView();
      const map = buildMockMap([layer], view);

      countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assertCalledWith(
        transformExtent,
        [-180, -90, 180, 90],
        view.getProjection(),
        view.getProjection(),
      );
    });

    it('uses source.getProjection() when it returns a value', async () => {
      const mockSourceProj = { getCode: mock.fn(() => 'EPSG:3857') };
      const tile = buildMockTile(4);
      const source = buildMockSource([tile], mockSourceProj);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assertCalledWith(source.getTileGridForProjection, mockSourceProj);
    });

    it('falls back to view.getProjection() when source.getProjection() returns null', async () => {
      const tile = buildMockTile(4);
      const source = buildMockSource([tile], null);
      const layer = buildMockTileLayer(source, 'layer-a');
      const view = buildMockView();
      const map = buildMockMap([layer], view);

      countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assertCalledWith(source.getTileGridForProjection, view.getProjection());
    });

    it('looks up tiles from the renderer tile cache by tileCoord', async () => {
      const tile = buildMockTile(4);
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.ok(layer.getRenderer.mock.callCount() > 0);
      assert.ok(tile.getTileCoord.mock.callCount() > 0);
    });

    it('calls tileGrid.getZForResolution with the view resolution', async () => {
      const tile = buildMockTile(4);
      const source = buildMockSource([tile]);
      const layer = buildMockTileLayer(source, 'layer-a');
      const view = buildMockView();
      const map = buildMockMap([layer], view);

      countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      const tileGrid = source.getTileGridForProjection();
      assertCalledWith(tileGrid.getZForResolution, 0.5);
    });
  });

  // ── Aggregation across multiple layers ────────────────────────────────────

  describe('aggregation across multiple layers', () => {
    it('sums totalErrorTiles across multiple layers', async () => {
      const tilesA = [buildMockTile(3)];
      const tilesB = [buildMockTile(3), buildMockTile(3)];
      const sourceA = buildMockSource(tilesA);
      const sourceB = buildMockSource(tilesB);
      const layerA = buildMockTileLayer(sourceA, 'layer-a');
      const layerB = buildMockTileLayer(sourceB, 'layer-b');
      const map = buildMockMap([layerA, layerB]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a', 'layer-b']);
      await Promise.resolve();
      assert.equal(result.totalErrorTiles, 3);
    });

    it('sums totalEmptyTiles across multiple layers', async () => {
      const tilesA = [buildMockTile(4), buildMockTile(4)];
      const tilesB = [buildMockTile(4)];
      const sourceA = buildMockSource(tilesA);
      const sourceB = buildMockSource(tilesB);
      const layerA = buildMockTileLayer(sourceA, 'layer-a');
      const layerB = buildMockTileLayer(sourceB, 'layer-b');
      const map = buildMockMap([layerA, layerB]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a', 'layer-b']);
      await Promise.resolve();
      assert.equal(result.totalEmptyTiles, 3);
    });

    it('concatenates totalOtherTileStates across multiple layers', async () => {
      const tilesA = [buildMockTile(0)];
      const tilesB = [buildMockTile(1)];
      const sourceA = buildMockSource(tilesA);
      const sourceB = buildMockSource(tilesB);
      const layerA = buildMockTileLayer(sourceA, 'layer-a');
      const layerB = buildMockTileLayer(sourceB, 'layer-b');
      const map = buildMockMap([layerA, layerB]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a', 'layer-b']);
      await Promise.resolve();
      assert.deepEqual(result.totalOtherTileStates, [0, 1]);
    });

    it('sums totalExpectedTileCount across mixed tile states', async () => {
      const tiles = [buildMockTile(2), buildMockTile(3), buildMockTile(4), buildMockTile(0)];
      const source = buildMockSource(tiles);
      const layer = buildMockTileLayer(source, 'layer-a');
      const map = buildMockMap([layer]);

      const result = countTilesForSpecifiedLayers(buildUi(map), ['layer-a']);
      await Promise.resolve();
      assert.equal(result.totalExpectedTileCount, 4);
    });
  });
});
