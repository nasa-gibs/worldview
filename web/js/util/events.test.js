import { describe, it, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import events from './events';

test('triggers an event', () => {
  const listener1 = mock.fn();
  const listener2 = mock.fn();
  events.on('test', listener1);
  events.on('test', listener2);
  events.trigger('test', 'a', 2);
  assertCalledWith(listener1, 'a', 2);
  assertCalledWith(listener2, 'a', 2);
});

test('null listener', () => {
  assert.throws(() => events.on('foo'));
});

test('removes listener', () => {
  const listener = mock.fn();
  events.on('test', listener);
  events.trigger('test');
  events.off('test', listener);
  events.trigger('test');
  assert.equal(listener.mock.callCount(), 1);
});

test('any listener called on any event', () => {
  const listener = mock.fn();
  events.on('event1', listener);
  events.on('event2', listener);
  events.trigger('event1');
  events.trigger('event2');
  assert.equal(listener.mock.callCount(), 2);
});

describe('self.any()', () => {
  it('throws when no callback is provided', () => {
    assert.throws(() => events.any(), /No listener specified/);
  });

  it('throws when callback is null', () => {
    assert.throws(() => events.any(null), /No listener specified/);
  });

  it('registers a listener that is called on any trigger', () => {
    const listener = mock.fn();
    events.any(listener);
    events.trigger('someEvent', 'arg1');
    assertCalledWith(listener, 'arg1');
  });
});

describe('self.trigger() — allListeners', () => {
  it('calls all-listeners registered via any() with trigger arguments', () => {
    const listener = mock.fn();
    events.any(listener);
    events.trigger('anotherEvent', 'x', 'y');
    assertCalledWith(listener, 'x', 'y');
  });

  it('calls multiple any-listeners on trigger', () => {
    const listener1 = mock.fn();
    const listener2 = mock.fn();
    events.any(listener1);
    events.any(listener2);
    events.trigger('multiEvent');
    assert.ok(listener1.mock.callCount() > 0);
    assert.ok(listener2.mock.callCount() > 0);
  });
});
