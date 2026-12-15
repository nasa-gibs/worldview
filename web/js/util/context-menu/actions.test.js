import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { restoreAllMocks } from '#test/mock';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

mock.module('./helpers', {
  cache: true,
  exports: {
    store: {},
  },
});

const { dispatchGlobalEvent, showMenu, hideMenu, MENU_SHOW, MENU_HIDE } = require('./actions');

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

describe('constants', () => {
  it('MENU_SHOW has the correct value', () => {
    assert.equal(MENU_SHOW, 'REACT_CONTEXTMENU_SHOW');
  });

  it('MENU_HIDE has the correct value', () => {
    assert.equal(MENU_HIDE, 'REACT_CONTEXTMENU_HIDE');
  });
});

// ---------------------------------------------------------------------------
// dispatchGlobalEvent
// ---------------------------------------------------------------------------

describe('dispatchGlobalEvent()', () => {
  let dispatchSpy;

  beforeEach(() => {
    dispatchSpy = mock.method(window, 'dispatchEvent');
  });

  afterEach(() => {
    restoreAllMocks();
  });

  it('dispatches an event on the default window target', () => {
    dispatchGlobalEvent('TEST_EVENT', { foo: 'bar' });
    assert.equal(dispatchSpy.mock.callCount(), 1);
  });

  it('dispatches an event with the correct event name', () => {
    dispatchGlobalEvent('MY_EVENT', {});
    const dispatched = dispatchSpy.mock.calls[0].arguments[0];
    assert.equal(dispatched.type, 'MY_EVENT');
  });

  it('passes opts as event detail', () => {
    const opts = { id: 'menu-1', x: 100, y: 200 };
    dispatchGlobalEvent('TEST_EVENT', opts);
    const dispatched = dispatchSpy.mock.calls[0].arguments[0];
    assert.deepEqual(dispatched.detail, opts);
  });

  it('dispatches on a custom target when provided', () => {
    const customTarget = document.createElement('div');
    const customDispatchSpy = mock.method(customTarget, 'dispatchEvent');

    dispatchGlobalEvent('TEST_EVENT', { foo: 'bar' }, customTarget);

    assert.equal(customDispatchSpy.mock.callCount(), 1);
    assert.equal(dispatchSpy.mock.callCount(), 0);
  });

  it('does not dispatch when target is null', () => {
    dispatchGlobalEvent('TEST_EVENT', { foo: 'bar' }, null);
    assert.equal(dispatchSpy.mock.callCount(), 0);
  });

  it('merges opts into the store after dispatch', async () => {
    const { store } = await import('./helpers');
    const opts = { position: { x: 50, y: 75 } };

    dispatchGlobalEvent('TEST_EVENT', opts);

    assert.partialDeepStrictEqual(store, opts);
  });

  it('does not update store when target is null', async () => {
    const { store } = await import('./helpers');
    // Reset store
    Object.keys(store).forEach((k) => delete store[k]);

    dispatchGlobalEvent('TEST_EVENT', { shouldNotAppear: true }, null);

    assert.equal(store.shouldNotAppear, undefined);
  });

  it('uses document.createEvent when CustomEvent is not a function', () => {
    const originalCustomEvent = window.CustomEvent;
    // Simulate IE where CustomEvent is not a constructor function
    window.CustomEvent = undefined;

    const createEventSpy = mock.method(document, 'createEvent');

    dispatchGlobalEvent('TEST_EVENT', { foo: 'bar' });

    assertCalledWith(createEventSpy, 'CustomEvent');

    window.CustomEvent = originalCustomEvent;
    createEventSpy.mock.restore();
  });
});

// ---------------------------------------------------------------------------
// showMenu
// ---------------------------------------------------------------------------

describe('showMenu()', () => {
  let dispatchSpy;

  beforeEach(() => {
    dispatchSpy = mock.method(window, 'dispatchEvent');
  });

  afterEach(() => {
    restoreAllMocks();
  });

  it('dispatches a MENU_SHOW event', () => {
    showMenu();
    const dispatched = dispatchSpy.mock.calls[0].arguments[0];
    assert.equal(dispatched.type, MENU_SHOW);
  });

  it('includes type MENU_SHOW in the event detail', () => {
    showMenu({ id: 'my-menu' });
    const dispatched = dispatchSpy.mock.calls[0].arguments[0];
    assert.equal(dispatched.detail.type, MENU_SHOW);
  });

  it('merges provided opts into the event detail', () => {
    showMenu({ id: 'my-menu', x: 10 });
    const dispatched = dispatchSpy.mock.calls[0].arguments[0];
    assert.equal(dispatched.detail.id, 'my-menu');
    assert.equal(dispatched.detail.x, 10);
  });

  it('works with no arguments', () => {
    assert.doesNotThrow(() => showMenu());
  });

  it('dispatches on a custom target when provided', () => {
    const customTarget = document.createElement('div');
    const customDispatchSpy = mock.method(customTarget, 'dispatchEvent');

    showMenu({}, customTarget);

    assert.equal(customDispatchSpy.mock.callCount(), 1);
    assert.equal(dispatchSpy.mock.callCount(), 0);
  });

  it('does not mutate the original opts object', () => {
    const opts = { id: 'menu-1' };
    const original = { ...opts };
    showMenu(opts);
    assert.deepEqual(opts, original);
  });
});

// ---------------------------------------------------------------------------
// hideMenu
// ---------------------------------------------------------------------------

describe('hideMenu()', () => {
  let dispatchSpy;

  beforeEach(() => {
    dispatchSpy = mock.method(window, 'dispatchEvent');
  });

  afterEach(() => {
    restoreAllMocks();
  });

  it('dispatches a MENU_HIDE event', () => {
    hideMenu();
    const dispatched = dispatchSpy.mock.calls[0].arguments[0];
    assert.equal(dispatched.type, MENU_HIDE);
  });

  it('includes type MENU_HIDE in the event detail', () => {
    hideMenu({ id: 'my-menu' });
    const dispatched = dispatchSpy.mock.calls[0].arguments[0];
    assert.equal(dispatched.detail.type, MENU_HIDE);
  });

  it('merges provided opts into the event detail', () => {
    hideMenu({ id: 'my-menu', reason: 'blur' });
    const dispatched = dispatchSpy.mock.calls[0].arguments[0];
    assert.equal(dispatched.detail.id, 'my-menu');
    assert.equal(dispatched.detail.reason, 'blur');
  });

  it('works with no arguments', () => {
    assert.doesNotThrow(() => hideMenu());
  });

  it('dispatches on a custom target when provided', () => {
    const customTarget = document.createElement('div');
    const customDispatchSpy = mock.method(customTarget, 'dispatchEvent');

    hideMenu({}, customTarget);

    assert.equal(customDispatchSpy.mock.callCount(), 1);
    assert.equal(dispatchSpy.mock.callCount(), 0);
  });

  it('does not mutate the original opts object', () => {
    const opts = { id: 'menu-1' };
    const original = { ...opts };
    hideMenu(opts);
    assert.deepEqual(opts, original);
  });
});
