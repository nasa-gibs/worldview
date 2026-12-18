/* eslint-disable camelcase */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertNotCalledWith, match } from '#test/assert';
import { clearAllMocks, esModule } from '#test/mock';

mock.module('../../util/local-storage', {
  cache: true,
  exports: esModule({
    default: {
      keys: {
        NOTIFICATION_OUTAGE: 'outage',
        NOTIFICATION_ALERT: 'alert',
        NOTIFICATION_MSG: 'message',
      },
      getItem: mock.fn(),
      setItem: mock.fn(),
    },
  }),
});

const {
  transformLayerNotices,
  separateByType,
  getPriority,
  getNumberOfTypeNotSeen,
  getCount,
  addToLocalStorage,
  getLayerNoticesForLayer,
} = require('./util');
const { default: safeLocalStorage } = require('../../util/local-storage');

const OUTAGE = 'outage';

const ALERT = 'alert';

const MSG = 'message';

const makeNotification = (type, created_at, path = '/notifications/status') => ({
  notification_type: type,
  created_at,
  path,
});

beforeEach(() => {
  clearAllMocks();
  safeLocalStorage.getItem.mock.mockImplementation(() => null);
});

describe('transformLayerNotices', () => {
  it('extracts layers from path segments after index 2', () => {
    const notices = [{ path: '/layer-notice/MODIS/layer1/layer2', message: 'hello' }];
    const result = transformLayerNotices(notices);
    assert.deepEqual(result[0].layers, ['MODIS', 'layer1', 'layer2']);
  });

  it('returns an empty layers array when path has no segments after index 2', () => {
    const notices = [{ path: '/layer-notice', message: 'hi' }];
    const result = transformLayerNotices(notices);
    assert.deepEqual(result[0].layers, []);
  });

  it('preserves all other properties on the notice', () => {
    const notices = [{ path: '/layer-notice/MODIS/layer1', message: 'test', id: 42 }];
    const result = transformLayerNotices(notices);
    assert.equal(result[0].message, 'test');
    assert.equal(result[0].id, 42);
  });

  it('returns an empty array when given an empty array', () => {
    assert.deepEqual(transformLayerNotices([]), []);
  });

  it('handles multiple notices', () => {
    const notices = [
      { path: '/layer-notice/MODIS/layerA', message: 'a' },
      { path: '/layer-notice/VIIRS/layerB/layerC', message: 'b' },
    ];
    const result = transformLayerNotices(notices);
    assert.deepEqual(result[0].layers, ['MODIS', 'layerA']);
    assert.deepEqual(result[1].layers, ['VIIRS', 'layerB', 'layerC']);
  });
});

describe('separateByType', () => {
  it('separates messages into the messages array', () => {
    const notifications = [makeNotification(MSG, '2023-01-01')];
    const result = separateByType(notifications);
    assert.equal(result.messages.length, 1);
    assert.equal(result.alerts.length, 0);
    assert.equal(result.outages.length, 0);
  });

  it('separates alerts into the alerts array', () => {
    const notifications = [makeNotification(ALERT, '2023-01-01')];
    const result = separateByType(notifications);
    assert.equal(result.alerts.length, 1);
    assert.equal(result.messages.length, 0);
    assert.equal(result.outages.length, 0);
  });

  it('separates outages into the outages array', () => {
    const notifications = [makeNotification(OUTAGE, '2023-01-01')];
    const result = separateByType(notifications);
    assert.equal(result.outages.length, 1);
    assert.equal(result.messages.length, 0);
    assert.equal(result.alerts.length, 0);
  });

  it('separates layer notices from regular notifications', () => {
    const notifications = [
      makeNotification(MSG, '2023-01-01', '/layer-notice/MODIS/layer1'),
    ];
    const result = separateByType(notifications);
    assert.equal(result.layerNotices.length, 1);
    assert.equal(result.messages.length, 0);
  });

  it('adds layers property to layer notices', () => {
    const notifications = [
      makeNotification(MSG, '2023-01-01', '/layer-notice/MODIS/layer1'),
    ];
    const result = separateByType(notifications);
    assert.deepEqual(result.layerNotices[0].layers, ['MODIS', 'layer1']);
  });

  it('sorts each category by date descending', () => {
    const notifications = [
      makeNotification(MSG, '2023-01-01'),
      makeNotification(MSG, '2023-06-01'),
    ];
    const result = separateByType(notifications);
    assert.equal(result.messages[0].created_at, '2023-06-01');
    assert.equal(result.messages[1].created_at, '2023-01-01');
  });

  it('handles mixed types in one array', () => {
    const notifications = [
      makeNotification(MSG, '2023-01-01'),
      makeNotification(ALERT, '2023-02-01'),
      makeNotification(OUTAGE, '2023-03-01'),
      makeNotification(MSG, '2023-01-01', '/layer-notice/MODIS/layer1'),
    ];
    const result = separateByType(notifications);
    assert.equal(result.messages.length, 1);
    assert.equal(result.alerts.length, 1);
    assert.equal(result.outages.length, 1);
    assert.equal(result.layerNotices.length, 1);
  });

  it('returns empty arrays when given an empty array', () => {
    const result = separateByType([]);
    assert.deepEqual(result.messages, []);
    assert.deepEqual(result.alerts, []);
    assert.deepEqual(result.outages, []);
    assert.deepEqual(result.layerNotices, []);
  });

  it('ignores notifications with unrecognized types', () => {
    const notifications = [makeNotification('unknown_type', '2023-01-01')];
    const result = separateByType(notifications);
    assert.equal(result.messages.length, 0);
    assert.equal(result.alerts.length, 0);
    assert.equal(result.outages.length, 0);
  });
});

