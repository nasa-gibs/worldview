import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { linkReducer, defaultLinkState, shortLink } from './reducers';
import * as constants from './constants';
import { defaultRequestState } from '../core/reducers';

describe('shortLink reducer', () => {
  test('should return the initial state [link-reducer-initial-state]', () => {
    assert.deepEqual(shortLink([], {}), defaultRequestState);
  });
  test('Should set isLoading to true on Request Start', () => {
    assert.deepEqual(shortLink([], {
      type: constants.REQUEST_SHORT_LINK_START,
    }), {
      isLoading: true,
      error: null,
      response: null,
      type: null,
    });
  });
  test('Should return response upon request success [link-reducer-success-response]', () => {
    assert.deepEqual(shortLink([], {
      type: constants.REQUEST_SHORT_LINK_SUCCESS,
      response: constants.MOCK_SHORT_LINK_RESPONSE_BODY,
    }), {
      isLoading: false,
      error: null,
      response: constants.MOCK_SHORT_LINK_RESPONSE_BODY,
      type: null,
    });
  });
});
describe('linkReducer', () => {
  test('should return the initial state [link-reducer-return-initial-state]', () => {
    assert.deepEqual(linkReducer(undefined, {}), defaultLinkState);
  });
  test(
    `${constants.UPDATE_PERMALINK
    }action type should return object containing sorted mock object [link-reducer-mock-object]`,
    () => {
      const testString = 'thisIsATestString';
      assert.deepEqual(linkReducer([], {
        type: constants.UPDATE_PERMALINK,
        queryString: testString,
      }), {
        queryString: testString,
      });
    },
  );
});
