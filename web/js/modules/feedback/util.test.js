import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import onClickFeedback from './util';

describe('onClickFeedback', () => {
  it('should call feedback.init and feedback.showForm if not initiated and feedback is defined', () => {
    window.feedback = {
      init: mock.fn(),
      showForm: mock.fn(),
    };
    onClickFeedback(false, false);
    assertCalledWith(window.feedback.init, {
      showIcon: false,
    });
    assert.ok(window.feedback.showForm.mock.callCount() > 0);
  });

  it('should call feedback.showForm if already initiated and feedback is defined', () => {
    window.feedback = {
      init: mock.fn(),
      showForm: mock.fn(),
    };
    onClickFeedback(true, false);
    assert.equal(window.feedback.init.mock.callCount(), 0);
    assert.ok(window.feedback.showForm.mock.callCount() > 0);
  });

  it('should not call feedback methods if feedback is not defined', () => {
    delete window.feedback;
    onClickFeedback(false, false);
  });
});
