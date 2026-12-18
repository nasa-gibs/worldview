import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual } from '#test/assert';
import { debugConfig } from './debug';

describe('debugConfig', () => {
  const makeConfig = (overrides = {}) => ({
    parameters: { debug: 'tiles', tileSize: '256', ...overrides.parameters },
    layers: {},
    projections: {
      geo: { id: 'geo' },
      arctic: { id: 'arctic' },
    },
    sources: {},
    layerOrder: [],
    defaults: { startingLayers: [] },
    ...overrides,
  });

  it('does nothing when debug is not "tiles"', () => {
    const config = makeConfig({ parameters: { debug: 'other' } });
    debugConfig(config);
    assert.equal(config.layers.debug_tile, undefined);
  });

  it('throws when tileSize is not specified', () => {
    const config = makeConfig({ parameters: { debug: 'tiles', tileSize: 'abc' } });
    assert.throws(() => debugConfig(config), /No tileSize specified/);
  });

  it('throws when tileSize is missing', () => {
    const config = makeConfig({ parameters: { debug: 'tiles' } });
    assert.throws(() => debugConfig(config), /No tileSize specified/);
  });

  it('logs tileSize to console', () => {
    const consoleSpy = mock.method(console, 'log', () => {});
    const config = makeConfig();
    debugConfig(config);
    assertCalledWith(consoleSpy, 'Debugging tiles with size', 256);
    consoleSpy.mock.restore();
  });

  it('adds debug_tile layer to config.layers', () => {
    const config = makeConfig();
    debugConfig(config);
    assert.notEqual(config.layers.debug_tile, undefined);
  });

  it('sets correct debug_tile layer properties', () => {
    const config = makeConfig();
    debugConfig(config);
    assert.partialDeepStrictEqual(config.layers.debug_tile, {
      id: 'debug_tile',
      title: 'Debug Tiles',
      subtitle: 'Worldview',
      tags: 'debug',
      group: 'overlays',
      format: 'image/svg',
      type: 'wmts',
      noTransition: 'true',
    });
  });

  it('adds projections for each config projection', () => {
    const config = makeConfig();
    debugConfig(config);
    assert.deepEqual(config.layers.debug_tile.projections.geo, { source: 'debug_tile', matrixSet: 256 });
    assert.deepEqual(config.layers.debug_tile.projections.arctic, { source: 'debug_tile', matrixSet: 256 });
  });

  it('adds debug_tile source with correct url', () => {
    const config = makeConfig();
    debugConfig(config);
    assert.equal(config.sources.debug_tile.url, 'service/debug_tile.cgi');
  });

  it('adds matrixSet to debug_tile source', () => {
    const config = makeConfig();
    debugConfig(config);
    assert.deepEqual(config.sources.debug_tile.matrixSets[256], {
      id: 256,
      tileSize: [256, 256],
    });
  });

  it('pushes debug_tile to layerOrder', () => {
    const config = makeConfig();
    debugConfig(config);
    assert.ok(config.layerOrder.includes('debug_tile'));
  });

  it('pushes debug_tile to defaults.startingLayers', () => {
    const config = makeConfig();
    debugConfig(config);
    assertContainsEqual(config.defaults.startingLayers, { id: 'debug_tile' });
  });

  it('handles config with no projections', () => {
    const config = makeConfig({ projections: {} });
    debugConfig(config);
    assert.deepEqual(config.layers.debug_tile.projections, {});
  });

  it('parses tileSize string to integer', () => {
    const config = makeConfig({ parameters: { debug: 'tiles', tileSize: '512' } });
    debugConfig(config);
    assert.notEqual(config.sources.debug_tile.matrixSets[512], undefined);
  });
});
