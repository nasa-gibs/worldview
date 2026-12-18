import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import {
  clearAllMocks,
  esModule,
  mockImplementationOnce,
  rejects,
  resolves,
  returns,
  useFakeTimers,
} from '#test/mock';

// Explicit stand-ins for Jest's automocks of the two default-exported constructors.
mock.module('../../lib/gifwriter', { cache: true, exports: esModule({ default: mock.fn() }) });
mock.module('../../lib/neuquant', { cache: true, exports: esModule({ default: mock.fn() }) });

const { default: GifStream } = require('./gifstream');
const { default: GifWriter } = require('../../lib/gifwriter');
const { default: NeuQuant } = require('../../lib/neuquant');

// The setImmediate captured before any test fakes timers.
const realSetImmediate = setImmediate;

// Jest's runAllTimersAsync(): fire pending fake timers, letting promise
// callbacks (and anything they schedule) run in between, until `promise` settles.
async function runAllTimersUntil(promise) {
  let settled = false;
  promise.then(() => { settled = true; }, () => { settled = true; });
  // `settled` is set by the callbacks above, while the loop awaits.
  // eslint-disable-next-line no-unmodified-loop-condition
  while (!settled) {
    await new Promise((resolve) => { realSetImmediate(resolve); });
    mock.timers.runAll();
  }
}

const mockEnqueue = mock.fn();
const mockClose = mock.fn();

const mockPaletteRGB = [255, 0, 0, 0, 255, 0, 0, 0, 255];

const mockNeuQuantInstance = {
  process: mock.fn(() => mockPaletteRGB),
  map: mock.fn(() => 0),
};
NeuQuant.mock.mockImplementation(() => mockNeuQuantInstance);

const mockGifWriterInstance = { getReader: mock.fn() };
GifWriter.mock.mockImplementation(() => mockGifWriterInstance);

function makeImageData(width = 2, height = 2) {
  const data = new Uint8ClampedArray(width * height * 4).fill(128);
  return { data, width, height };
}

function makeCtx(width = 2, height = 2) {
  return {
    clearRect: mock.fn(),
    getContext: mock.fn(),
    drawImage: mock.fn(),
    font: '',
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    strokeStyle: '',
    lineWidth: 0,
    strokeText: mock.fn(),
    fillText: mock.fn(),
    getImageData: mock.fn(() => makeImageData(width, height)),
  };
}

function baseOptions(overrides = {}) {
  return {
    gifWidth: 2,
    gifHeight: 2,
    fontColor: '#fff',
    fontSize: '12px',
    fontFamily: 'Arial',
    fontWeight: 'bold',
    text: '',
    textAlign: 'center',
    textBaseline: 'bottom',
    waterMark: null,
    waterMarkHeight: 0,
    waterMarkWidth: 0,
    waterMarkXCoordinate: 0,
    waterMarkYCoordinate: 0,
    loop: 0,
    images: [{ src: 'img1.png' }],
    progressCallback: mock.fn(),
    showFrameText: false,
    ...overrides,
  };
}

