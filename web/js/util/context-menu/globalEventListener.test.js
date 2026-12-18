import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, mockImplementationOnce } from '#test/mock';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

mock.module('./actions', {
  cache: true,
  exports: {
    MENU_SHOW: 'REACT_CONTEXTMENU_SHOW',
    MENU_HIDE: 'REACT_CONTEXTMENU_HIDE',
  },
});
mock.module('./helpers', {
  cache: true,
  exports: {
    uniqueId: mock.fn(),
    hasOwnProp: mock.fn((obj, key) =>
      Object.prototype.hasOwnProperty.call(obj, key),
    ),
    canUseDOM: true,
  },
});

const { MENU_SHOW, MENU_HIDE } = require('./actions');
const helpers = require('./helpers');

// ---------------------------------------------------------------------------
// Helper — fresh singleton + fresh uniqueId mock per test
// ---------------------------------------------------------------------------

// Stands in for jest.isolateModules(): load a new copy of the listener
// singleton, which reads the (mocked) helpers when it loads.
function loadListener() {
  delete require.cache[require.resolve('./globalEventListener')];
  return require('./globalEventListener').default;
}

function getFreshListener() {
  helpers.uniqueId = mock.fn();
  const listener = loadListener();
  return { listener, helpers };
}

// ---------------------------------------------------------------------------
// Construction / DOM listener registration
// ---------------------------------------------------------------------------

describe('GlobalEventListener construction', () => {
  beforeEach(() => clearAllMocks());

  it('registers MENU_SHOW and MENU_HIDE on window when canUseDOM is true', () => {
    const addSpy = mock.method(window, 'addEventListener');
    getFreshListener();
    const eventNames = addSpy.mock.calls.map((call) => call.arguments).map(([name]) => name);
    assert.ok(eventNames.includes(MENU_SHOW));
    assert.ok(eventNames.includes(MENU_HIDE));
    addSpy.mock.restore();
  });

  it('does NOT register window listeners when canUseDOM is false', () => {
    helpers.canUseDOM = false;

    const addSpy = mock.method(window, 'addEventListener');
    try {
      loadListener();
    } finally {
      helpers.canUseDOM = true;
    }

    const eventNames = addSpy.mock.calls.map((call) => call.arguments).map(([name]) => name);
    assert.ok(!eventNames.includes(MENU_SHOW));
    assert.ok(!eventNames.includes(MENU_HIDE));
    addSpy.mock.restore();
  });

  it('initialises with an empty callbacks object', () => {
    const { listener } = getFreshListener();
    assert.deepEqual(listener.callbacks, {});
  });
});

// ---------------------------------------------------------------------------
// register()
// ---------------------------------------------------------------------------

describe('register()', () => {
  beforeEach(() => clearAllMocks());

  it('returns the generated unique id', () => {
    const { listener, helpers } = getFreshListener();
    helpers.uniqueId.mock.mockImplementation(() => 'id-1');
    const id = listener.register(mock.fn(), mock.fn());
    assert.equal(id, 'id-1');
  });

  it('stores show and hide callbacks under the returned id', () => {
    const { listener, helpers } = getFreshListener();
    helpers.uniqueId.mock.mockImplementation(() => 'id-1');
    const show = mock.fn();
    const hide = mock.fn();
    const id = listener.register(show, hide);
    assert.equal(listener.callbacks[id].show, show);
    assert.equal(listener.callbacks[id].hide, hide);
  });

  it('stores multiple registrations independently', () => {
    const { listener, helpers } = getFreshListener();
    mockImplementationOnce(helpers.uniqueId, () => 'id-1');
    mockImplementationOnce(helpers.uniqueId, () => 'id-2');

    const show1 = mock.fn();
    const show2 = mock.fn();
    listener.register(show1, mock.fn());
    listener.register(show2, mock.fn());

    assert.equal(Object.keys(listener.callbacks).length, 2);
    assert.equal(listener.callbacks['id-1'].show, show1);
    assert.equal(listener.callbacks['id-2'].show, show2);
  });
});

// ---------------------------------------------------------------------------
// unregister()
// ---------------------------------------------------------------------------