describe('getPriority', () => {
  it('returns empty string when no notifications are present', () => {
    const result = getPriority({ messages: [], alerts: [], outages: [] });
    assert.equal(result, '');
  });

  it('returns message type when only an unseen message is present', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const sorted = {
      messages: [makeNotification(MSG, '2023-01-01')],
      alerts: [],
      outages: [],
    };
    assert.equal(getPriority(sorted), MSG);
  });

  it('returns alert type when an unseen alert is present (overrides message)', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const sorted = {
      messages: [makeNotification(MSG, '2023-01-01')],
      alerts: [makeNotification(ALERT, '2023-01-01')],
      outages: [],
    };
    assert.equal(getPriority(sorted), ALERT);
  });

  it('returns outage type when an unseen outage is present (highest priority)', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const sorted = {
      messages: [makeNotification(MSG, '2023-01-01')],
      alerts: [makeNotification(ALERT, '2023-01-01')],
      outages: [makeNotification(OUTAGE, '2023-01-01')],
    };
    assert.equal(getPriority(sorted), OUTAGE);
  });

  it('returns empty string when the most recent notification has already been seen', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2023-12-31');
    const sorted = {
      messages: [],
      alerts: [],
      outages: [makeNotification(OUTAGE, '2023-01-01')],
    };
    assert.equal(getPriority(sorted), '');
  });

  it('returns outage when outage is newer than what is stored', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2022-01-01');
    const sorted = {
      messages: [],
      alerts: [],
      outages: [makeNotification(OUTAGE, '2023-06-01')],
    };
    assert.equal(getPriority(sorted), OUTAGE);
  });

  it('returns alert when alert is unseen and outage is already seen', () => {
    safeLocalStorage.getItem.mock.mockImplementation((key) => {
      if (key === OUTAGE) return '2023-12-31';
      return null;
    });
    const sorted = {
      messages: [],
      alerts: [makeNotification(ALERT, '2023-01-01')],
      outages: [makeNotification(OUTAGE, '2023-01-01')],
    };
    assert.equal(getPriority(sorted), ALERT);
  });
});

describe('getNumberOfTypeNotSeen', () => {
  it('returns the full array length when no storage item exists', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const items = [
      { created_at: '2023-06-01' },
      { created_at: '2023-05-01' },
      { created_at: '2023-04-01' },
    ];
    assert.equal(getNumberOfTypeNotSeen(OUTAGE, items), 3);
  });

  it('returns 0 when all notifications have been seen', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2023-12-31');
    const items = [
      { created_at: '2023-06-01' },
      { created_at: '2023-05-01' },
    ];
    assert.equal(getNumberOfTypeNotSeen(OUTAGE, items), 0);
  });

  it('returns correct count when some are newer than the stored date', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2023-04-15');
    const items = [
      { created_at: '2023-06-01' },
      { created_at: '2023-05-01' },
      { created_at: '2023-03-01' },
    ];
    assert.equal(getNumberOfTypeNotSeen(OUTAGE, items), 2);
  });

  it('returns 0 when array is empty and no storage item', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    assert.equal(getNumberOfTypeNotSeen(OUTAGE, []), 0);
  });

  it('returns 0 when array is empty and storage item exists', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2023-01-01');
    assert.equal(getNumberOfTypeNotSeen(OUTAGE, []), 0);
  });

  it('stops counting at the first seen item', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2023-04-15');
    const items = [
      { created_at: '2023-06-01' },
      { created_at: '2023-03-01' },
      { created_at: '2023-02-01' },
    ];
    assert.equal(getNumberOfTypeNotSeen(OUTAGE, items), 1);
  });
});