describe('GifStream', () => {
  let gs;

  beforeEach(() => {
    clearAllMocks();
    gs = new GifStream();
  });

  describe('constructor', () => {
    it('initializes canvas and ctx to null', () => {
      assert.equal(gs.canvas, null);
      assert.equal(gs.ctx, null);
    });
  });

  describe('cancel', () => {
    it('sets cancelled to true when no promise exists', () => {
      gs.cancel();
      assert.equal(gs.cancelled, true);
    });

    it('cancels the promise when one exists', () => {
      gs.promise = { cancel: mock.fn() };
      gs.cancel();
      assert.equal(gs.cancelled, true);
      assert.ok(gs.promise.cancel.mock.callCount() > 0);
    });
  });

  describe('createGIF', () => {
    beforeEach(() => {
      // createGIF() carries on after tests that only check how it starts;
      // give it a stream that ends at once, so it doesn't fail after the test.
      mockGifWriterInstance.getReader.mock.mockImplementation(
        returns({ read: resolves({ done: true }) }),
      );
      mock.method(document, 'createElement', returns({
        getContext: mock.fn(() => makeCtx()),
        width: 0,
        height: 0,
      }));
    });

    it('throws when images array is empty', () => {
      assert.throws(() => gs.createGIF(baseOptions({ images: [] }), mock.fn()), /No images found/);
    });

    it('clears existing canvas rect when canvas already exists', () => {
      const mockClearRect = mock.fn();
      gs.canvas = { width: 2, height: 2 };
      gs.ctx = { clearRect: mockClearRect };
      mock.method(gs, 'getImagePromise', returns(Promise.resolve({})));
      gs.createGIF(baseOptions(), mock.fn());
      assertCalledWith(mockClearRect, 0, 0, 2, 2);
    });

    it('calls getImagePromise for each image', () => {
      const spy = mock.method(gs, 'getImagePromise', returns(Promise.resolve({})));
      gs.createGIF(baseOptions({ images: [{ src: 'a.png' }, { src: 'b.png' }] }), mock.fn());
      assert.equal(spy.mock.callCount(), 2);
    });

    it('calls progressCallback with 0 on start', async () => {
      const progressCallback = mock.fn();
      const mockReader = {
        read: mock.fn(resolves({ done: true, value: undefined })),
      };
      mockGifWriterInstance.getReader.mock.mockImplementation(returns(mockReader));
      mock.method(gs, 'getImagePromise', resolves({}));
      mock.method(gs, 'getStream', returns(mockGifWriterInstance));
      await new Promise((resolve) => {
        gs.createGIF(baseOptions({ progressCallback }), resolve);
      });
      assertCalledWith(progressCallback, 0);
    });

    it('calls callback with blob when stream is done', async () => {
      const mockReader = {
        read: mockImplementationOnce(
          mockImplementationOnce(
            mock.fn(),
            resolves({ done: false, value: new Uint8Array([1, 2]) }),
          ),
          resolves({ done: true, value: undefined }),
        ),
      };
      mockGifWriterInstance.getReader.mock.mockImplementation(returns(mockReader));
      mock.method(gs, 'getImagePromise', resolves({}));
      mock.method(gs, 'getStream', returns(mockGifWriterInstance));

      useFakeTimers();
      const resultPromise = new Promise((resolve) => {
        gs.createGIF(baseOptions({ images: [{ src: 'a.png' }] }), resolve);
      });
      await runAllTimersUntil(resultPromise);
      const result = await resultPromise;
      mock.timers.reset();

      assert.ok(result.blob instanceof Blob);
      assert.equal(result.error, '');
    });

    it('calls returnCancel when cancelled mid-stream', async () => {
      const mockReader = {
        read: mock.fn(resolves({ done: false, value: new Uint8Array([1]) })),
      };
      mockGifWriterInstance.getReader.mock.mockImplementation(returns(mockReader));
      mock.method(gs, 'getImagePromise', resolves({}));
      mock.method(gs, 'getStream', returns(mockGifWriterInstance));
      useFakeTimers();
      const consoleSpy = mock.method(console, 'warn', () => {});
      const result = await new Promise((resolve) => {
        gs.createGIF(baseOptions(), (obj) => {
          if (obj.cancelled) resolve(obj);
        });
        gs.cancelled = true;
        mock.timers.runAll();
      });
      assert.equal(result.cancelled, true);
      consoleSpy.mock.restore();
      mock.timers.reset();
    });

    it('calls returnError when getImagePromise rejects', async () => {
      mock.method(gs, 'getImagePromise', rejects(new Error('load error')));
      const result = await new Promise((resolve) => {
        gs.createGIF(baseOptions(), (obj) => {
          if (obj.error) resolve(obj);
        });
      });
      assert.equal(result.blob, null);
      assert.notEqual(result.error, undefined);
    });
  });

  describe('getImagePromise', () => {
    beforeEach(() => {
      gs.options = baseOptions();
    });

    it('resolves with img on load', async () => {
      const mockImg = {
        onload: null,
        onerror: null,
        src: '',
        width: 0,
        height: 0,
        text: '',
        delay: 0,
        crossOrigin: '',
      };
      mock.method(global, 'Image', () => mockImg);
      URL.revokeObjectURL = mock.fn();
      const promise = gs.getImagePromise({ src: 'test.png', text: 'hi', delay: 200 });
      mockImg.onload();
      const img = await promise;
      assert.equal(img, mockImg);
    });

    it('resolves a canvas frame directly, bypassing Image decoding', async () => {
      const imageSpy = mock.method(global, 'Image');
      const canvas = { width: 10, height: 10 };
      const result = await gs.getImagePromise({ canvas, text: 'hi', delay: 200 });
      assert.equal(result, canvas);
      assert.equal(result.text, 'hi');
      assert.equal(result.delay, 200);
      assert.equal(imageSpy.mock.callCount(), 0);
    });

    it('rejects on error', async () => {
      const mockImg = {
        onload: null,
        onerror: null,
        src: '',
        width: 0,
        height: 0,
        text: '',
        delay: 0,
        crossOrigin: '',
      };
      mock.method(global, 'Image', () => mockImg);
      const promise = gs.getImagePromise({ src: 'bad.png' });
      mockImg.onerror(new Error('fail'));
      await assert.rejects(promise, (error) => {
        assert.notEqual(error, undefined);
        return true;
      });
    });
  });

  describe('addFrameDetails', () => {
    it('draws image to canvas and returns ctx', () => {
      const ctx = makeCtx();
      gs.options = baseOptions({ text: 'Hello', showFrameText: true });
      const img = { text: 'frame text', src: 'img.png' };
      const result = gs.addFrameDetails(ctx, img);
      assert.ok(ctx.drawImage.mock.callCount() > 0);
      assert.equal(result, ctx);
    });

    it('applies text when text exists', () => {
      const ctx = makeCtx();
      gs.options = baseOptions({ text: 'test text', showFrameText: false });
      const img = { text: null };
      gs.addFrameDetails(ctx, img);
      assertCalledWith(ctx.fillText, 'test text', match.any(Number), match.any(Number));
    });

    it('applies frameText when showFrameText is true and frameText exists', () => {
      const ctx = makeCtx();
      gs.options = baseOptions({ text: 'global', showFrameText: true });
      const img = { text: 'frame text' };
      gs.addFrameDetails(ctx, img);
      assertCalledWith(ctx.fillText, 'frame text', match.any(Number), match.any(Number));
    });

    it('applies stroke when options.stroke is set', () => {
      const ctx = makeCtx();
      gs.options = baseOptions({
        text: 'stroked',
        showFrameText: true,
        stroke: { color: 'black', pixels: 2 },
      });
      const img = { text: 'stroked' };
      gs.addFrameDetails(ctx, img);
      assert.ok(ctx.strokeText.mock.callCount() > 0);
    });

    it('draws watermark when waterMark is set', () => {
      const ctx = makeCtx();
      const waterMark = {};
      gs.options = baseOptions({
        waterMark,
        waterMarkXCoordinate: 0,
        waterMarkYCoordinate: 0,
        waterMarkWidth: 10,
        waterMarkHeight: 10,
      });
      const img = { text: null };
      gs.addFrameDetails(ctx, img);
      assert.equal(ctx.drawImage.mock.callCount(), 2);
    });

    it('returns error string on exception', () => {
      const ctx = makeCtx();
      ctx.drawImage.mock.mockImplementation(() => { throw new Error('draw error'); });
      gs.options = baseOptions();
      const img = { text: null };
      const result = gs.addFrameDetails(ctx, img);
      assert.equal(typeof result, 'string');
      assert.ok(result.includes('Error'));
    });

    it('uses textXCoordinate from options when provided', () => {
      const ctx = makeCtx();
      gs.options = baseOptions({ text: 'hi', textXCoordinate: 99 });
      const img = { text: null };
      gs.addFrameDetails(ctx, img);
      assertCalledWith(ctx.fillText, 'hi', 99, match.any(Number));
    });

    it('uses textYCoordinate from options when provided', () => {
      const ctx = makeCtx();
      gs.options = baseOptions({ text: 'hi', textYCoordinate: 77 });
      const img = { text: null };
      gs.addFrameDetails(ctx, img);
      assertCalledWith(ctx.fillText, 'hi', match.any(Number), 77);
    });

    it('uses textAlign right branch', () => {
      const ctx = makeCtx();
      gs.options = baseOptions({ text: 'hi', textAlign: 'right' });
      const img = { text: null };
      gs.addFrameDetails(ctx, img);
      assert.ok(ctx.fillText.mock.callCount() > 0);
    });

    it('uses textAlign left branch', () => {
      const ctx = makeCtx();
      gs.options = baseOptions({ text: 'hi', textAlign: 'left' });
      const img = { text: null };
      gs.addFrameDetails(ctx, img);
      assert.ok(ctx.fillText.mock.callCount() > 0);
    });

    it('uses textBaseline center branch', () => {
      const ctx = makeCtx();
      gs.options = baseOptions({ text: 'hi', textBaseline: 'center' });
      const img = { text: null };
      gs.addFrameDetails(ctx, img);
      assert.ok(ctx.fillText.mock.callCount() > 0);
    });

    it('uses textBaseline top branch', () => {
      const ctx = makeCtx();
      gs.options = baseOptions({ text: 'hi', textBaseline: 'top' });
      const img = { text: null };
      gs.addFrameDetails(ctx, img);
      assert.ok(ctx.fillText.mock.callCount() > 0);
    });

    it('does not call fillText when no text', () => {
      const ctx = makeCtx();
      gs.options = baseOptions({ text: '', showFrameText: false });
      const img = { text: null };
      gs.addFrameDetails(ctx, img);
      assert.equal(ctx.fillText.mock.callCount(), 0);
    });
  });

  describe('getStream', () => {
    let ctx;
    let pullFn;
    let capturedController;

    beforeEach(() => {
      ctx = makeCtx();
      gs.options = baseOptions();

      global.ReadableStream = mock.fn(({ pull }) => {
        pullFn = pull;
        return { _pull: pull };
      });

      capturedController = { enqueue: mockEnqueue, close: mockClose };
    });

    it('returns a GifWriter instance', () => {
      const frames = [{ delay: 500 }];
      mock.method(gs, 'addFrameDetails', returns(ctx));
      gs.getStream(frames, ctx);
      assert.ok(GifWriter.mock.callCount() > 0);
    });

    it('uses loop option when provided', () => {
      const frames = [{ delay: 100 }];
      gs.options = baseOptions({ loop: 2 });
      mock.method(gs, 'addFrameDetails', returns(ctx));
      gs.getStream(frames, ctx);
      assertCalledWith(GifWriter, match.anything(), 2, 2, { loop: 2 });
    });

    it('defaults loop to 0 when not set', () => {
      const frames = [{ delay: 100 }];
      gs.options = baseOptions({ loop: undefined });
      mock.method(gs, 'addFrameDetails', returns(ctx));
      gs.getStream(frames, ctx);
      assertCalledWith(GifWriter, match.anything(), 2, 2, { loop: 0 });
    });

    it('enqueues pixel data for a frame with a delay', () => {
      const frames = [{ delay: 200 }];
      mock.method(gs, 'addFrameDetails', returns(ctx));
      gs.getStream(frames, ctx);
      pullFn(capturedController);
      assert.ok(mockEnqueue.mock.callCount() > 0);
    });

    it('uses default delay of 100 when frame.delay is falsy', () => {
      const frames = [{ delay: 0 }];
      mock.method(gs, 'addFrameDetails', returns(ctx));
      gs.getStream(frames, ctx);
      pullFn(capturedController);
      const enqueueArgs = mockEnqueue.mock.calls[0].arguments[0];
      assert.equal(enqueueArgs[5].delay, 100);
    });

    it('adds extraLastFrameDelay on the last frame', () => {
      const frames = [{ delay: 100 }];
      gs.options = baseOptions({ extraLastFrameDelay: 500 });
      mock.method(gs, 'addFrameDetails', returns(ctx));
      gs.getStream(frames, ctx);
      pullFn(capturedController);
      const enqueueArgs = mockEnqueue.mock.calls[0].arguments[0];
      assert.equal(enqueueArgs[5].delay, 10 + 50);
    });

    it('does not add extraLastFrameDelay to non-last frames', () => {
      const frames = [{ delay: 100 }, { delay: 100 }];
      gs.options = baseOptions({ extraLastFrameDelay: 500, images: [{ src: 'a' }, { src: 'b' }] });
      mock.method(gs, 'addFrameDetails', returns(ctx));
      gs.getStream(frames, ctx);
      pullFn(capturedController);
      const enqueueArgs = mockEnqueue.mock.calls[0].arguments[0];
      assert.equal(enqueueArgs[5].delay, 10);
    });

    it('maps pixels correctly', () => {
      const frames = [{ delay: 100 }];
      mock.method(gs, 'addFrameDetails', returns(ctx));
      gs.getStream(frames, ctx);
      pullFn(capturedController);
      assert.ok(mockNeuQuantInstance.map.mock.callCount() > 0);
    });
  });
});
