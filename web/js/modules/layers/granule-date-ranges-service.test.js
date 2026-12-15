import { describe, test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertLastCalledWith } from '#test/assert';
import {
  fetchGranuleDateRanges,
  invalidateGranuleDateRanges,
  resetGranuleDateRangesCacheForTest,
} from './granule-date-ranges-service';

// Override jsdom-worker's global Worker with a stub we can drive from
// the test, so we don't actually run the real worker source (which would
// hit the network).
const makeMockWorker = () => {
  const instances = [];
  const Ctor = function MockWorker(scriptUrl) {
    this.scriptUrl = scriptUrl;
    this.postMessage = mock.fn();
    this.terminate = mock.fn();
    this.onmessage = null;
    this.onerror = null;
    this.reply = (data) => this.onmessage && this.onmessage({ data });
    this.fireError = (err) => this.onerror && this.onerror(err);
    instances.push(this);
  };
  Ctor.instances = instances;
  return Ctor;
};

let originalWorker;
let warnSpy;

beforeEach(() => {
  originalWorker = global.Worker;
  global.Worker = makeMockWorker();
  warnSpy = mock.method(console, 'warn', () => {});
  resetGranuleDateRangesCacheForTest();
});

afterEach(() => {
  global.Worker = originalWorker;
  warnSpy.mock.restore();
});