describe('unregister()', () => {
  beforeEach(() => clearAllMocks());

  it('removes the callback entry for the given id', () => {
    const { listener, helpers } = getFreshListener();
    helpers.uniqueId.mock.mockImplementation(() => 'id-1');
    const id = listener.register(mock.fn(), mock.fn());
    listener.unregister(id);
    assert.equal(listener.callbacks[id], undefined);
  });

  it('does nothing when id is null', () => {
    const { listener, helpers } = getFreshListener();
    helpers.uniqueId.mock.mockImplementation(() => 'id-1');
    listener.register(mock.fn(), mock.fn());
    assert.doesNotThrow(() => listener.unregister(null));
    assert.equal(Object.keys(listener.callbacks).length, 1);
  });

  it('does nothing when id is undefined', () => {
    const { listener, helpers } = getFreshListener();
    helpers.uniqueId.mock.mockImplementation(() => 'id-1');
    listener.register(mock.fn(), mock.fn());
    assert.doesNotThrow(() => listener.unregister(undefined));
    assert.equal(Object.keys(listener.callbacks).length, 1);
  });

  it('does nothing when id does not exist in callbacks', () => {
    const { listener } = getFreshListener();
    assert.doesNotThrow(() => listener.unregister('non-existent-id'));
  });

  it('only removes the specified registration', () => {
    const { listener, helpers } = getFreshListener();
    mockImplementationOnce(helpers.uniqueId, () => 'id-1');
    mockImplementationOnce(helpers.uniqueId, () => 'id-2');

    listener.register(mock.fn(), mock.fn());
    listener.register(mock.fn(), mock.fn());
    listener.unregister('id-1');

    assert.equal(listener.callbacks['id-1'], undefined);
    assert.notEqual(listener.callbacks['id-2'], undefined);
  });
});

// ---------------------------------------------------------------------------
// handleShowEvent()
// ---------------------------------------------------------------------------

describe('handleShowEvent()', () => {
  beforeEach(() => clearAllMocks());

  it('calls the show callback of every registered listener', () => {
    const { listener, helpers } = getFreshListener();
    mockImplementationOnce(helpers.uniqueId, () => 'id-1');
    mockImplementationOnce(helpers.uniqueId, () => 'id-2');

    const show1 = mock.fn();
    const show2 = mock.fn();
    listener.register(show1, mock.fn());
    listener.register(show2, mock.fn());

    const event = { detail: {} };
    listener.handleShowEvent(event);

    assertCalledWith(show1, event);
    assertCalledWith(show2, event);
  });

  it('does not call hide callbacks on a show event', () => {
    const { listener, helpers } = getFreshListener();
    helpers.uniqueId.mock.mockImplementation(() => 'id-1');
    const hide = mock.fn();
    listener.register(mock.fn(), hide);

    listener.handleShowEvent({ detail: {} });

    assert.equal(hide.mock.callCount(), 0);
  });

  it('does not throw when there are no registered callbacks', () => {
    const { listener } = getFreshListener();
    assert.doesNotThrow(() => listener.handleShowEvent({ detail: {} }));
  });
});

// ---------------------------------------------------------------------------
// handleHideEvent()
// ---------------------------------------------------------------------------

describe('handleHideEvent()', () => {
  beforeEach(() => clearAllMocks());

  it('calls the hide callback of every registered listener', () => {
    const { listener, helpers } = getFreshListener();
    mockImplementationOnce(helpers.uniqueId, () => 'id-1');
    mockImplementationOnce(helpers.uniqueId, () => 'id-2');

    const hide1 = mock.fn();
    const hide2 = mock.fn();
    listener.register(mock.fn(), hide1);
    listener.register(mock.fn(), hide2);

    const event = { detail: {} };
    listener.handleHideEvent(event);

    assertCalledWith(hide1, event);
    assertCalledWith(hide2, event);
  });

  it('does not call show callbacks on a hide event', () => {
    const { listener, helpers } = getFreshListener();
    helpers.uniqueId.mock.mockImplementation(() => 'id-1');
    const show = mock.fn();
    listener.register(show, mock.fn());

    listener.handleHideEvent({ detail: {} });

    assert.equal(show.mock.callCount(), 0);
  });

  it('does not call callbacks that have been unregistered', () => {
    const { listener, helpers } = getFreshListener();
    helpers.uniqueId.mock.mockImplementation(() => 'id-1');
    const hide = mock.fn();
    const id = listener.register(mock.fn(), hide);
    listener.unregister(id);

    listener.handleHideEvent({ detail: {} });

    assert.equal(hide.mock.callCount(), 0);
  });

  it('does not throw when there are no registered callbacks', () => {
    const { listener } = getFreshListener();
    assert.doesNotThrow(() => listener.handleHideEvent({ detail: {} }));
  });
});
