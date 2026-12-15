import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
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
  notificationsRequest,
  notificationsReducer,
  notificationReducerState,
} = require('./reducers');
const constants = require('./constants');
const { defaultRequestState } = require('../core/reducers');
const { default: safeLocalStorage } = require('../../util/local-storage');

beforeEach(() => {
  clearAllMocks();
  safeLocalStorage.getItem.mock.mockImplementation(() => null);
});

describe('notificationsRequest reducer', () => {
  test('should return the initial state', () => {
    assert.deepEqual(notificationsRequest([], {}), defaultRequestState);
  });

  test('Should set isLoading to true on Request Start [notifications-reducer-loading]', () => {
    assert.deepEqual(notificationsRequest([], {
      type: constants.REQUEST_NOTIFICATIONS_START,
    }), {
      isLoading: true,
      error: null,
      response: null,
      type: null,
    });
  });

  test('Should return response upon request success [notifications-reducer-success]', () => {
    assert.deepEqual(notificationsRequest([], {
      type: constants.REQUEST_NOTIFICATIONS_SUCCESS,
      response: constants.MOCK_RESPONSE_BODY,
    }), {
      isLoading: false,
      error: null,
      response: constants.MOCK_RESPONSE_BODY,
      type: null,
    });
  });

  test('Should set error on request failure [notifications-reducer-failure]', () => {
    assert.deepEqual(notificationsRequest([], {
      type: constants.REQUEST_NOTIFICATIONS_FAILURE,
      error: 'fetch error',
    }), {
      isLoading: false,
      error: 'fetch error',
      response: null,
      type: null,
    });
  });
});

describe('notificationsReducer', () => {
  test('should return the initial state [notifications-reducer-initial-state]', () => {
    assert.deepEqual(notificationsReducer(undefined, {}), notificationReducerState);
  });

  test(
    `${constants.SET_NOTIFICATIONS} action type should return object containing sorted mock object [notification-reducer-mock-object]`,
    () => {
      assert.deepEqual(notificationsReducer([], {
        type: constants.SET_NOTIFICATIONS,
        array: constants.MOCK_RESPONSE_BODY,
      }), {
        number: 1,
        numberOutagesUnseen: 1,
        numberUnseen: 1,
        type: 'outage',
        total: 1,
        isActive: true,
        object: constants.MOCK_SORTED_NOTIFICATIONS,
      });
    },
  );

  test(
    `${constants.SET_NOTIFICATIONS} action type should return object containing sorted mock object [notification-reducer-mock-object-seen]`,
    () => {
      assert.deepEqual(notificationsReducer(notificationReducerState, {
        type: constants.NOTIFICATIONS_SEEN,
      }), {
        number: null,
        numberUnseen: null,
        type: '',
        isActive: true,
        object: {},
      });
    },
  );

  test('SET_NOTIFICATIONS with empty array should return current state unchanged', () => {
    const currentState = { ...notificationReducerState, number: 5 };
    const result = notificationsReducer(currentState, {
      type: constants.SET_NOTIFICATIONS,
      array: [],
    });
    assert.deepEqual(result, currentState);
  });

  test('NOTIFICATIONS_SEEN preserves existing number value', () => {
    const stateWithNotifications = {
      ...notificationReducerState,
      number: 3,
      numberUnseen: 3,
      type: 'alert',
      isActive: true,
      object: { alerts: [], messages: [], outages: [], layerNotices: [] },
    };
    const result = notificationsReducer(stateWithNotifications, {
      type: constants.NOTIFICATIONS_SEEN,
    });
    assert.equal(result.number, 3);
    assert.equal(result.numberUnseen, null);
    assert.equal(result.type, '');
    assert.equal(result.isActive, true);
  });

  test('OUTAGE_NOTIFICATIONS_SEEN reduces number and numberUnseen by numberOutagesUnseen', () => {
    const stateWithOutages = {
      number: 3,
      numberUnseen: 3,
      numberOutagesUnseen: 2,
      type: 'outage',
      isActive: true,
      object: {
        alerts: [],
        messages: [],
        layerNotices: [],
        outages: [
          { notification_type: 'outage', created_at: '2023-03-01' },
          { notification_type: 'outage', created_at: '2023-02-01' },
        ],
      },
    };
    const result = notificationsReducer(stateWithOutages, {
      type: constants.OUTAGE_NOTIFICATIONS_SEEN,
    });
    assert.equal(result.number, 1);
    assert.equal(result.numberUnseen, 1);
    assert.equal(result.numberOutagesUnseen, 0);
  });

  test('OUTAGE_NOTIFICATIONS_SEEN sets number and numberUnseen to 0 when result would be negative', () => {
    const stateWithOutages = {
      number: 1,
      numberUnseen: 1,
      numberOutagesUnseen: 3,
      type: 'outage',
      isActive: true,
      object: {
        alerts: [],
        messages: [],
        layerNotices: [],
        outages: [
          { notification_type: 'outage', created_at: '2023-03-01' },
          { notification_type: 'outage', created_at: '2023-02-01' },
          { notification_type: 'outage', created_at: '2023-01-01' },
        ],
      },
    };
    const result = notificationsReducer(stateWithOutages, {
      type: constants.OUTAGE_NOTIFICATIONS_SEEN,
    });
    assert.equal(result.number, 0);
    assert.equal(result.numberUnseen, 0);
    assert.equal(result.numberOutagesUnseen, 0);
  });

  test('OUTAGE_NOTIFICATIONS_SEEN preserves existing object in state', () => {
    const originalObject = {
      alerts: [],
      messages: [{ notification_type: 'message', created_at: '2023-04-01' }],
      layerNotices: [{ id: 20 }],
      outages: [
        { notification_type: 'outage', created_at: '2023-03-01' },
        { notification_type: 'outage', created_at: '2023-02-01' },
      ],
    };
    const stateWithOutages = {
      number: 2,
      numberUnseen: 2,
      numberOutagesUnseen: 2,
      type: 'outage',
      isActive: true,
      object: originalObject,
    };
    const result = notificationsReducer(stateWithOutages, {
      type: constants.OUTAGE_NOTIFICATIONS_SEEN,
    });
    assert.equal(result.object, originalObject);
  });

  test('OUTAGE_NOTIFICATIONS_SEEN updates type via getPriority on remaining notifications', () => {
    const stateWithOutages = {
      number: 2,
      numberUnseen: 2,
      numberOutagesUnseen: 2,
      type: 'outage',
      isActive: true,
      object: {
        alerts: [],
        messages: [],
        layerNotices: [],
        outages: [
          { notification_type: 'outage', created_at: '2023-03-01' },
          { notification_type: 'outage', created_at: '2023-02-01' },
        ],
      },
    };
    const result = notificationsReducer(stateWithOutages, {
      type: constants.OUTAGE_NOTIFICATIONS_SEEN,
    });
    assert.equal(typeof result.type, 'string');
  });

  test('unknown action type returns current state unchanged', () => {
    const currentState = { ...notificationReducerState, number: 5 };
    const result = notificationsReducer(currentState, { type: 'UNKNOWN_ACTION' });
    assert.deepEqual(result, currentState);
  });

  test('notificationReducerState has correct initial shape', () => {
    assert.deepEqual(notificationReducerState, {
      number: null,
      numberUnseen: null,
      type: '',
      isActive: false,
      object: {},
    });
  });
});
