import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assign as lodashAssign } from 'lodash';
import { INIT_FEEDBACK } from './constants';
import feedbackReducer from './reducers';

describe('feedbackReducer', () => {
  it('should return the initial state', () => {
    const expected = feedbackReducer(undefined, {});
    assert.deepEqual(expected, {
      isInitiated: false,
    });
  });

  it('should handle INIT_FEEDBACK', () => {
    const expected = feedbackReducer(undefined, {
      type: INIT_FEEDBACK,
    });
    assert.deepEqual(expected, lodashAssign({}, {
      isInitiated: false,
    }, {
      isInitiated: true,
    }));
  });
});