describe('getCount', () => {
  it('returns the sum of messages, alerts, and outages', () => {
    const notifications = {
      messages: [{ id: 1 }, { id: 2 }],
      alerts: [{ id: 3 }],
      outages: [{ id: 4 }, { id: 5 }, { id: 6 }],
    };
    assert.equal(getCount(notifications), 6);
  });

  it('returns 0 when all arrays are empty', () => {
    assert.equal(getCount({ messages: [], alerts: [], outages: [] }), 0);
  });

  it('does not count layerNotices', () => {
    const notifications = {
      messages: [{ id: 1 }],
      alerts: [],
      outages: [],
      layerNotices: [{ id: 2 }, { id: 3 }],
    };
    assert.equal(getCount(notifications), 1);
  });

  it('returns correct count with only messages', () => {
    assert.equal(getCount({ messages: [{ id: 1 }, { id: 2 }], alerts: [], outages: [] }), 2);
  });

  it('returns correct count with only alerts', () => {
    assert.equal(getCount({ messages: [], alerts: [{ id: 1 }], outages: [] }), 1);
  });

  it('returns correct count with only outages', () => {
    assert.equal(getCount({ messages: [], alerts: [], outages: [{ id: 1 }, { id: 2 }] }), 2);
  });
});

describe('addToLocalStorage', () => {
  it('stores message, outage, and alert created_at values', () => {
    addToLocalStorage({
      messages: [{ created_at: '2023-01-01' }],
      outages: [{ created_at: '2023-02-01' }],
      alerts: [{ created_at: '2023-03-01' }],
    });
    assertCalledWith(safeLocalStorage.setItem, OUTAGE, '2023-02-01');
    assertCalledWith(safeLocalStorage.setItem, ALERT, '2023-03-01');
    assertCalledWith(safeLocalStorage.setItem, MSG, '2023-01-01');
  });

  it('does not call setItem for outage when outages array is empty', () => {
    addToLocalStorage({
      messages: [{ created_at: '2023-01-01' }],
      outages: [],
      alerts: [],
    });
    assertNotCalledWith(safeLocalStorage.setItem, OUTAGE, match.anything());
  });

  it('does not call setItem when all arrays are empty', () => {
    addToLocalStorage({
      messages: [],
      outages: [],
      alerts: [],
    });
    assert.equal(safeLocalStorage.setItem.mock.callCount(), 0);
  });

  it('does not call setItem for message when messages array is empty', () => {
    addToLocalStorage({
      messages: [],
      outages: [{ created_at: '2023-01-01' }],
      alerts: [],
    });
    assertNotCalledWith(safeLocalStorage.setItem, MSG, match.anything());
  });

  it('only stores the first item from each array', () => {
    addToLocalStorage({
      messages: [{ created_at: '2023-06-01' }, { created_at: '2023-01-01' }],
      outages: [{ created_at: '2023-05-01' }, { created_at: '2023-02-01' }],
      alerts: [{ created_at: '2023-04-01' }, { created_at: '2023-03-01' }],
    });
    assertCalledWith(safeLocalStorage.setItem, MSG, '2023-06-01');
    assertCalledWith(safeLocalStorage.setItem, OUTAGE, '2023-05-01');
    assertCalledWith(safeLocalStorage.setItem, ALERT, '2023-04-01');
    assertNotCalledWith(safeLocalStorage.setItem, MSG, '2023-01-01');
  });
});

describe('getLayerNoticesForLayer', () => {
  const buildNotifications = (layerNotices) => ({ object: { layerNotices } });

  it('returns an empty string when no layer notices match the layer', () => {
    const notifications = buildNotifications([
      { layers: ['layer2'], message: 'Notice for layer2' },
    ]);
    assert.equal(getLayerNoticesForLayer('layer1', notifications), '');
  });

  it('returns formatted HTML for a matching layer notice', () => {
    const notifications = buildNotifications([
      { layers: ['layer1'], message: 'Notice A' },
    ]);
    assert.equal(getLayerNoticesForLayer('layer1', notifications), '  <div>Notice A</div>');
  });

  it('concatenates multiple matching notices', () => {
    const notifications = buildNotifications([
      { layers: ['layer1'], message: 'Notice A' },
      { layers: ['layer1'], message: 'Notice B' },
    ]);
    const result = getLayerNoticesForLayer('layer1', notifications);
    assert.equal(result, '  <div>Notice A</div>  <div>Notice B</div>');
  });

  it('filters out non-matching layer notices', () => {
    const notifications = buildNotifications([
      { layers: ['layer1'], message: 'Notice A' },
      { layers: ['layer2'], message: 'Notice B' },
    ]);
    const result = getLayerNoticesForLayer('layer1', notifications);
    assert.equal(result, '  <div>Notice A</div>');
  });

  it('returns empty string when layerNotices is an empty array', () => {
    const notifications = buildNotifications([]);
    assert.equal(getLayerNoticesForLayer('layer1', notifications), '');
  });

  it('returns empty string when layerNotices is null or undefined', () => {
    const notifications = buildNotifications(null);
    assert.equal(getLayerNoticesForLayer('layer1', notifications), '');
  });
});
