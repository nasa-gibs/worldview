import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import actions from './actions';

describe('InitFeedback actions', () => {
  it('Call initFeedback and return INITIATE _FEEDBACK_MODULE', () => {
    assert.deepEqual(actions(), {
      type: 'INITIATE_FEEDBACK_MODULE',
    });
  });
});
