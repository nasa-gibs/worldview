/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, mockImplementationOnce } from '#test/mock';
import { render, fireEvent, act } from '@testing-library/react';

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
mock.module('./actions', {
  cache: true,
  exports: {
    hideMenu: mock.fn(),
    showMenu: mock.fn(),
  },
});
mock.module('./helpers', {
  cache: true,
  exports: {
    cssClasses: {
      menu: 'react-contextmenu',
      menuVisible: 'react-contextmenu--visible',
    },
    callIfExists: mock.fn((fn, ...args) => fn && fn(...args)),
    store: { data: {}, target: null },
  },
});
mock.module('./SubMenu', { cache: true, exports: { default: 'SubMenu' } });

const { default: ContextMenu } = require('./ContextMenu');
// Update path as needed
const listener = require('./globalEventListener');
const { hideMenu } = require('./actions');
const { cssClasses } = require('./helpers');
const { default: MenuItem } = require('./MenuItem');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const MENU_ID = 'test-menu';

function renderMenu(props = {}) {
  return render(
    <ContextMenu id={MENU_ID} {...props}>
      <MenuItem>Item 1</MenuItem>
      <MenuItem>Item 2</MenuItem>
    </ContextMenu>,
  );
}

// Retrieve the handleShow/handleHide callbacks registered with the listener
function getRegisteredHandlers() {
  const [handleShow, handleHide] = listener.register.mock.calls.at(-1).arguments;
  return { handleShow, handleHide };
}

