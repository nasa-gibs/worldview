/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, mockImplementationOnce } from '#test/mock';
import { render, act } from '@testing-library/react';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

mock.module('./globalEventListener', {
  cache: true,
  exports: {
    register: mock.fn(() => 'mock-listen-id'),
    unregister: mock.fn(),
  },
});
mock.module('./ContextMenuTrigger', {
  cache: true,
  exports: {
    propTypes: {
      id: () => {},
      children: () => {},
      collect: () => {},
    },
  },
});

const { default: connectMenu } = require('./connectMenu');
const listener = require('./globalEventListener');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const MENU_ID = 'test-menu';

// Simple child component that exposes its props via data-testid attributes
function ChildMenu({ id, trigger }) {
  return (
    <div data-testid="child">
      <span data-testid="id">{id}</span>
      <span data-testid="trigger">{trigger ? JSON.stringify(trigger) : 'null'}</span>
    </div>
  );
}

function createConnectedMenu(menuId = MENU_ID) {
  const Connected = connectMenu(menuId)(ChildMenu);
  return Connected;
}

// ---------------------------------------------------------------------------
// Factory / HOC structure
// ---------------------------------------------------------------------------

describe('connectMenu factory', () => {
  it('returns a function (connect) when called with a menuId', () => {
    const connect = connectMenu(MENU_ID);
    assert.equal(typeof connect, 'function');
  });

  it('renders the Child component', () => {
    const Connected = createConnectedMenu();
    const { getByTestId } = render(<Connected />);
    assert.ok(getByTestId('child'));
  });

  it('forwards menuId as the id prop to Child', () => {
    const Connected = createConnectedMenu();
    const { getByTestId } = render(<Connected />);
    assert.equal(getByTestId('id').textContent, MENU_ID);
  });

  it('forwards additional props to Child', () => {
    function ChildWithExtra({ extra }) {
      return <div data-testid="extra">{extra}</div>;
    }
    const ConnectedExtra = connectMenu(MENU_ID)(ChildWithExtra);
    const { getByTestId } = render(<ConnectedExtra extra="hello" />);
    assert.equal(getByTestId('extra').textContent, 'hello');
  });

  it('initialises trigger state as null', () => {
    const Connected = createConnectedMenu();
    const { getByTestId } = render(<Connected />);
    assert.equal(getByTestId('trigger').textContent, 'null');
  });
});

// ---------------------------------------------------------------------------
// Lifecycle — listener registration
// ---------------------------------------------------------------------------

describe('ConnectMenu lifecycle', () => {
  beforeEach(() => clearAllMocks());

  it('registers with the global listener on mount', () => {
    const Connected = createConnectedMenu();
    render(<Connected />);
    assert.equal(listener.register.mock.callCount(), 1);
  });

  it('passes handleShow and handleHide to listener.register', () => {
    const Connected = createConnectedMenu();
    render(<Connected />);
    const [showArg, hideArg] = listener.register.mock.calls[0].arguments;
    assert.equal(typeof showArg, 'function');
    assert.equal(typeof hideArg, 'function');
  });

  it('unregisters the listener on unmount', () => {
    const Connected = createConnectedMenu();
    const { unmount } = render(<Connected />);
    unmount();
    assertCalledWith(listener.unregister, 'mock-listen-id');
  });

  it('does not call unregister if listenId was never set', () => {
    mockImplementationOnce(listener.register, () => null);
    const Connected = createConnectedMenu();
    const { unmount } = render(<Connected />);
    unmount();
    assert.equal(listener.unregister.mock.callCount(), 0);
  });
});

// ---------------------------------------------------------------------------
// handleShow
// ---------------------------------------------------------------------------

describe('handleShow()', () => {
  beforeEach(() => clearAllMocks());

  it('updates trigger state when event id matches menuId', () => {
    const Connected = createConnectedMenu(MENU_ID);
    const { getByTestId } = render(<Connected />);

    const [handleShow] = listener.register.mock.calls[0].arguments;

    act(() => {
      handleShow({
        detail: {
          id: MENU_ID,
          data: { customProp: 'value' },
        },
      });
    });

    const trigger = JSON.parse(getByTestId('trigger').textContent);
    assert.equal(trigger.customProp, 'value');
  });

  it('does not update state when event id does not match menuId', () => {
    const Connected = createConnectedMenu(MENU_ID);
    const { getByTestId } = render(<Connected />);

    const [handleShow] = listener.register.mock.calls[0].arguments;

    act(() => {
      handleShow({
        detail: {
          id: 'different-menu',
          data: { customProp: 'value' },
        },
      });
    });

    assert.equal(getByTestId('trigger').textContent, 'null');
  });

  it('filters out ContextMenuTrigger propTypes keys from trigger data', () => {
    const Connected = createConnectedMenu(MENU_ID);
    const { getByTestId } = render(<Connected />);

    const [handleShow] = listener.register.mock.calls[0].arguments;

    act(() => {
      handleShow({
        detail: {
          id: MENU_ID,
          data: {
            // 'id' and 'collect' are in ContextMenuTrigger.propTypes → should be filtered
            id: 'should-be-removed',
            collect: 'should-be-removed',
            // custom prop → should be kept
            myCustomData: 'keep-me',
          },
        },
      });
    });

    const trigger = JSON.parse(getByTestId('trigger').textContent);
    assert.equal(trigger.myCustomData, 'keep-me');
    assert.equal(trigger.id, undefined);
    assert.equal(trigger.collect, undefined);
  });

  it('filters out children key from trigger data', () => {
    const Connected = createConnectedMenu(MENU_ID);
    const { getByTestId } = render(<Connected />);

    const [handleShow] = listener.register.mock.calls[0].arguments;

    act(() => {
      handleShow({
        detail: {
          id: MENU_ID,
          data: {
            children: 'should-be-removed',
            myData: 'keep-me',
          },
        },
      });
    });

    const trigger = JSON.parse(getByTestId('trigger').textContent);
    assert.equal(trigger.children, undefined);
    assert.equal(trigger.myData, 'keep-me');
  });

  it('sets trigger to empty object when all data keys are filtered', () => {
    const Connected = createConnectedMenu(MENU_ID);
    const { getByTestId } = render(<Connected />);

    const [handleShow] = listener.register.mock.calls[0].arguments;

    act(() => {
      handleShow({
        detail: {
          id: MENU_ID,
          // only ignored keys
          data: { id: 'x', children: 'y', collect: 'z' },
        },
      });
    });

    const trigger = JSON.parse(getByTestId('trigger').textContent);
    assert.deepEqual(trigger, {});
  });
});

// ---------------------------------------------------------------------------
// handleHide
// ---------------------------------------------------------------------------

describe('handleHide()', () => {
  beforeEach(() => clearAllMocks());

  it('resets trigger state to null', () => {
    const Connected = createConnectedMenu(MENU_ID);
    const { getByTestId } = render(<Connected />);

    const [handleShow, handleHide] = listener.register.mock.calls[0].arguments;

    // First show the menu
    act(() => {
      handleShow({
        detail: { id: MENU_ID, data: { myProp: 'hello' } },
      });
    });

    assert.notEqual(getByTestId('trigger').textContent, 'null');

    // Then hide it
    act(() => {
      handleHide();
    });

    assert.equal(getByTestId('trigger').textContent, 'null');
  });

  it('does not throw when called before handleShow', () => {
    const Connected = createConnectedMenu(MENU_ID);
    render(<Connected />);

    const [, handleHide] = listener.register.mock.calls[0].arguments;

    assert.doesNotThrow(() => act(() => handleHide()));
  });
});
