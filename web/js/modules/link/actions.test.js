import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { TextEncoder, TextDecoder } from 'util';
import configureMockStore from 'redux-mock-store';
import { thunk } from 'redux-thunk';
import * as actions from './actions';
import * as constants from './constants';
import { mockFetch } from '#test/fetch';

// jsdom polyfills
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const middlewares = [thunk];
const mockStore = configureMockStore(middlewares);
const ERROR_MESSAGE = 'There was an error';
// throw new Error(ERROR_MESSAGE);
let fetchMock;

describe('Short Link request action', () => {
  beforeEach(() => {
    fetchMock = mockFetch();
  });

  test(
    `creates ${
      constants.REQUEST_SHORT_LINK_SUCCESS
    } when short link is complete [link-actions-request-short-link]`,
    () => {
      const loc = 'mock/';
      fetchMock.mockResponseOnce(JSON.stringify(constants.MOCK_SHORT_LINK_RESPONSE));
      const expectedActions = [
        { type: constants.REQUEST_SHORT_LINK_START },
        {
          type: constants.REQUEST_SHORT_LINK_SUCCESS,
          response: constants.MOCK_SHORT_LINK_RESPONSE,
        },
      ];
      const store = mockStore({ shortLink: {} });
      return store
        .dispatch(actions.requestShortLink(loc, 'application/json'))
        .then(() => {
          assert.deepEqual(store.getActions(), expectedActions);
        });
    },
  );
  test(`creates ${constants.REQUEST_SHORT_LINK_FAILURE} Action [link-actions-failure]`, () => {
    const loc = 'mock/';
    fetchMock.mockRejectOnce(ERROR_MESSAGE);
    const expectedActions = [
      { type: constants.REQUEST_SHORT_LINK_START },
      {
        type: constants.REQUEST_SHORT_LINK_FAILURE,
        error: ERROR_MESSAGE,
      },
    ];
    const store = mockStore({ shortLink: {} });
    return store
      .dispatch(actions.requestShortLink(loc, 'application/json'))
      .catch(() => {
        assert.deepEqual(store.getActions(), expectedActions);
      });
  });
});
describe('updatePermalink action', () => {
  test(
    `${constants.UPDATE_PERMALINK} action type returns new permalink [link-actions-update-permalink]`,
    () => {
      const testString = 'thisIsATestString';
      const expectedAction = {
        type: constants.UPDATE_PERMALINK,
        queryString: testString,
      };
      assert.deepEqual(actions.updatePermalink(testString), expectedAction);
    },
  );
});