function makeShowEvent(id = MENU_ID, x = 100, y = 200) {
  return { detail: { id, position: { x, y } } };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('ContextMenu rendering', () => {
  beforeEach(() => clearAllMocks());

  it('renders a nav element with role="menu"', () => {
    const { getByRole } = renderMenu();
    assert.ok(getByRole('menu'));
  });

  it('applies the base cssClass to the nav', () => {
    const { getByRole } = renderMenu();
    assert.ok(getByRole('menu').className.includes(cssClasses.menu));
  });

  it('applies a custom className prop', () => {
    const { getByRole } = renderMenu({ className: 'my-custom-class' });
    assert.ok(getByRole('menu').className.includes('my-custom-class'));
  });

  it('is not visible by default (no visible class)', () => {
    const { getByRole } = renderMenu();
    assert.ok(!getByRole('menu').className.includes(cssClasses.menuVisible));
  });

  it('renders children', () => {
    const { getByText } = renderMenu();
    assert.ok(getByText('Item 1'));
    assert.ok(getByText('Item 2'));
  });

  it('applies inline style with position fixed and opacity 0 when hidden', () => {
    const { getByRole } = renderMenu();
    const nav = getByRole('menu');
    assert.equal(nav.style.position, 'fixed');
    assert.equal(nav.style.opacity, '0');
    assert.equal(nav.style.pointerEvents, 'none');
  });
});

// ---------------------------------------------------------------------------
// Lifecycle — listener registration
// ---------------------------------------------------------------------------

describe('lifecycle', () => {
  beforeEach(() => clearAllMocks());

  it('registers with globalEventListener on mount', () => {
    renderMenu();
    assert.equal(listener.register.mock.callCount(), 1);
  });

  it('passes two functions to listener.register', () => {
    renderMenu();
    const [a, b] = listener.register.mock.calls[0].arguments;
    assert.equal(typeof a, 'function');
    assert.equal(typeof b, 'function');
  });

  it('unregisters listener on unmount', () => {
    const { unmount } = renderMenu();
    unmount();
    assertCalledWith(listener.unregister, 'mock-listen-id');
  });

  it('does not call unregister if listenId is falsy', () => {
    mockImplementationOnce(listener.register, () => null);
    const { unmount } = renderMenu();
    unmount();
    assert.equal(listener.unregister.mock.callCount(), 0);
  });
});

// ---------------------------------------------------------------------------
// handleShow
// ---------------------------------------------------------------------------

describe('handleShow()', () => {
  beforeEach(() => clearAllMocks());

  it('adds the visible class when id matches', () => {
    const { getByRole } = renderMenu();
    const { handleShow } = getRegisteredHandlers();

    act(() => handleShow(makeShowEvent()));

    assert.ok(getByRole('menu').className.includes(cssClasses.menuVisible));
  });

  it('does not show when id does not match', () => {
    const { getByRole } = renderMenu();
    const { handleShow } = getRegisteredHandlers();

    act(() => handleShow(makeShowEvent('other-menu')));

    assert.ok(!getByRole('menu').className.includes(cssClasses.menuVisible));
  });

  it('does not show when menu is already visible', () => {
    const { getByRole } = renderMenu();
    const { handleShow } = getRegisteredHandlers();

    act(() => handleShow(makeShowEvent()));
    act(() => handleShow(makeShowEvent())); // second call — already visible

    assert.ok(getByRole('menu').className.includes(cssClasses.menuVisible));
  });

  it('calls onShow prop when shown', () => {
    const onShow = mock.fn();
    renderMenu({ onShow });
    const { handleShow } = getRegisteredHandlers();

    const event = makeShowEvent();
    act(() => handleShow(event));

    assert.ok(onShow.mock.callCount() > 0);
  });

  it('registers document handlers when shown', () => {
    const addSpy = mock.method(document, 'addEventListener');
    renderMenu();
    const { handleShow } = getRegisteredHandlers();

    act(() => handleShow(makeShowEvent()));

    assertCalledWith(addSpy, 'mousedown', match.any(Function));
    assertCalledWith(addSpy, 'keydown', match.any(Function));
    addSpy.mock.restore();
  });

  it('does not register scroll handler when preventHideOnScroll is true', () => {
    const addSpy = mock.method(document, 'addEventListener');
    renderMenu({ preventHideOnScroll: true });
    const { handleShow } = getRegisteredHandlers();

    act(() => handleShow(makeShowEvent()));

    const scrollCalls = addSpy.mock.calls.map((call) => call.arguments).filter(([ev]) => ev === 'scroll');
    assert.equal(scrollCalls.length, 0);
    addSpy.mock.restore();
  });

  it('does not register contextmenu handler when preventHideOnContextMenu is true', () => {
    const addSpy = mock.method(document, 'addEventListener');
    renderMenu({ preventHideOnContextMenu: true });
    const { handleShow } = getRegisteredHandlers();

    act(() => handleShow(makeShowEvent()));

    const ctxCalls = addSpy.mock.calls.map((call) => call.arguments).filter(([ev]) => ev === 'contextmenu');
    assert.equal(ctxCalls.length, 0);
    addSpy.mock.restore();
  });

  it('does not register resize handler when preventHideOnResize is true', () => {
    const addSpy = mock.method(window, 'addEventListener');
    renderMenu({ preventHideOnResize: true });
    const { handleShow } = getRegisteredHandlers();

    act(() => handleShow(makeShowEvent()));

    const resizeCalls = addSpy.mock.calls.map((call) => call.arguments).filter(([ev]) => ev === 'resize');
    assert.equal(resizeCalls.length, 0);
    addSpy.mock.restore();
  });
});

// ---------------------------------------------------------------------------
// handleHide
// ---------------------------------------------------------------------------

describe('handleHide()', () => {
  beforeEach(() => clearAllMocks());

  function showAndGetHandlers(extraProps = {}) {
    const utils = renderMenu(extraProps);
    const handlers = getRegisteredHandlers();
    act(() => handlers.handleShow(makeShowEvent()));
    return { utils, ...handlers };
  }

  it('hides the menu when called without detail', () => {
    const { utils, handleHide } = showAndGetHandlers();
    act(() => handleHide({}));
    assert.ok(!utils.getByRole('menu').className.includes(cssClasses.menuVisible));
  });

  it('hides the menu when detail.id matches', () => {
    const { utils, handleHide } = showAndGetHandlers();
    act(() => handleHide({ detail: { id: MENU_ID } }));
    assert.ok(!utils.getByRole('menu').className.includes(cssClasses.menuVisible));
  });

  it('does not hide when detail.id is a different menu', () => {
    const { utils, handleHide } = showAndGetHandlers();
    act(() => handleHide({ detail: { id: 'other-menu' } }));
    assert.ok(utils.getByRole('menu').className.includes(cssClasses.menuVisible));
  });

  it('calls onHide prop when hidden', () => {
    const onHide = mock.fn();
    const { handleHide } = showAndGetHandlers({ onHide });
    act(() => handleHide({}));
    assert.ok(onHide.mock.callCount() > 0);
  });

  it('unregisters document handlers when hidden', () => {
    const removeSpy = mock.method(document, 'removeEventListener');
    const { handleHide } = showAndGetHandlers();
    act(() => handleHide({}));
    assertCalledWith(removeSpy, 'mousedown', match.any(Function));
    assertCalledWith(removeSpy, 'keydown', match.any(Function));
    removeSpy.mock.restore();
  });

  it('does nothing when menu is already hidden', () => {
    renderMenu();
    const { handleHide } = getRegisteredHandlers();
    const onHide = mock.fn();

    // menu was never shown — handleHide should be a no-op
    act(() => handleHide({}));
    assert.equal(onHide.mock.callCount(), 0);
  });
});

// ---------------------------------------------------------------------------
// handleOutsideClick
// ---------------------------------------------------------------------------

describe('handleOutsideClick()', () => {
  beforeEach(() => clearAllMocks());

  it('calls hideMenu when click is outside the menu', () => {
    renderMenu();
    const { handleShow } = getRegisteredHandlers();
    act(() => handleShow(makeShowEvent()));

    // Click on an element outside the menu
    const outside = document.createElement('div');
    document.body.appendChild(outside);
    act(() => fireEvent.mouseDown(outside));

    assert.ok(hideMenu.mock.callCount() > 0);
    document.body.removeChild(outside);
  });

  it('does not call hideMenu when click is inside the menu', () => {
    const { getByText } = renderMenu();
    const { handleShow } = getRegisteredHandlers();
    act(() => handleShow(makeShowEvent()));

    act(() => fireEvent.mouseDown(getByText('Item 1')));

    assert.equal(hideMenu.mock.callCount(), 0);
  });
});

// ---------------------------------------------------------------------------
// handleMouseLeave
// ---------------------------------------------------------------------------

describe('handleMouseLeave()', () => {
  beforeEach(() => clearAllMocks());

  it('calls onMouseLeave prop', () => {
    const onMouseLeave = mock.fn();
    const { getByRole } = renderMenu({ onMouseLeave });
    act(() => fireEvent.mouseLeave(getByRole('menu')));
    assert.ok(onMouseLeave.mock.callCount() > 0);
  });

  it('calls hideMenu when hideOnLeave is true', () => {
    const { getByRole } = renderMenu({ hideOnLeave: true });
    act(() => fireEvent.mouseLeave(getByRole('menu')));
    assert.ok(hideMenu.mock.callCount() > 0);
  });

  it('does not call hideMenu when hideOnLeave is false', () => {
    const { getByRole } = renderMenu({ hideOnLeave: false });
    act(() => fireEvent.mouseLeave(getByRole('menu')));
    assert.equal(hideMenu.mock.callCount(), 0);
  });
});

// ---------------------------------------------------------------------------
// handleContextMenu
// ---------------------------------------------------------------------------

describe('handleContextMenu()', () => {
  beforeEach(() => clearAllMocks());

  it('does not throw when right-clicking inside the menu', () => {
    const { getByRole } = renderMenu();
    assert.doesNotThrow(() => act(() => fireEvent.contextMenu(getByRole('menu'))));
  });
});

// ---------------------------------------------------------------------------
// hideMenu (keyboard)
// ---------------------------------------------------------------------------

describe('hideMenu() keyboard handler', () => {
  beforeEach(() => clearAllMocks());

  it('calls hideMenu on Escape key (27)', () => {
    renderMenu();
    const { handleShow } = getRegisteredHandlers();
    act(() => handleShow(makeShowEvent()));

    act(() => fireEvent.keyDown(document, { keyCode: 27 }));

    assert.ok(hideMenu.mock.callCount() > 0);
  });

  it('calls hideMenu on Enter key (13)', () => {
    renderMenu();
    const { handleShow } = getRegisteredHandlers();
    act(() => handleShow(makeShowEvent()));

    act(() => fireEvent.keyDown(document, { keyCode: 13 }));

    assert.ok(hideMenu.mock.callCount() > 0);
  });

  it('does not call hideMenu on other keys', () => {
    renderMenu();
    const { handleShow } = getRegisteredHandlers();
    act(() => handleShow(makeShowEvent()));

    act(() => fireEvent.keyDown(document, { keyCode: 65 })); // 'a'

    assert.equal(hideMenu.mock.callCount(), 0);
  });
});

// ---------------------------------------------------------------------------
// getMenuPosition
// ---------------------------------------------------------------------------

describe('getMenuPosition()', () => {
  beforeEach(() => clearAllMocks());

  it('returns default top/left when no menu ref exists', () => {
    const menu = new ContextMenu({ id: MENU_ID, children: [] });
    menu.menu = null;
    const pos = menu.getMenuPosition(50, 80);
    assert.deepEqual(pos, { top: 80, left: 50 });
  });

  it('adjusts left when menu would overflow right edge', () => {
    const menu = new ContextMenu({ id: MENU_ID, children: [] });
    menu.menu = {
      getBoundingClientRect: () => ({ width: 200, height: 100 }),
    };
    Object.defineProperty(window, 'innerWidth', { writable: true, value: 300 });
    Object.defineProperty(window, 'innerHeight', { writable: true, value: 600 });

    const pos = menu.getMenuPosition(250, 100); // 250 + 200 > 300
    assert.ok(pos.left < 250);
  });

  it('adjusts top when menu would overflow bottom edge', () => {
    const menu = new ContextMenu({ id: MENU_ID, children: [] });
    menu.menu = {
      getBoundingClientRect: () => ({ width: 100, height: 200 }),
    };
    Object.defineProperty(window, 'innerWidth', { writable: true, value: 600 });
    Object.defineProperty(window, 'innerHeight', { writable: true, value: 300 });

    const pos = menu.getMenuPosition(50, 250); // 250 + 200 > 300
    assert.ok(pos.top < 250);
  });
});

// ---------------------------------------------------------------------------
// getRTLMenuPosition
// ---------------------------------------------------------------------------

describe('getRTLMenuPosition()', () => {
  beforeEach(() => clearAllMocks());

  it('returns default top/left when no menu ref exists', () => {
    const menu = new ContextMenu({ id: MENU_ID, children: [] });
    menu.menu = null;
    const pos = menu.getRTLMenuPosition(50, 80);
    assert.deepEqual(pos, { top: 80, left: 50 });
  });

  it('positions menu to the left of the cursor in RTL mode', () => {
    const menu = new ContextMenu({ id: MENU_ID, children: [] });
    menu.menu = {
      getBoundingClientRect: () => ({ width: 100, height: 50 }),
    };
    Object.defineProperty(window, 'innerWidth', { writable: true, value: 800 });
    Object.defineProperty(window, 'innerHeight', { writable: true, value: 600 });

    const pos = menu.getRTLMenuPosition(300, 100);
    assert.equal(pos.left, 200); // 300 - 100
  });
});
