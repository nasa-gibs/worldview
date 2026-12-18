/* eslint-disable no-underscore-dangle */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, rejects, resolves, restoreAllMocks, returns } from '#test/mock';

mock.module('ol/ImageTile', {
  cache: true,
  exports: {
    default: (() => {
      const MockOlImageTile = mock.fn(function MockOlImageTile(
        tileCoord, state, src, crossOrigin, tileLoadFunction, sourceOptions) {
        this.tileCoord = tileCoord;
        this.state = state;
        this.src_ = src;
        this.crossOrigin = crossOrigin;
        this.tileLoadFunction = tileLoadFunction;
        this.sourceOptions = sourceOptions;
        this.image_ = { src: '', width: 0, height: 0, addEventListener: mock.fn(), removeEventListener: mock.fn() };
        this.changed = mock.fn();
      });
      MockOlImageTile.prototype.changed = mock.fn();
      return MockOlImageTile;
    })(),
  },
});
mock.module('ol/TileState', {
  cache: true,
  exports: {
    IDLE: 0,
    LOADING: 1,
    LOADED: 2,
    ERROR: 3,
  },
});
mock.module('./util', {
  cache: true,
  exports: {
    decodePNG: mock.fn(),
    processImage: mock.fn(),
  },
});

const OlTileState = require('ol/TileState');
const { default: lookupFactory } = require('./lookupimagetile');
const { decodePNG, processImage } = require('./util');

const makeTile = (lookup, src = 'http://example.com/tile.png', state = OlTileState.IDLE) => {
  const factory = lookupFactory(lookup, {});
  const tileLoadFunction = mock.fn();
  return factory([0, 0, 0], state, src, null, tileLoadFunction);
};

const makeCanvas = (width = 2, height = 2) => {
  const imageData = { data: new Uint8ClampedArray(width * height * 4), width, height };
  const ctx = {
    drawImage: mock.fn(),
    createImageData: mock.fn(() => imageData),
    putImageData: mock.fn(),
    getImageData: mock.fn(() => imageData),
  };
  const canvas = { width, height, getContext: mock.fn(() => ctx) };
  return { canvas, ctx, imageData };
};

