import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { rejects, resolves, returns } from '#test/mock';

// Mock dependencies
mock.module('./browser', { cache: true, exports: { isMobile: false } });
mock.module('./events', { cache: true, exports: { on: mock.fn(), off: mock.fn() } });
mock.module('./load', { cache: true, exports: { default: mock.fn() } });
mock.module('./local-storage', {
  cache: true,
  exports: {
    keys: { COORDINATE_FORMAT: 'COORDINATE_FORMAT' },
    getItem: mock.fn(),
    setItem: mock.fn(),
  },
});

const { default: util } = require('./util');
const safeLocalStorage = require('./local-storage');

describe('util', () => {
  describe('repeat', () => {
    it('repeats value n times', () => assert.equal(util.repeat('x', 3), 'xxx'));
    it('returns empty string for length 0', () => assert.equal(util.repeat('x', 0), ''));
  });

  describe('pad', () => {
    it('pads string to given width', () => assert.equal(util.pad('5', 3, '0'), '005'));
    it('does not pad if already at width', () => assert.equal(util.pad('123', 3, '0'), '123'));
    it('converts number to string', () => assert.equal(util.pad(7, 2, '0'), '07'));
  });

  describe('fromQueryString', () => {
    it('parses query string', () => assert.deepEqual(util.fromQueryString('?foo=a&bar=b'), { foo: 'a', bar: 'b' }));
    it('returns empty object for empty string', () => assert.deepEqual(util.fromQueryString(''), {}));
    it('decodes URI components', () => assert.deepEqual(util.fromQueryString('?path=%2Ffoo'), { path: '/foo' }));
    it('handles string without leading ?', () => assert.deepEqual(util.fromQueryString('foo=a'), { foo: 'a' }));
  });

  describe('toQueryString', () => {
    it('converts object to query string', () => assert.equal(util.toQueryString({ foo: 'a', bar: 'b' }), '?foo=a&bar=b'));
    it('returns empty string for empty object', () => assert.equal(util.toQueryString({}), ''));
    it('skips falsy values', () => assert.equal(util.toQueryString({ foo: 'a', bar: null }), '?foo=a'));
    it('applies exceptions', () => assert.equal(util.toQueryString({ format: 'image/png' }, ['%2F']), '?format=image/png'));
  });

  describe('parseDateUTC', () => {
    it('parses YYYY-MM-DD', () => {
      const d = util.parseDateUTC('2020-01-15');
      assert.equal(d.getUTCFullYear(), 2020);
      assert.equal(d.getUTCMonth(), 0);
      assert.equal(d.getUTCDate(), 15);
    });
    it('parses YYYY-MM-DDTHH:MM:SS', () => {
      const d = util.parseDateUTC('2020-06-01T12:30:45');
      assert.equal(d.getUTCHours(), 12);
      assert.equal(d.getUTCMinutes(), 30);
      assert.equal(d.getUTCSeconds(), 45);
    });
    it('throws on invalid date', () => {
      assert.throws(() => util.parseDateUTC('not-a-date'));
    });
  });

  describe('parseTimestampUTC', () => {
    it('delegates to parseDateUTC', () => {
      const d = util.parseTimestampUTC('2021-03-10T00:00:00Z');
      assert.equal(d.getUTCFullYear(), 2021);
    });
  });

  describe('appendAttributesForURL', () => {
    it('returns id with no attributes', () => assert.equal(util.appendAttributesForURL({ id: 'layer1', attributes: [] }), 'layer1'));
    it('appends attributes', () => assert.equal(util.appendAttributesForURL({ id: 'layer1', attributes: [{ id: 'style', value: 'red' }] }), 'layer1(style=red)'));
    it('appends attribute without value', () => assert.equal(util.appendAttributesForURL({ id: 'layer1', attributes: [{ id: 'flag' }] }), 'layer1(flag)'));
    it('returns empty string for non-object', () => assert.equal(util.appendAttributesForURL('not-an-object'), ''));
  });

  describe('toISOStringDate', () => {
    it('returns YYYY-MM-DD from date', () => assert.equal(util.toISOStringDate(new Date('2020-05-10T00:00:00Z')), '2020-05-10'));
    it('returns YYYY-MM-DD from string', () => assert.equal(util.toISOStringDate('2020-05-10T00:00:00Z'), '2020-05-10'));
  });

  describe('toISOStringSeconds', () => {
    it('returns ISO string without milliseconds', () => assert.equal(util.toISOStringSeconds(new Date('2020-05-10T12:30:45.123Z')), '2020-05-10T12:30:45Z'));
    it('clears time when shouldRemoveTime is true', () => assert.equal(util.toISOStringSeconds(new Date('2020-05-10T12:30:45Z'), true), '2020-05-10T00:00:00Z'));
  });

  describe('clearTimeUTC', () => {
    it('sets UTC time to midnight', () => {
      const d = util.clearTimeUTC(new Date('2020-05-10T15:30:00Z'));
      assert.equal(d.getUTCHours(), 0);
      assert.equal(d.getUTCMinutes(), 0);
      assert.equal(d.getUTCSeconds(), 0);
    });
  });

  describe('dateAdd', () => {
    const base = new Date('2020-01-15T12:00:00Z');
    it('adds minutes', () => assert.equal(util.dateAdd(base, 'minute', 30).getUTCMinutes(), 30));
    it('adds hours', () => assert.equal(util.dateAdd(base, 'hour', 3).getUTCHours(), 15));
    it('adds days', () => assert.equal(util.dateAdd(base, 'day', 5).getUTCDate(), 20));
    it('adds months', () => assert.equal(util.dateAdd(base, 'month', 2).getUTCMonth(), 2));
    it('adds years', () => assert.equal(util.dateAdd(base, 'year', 1).getUTCFullYear(), 2021));
    it('throws on invalid interval', () => assert.throws(() => util.dateAdd(base, 'week', 1)));
  });

  describe('clamp', () => {
    it('returns value when in range', () => assert.equal(util.clamp(5, 1, 10), 5));
    it('returns min when below', () => assert.equal(util.clamp(-1, 0, 10), 0));
    it('returns max when above', () => assert.equal(util.clamp(15, 0, 10), 10));
  });

  describe('cleanId', () => {
    it('replaces non-word chars with underscores', () => assert.equal(util.cleanId('foo bar.baz'), 'foo_bar_baz'));
  });

  describe('encodeId / decodeId', () => {
    it('encodes special characters', () => assert.equal(util.encodeId('foo.bar:baz,qux'), 'foo__2E__bar__3A__baz__2C__qux'));
    it('decodes back to original', () => assert.equal(util.decodeId(util.encodeId('foo.bar:baz')), 'foo.bar:baz'));
  });

  describe('hexToRGB', () => {
    it('converts hex to rgb string', () => assert.equal(util.hexToRGB('ff0080'), 'rgb(255,0,128)'));
  });

  describe('hexToRGBA', () => {
    it('converts hex to rgba string', () => assert.equal(util.hexToRGBA('ff008080'), 'rgba(255,0,128,128)'));
  });

  describe('rgbaToHex', () => {
    it('converts rgb to hex string', () => assert.equal(util.rgbaToHex(255, 0, 128), 'ff0080ff'));
  });

  describe('hexColorDelta', () => {
    it('returns 0 for identical colors', () => assert.equal(util.hexColorDelta('ff0000', 'ff0000'), 0));
    it('returns non-zero for different colors', () => assert.ok(util.hexColorDelta('ff0000', '0000ff') > 0));
  });

  describe('objectLength', () => {
    it('returns number of keys', () => assert.equal(util.objectLength({ a: 1, b: 2 }), 2));
    it('returns 0 for empty object', () => assert.equal(util.objectLength({}), 0));
  });

  describe('giveWeekDay', () => {
    it('returns correct day name', () => assert.equal(util.giveWeekDay(new Date('2020-01-06T00:00:00Z')), 'Monday'));
  });

  describe('giveMonth', () => {
    it('returns correct month name', () => assert.equal(util.giveMonth(new Date('2020-06-01T00:00:00Z')), 'June'));
  });

  describe('daysInYear', () => {
    it('returns Julian day as 3-char string', () => assert.equal(util.daysInYear(new Date('2020-01-01T00:00:00Z')), '001'));
    it('returns correct day for non-first day', () => assert.equal(util.daysInYear(new Date('2020-02-01T00:00:00Z')), '032'));
  });

  describe('format', () => {
    it('replaces placeholders', () => assert.equal(util.format('Hello {1} and {2}', 'World', 'Moon'), 'Hello World and Moon'));
  });

  describe('toArray', () => {
    it('wraps non-array in array', () => assert.deepEqual(util.toArray('foo'), ['foo']));
    it('returns array as-is', () => assert.deepEqual(util.toArray([1, 2]), [1, 2]));
    it('returns empty array for falsy', () => assert.deepEqual(util.toArray(null), []));
  });

  describe('stringInArray', () => {
    it('returns index when found', () => assert.equal(util.stringInArray(['a', 'b', 'c'], 'b'), 1));
    it('returns false when not found', () => assert.equal(util.stringInArray(['a', 'b'], 'z'), false));
  });

  describe('closestToIndex', () => {
    it('returns index of closest date', () => {
      const dates = [new Date('2020-01-01'), new Date('2020-06-01'), new Date('2020-12-01')];
      assert.equal(util.closestToIndex(dates, new Date('2020-05-15').getTime()), 1);
    });
  });

  describe('yearDiff', () => {
    it('returns year difference', () => assert.equal(util.yearDiff(new Date('2015-01-01'), new Date('2020-01-01')), 5));
  });

  describe('monthDiff', () => {
    it('returns month difference', () => assert.equal(util.monthDiff(new Date('2020-02-01'), new Date('2020-08-01')), 6));
  });

  describe('dayDiff', () => {
    it('returns day difference', () => assert.equal(util.dayDiff(new Date('2020-01-01'), new Date('2020-01-11')), 10));
  });

  describe('minuteDiff', () => {
    it('returns minute difference', () => assert.equal(util.minuteDiff(new Date('2020-01-01T00:00:00Z'), new Date('2020-01-01T01:00:00Z')), 60));
  });

  describe('normalizeWrappedLongitude', () => {
    it('returns unchanged value within -180 to 180', () => assert.equal(util.normalizeWrappedLongitude(90), 90));
    it('normalizes value above 180', () => assert.equal(util.normalizeWrappedLongitude(270), -90));
    it('normalizes value below -180', () => assert.equal(util.normalizeWrappedLongitude(-270), 90));
  });

  describe('getUTCNumbers', () => {
    it('returns prefixed UTC date parts', () => {
      const result = util.getUTCNumbers(new Date('2020-06-15T10:30:00Z'), 'min');
      assert.partialDeepStrictEqual(result, {
        minYear: 2020,
        minMonth: 5,
        minDay: 15,
        minHour: 10,
        minMinute: 30,
      });
    });
  });

  describe('getTimezoneOffsetDate', () => {
    it('returns offset date', () => {
      const d = new Date('2020-01-01T00:00:00Z');
      const result = util.getTimezoneOffsetDate(d);
      assert.equal(result.getTime(), d.getTime() - d.getTimezoneOffset() * 60000);
    });
  });

  describe('roundTimeOneMinute', () => {
    it('rounds seconds up to next minute', () => {
      const d = new Date('2020-01-01T00:00:45.000Z');
      const result = util.roundTimeOneMinute(d);
      assert.equal(result.getUTCSeconds(), 0);
    });
  });

  describe('roundTimeQuarterHour', () => {
    it('rounds minutes to nearest quarter', () => {
      const d = new Date('2020-01-01T00:07:00.000Z');
      const result = util.roundTimeQuarterHour(d);
      assert.equal(result.getUTCMinutes() % 15, 0);
    });
  });

  describe('setCoordinateFormat / getCoordinateFormat', () => {
    it('sets valid format', () => {
      util.setCoordinateFormat('latlon-dms');
      assertCalledWith(safeLocalStorage.setItem, 'COORDINATE_FORMAT', 'latlon-dms');
    });
    it('throws on invalid format', () => {
      assert.throws(() => util.setCoordinateFormat('invalid'));
    });
    it('returns stored format', () => {
      safeLocalStorage.getItem.mock.mockImplementation(() => 'latlon-dms');
      assert.equal(util.getCoordinateFormat(), 'latlon-dms');
    });
    it('defaults to latlon-dd when no stored value', () => {
      safeLocalStorage.getItem.mock.mockImplementation(() => null);
      assert.equal(util.getCoordinateFormat(), 'latlon-dd');
    });
  });

  describe('formatCoordinate', () => {
    it('formats as decimal degrees by default', () => {
      safeLocalStorage.getItem.mock.mockImplementation(() => null);
      assert.equal(util.formatCoordinate([10.1234, 20.5678]), '20.5678°, 10.1234°');
    });
    it('formats as DMS', () => {
      const result = util.formatCoordinate([0, 0], 'latlon-dms');
      assert.ok(result.includes('°'));
    });
    it('formats as DM', () => {
      const result = util.formatCoordinate([0, 0], 'latlon-dm');
      assert.ok(result.includes('°'));
    });
  });

  describe('now', () => {
    it('returns date approximately 40 minutes behind current time', () => {
      const before = Date.now();
      const result = util.now().getTime();
      const after = Date.now();
      const offset = 40 * 60000;
      assert.ok(result >= before - offset - 100);
      assert.ok(result <= after - offset + 100);
    });
  });

  describe('yesterday', () => {
    it('returns date one day before now', () => {
      const result = util.yesterday();
      const now = util.now();
      assert.ok(now.getTime() - result.getTime() >= 86400000 - 1000);
    });
  });

  describe('wrap', () => {
    it('returns function result on success', () => {
      const wrapped = util.wrap((x) => x * 2);
      assert.equal(wrapped(5), 10);
    });
    it('catches and logs errors', () => {
      const spy = mock.method(console, 'error', () => {});
      const wrapped = util.wrap(() => { throw new Error('oops'); });
      wrapped();
      assert.ok(spy.mock.callCount() > 0);
      spy.mock.restore();
    });
  });

  describe('errorReport', () => {
    it('logs each error with cause', () => {
      const warnSpy = mock.method(util, 'warn', () => {});
      util.errorReport([{ message: 'Error1', cause: 'reason' }, { message: 'Error2' }]);
      assertCalledWith(warnSpy, 'Error1: reason');
      assertCalledWith(warnSpy, 'Error2');
      warnSpy.mock.restore();
    });
  });

  describe('getTextWidth', () => {
    it('returns measured text width', () => {
      const mockMeasure = mock.fn(returns({ width: 42 }));
      mock.method(document, 'createElement', returns({
        getContext: () => ({ measureText: mockMeasure, font: '' }),
      }));
      assert.equal(util.getTextWidth('hello', '14px Arial'), 42);
    });
  });

  describe('earliestValidDate', () => {
    it('returns the input date if after earliest valid', () => {
      const d = new Date('2020-01-01');
      assert.equal(util.earliestValidDate(d).getUTCFullYear(), 2020);
    });
    it('returns earliest valid date if before', () => {
      const d = new Date('1900-01-01');
      assert.equal(util.earliestValidDate(d).getUTCFullYear(), 1948);
    });
  });

  describe('fetch', () => {
    it('resolves with json on application/json mimeType', async () => {
      global.fetch = mock.fn(resolves({ json: () => Promise.resolve({ ok: true }) }));
      assert.deepEqual(await util.fetch('/url', 'application/json'), { ok: true });
    });
    it('resolves with text for other mimeTypes', async () => {
      global.fetch = mock.fn(resolves({ text: () => Promise.resolve('raw') }));
      assert.equal(await util.fetch('/url', 'text/plain'), 'raw');
    });
    it('rejects on fetch error', async () => {
      global.fetch = mock.fn(rejects(new Error('fail')));
      await assert.rejects(util.fetch('/url'), /fail/);
    });
  });

  describe('get', () => {
    it('resolves on 200 status', async () => {
      const mockXHR = {
        open: mock.fn(),
        send: mock.fn(),
        status: 200,
        response: 'data',
        onload: null,
        onerror: null,
      };
      mock.method(global, 'XMLHttpRequest', () => mockXHR);
      const promise = util.get('/url');
      mockXHR.onload();
      assert.equal(await promise, 'data');
    });
    it('rejects on non-200 status', async () => {
      const mockXHR = {
        open: mock.fn(),
        send: mock.fn(),
        status: 404,
        statusText: 'Not Found',
        onload: null,
        onerror: null,
      };
      mock.method(global, 'XMLHttpRequest', () => mockXHR);
      const promise = util.get('/url');
      mockXHR.onload();
      await assert.rejects(promise, /Not Found/);
    });
    it('rejects on network error', async () => {
      const mockXHR = {
        open: mock.fn(),
        send: mock.fn(),
        onload: null,
        onerror: null,
      };
      mock.method(global, 'XMLHttpRequest', () => mockXHR);
      const promise = util.get('/url');
      mockXHR.onerror();
      await assert.rejects(promise, /Network Error/);
    });
  });
});
