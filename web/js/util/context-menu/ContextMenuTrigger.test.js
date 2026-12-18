/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, fireEvent, act } from '@testing-library/react';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

mock.module('./actions', {
  cache: true,
  exports: {
    showMenu: mock.fn(),
    hideMenu: mock.fn(),
  },
});
mock.module('./helpers', {
  cache: true,
  exports: {
    callIfExists: mock.fn((fn, ...args) => fn && fn(...args)),
    cssClasses: {
      menuWrapper: 'react-contextmenu-wrapper',
    },
  },
});

const { default: ContextMenuTrigger } = require('./ContextMenuTrigger');
// Update path as needed
const { showMenu, hideMenu } = require('./actions');
const { cssClasses } = require('./helpers');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const MENU_ID = 'test-menu';

function renderTrigger(props = {}) {
  return render(
    <ContextMenuTrigger id={MENU_ID} {...props}>
      <span data-testid="child">Right click me</span>
    </ContextMenuTrigger>,
  );
}

function rightClickEvent(overrides = {}) {
  return { button: 2, clientX: 100, clientY: 200, ...overrides };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('ContextMenuTrigger rendering', () => {
  beforeEach(() => clearAllMocks());

  it('renders a div wrapper by default', () => {
    const { container } = renderTrigger();
    assert.equal(container.firstChild.tagName, 'DIV');
  });

  it('renders a custom tag when renderTag is provided', () => {
    const { container } = renderTrigger({ renderTag: 'span' });
    assert.equal(container.firstChild.tagName, 'SPAN');
  });

  it('applies the menuWrapper cssClass', () => {
    const { container } = renderTrigger();
    assert.ok(container.firstChild.className.includes(cssClasses.menuWrapper));
  });

  it('applies additional className from attributes prop', () => {
    const { container } = renderTrigger({ attributes: { className: 'extra-class' } });
    assert.ok(container.firstChild.className.includes('extra-class'));
  });

  it('renders children', () => {
    const { getByTestId } = renderTrigger();
    assert.ok(getByTestId('child'));
  });

  it('passes through additional attributes to the wrapper element', () => {
    const { container } = renderTrigger({ attributes: { 'data-custom': 'value' } });
    assert.equal(container.firstChild.getAttribute('data-custom'), 'value');
  });
});

// ---------------------------------------------------------------------------
// handleContextMenu
// ---------------------------------------------------------------------------

describe('handleContextMenu()', () => {
  beforeEach(() => clearAllMocks());

  it('calls showMenu on right-click (button 2)', () => {
    const { container } = renderTrigger();
    fireEvent.contextMenu(container.firstChild, rightClickEvent());
    assert.ok(showMenu.mock.callCount() > 0);
  });

  it('calls hideMenu before showMenu', () => {
    const callOrder = [];
    hideMenu.mock.mockImplementation(() => callOrder.push('hide'));
    showMenu.mock.mockImplementation(() => callOrder.push('show'));

    const { container } = renderTrigger();
    fireEvent.contextMenu(container.firstChild, rightClickEvent());

    assert.deepEqual(callOrder, ['hide', 'show']);
  });

  it('does not call showMenu when mouseButton does not match', () => {
    const { container } = renderTrigger({ mouseButton: 0 });
    fireEvent.contextMenu(container.firstChild, rightClickEvent({ button: 2 }));
    assert.equal(showMenu.mock.callCount(), 0);
  });

  it('calls the onContextMenu attribute callback', () => {
    const onContextMenu = mock.fn();
    const { container } = renderTrigger({ attributes: { onContextMenu } });
    fireEvent.contextMenu(container.firstChild, rightClickEvent());
    assert.ok(onContextMenu.mock.callCount() > 0);
  });
});

// ---------------------------------------------------------------------------
// handleContextClick
// ---------------------------------------------------------------------------

describe('handleContextClick()', () => {
  beforeEach(() => clearAllMocks());

  it('does not call showMenu when disable is true', () => {
    const { container } = renderTrigger({ disable: true });
    fireEvent.contextMenu(container.firstChild, rightClickEvent());
    assert.equal(showMenu.mock.callCount(), 0);
  });

  it('does not call showMenu when disableIfShiftIsPressed and shiftKey is true', () => {
    const { container } = renderTrigger({ disableIfShiftIsPressed: true });
    fireEvent.contextMenu(container.firstChild, rightClickEvent({ shiftKey: true }));
    assert.equal(showMenu.mock.callCount(), 0);
  });

  it('calls showMenu when disableIfShiftIsPressed but shiftKey is false', () => {
    const { container } = renderTrigger({ disableIfShiftIsPressed: true });
    fireEvent.contextMenu(container.firstChild, rightClickEvent({ shiftKey: false }));
    assert.ok(showMenu.mock.callCount() > 0);
  });

  it('passes position x/y from clientX/clientY to showMenu', () => {
    const { container } = renderTrigger();
    fireEvent.contextMenu(container.firstChild, rightClickEvent({ clientX: 150, clientY: 250 }));
    const config = showMenu.mock.calls[0].arguments[0];
    assert.equal(config.position.x, 150);
    assert.equal(config.position.y, 250);
  });

  it('subtracts posX and posY offsets from position', () => {
    const { container } = renderTrigger({ posX: 10, posY: 20 });
    fireEvent.contextMenu(container.firstChild, rightClickEvent({ clientX: 150, clientY: 250 }));
    const config = showMenu.mock.calls[0].arguments[0];
    assert.equal(config.position.x, 140);
    assert.equal(config.position.y, 230);
  });

  it('passes the menu id to showMenu', () => {
    const { container } = renderTrigger();
    fireEvent.contextMenu(container.firstChild, rightClickEvent());
    const config = showMenu.mock.calls[0].arguments[0];
    assert.equal(config.id, MENU_ID);
  });

  it('includes data from collect function in showMenu config', () => {
    const collect = mock.fn(() => ({ customKey: 'customValue' }));
    const { container } = renderTrigger({ collect });
    fireEvent.contextMenu(container.firstChild, rightClickEvent());
    const config = showMenu.mock.calls[0].arguments[0];
    assert.equal(config.data.customKey, 'customValue');
  });

  it('handles a Promise returned from collect', async () => {
    const collect = mock.fn(() => Promise.resolve({ asyncKey: 'asyncValue' }));
    const { container } = renderTrigger({ collect });

    await act(async () => {
      fireEvent.contextMenu(container.firstChild, rightClickEvent());
    });

    const config = showMenu.mock.calls[0].arguments[0];
    assert.equal(config.data.asyncKey, 'asyncValue');
  });
});

// ---------------------------------------------------------------------------
// handleMouseClick
// ---------------------------------------------------------------------------

describe('handleMouseClick()', () => {
  beforeEach(() => clearAllMocks());

  it('calls showMenu when mouseButton is 0 and left click occurs', () => {
    const { container } = renderTrigger({ mouseButton: 0 });
    fireEvent.click(container.firstChild, { button: 0, clientX: 100, clientY: 200 });
    assert.ok(showMenu.mock.callCount() > 0);
  });

  it('does not call showMenu when button does not match mouseButton', () => {
    const { container } = renderTrigger({ mouseButton: 0 });
    fireEvent.click(container.firstChild, { button: 2 });
    assert.equal(showMenu.mock.callCount(), 0);
  });

  it('calls the onClick attribute callback', () => {
    const onClick = mock.fn();
    const { container } = renderTrigger({ mouseButton: 0, attributes: { onClick } });
    fireEvent.click(container.firstChild, { button: 0, clientX: 100, clientY: 200 });
    assert.ok(onClick.mock.callCount() > 0);
  });
});

// ---------------------------------------------------------------------------
// handleMouseDown / handleMouseUp / handleMouseOut
// ---------------------------------------------------------------------------

describe('handleMouseDown()', () => {
  beforeEach(() => clearAllMocks());

  it('calls the onMouseDown attribute callback', () => {
    const onMouseDown = mock.fn();
    const { container } = renderTrigger({ attributes: { onMouseDown } });
    fireEvent.mouseDown(container.firstChild, { button: 0 });
    assert.ok(onMouseDown.mock.callCount() > 0);
  });

  it('triggers context click after holdToDisplay timeout on left click', () => {
    useFakeTimers();
    const { container } = renderTrigger({ holdToDisplay: 500 });

    fireEvent.mouseDown(container.firstChild, {
      button: 0,
      clientX: 100,
      clientY: 200,
      persist: mock.fn(),
      stopPropagation: mock.fn(),
    });

    act(() => mock.timers.tick(500));

    assert.ok(showMenu.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('does not trigger hold timeout when holdToDisplay is -1', () => {
    useFakeTimers();
    const { container } = renderTrigger({ holdToDisplay: -1 });

    fireEvent.mouseDown(container.firstChild, { button: 0 });

    act(() => mock.timers.tick(2000));

    assert.equal(showMenu.mock.callCount(), 0);
    mock.timers.reset();
  });
});

describe('handleMouseUp()', () => {
  beforeEach(() => clearAllMocks());

  it('cancels the hold timeout on mouse up', () => {
    useFakeTimers();
    const { container } = renderTrigger({ holdToDisplay: 500 });

    fireEvent.mouseDown(container.firstChild, {
      button: 0,
      clientX: 100,
      clientY: 200,
      persist: mock.fn(),
      stopPropagation: mock.fn(),
    });

    fireEvent.mouseUp(container.firstChild, { button: 0 });
    act(() => mock.timers.tick(500));

    assert.equal(showMenu.mock.callCount(), 0);
    mock.timers.reset();
  });

  it('calls the onMouseUp attribute callback', () => {
    const onMouseUp = mock.fn();
    const { container } = renderTrigger({ attributes: { onMouseUp } });
    fireEvent.mouseUp(container.firstChild, { button: 0 });
    assert.ok(onMouseUp.mock.callCount() > 0);
  });
});

describe('handleMouseOut()', () => {
  beforeEach(() => clearAllMocks());

  it('cancels the hold timeout on mouse out', () => {
    useFakeTimers();
    const { container } = renderTrigger({ holdToDisplay: 500 });

    fireEvent.mouseDown(container.firstChild, {
      button: 0,
      clientX: 100,
      clientY: 200,
      persist: mock.fn(),
      stopPropagation: mock.fn(),
    });

    fireEvent.mouseOut(container.firstChild, { button: 0 });
    act(() => mock.timers.tick(500));

    assert.equal(showMenu.mock.callCount(), 0);
    mock.timers.reset();
  });

  it('calls the onMouseOut attribute callback', () => {
    const onMouseOut = mock.fn();
    const { container } = renderTrigger({ attributes: { onMouseOut } });
    fireEvent.mouseOut(container.firstChild, { button: 0 });
    assert.ok(onMouseOut.mock.callCount() > 0);
  });
});

// ---------------------------------------------------------------------------
// handleTouchstart / handleTouchEnd
// ---------------------------------------------------------------------------

describe('handleTouchstart()', () => {
  beforeEach(() => clearAllMocks());

  it('triggers context click after holdToDisplay timeout on touch', () => {
    useFakeTimers();
    const { container } = renderTrigger({ holdToDisplay: 500 });

    fireEvent.touchStart(container.firstChild, {
      touches: [{ pageX: 100, pageY: 200 }],
      persist: mock.fn(),
      stopPropagation: mock.fn(),
    });

    act(() => mock.timers.tick(500));

    assert.ok(showMenu.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('does not trigger when holdToDisplay is -1', () => {
    useFakeTimers();
    const { container } = renderTrigger({ holdToDisplay: -1 });

    fireEvent.touchStart(container.firstChild, {
      touches: [{ pageX: 100, pageY: 200 }],
    });

    act(() => mock.timers.tick(2000));

    assert.equal(showMenu.mock.callCount(), 0);
    mock.timers.reset();
  });

  it('calls the onTouchStart attribute callback', () => {
    const onTouchStart = mock.fn();
    const { container } = renderTrigger({ attributes: { onTouchStart } });
    fireEvent.touchStart(container.firstChild);
    assert.ok(onTouchStart.mock.callCount() > 0);
  });
});

describe('handleTouchEnd()', () => {
  beforeEach(() => clearAllMocks());

  it('cancels the touch hold timeout on touch end', () => {
    useFakeTimers();
    const { container } = renderTrigger({ holdToDisplay: 500 });

    fireEvent.touchStart(container.firstChild, {
      touches: [{ pageX: 100, pageY: 200 }],
      persist: mock.fn(),
      stopPropagation: mock.fn(),
    });

    fireEvent.touchEnd(container.firstChild);
    act(() => mock.timers.tick(500));

    assert.equal(showMenu.mock.callCount(), 0);
    mock.timers.reset();
  });

  it('calls the onTouchEnd attribute callback', () => {
    const onTouchEnd = mock.fn();
    const { container } = renderTrigger({ attributes: { onTouchEnd } });
    fireEvent.touchEnd(container.firstChild);
    assert.ok(onTouchEnd.mock.callCount() > 0);
  });
});
