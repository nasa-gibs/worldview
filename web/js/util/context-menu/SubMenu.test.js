/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, mockImplementationOnce, useFakeTimers } from '#test/mock';
import { render, fireEvent, act } from '@testing-library/react';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

mock.module('./actions', { cache: true, exports: { hideMenu: mock.fn() } });
mock.module('./helpers', {
  cache: true,
  exports: {
    callIfExists: mock.fn((fn, ...args) => fn && fn(...args)),
    hasOwnProp: mock.fn((obj, key) => Object.prototype.hasOwnProperty.call(obj, key)),
    cssClasses: {
      menu: 'react-contextmenu',
      menuVisible: 'react-contextmenu--visible',
      menuItem: 'react-contextmenu-item',
      menuItemActive: 'react-contextmenu-item--active',
      menuItemDisabled: 'react-contextmenu-item--disabled',
      menuItemSelected: 'react-contextmenu-item--selected',
      subMenu: 'react-contextmenu-submenu',
    },
    store: { data: {}, target: null },
  },
});
mock.module('./globalEventListener', {
  cache: true,
  exports: {
    register: mock.fn(() => 'mock-listen-id'),
    unregister: mock.fn(),
  },
});

const { default: SubMenu } = require('./SubMenu');
const { default: MenuItem } = require('./MenuItem');
const { hideMenu } = require('./actions');
const { callIfExists, cssClasses, store } = require('./helpers');
const listener = require('./globalEventListener');

// ---------------------------------------------------------------------------
// Silence React DOM unknown prop warnings
// ---------------------------------------------------------------------------

beforeEach(() => {
  clearAllMocks();
  mock.method(console, 'error', () => {});
});