describe('granuleDateRangesService', () => {
  describe('layer-type detection', () => {
    test('resolves [] for layers with no availability config', async () => {
      const def = { id: 'plain-wmts-layer' };
      const result = await fetchGranuleDateRanges(def, { crs: 'EPSG:4326' });
      assert.deepEqual(result, []);
      assert.equal(global.Worker.instances.length, 0);
    });

    test('resolves [] for falsy def or missing id', async () => {
      assert.deepEqual(await fetchGranuleDateRanges(undefined, {}), []);
      assert.deepEqual(await fetchGranuleDateRanges({}, {}), []);
      assert.equal(global.Worker.instances.length, 0);
    });
  });

  describe('cmr worker path', () => {
    test('spawns cmr.worker.js for cmrAvailability layers', async () => {
      const def = { id: 'cmr-layer', cmrAvailability: true };
      const promise = fetchGranuleDateRanges(def, { crs: 'EPSG:4326' });

      assert.equal(global.Worker.instances.length, 1);
      const worker = global.Worker.instances[0];
      assert.equal(worker.scriptUrl, 'js/workers/cmr.worker.js');
      assertCalledWith(worker.postMessage, {
        operation: 'getLayerGranuleRanges',
        args: [def],
      });

      const ranges = [['2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z']];
      worker.reply(ranges);

      assert.deepEqual(await promise, ranges);
      assert.ok(worker.terminate.mock.callCount() > 0);
    });

    test('spawns cmr.worker.js for dataAvailability:cmr layers', async () => {
      const def = { id: 'cmr-layer-2', dataAvailability: 'cmr' };
      const promise = fetchGranuleDateRanges(def, { crs: 'EPSG:4326' });

      assert.equal(global.Worker.instances.length, 1);
      assert.equal(global.Worker.instances[0].scriptUrl, 'js/workers/cmr.worker.js');

      global.Worker.instances[0].reply([]);
      assert.deepEqual(await promise, []);
    });

    test('resolves [] when cmr worker errors', async () => {
      const def = { id: 'cmr-broken', cmrAvailability: true };
      const promise = fetchGranuleDateRanges(def, { crs: 'EPSG:4326' });

      const worker = global.Worker.instances[0];
      worker.fireError(new Error('worker boom'));

      assert.deepEqual(await promise, []);
      assert.ok(worker.terminate.mock.callCount() > 0);
    });

    test('resolves [] when cmr worker returns falsy', async () => {
      const def = { id: 'cmr-empty', cmrAvailability: true };
      const promise = fetchGranuleDateRanges(def, { crs: 'EPSG:4326' });
      global.Worker.instances[0].reply(undefined);
      assert.deepEqual(await promise, []);
    });
  });

  describe('describe-domains worker path', () => {
    const ddOpts = {
      crs: 'EPSG:4326',
      describeDomainsUrl: 'https://gibs.test',
    };

    test('spawns describe-domains.worker.js with correct params', async () => {
      const def = {
        id: 'dd-layer',
        dataAvailability: 'dd',
        startDate: '2026-01-01T00:00:00Z',
        endDate: '2026-01-10T00:00:00Z',
      };
      const promise = fetchGranuleDateRanges(def, ddOpts);

      assert.equal(global.Worker.instances.length, 1);
      const worker = global.Worker.instances[0];
      assert.equal(worker.scriptUrl, 'js/workers/describe-domains.worker.js');
      assertCalledWith(worker.postMessage, {
        operation: 'requestDescribeDomains',
        args: [{
          startDate: new Date(def.startDate).toISOString(),
          endDate: new Date(def.endDate).toISOString(),
          id: def.id,
          proj: 'EPSG:4326',
          baseUrl: 'https://gibs.test',
        }],
      });

      const ranges = [['2026-01-01T00:00:00Z', '2026-01-10T00:00:00Z']];
      worker.reply(ranges);
      assert.deepEqual(await promise, ranges);
      assert.ok(worker.terminate.mock.callCount() > 0);
    });

    test('handles two-step XML parse + merge protocol', async () => {
      const def = {
        id: 'dd-two-step',
        dataAvailability: 'dd',
        startDate: '2026-01-01T00:00:00Z',
      };
      const promise = fetchGranuleDateRanges(def, ddOpts);
      const worker = global.Worker.instances[0];

      // Step 1: raw XML in.
      const xml = '<Foo><Domain>2026-01-01T00:00:00Z/2026-01-02T00:00:00Z/PT6M</Domain></Foo>';
      worker.reply(xml);

      assertLastCalledWith(worker.postMessage, {
        operation: 'mergeDomains',
        args: ['2026-01-01T00:00:00Z/2026-01-02T00:00:00Z/PT6M', 60000],
      });

      // Step 2: merged ranges back.
      const ranges = [['2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z']];
      worker.reply(ranges);

      assert.deepEqual(await promise, ranges);
      assert.ok(worker.terminate.mock.callCount() > 0);
    });

    test('resolves [] when XML has no <Domain> element', async () => {
      const def = { id: 'dd-no-domain', dataAvailability: 'dd', startDate: '2026-01-01T00:00:00Z' };
      const promise = fetchGranuleDateRanges(def, ddOpts);
      const worker = global.Worker.instances[0];

      worker.reply('<Foo><Bar/></Foo>');

      assert.deepEqual(await promise, []);
      assert.ok(worker.terminate.mock.callCount() > 0);
    });

    test('resolves [] when dd worker errors', async () => {
      const def = { id: 'dd-broken', dataAvailability: 'dd', startDate: '2026-01-01T00:00:00Z' };
      const promise = fetchGranuleDateRanges(def, ddOpts);
      global.Worker.instances[0].fireError(new Error('dd boom'));
      assert.deepEqual(await promise, []);
    });

    test('uses now as endDate when def.endDate is missing', async () => {
      const def = { id: 'dd-rolling', dataAvailability: 'dd', startDate: '2026-01-01T00:00:00Z' };
      fetchGranuleDateRanges(def, ddOpts);

      const args = global.Worker.instances[0].postMessage.mock.calls[0].arguments[0].args[0];
      assert.notEqual(args.endDate, undefined);
      assert.equal(typeof args.endDate, 'string');
      assert.ok(new Date(args.endDate).getTime() > Date.now() - 5000);
    });
  });

  describe('memoization', () => {
    test('concurrent calls for the same layer share one worker', async () => {
      const def = { id: 'memo-layer', cmrAvailability: true };

      const p1 = fetchGranuleDateRanges(def, {});
      const p2 = fetchGranuleDateRanges(def, {});
      const p3 = fetchGranuleDateRanges(def, {});

      assert.equal(global.Worker.instances.length, 1);
      assert.equal(p1, p2);
      assert.equal(p2, p3);

      const ranges = [['2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z']];
      global.Worker.instances[0].reply(ranges);

      assert.deepEqual(await p1, ranges);
      assert.deepEqual(await p2, ranges);
    });

    test('subsequent calls after resolve do not spawn a new worker', async () => {
      const def = { id: 'memo-layer-2', cmrAvailability: true };

      const p1 = fetchGranuleDateRanges(def, {});
      const ranges = [['2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z']];
      global.Worker.instances[0].reply(ranges);
      await p1;

      const p2 = fetchGranuleDateRanges(def, {});
      assert.equal(global.Worker.instances.length, 1);
      assert.deepEqual(await p2, ranges);
    });

    test('memoization is keyed per layer id', async () => {
      const defA = { id: 'layer-a', cmrAvailability: true };
      const defB = { id: 'layer-b', cmrAvailability: true };

      fetchGranuleDateRanges(defA, {});
      fetchGranuleDateRanges(defB, {});

      assert.equal(global.Worker.instances.length, 2);
    });

    test('error result is evicted so the next call can retry', async () => {
      const def = { id: 'memo-error', cmrAvailability: true };

      const p1 = fetchGranuleDateRanges(def, {});
      global.Worker.instances[0].fireError(new Error('boom'));
      await p1;

      const p2 = fetchGranuleDateRanges(def, {});
      assert.equal(global.Worker.instances.length, 2);
      global.Worker.instances[1].reply([['2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z']]);
      assert.deepEqual(await p2, [['2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z']]);
    });
  });

  describe('invalidateGranuleDateRanges', () => {
    test('drops the cached promise so the next call respawns', async () => {
      const def = { id: 'invalidatable', cmrAvailability: true };

      const p1 = fetchGranuleDateRanges(def, {});
      global.Worker.instances[0].reply([['2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z']]);
      await p1;

      invalidateGranuleDateRanges(def.id);

      fetchGranuleDateRanges(def, {});
      assert.equal(global.Worker.instances.length, 2);
    });
  });
});