describe('lookupFactory', () => {
  it('returns a factory function', () => {
    assert.equal(typeof lookupFactory({}, {}), 'function');
  });

  it('factory creates a tile with correct src', () => {
    const tile = makeTile({}, 'http://example.com/tile.png');
    assert.equal(tile.src_, 'http://example.com/tile.png');
  });

  it('factory creates a tile with correct lookup', () => {
    const lookup = { '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 } };
    const tile = makeTile(lookup);
    assert.equal(tile.lookup_, lookup);
  });

  it('tile canvas_ is null initially', () => {
    const tile = makeTile({});
    assert.equal(tile.canvas_, null);
  });

  it('getImage returns canvas_', () => {
    const tile = makeTile({});
    assert.equal(tile.getImage(), null);
  });
});

describe('LookupImageTile.load', () => {
  beforeEach(() => {
    clearAllMocks();
    document.createElement = mock.fn((tag) => {
      if (tag === 'canvas') {
        return makeCanvas().canvas;
      }
      return {};
    });
  });

  describe('when state is not IDLE', () => {
    it('does not process when state is LOADING', async () => {
      const tile = makeTile({}, 'http://example.com/tile.png', OlTileState.LOADING);
      await tile.load();
      assert.equal(tile.state, OlTileState.LOADING);
    });

    it('does not process when state is LOADED', async () => {
      const tile = makeTile({}, 'http://example.com/tile.png', OlTileState.LOADED);
      await tile.load();
      assert.equal(tile.state, OlTileState.LOADED);
    });
  });

  describe('when lookupCount <= 1 or >= 25 (image load path)', () => {
    it('sets image src and adds load event listener', async () => {
      const lookup = { '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 } };
      const tile = makeTile(lookup);
      const addEventListenerSpy = mock.method(tile.image_, 'addEventListener');
      await tile.load();
      assert.equal(tile.image_.src, tile.src_);
      assertCalledWith(addEventListenerSpy, 'load', match.any(Function));
    });

    it('sets state to LOADING on load call', async () => {
      const lookup = { '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 } };
      const tile = makeTile(lookup);
      await tile.load();
      assert.equal(tile.state, OlTileState.LOADING);
    });

    it('calls changed() when load begins', async () => {
      const lookup = { '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 } };
      const tile = makeTile(lookup);
      await tile.load();
      assert.ok(tile.changed.mock.callCount() > 0);
    });

    it('empty lookup uses image load path', async () => {
      const tile = makeTile({});
      const addEventListenerSpy = mock.method(tile.image_, 'addEventListener');
      await tile.load();
      assertCalledWith(addEventListenerSpy, 'load', match.any(Function));
    });

    it('lookup with 25+ entries uses image load path', async () => {
      const lookup = {};
      for (let i = 0; i < 25; i += 1) {
        lookup[`${i},0,0,255`] = { r: i, g: 0, b: 0, a: 255 };
      }
      const tile = makeTile(lookup);
      const addEventListenerSpy = mock.method(tile.image_, 'addEventListener');
      await tile.load();
      assertCalledWith(addEventListenerSpy, 'load', match.any(Function));
    });

    describe('onImageLoad callback', () => {
      it('creates canvas with image dimensions', async () => {
        const lookup = { '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 } };
        const tile = makeTile(lookup);
        const addEventListenerSpy = mock.method(tile.image_, 'addEventListener');
        await tile.load();

        tile.image_.width = 10;
        tile.image_.height = 10;
        const onImageLoad = addEventListenerSpy.mock.calls[0].arguments[1];
        onImageLoad();

        assertCalledWith(document.createElement, 'canvas');
      });

      it('calls processImage when imageProcessed is false', async () => {
        const lookup = { '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 } };
        const tile = makeTile(lookup);
        const addEventListenerSpy = mock.method(tile.image_, 'addEventListener');
        await tile.load();

        tile.image_.width = 10;
        tile.image_.height = 10;
        const onImageLoad = addEventListenerSpy.mock.calls[0].arguments[1];
        onImageLoad();

        assertCalledWith(processImage, tile.canvas_, lookup);
      });

      it('calls customTileLoadFunction_ after image loads', async () => {
        const lookup = { '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 } };
        const tile = makeTile(lookup);
        const addEventListenerSpy = mock.method(tile.image_, 'addEventListener');
        await tile.load();

        tile.image_.width = 10;
        tile.image_.height = 10;
        const onImageLoad = addEventListenerSpy.mock.calls[0].arguments[1];
        onImageLoad();

        assertCalledWith(tile.customTileLoadFunction_, tile, tile.src_);
      });

      it('sets state to LOADED after image loads', async () => {
        const lookup = { '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 } };
        const tile = makeTile(lookup);
        const addEventListenerSpy = mock.method(tile.image_, 'addEventListener');
        await tile.load();

        tile.image_.width = 10;
        tile.image_.height = 10;
        const onImageLoad = addEventListenerSpy.mock.calls[0].arguments[1];
        onImageLoad();

        assert.equal(tile.state, OlTileState.LOADED);
      });

      it('removes load event listener after image loads', async () => {
        const lookup = { '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 } };
        const tile = makeTile(lookup);
        const removeEventListenerSpy = mock.method(tile.image_, 'removeEventListener');
        const addEventListenerSpy = mock.method(tile.image_, 'addEventListener');
        await tile.load();

        tile.image_.width = 10;
        tile.image_.height = 10;
        const onImageLoad = addEventListenerSpy.mock.calls[0].arguments[1];
        onImageLoad();

        assertCalledWith(removeEventListenerSpy, 'load', onImageLoad);
      });
    });
  });

  describe('when lookupCount is between 2 and 24 (fetch/PNG path)', () => {
    const makeLookup = (count) => {
      const lookup = {};
      for (let i = 0; i < count; i += 1) {
        lookup[`${i},${i},${i},255`] = { r: i, g: i, b: i, a: 255 };
      }
      return lookup;
    };

    const makePLTEBuffer = (width, height) => {
      const pixelData = new Uint8Array(width * height).fill(0);
      const plteData = new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255]);
      return {
        width,
        height,
        data: pixelData,
        tabs: { PLTE: plteData },
      };
    };

    beforeEach(() => {
      mock.method(global, 'fetch', resolves({
        ok: true,
        arrayBuffer: mock.fn(resolves(new ArrayBuffer(8))),
      }));
    });

    afterEach(() => {
      restoreAllMocks();
    });

    it('calls fetch with tile src', async () => {
      const lookup = makeLookup(5);
      decodePNG.mock.mockImplementation(resolves(makePLTEBuffer(2, 2)));
      const tile = makeTile(lookup, 'http://example.com/tile.png');
      await tile.load();
      assertCalledWith(fetch, 'http://example.com/tile.png');
    });

    it('calls decodePNG with array buffer', async () => {
      const lookup = makeLookup(5);
      const buffer = new ArrayBuffer(8);
      mock.method(global, 'fetch', resolves({
        ok: true,
        arrayBuffer: mock.fn(resolves(buffer)),
      }));
      decodePNG.mock.mockImplementation(resolves(makePLTEBuffer(2, 2)));
      const tile = makeTile(lookup);
      await tile.load();
      assertCalledWith(decodePNG, buffer);
    });

    it('sets state to LOADED after successful fetch', async () => {
      const lookup = makeLookup(5);
      decodePNG.mock.mockImplementation(resolves(makePLTEBuffer(2, 2)));
      const tile = makeTile(lookup);
      await tile.load();
      assert.equal(tile.state, OlTileState.LOADED);
    });

    it('calls customTileLoadFunction_ after successful fetch', async () => {
      const lookup = makeLookup(5);
      decodePNG.mock.mockImplementation(resolves(makePLTEBuffer(2, 2)));
      const tile = makeTile(lookup);
      await tile.load();
      assertCalledWith(tile.customTileLoadFunction_, tile, tile.src_);
    });

    it('sets state to ERROR when fetch fails', async () => {
      const lookup = makeLookup(5);
      mock.method(global, 'fetch', rejects(new Error('Network error')));
      const consoleSpy = mock.method(console, 'error', () => {});
      const tile = makeTile(lookup);
      await tile.load();
      assert.equal(tile.state, OlTileState.ERROR);
      consoleSpy.mock.restore();
    });

    it('calls changed() after setting ERROR state', async () => {
      const lookup = makeLookup(5);
      mock.method(global, 'fetch', rejects(new Error('Network error')));
      const consoleSpy = mock.method(console, 'error', () => {});
      const tile = makeTile(lookup);
      await tile.load();
      assert.ok(tile.changed.mock.callCount() > 0);
      consoleSpy.mock.restore();
    });

    it('logs error to console on failure', async () => {
      const lookup = makeLookup(5);
      const error = new Error('Network error');
      mock.method(global, 'fetch', rejects(error));
      const consoleSpy = mock.method(console, 'error', () => {});
      const tile = makeTile(lookup);
      await tile.load();
      assertCalledWith(consoleSpy, 'Error:', error);
      consoleSpy.mock.restore();
    });

    it('sets state to ERROR when response is not ok', async () => {
      const lookup = makeLookup(5);
      mock.method(global, 'fetch', resolves({
        ok: false,
        status: 404,
        statusText: 'Not Found',
      }));
      const consoleSpy = mock.method(console, 'error', () => {});
      const tile = makeTile(lookup);
      await tile.load();
      assert.equal(tile.state, OlTileState.ERROR);
      consoleSpy.mock.restore();
    });

    describe('with PLTE indexed PNG', () => {
      it('creates canvas with decoded PNG dimensions', async () => {
        const lookup = makeLookup(5);
        decodePNG.mock.mockImplementation(resolves(makePLTEBuffer(4, 4)));
        const tile = makeTile(lookup);
        await tile.load();
        assert.notEqual(tile.canvas_, undefined);
      });

      it('draws pixels matching pixelsToDisplay', async () => {
        const lookup = {
          '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 },
          '0,255,0,255': { r: 0, g: 255, b: 0, a: 255 },
          '0,0,255,255': { r: 0, g: 0, b: 255, a: 255 },
        };
        const pixelData = new Uint8Array([0, 1, 2, 0]);
        const plteData = new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255]);
        decodePNG.mock.mockImplementation(resolves({
          width: 2,
          height: 2,
          data: pixelData,
          tabs: { PLTE: plteData },
        }));
        const tile = makeTile(lookup);
        const { ctx, imageData } = makeCanvas(2, 2);
        document.createElement = mock.fn(() => ({
          width: 0,
          height: 0,
          getContext: mock.fn(() => ctx),
        }));
        ctx.createImageData.mock.mockImplementation(returns(imageData));
        await tile.load();
        assert.ok(ctx.putImageData.mock.callCount() > 0);
      });

      it('sets transparent pixels for colors not in pixelsToDisplay', async () => {
        const lookup = {
          '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 },
          '0,255,0,255': { r: 0, g: 255, b: 0, a: 255 },
        };
        const pixelData = new Uint8Array([2]);
        const plteData = new Uint8Array([0, 0, 255]);
        decodePNG.mock.mockImplementation(resolves({
          width: 1,
          height: 1,
          data: pixelData,
          tabs: { PLTE: plteData },
        }));
        const outputData = new Uint8ClampedArray(4);
        const imageData = { data: outputData };
        const ctx = {
          createImageData: mock.fn(() => imageData),
          putImageData: mock.fn(),
          drawImage: mock.fn(),
        };
        document.createElement = mock.fn(() => ({
          width: 0,
          height: 0,
          getContext: mock.fn(() => ctx),
        }));
        const tile = makeTile(lookup);
        await tile.load();
        assert.equal(outputData[3], 0);
      });
    });

    describe('without PLTE (non-indexed PNG)', () => {
      it('copies pixel data to output', async () => {
        const lookup = {
          '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 },
          '0,255,0,255': { r: 0, g: 255, b: 0, a: 255 },
        };
        const pixelData = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]);
        decodePNG.mock.mockImplementation(resolves({
          width: 2,
          height: 1,
          data: pixelData,
          tabs: {},
        }));
        const outputData = new Uint8ClampedArray(8);
        const imageData = { data: outputData };
        const ctx = {
          createImageData: mock.fn(() => imageData),
          putImageData: mock.fn(),
          drawImage: mock.fn(),
        };
        document.createElement = mock.fn(() => ({
          width: 0,
          height: 0,
          getContext: mock.fn(() => ctx),
        }));
        const tile = makeTile(lookup);
        await tile.load();
        assert.equal(outputData[0], 255);
      });

      it('makes pixels transparent when color difference exceeds threshold', async () => {
        const lookup = {
          '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 },
          '0,255,0,255': { r: 0, g: 255, b: 0, a: 255 },
        };
        // A pixel that differs significantly from both colors in lookup
        const pixelData = new Uint8ClampedArray([100, 100, 100, 255]);
        decodePNG.mock.mockImplementation(resolves({
          width: 1,
          height: 1,
          data: pixelData,
          tabs: {},
        }));
        const outputData = new Uint8ClampedArray(4);
        outputData.set(pixelData);
        const imageData = { data: outputData };
        const ctx = {
          createImageData: mock.fn(() => imageData),
          putImageData: mock.fn(),
          drawImage: mock.fn(),
        };
        document.createElement = mock.fn(() => ({
          width: 0,
          height: 0,
          getContext: mock.fn(() => ctx),
        }));
        const tile = makeTile(lookup);
        await tile.load();
        assert.equal(outputData[3], 0);
      });

      it('keeps pixels visible when color difference is within threshold', async () => {
        const lookup = {
          '100,100,100,255': { r: 100, g: 100, b: 100, a: 255 },
          '0,255,0,255': { r: 0, g: 255, b: 0, a: 255 },
        };
        const pixelData = new Uint8ClampedArray([105, 100, 100, 255]);
        decodePNG.mock.mockImplementation(resolves({
          width: 1,
          height: 1,
          data: pixelData,
          tabs: {},
        }));
        const outputData = new Uint8ClampedArray([105, 100, 100, 255]);
        const imageData = { data: outputData };
        const ctx = {
          createImageData: mock.fn(() => imageData),
          putImageData: mock.fn(),
          drawImage: mock.fn(),
        };
        document.createElement = mock.fn(() => ({
          width: 0,
          height: 0,
          getContext: mock.fn(() => ctx),
        }));
        const tile = makeTile(lookup);
        await tile.load();
        assert.equal(outputData[3], 255);
      });
    });

    it('calls changed() after setting LOADED state', async () => {
      const lookup = makeLookup(5);
      decodePNG.mock.mockImplementation(resolves(makePLTEBuffer(2, 2)));
      const tile = makeTile(lookup);
      tile.changed.mock.resetCalls();
      await tile.load();
      assert.ok(tile.changed.mock.callCount() > 0);
    });
  });
});

describe('getPixelColorsToDisplay (via integration)', () => {
  beforeEach(() => {
    clearAllMocks();
    mock.method(global, 'fetch', resolves({
      ok: true,
      arrayBuffer: mock.fn(resolves(new ArrayBuffer(8))),
    }));
  });

  afterEach(() => {
    restoreAllMocks();
  });

  it('excludes fully transparent pixels (r=0,g=0,b=0,a=0) from pixelsToDisplay', async () => {
    const lookup = {
      '0,0,0,0': { r: 0, g: 0, b: 0, a: 0 },
      '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 },
      '0,255,0,255': { r: 0, g: 255, b: 0, a: 255 },
    };
    const pixelData = new Uint8Array([0, 1]);
    const plteData = new Uint8Array([0, 0, 0, 255, 0, 0]);
    decodePNG.mock.mockImplementation(resolves({
      width: 2,
      height: 1,
      data: pixelData,
      tabs: { PLTE: plteData },
    }));
    const outputData = new Uint8ClampedArray(8);
    const ctx = {
      createImageData: mock.fn(() => ({ data: outputData })),
      putImageData: mock.fn(),
    };
    document.createElement = mock.fn(() => ({
      width: 0,
      height: 0,
      getContext: mock.fn(() => ctx),
    }));
    const tile = makeTile(lookup);
    await tile.load();
    // pixel at index 0 maps to color (0,0,0,255) which is excluded => transparent
    assert.equal(outputData[3], 0);
    // pixel at index 1 maps to color (255,0,0,255) which is included => visible
    assert.equal(outputData[7], 255);
  });
});

describe('getColormap (via integration)', () => {
  beforeEach(() => {
    clearAllMocks();
    mock.method(global, 'fetch', resolves({
      ok: true,
      arrayBuffer: mock.fn(resolves(new ArrayBuffer(8))),
    }));
  });

  afterEach(() => {
    restoreAllMocks();
  });

  it('correctly converts RGB PLTE to RGBA colormap', async () => {
    const lookup = {
      '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 },
      '0,255,0,255': { r: 0, g: 255, b: 0, a: 255 },
    };
    const pixelData = new Uint8Array([0]);
    const plteData = new Uint8Array([255, 0, 0]);
    decodePNG.mock.mockImplementation(resolves({
      width: 1,
      height: 1,
      data: pixelData,
      tabs: { PLTE: plteData },
    }));
    const outputData = new Uint8ClampedArray(4);
    const ctx = {
      createImageData: mock.fn(() => ({ data: outputData })),
      putImageData: mock.fn(),
    };
    document.createElement = mock.fn(() => ({
      width: 0,
      height: 0,
      getContext: mock.fn(() => ctx),
    }));
    const tile = makeTile(lookup);
    await tile.load();
    // Pixel 0 -> colormap index 0 -> (255,0,0,255) which is in lookup -> visible
    assert.equal(outputData[0], 255);
    assert.equal(outputData[1], 0);
    assert.equal(outputData[2], 0);
    assert.equal(outputData[3], 255);
  });

  it('clamps pixel index to max colormap index', async () => {
    const lookup = {
      '255,0,0,255': { r: 255, g: 0, b: 0, a: 255 },
      '0,255,0,255': { r: 0, g: 255, b: 0, a: 255 },
    };
    // pixel index 10 but only 1 color in PLTE -> clamps to 0
    const pixelData = new Uint8Array([10]);
    const plteData = new Uint8Array([255, 0, 0]);
    decodePNG.mock.mockImplementation(resolves({
      width: 1,
      height: 1,
      data: pixelData,
      tabs: { PLTE: plteData },
    }));
    const outputData = new Uint8ClampedArray(4);
    const ctx = {
      createImageData: mock.fn(() => ({ data: outputData })),
      putImageData: mock.fn(),
    };
    document.createElement = mock.fn(() => ({
      width: 0,
      height: 0,
      getContext: mock.fn(() => ctx),
    }));
    const tile = makeTile(lookup);
    await tile.load();
    assert.equal(outputData[0], 255);
  });
});