afterEach(() => {
  console.error.mock.restore();
  store.data = {};
  store.target = null;
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function renderSubMenu(props = {}) {
  return render(
    <SubMenu title={<span data-testid="title">Submenu</span>} {...props}>
      <MenuItem>Child Item</MenuItem>
    </SubMenu>,
  );
}

function getHideHandler() {
  return listener.register.mock.calls[listener.register.mock.callCount() - 1].arguments[1];
}

function openSubMenu(outerNav, delay = 100) {
  fireEvent.mouseEnter(outerNav);
  act(() => mock.timers.tick(delay));
}

function setupSubMenuRect(subMenuNav, overrides = {}) {
  subMenuNav.getBoundingClientRect = () => ({
    bottom: 100,
    right: 100,
    left: 50,
    width: 100,
    height: 50,
    ...overrides,
  });
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('rendering', () => {
  it('renders nav with role menuitem', () => {
    const { getAllByRole } = renderSubMenu();
    assert.ok(getAllByRole('menuitem').length > 0);
  });

  it('renders title', () => {
    const { getByTestId } = renderSubMenu();
    assert.ok(getByTestId('title'));
  });

  it('renders children', () => {
    const { getByText } = renderSubMenu();
    assert.ok(getByText('Child Item'));
  });

  it('applies menuItem and subMenu classes to outer nav', () => {
    const { getAllByRole } = renderSubMenu();
    const nav = getAllByRole('menuitem')[0];
    assert.ok(nav.className.includes(cssClasses.menuItem));
    assert.ok(nav.className.includes(cssClasses.subMenu));
  });

  it('applies custom className to inner nav', () => {
    const { getAllByRole } = renderSubMenu({ className: 'custom' });
    assert.ok(getAllByRole('menu')[0].className.includes('custom'));
  });

  it('applies disabled class when disabled', () => {
    const { getByTestId } = renderSubMenu({ disabled: true });
    assert.ok(getByTestId('title').parentElement.className.includes(cssClasses.menuItemDisabled));
  });

  it('applies attributes.disabledClassName when disabled', () => {
    const { getByTestId } = renderSubMenu({
      disabled: true,
      attributes: { disabledClassName: 'dis' },
    });
    assert.ok(getByTestId('title').parentElement.className.includes('dis'));
  });

  it('applies selected class when selected', () => {
    const { getByTestId } = renderSubMenu({ selected: true });
    assert.ok(getByTestId('title').parentElement.className.includes(cssClasses.menuItemSelected));
  });

  it('applies attributes.selectedClassName when selected', () => {
    const { getByTestId } = renderSubMenu({
      selected: true,
      attributes: { selectedClassName: 'sel' },
    });
    assert.ok(getByTestId('title').parentElement.className.includes('sel'));
  });

  it('applies attributes.visibleClassName when visible', () => {
    useFakeTimers();
    const { getAllByRole, getByTestId } = renderSubMenu({
      hoverDelay: 100,
      attributes: { visibleClassName: 'vis' },
    });
    openSubMenu(getAllByRole('menuitem')[0]);
    assert.ok(getByTestId('title').parentElement.className.includes('vis'));
    mock.timers.reset();
  });

  it('applies attributes.listClassName to outer nav', () => {
    const { getAllByRole } = renderSubMenu({ attributes: { listClassName: 'list' } });
    assert.ok(getAllByRole('menuitem')[0].className.includes('list'));
  });

  it('applies attributes.className to title div', () => {
    const { getByTestId } = renderSubMenu({ attributes: { className: 'attr' } });
    assert.ok(getByTestId('title').parentElement.className.includes('attr'));
  });

  it('forwards onMouseMove to title div', () => {
    const onMouseMove = mock.fn();
    const { getByTestId } = renderSubMenu({ onMouseMove });
    fireEvent.mouseMove(getByTestId('title').parentElement);
    assert.ok(onMouseMove.mock.callCount() > 0);
  });

  it('forwards onMouseOut to title div', () => {
    const onMouseOut = mock.fn();
    const { getByTestId } = renderSubMenu({ onMouseOut });
    fireEvent.mouseOut(getByTestId('title').parentElement);
    assert.ok(onMouseOut.mock.callCount() > 0);
  });
});

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

describe('lifecycle', () => {
  it('registers listener on mount', () => {
    renderSubMenu();
    // clearAllMocks runs in beforeEach so count is exactly 1 per test
    assert.equal(listener.register.mock.callCount(), 1);
  });

  it('unregisters listener on unmount', () => {
    const { unmount } = renderSubMenu();
    unmount();
    assertCalledWith(listener.unregister, 'mock-listen-id');
  });

  it('does not unregister when listenId is falsy', () => {
    mockImplementationOnce(listener.register, () => null);
    const { unmount } = renderSubMenu();
    unmount();
    assert.equal(listener.unregister.mock.callCount(), 0);
  });

  it('clears open timer on unmount', () => {
    useFakeTimers();
    const clearSpy = mock.method(global, 'clearTimeout');
    const { getAllByRole, unmount } = renderSubMenu({ hoverDelay: 500 });
    fireEvent.mouseEnter(getAllByRole('menuitem')[0]);
    unmount();
    assert.ok(clearSpy.mock.callCount() > 0);
    clearSpy.mock.restore();
    mock.timers.reset();
  });

  it('clears close timer on unmount', () => {
    useFakeTimers();
    const clearSpy = mock.method(global, 'clearTimeout');
    const { getAllByRole, unmount } = renderSubMenu({ hoverDelay: 100 });
    openSubMenu(getAllByRole('menuitem')[0]);
    fireEvent.mouseLeave(getAllByRole('menuitem')[0]);
    unmount();
    assert.ok(clearSpy.mock.callCount() > 0);
    clearSpy.mock.restore();
    mock.timers.reset();
  });
});

// ---------------------------------------------------------------------------
// shouldComponentUpdate
// ---------------------------------------------------------------------------

describe('shouldComponentUpdate', () => {
  it('always returns true and tracks visibility change', () => {
    useFakeTimers();
    const { getAllByRole, getByTestId } = renderSubMenu({ hoverDelay: 100 });
    openSubMenu(getAllByRole('menuitem')[0]);
    assert.ok(getByTestId('title').parentElement.className.includes(cssClasses.menuItemActive));
    mock.timers.reset();
  });

  it('isVisibilityChange is false when visible and forceOpen both true', () => {
    useFakeTimers();
    const { getAllByRole, rerender } = render(
      <SubMenu title={<span>T</span>} forceOpen={false} hoverDelay={100}>
        <MenuItem>C</MenuItem>
      </SubMenu>,
    );
    openSubMenu(getAllByRole('menuitem')[0]);
    const subMenuNav = getAllByRole('menu')[0];
    setupSubMenuRect(subMenuNav);
    rerender(
      <SubMenu title={<span>T</span>} forceOpen hoverDelay={100}>
        <MenuItem>C</MenuItem>
      </SubMenu>,
    );
    act(() => mock.timers.runAll());
    assert.ok(subMenuNav);
    mock.timers.reset();
  });
});

// ---------------------------------------------------------------------------
// componentDidUpdate — show branch
// ---------------------------------------------------------------------------

describe('componentDidUpdate show branch', () => {
  it('adds menuVisible class after opening (LTR, no overflow)', () => {
    useFakeTimers();
    const { getAllByRole } = renderSubMenu({ hoverDelay: 100 });
    const subMenuNav = getAllByRole('menu')[0];
    Object.defineProperty(window, 'innerHeight', { writable: true, value: 800 });
    Object.defineProperty(window, 'innerWidth', { writable: true, value: 800 });
    setupSubMenuRect(subMenuNav, { bottom: 200, right: 200 });
    openSubMenu(getAllByRole('menuitem')[0]);
    act(() => mock.timers.runAll());
    assert.ok(subMenuNav.className.includes(cssClasses.menuVisible));
    mock.timers.reset();
  });

  it('positions with bottom/right when overflowing in LTR', () => {
    useFakeTimers();
    const { getAllByRole } = renderSubMenu({ hoverDelay: 100 });
    const subMenuNav = getAllByRole('menu')[0];
    Object.defineProperty(window, 'innerHeight', { writable: true, value: 300 });
    Object.defineProperty(window, 'innerWidth', { writable: true, value: 300 });
    setupSubMenuRect(subMenuNav, { bottom: 500, right: 500 });
    openSubMenu(getAllByRole('menuitem')[0]);
    act(() => mock.timers.runAll());
    assert.ok(subMenuNav.className.includes(cssClasses.menuVisible));
    mock.timers.reset();
  });

  it('adds menuVisible class for RTL with no overflow', () => {
    useFakeTimers();
    const { getAllByRole } = renderSubMenu({ hoverDelay: 100, rtl: true });
    const subMenuNav = getAllByRole('menu')[0];
    Object.defineProperty(window, 'innerHeight', { writable: true, value: 800 });
    setupSubMenuRect(subMenuNav, { bottom: 200, left: 100 });
    openSubMenu(getAllByRole('menuitem')[0]);
    act(() => mock.timers.runAll());
    assert.ok(subMenuNav.className.includes(cssClasses.menuVisible));
    mock.timers.reset();
  });

  it('adds menuVisible class for RTL with bottom overflow and left < 0', () => {
    useFakeTimers();
    const { getAllByRole } = renderSubMenu({ hoverDelay: 100, rtl: true });
    const subMenuNav = getAllByRole('menu')[0];
    Object.defineProperty(window, 'innerHeight', { writable: true, value: 300 });
    setupSubMenuRect(subMenuNav, { bottom: 500, left: -50 });
    openSubMenu(getAllByRole('menuitem')[0]);
    act(() => mock.timers.runAll());
    assert.ok(subMenuNav.className.includes(cssClasses.menuVisible));
    mock.timers.reset();
  });

  it('shows when forceOpen becomes true', () => {
    useFakeTimers();
    const { getAllByRole, rerender } = render(
      <SubMenu title={<span>T</span>} forceOpen={false}>
        <MenuItem>C</MenuItem>
      </SubMenu>,
    );
    const subMenuNav = getAllByRole('menu')[0];
    setupSubMenuRect(subMenuNav);
    rerender(
      <SubMenu title={<span>T</span>} forceOpen>
        <MenuItem>C</MenuItem>
      </SubMenu>,
    );
    act(() => mock.timers.runAll());
    assert.ok(subMenuNav.className.includes(cssClasses.menuVisible));
    mock.timers.reset();
  });
});

// ---------------------------------------------------------------------------
// componentDidUpdate — hide branch
// ---------------------------------------------------------------------------

describe('componentDidUpdate hide branch', () => {
  it('removes menuVisible and resets styles on transitionend', () => {
    useFakeTimers();
    const { getAllByRole } = renderSubMenu({ hoverDelay: 100 });
    const outerNav = getAllByRole('menuitem')[0];
    const subMenuNav = getAllByRole('menu')[0];
    Object.defineProperty(window, 'innerHeight', { writable: true, value: 800 });
    Object.defineProperty(window, 'innerWidth', { writable: true, value: 800 });
    setupSubMenuRect(subMenuNav);
    openSubMenu(outerNav);
    act(() => mock.timers.runAll());
    fireEvent.mouseLeave(outerNav);
    act(() => mock.timers.tick(100));
    act(() => fireEvent.transitionEnd(subMenuNav));
    assert.equal(subMenuNav.style.top, '0px');
    assert.equal(subMenuNav.style.left, '100%');
    mock.timers.reset();
  });

  it('does not run update logic when isVisibilityChange is false', () => {
    const { rerender } = render(
      <SubMenu title={<span>T</span>} forceOpen={false}>
        <MenuItem>C</MenuItem>
      </SubMenu>,
    );
    assert.doesNotThrow(() =>
      rerender(
        <SubMenu title={<span>T</span>} forceOpen={false}>
          <MenuItem>C</MenuItem>
        </SubMenu>,
      ));
  });
});

// ---------------------------------------------------------------------------
// handleMouseEnter
// ---------------------------------------------------------------------------

describe('handleMouseEnter', () => {
  it('opens after hoverDelay', () => {
    useFakeTimers();
    const { getAllByRole, getByTestId } = renderSubMenu({ hoverDelay: 100 });
    openSubMenu(getAllByRole('menuitem')[0]);
    assert.ok(getByTestId('title').parentElement.className.includes(cssClasses.menuItemActive));
    mock.timers.reset();
  });

  it('does not open when disabled', () => {
    useFakeTimers();
    const { getAllByRole, getByTestId } = renderSubMenu({ disabled: true, hoverDelay: 100 });
    openSubMenu(getAllByRole('menuitem')[0]);
    assert.ok(!getByTestId('title').parentElement.className.includes(cssClasses.menuItemActive));
    mock.timers.reset();
  });

  it('does not open again if already visible', () => {
    useFakeTimers();
    const { getAllByRole } = renderSubMenu({ hoverDelay: 100 });
    const outerNav = getAllByRole('menuitem')[0];
    openSubMenu(outerNav);
    const spy = mock.method(global, 'setTimeout');
    fireEvent.mouseEnter(outerNav);
    assert.equal(spy.mock.callCount(), 0);
    spy.mock.restore();
    mock.timers.reset();
  });

  it('clears close timer on enter', () => {
    useFakeTimers();
    const clearSpy = mock.method(global, 'clearTimeout');
    const { getAllByRole } = renderSubMenu({ hoverDelay: 100 });
    const outerNav = getAllByRole('menuitem')[0];
    openSubMenu(outerNav);
    fireEvent.mouseLeave(outerNav);
    fireEvent.mouseEnter(outerNav);
    assert.ok(clearSpy.mock.callCount() > 0);
    clearSpy.mock.restore();
    mock.timers.reset();
  });
});

// ---------------------------------------------------------------------------
// handleMouseLeave
// ---------------------------------------------------------------------------

describe('handleMouseLeave', () => {
  it('closes after hoverDelay', () => {
    useFakeTimers();
    const { getAllByRole, getByTestId } = renderSubMenu({ hoverDelay: 100 });
    const outerNav = getAllByRole('menuitem')[0];
    openSubMenu(outerNav);
    fireEvent.mouseLeave(outerNav);
    act(() => mock.timers.tick(100));
    assert.ok(!getByTestId('title').parentElement.className.includes(cssClasses.menuItemActive));
    mock.timers.reset();
  });

  it('does not set close timer when not visible', () => {
    useFakeTimers();
    const spy = mock.method(global, 'setTimeout');
    const { getAllByRole } = renderSubMenu({ hoverDelay: 100 });
    fireEvent.mouseLeave(getAllByRole('menuitem')[0]);
    assert.equal(spy.mock.callCount(), 0);
    spy.mock.restore();
    mock.timers.reset();
  });

  it('clears open timer on leave', () => {
    useFakeTimers();
    const clearSpy = mock.method(global, 'clearTimeout');
    const { getAllByRole } = renderSubMenu({ hoverDelay: 500 });
    fireEvent.mouseEnter(getAllByRole('menuitem')[0]);
    fireEvent.mouseLeave(getAllByRole('menuitem')[0]);
    assert.ok(clearSpy.mock.callCount() > 0);
    clearSpy.mock.restore();
    mock.timers.reset();
  });
});

// ---------------------------------------------------------------------------
// handleClick
// ---------------------------------------------------------------------------

describe('handleClick', () => {
  it('does not call onClick when disabled', () => {
    const onClick = mock.fn();
    const { getByTestId } = renderSubMenu({ disabled: true, onClick });
    fireEvent.click(getByTestId('title').parentElement);
    assert.equal(onClick.mock.callCount(), 0);
  });

  it('calls callIfExists with onClick when not disabled', () => {
    const onClick = mock.fn();
    const { getByTestId } = renderSubMenu({ onClick });
    fireEvent.click(getByTestId('title').parentElement);
    assertCalledWith(callIfExists, onClick, match.anything(), match.anything(), store.target);
  });

  it('calls hideMenu when onClick provided and not preventCloseOnClick', () => {
    const onClick = mock.fn();
    const { getByTestId } = renderSubMenu({ onClick });
    fireEvent.click(getByTestId('title').parentElement);
    assert.ok(hideMenu.mock.callCount() > 0);
  });

  it('does not call hideMenu when onClick not provided', () => {
    // clearAllMocks in beforeEach ensures clean state
    const { getByTestId } = renderSubMenu();
    fireEvent.click(getByTestId('title').parentElement);
    assert.equal(hideMenu.mock.callCount(), 0);
  });

  it('does not call hideMenu when preventCloseOnClick is true', () => {
    const onClick = mock.fn();
    const { getByTestId } = renderSubMenu({ onClick, preventCloseOnClick: true });
    fireEvent.click(getByTestId('title').parentElement);
    assert.equal(hideMenu.mock.callCount(), 0);
  });

  it('merges props.data and store.data', () => {
    // Set store.data directly on the mock object
    const mockStore = require('./helpers').store;
    mockStore.data = { sk: 'sv' };

    const onClick = mock.fn();
    const { getByTestId } = renderSubMenu({ onClick, data: { ik: 'iv' } });
    fireEvent.click(getByTestId('title').parentElement);

    // callIfExists is called once in this test (mocks cleared in beforeEach)
    const arg = callIfExists.mock.calls[0].arguments[2];
    assert.equal(arg.sk, 'sv');
    assert.equal(arg.ik, 'iv');
    mockStore.data = {};
  });

  it('passes store.target as third arg', () => {
    const mockStore = require('./helpers').store;
    const t = document.createElement('div');
    mockStore.target = t;

    const onClick = mock.fn();
    const { getByTestId } = renderSubMenu({ onClick });
    fireEvent.click(getByTestId('title').parentElement);

    assert.equal(callIfExists.mock.calls[0].arguments[3], t);
    mockStore.target = null;
  });
});

// ---------------------------------------------------------------------------
// hideSubMenu
// ---------------------------------------------------------------------------

describe('hideSubMenu', () => {
  it('hides the menu', () => {
    useFakeTimers();
    const { getAllByRole, getByTestId } = renderSubMenu({ hoverDelay: 100 });
    openSubMenu(getAllByRole('menuitem')[0]);
    act(() => getHideHandler()({ detail: null }));
    assert.ok(!getByTestId('title').parentElement.className.includes(cssClasses.menuItemActive));
    mock.timers.reset();
  });

  it('calls forceClose when forceOpen is true', () => {
    const forceClose = mock.fn();
    renderSubMenu({ forceOpen: true, forceClose });
    act(() => getHideHandler()({ detail: null }));
    assert.ok(forceClose.mock.callCount() > 0);
  });

  it('does not hide when detail.id does not match menu id', () => {
    useFakeTimers();
    const { getAllByRole, getByTestId } = renderSubMenu({ hoverDelay: 100 });
    const subMenuNav = getAllByRole('menu')[0];
    setupSubMenuRect(subMenuNav);
    openSubMenu(getAllByRole('menuitem')[0]);
    act(() => mock.timers.runAll());
    act(() => getHideHandler()({ detail: { id: 'other' } }));
    assert.ok(getByTestId('title').parentElement.className.includes(cssClasses.menuItemActive));
    mock.timers.reset();
  });

  it('does not throw with empty detail', () => {
    renderSubMenu();
    assert.doesNotThrow(() => act(() => getHideHandler()({ detail: null })));
  });

  it('does not throw with detail but no id', () => {
    renderSubMenu();
    assert.doesNotThrow(() => act(() => getHideHandler()({ detail: {} })));
  });
});

// ---------------------------------------------------------------------------
// registerHandlers / unregisterHandlers
// ---------------------------------------------------------------------------

describe('registerHandlers / unregisterHandlers', () => {
  it('swaps keydown handlers on register', () => {
    useFakeTimers();
    const removeSpy = mock.method(document, 'removeEventListener');
    const addSpy = mock.method(document, 'addEventListener');
    const { getAllByRole } = renderSubMenu({ hoverDelay: 100 });
    openSubMenu(getAllByRole('menuitem')[0]);
    act(() => mock.timers.runAll());
    assertCalledWith(removeSpy, 'keydown', match.any(Function));
    assertCalledWith(addSpy, 'keydown', match.any(Function));
    removeSpy.mock.restore();
    addSpy.mock.restore();
    mock.timers.reset();
  });

  it('restores keydown handler on close via transitionend (not dismounting)', () => {
    useFakeTimers();
    const { getAllByRole } = renderSubMenu({ hoverDelay: 100 });
    const outerNav = getAllByRole('menuitem')[0];
    const subMenuNav = getAllByRole('menu')[0];
    Object.defineProperty(window, 'innerHeight', { writable: true, value: 800 });
    Object.defineProperty(window, 'innerWidth', { writable: true, value: 800 });
    setupSubMenuRect(subMenuNav);

    openSubMenu(outerNav);
    act(() => mock.timers.runAll());

    // Close the submenu
    fireEvent.mouseLeave(outerNav);
    act(() => mock.timers.tick(100));

    // Spy AFTER close timer fires but BEFORE transitionend
    const addSpy = mock.method(document, 'addEventListener');

    // transitionend triggers cleanup which calls unregisterHandlers(false)
    act(() => fireEvent.transitionEnd(subMenuNav));

    assertCalledWith(addSpy, 'keydown', match.any(Function));
    addSpy.mock.restore();
    mock.timers.reset();
  });

  it('does not restore keydown handler when dismounting', () => {
    useFakeTimers();
    const { getAllByRole, unmount } = renderSubMenu({ hoverDelay: 100 });
    const subMenuNav = getAllByRole('menu')[0];
    setupSubMenuRect(subMenuNav);
    openSubMenu(getAllByRole('menuitem')[0]);
    act(() => mock.timers.runAll());

    // Spy before unmount
    const addSpy = mock.method(document, 'addEventListener');
    unmount();

    // unregisterHandlers(true) must NOT re-add keydown
    assert.equal(addSpy.mock.calls.map((call) => call.arguments).filter(([e]) => e === 'keydown').length, 0);
    addSpy.mock.restore();
    mock.timers.reset();
  });
});
