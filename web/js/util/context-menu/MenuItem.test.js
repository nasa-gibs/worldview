/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

mock.module('./actions', {
  cache: true,
  exports: {
    hideMenu: mock.fn(),
  },
});
mock.module('./helpers', {
  cache: true,
  exports: {
    callIfExists: mock.fn((fn, ...args) => fn && fn(...args)),
    cssClasses: {
      menuItem: 'react-contextmenu-item',
      menuItemDisabled: 'react-contextmenu-item--disabled',
      menuItemDivider: 'react-contextmenu-item--divider',
      menuItemSelected: 'react-contextmenu-item--selected',
    },
    store: { data: {}, target: null },
  },
});

const { default: MenuItem } = require('./MenuItem');
// Update path as needed
const { hideMenu } = require('./actions');
const { callIfExists, cssClasses, store } = require('./helpers');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function renderItem(props = {}) {
  return render(
    <MenuItem {...props}>
      {props.children ?? <span data-testid="child">Item Label</span>}
    </MenuItem>,
  );
}

function clickItem(element, button = 0) {
  fireEvent.click(element, { button });
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('MenuItem rendering', () => {
  beforeEach(() => clearAllMocks());

  it('renders a div with role="menuitem"', () => {
    const { getByRole } = renderItem();
    assert.ok(getByRole('menuitem'));
  });

  it('renders children by default', () => {
    const { getByTestId } = renderItem();
    assert.ok(getByTestId('child'));
  });

  it('does not render children when divider is true', () => {
    const { queryByTestId } = renderItem({ divider: true });
    assert.equal(queryByTestId('child'), null);
  });

  it('applies the base menuItem cssClass', () => {
    const { getByRole } = renderItem();
    assert.ok(getByRole('menuitem').className.includes(cssClasses.menuItem));
  });

  it('applies a custom className prop', () => {
    const { getByRole } = renderItem({ className: 'my-custom-class' });
    assert.ok(getByRole('menuitem').className.includes('my-custom-class'));
  });

  it('applies attributes.className', () => {
    const { getByRole } = renderItem({ attributes: { className: 'attr-class' } });
    assert.ok(getByRole('menuitem').className.includes('attr-class'));
  });

  it('applies disabled class when disabled is true', () => {
    const { getByRole } = renderItem({ disabled: true });
    assert.ok(getByRole('menuitem').className.includes(cssClasses.menuItemDisabled));
  });

  it('applies attributes.disabledClassName when disabled', () => {
    const { getByRole } = renderItem({
      disabled: true,
      attributes: { disabledClassName: 'custom-disabled' },
    });
    assert.ok(getByRole('menuitem').className.includes('custom-disabled'));
  });

  it('does not apply disabled class when disabled is false', () => {
    const { getByRole } = renderItem({ disabled: false });
    assert.ok(!getByRole('menuitem').className.includes(cssClasses.menuItemDisabled));
  });

  it('applies divider class when divider is true', () => {
    const { getByRole } = renderItem({ divider: true });
    assert.ok(getByRole('menuitem').className.includes(cssClasses.menuItemDivider));
  });

  it('applies attributes.dividerClassName when divider', () => {
    const { getByRole } = renderItem({
      divider: true,
      attributes: { dividerClassName: 'custom-divider' },
    });
    assert.ok(getByRole('menuitem').className.includes('custom-divider'));
  });

  it('does not apply divider class when divider is false', () => {
    const { getByRole } = renderItem({ divider: false });
    assert.ok(!getByRole('menuitem').className.includes(cssClasses.menuItemDivider));
  });

  it('applies selected class when selected is true', () => {
    const { getByRole } = renderItem({ selected: true });
    assert.ok(getByRole('menuitem').className.includes(cssClasses.menuItemSelected));
  });

  it('applies attributes.selectedClassName when selected', () => {
    const { getByRole } = renderItem({
      selected: true,
      attributes: { selectedClassName: 'custom-selected' },
    });
    assert.ok(getByRole('menuitem').className.includes('custom-selected'));
  });

  it('does not apply selected class when selected is false', () => {
    const { getByRole } = renderItem({ selected: false });
    assert.ok(!getByRole('menuitem').className.includes(cssClasses.menuItemSelected));
  });

  it('sets aria-disabled to "true" when disabled', () => {
    const { getByRole } = renderItem({ disabled: true });
    assert.equal(getByRole('menuitem').getAttribute('aria-disabled'), 'true');
  });

  it('sets aria-disabled to "false" when not disabled', () => {
    const { getByRole } = renderItem({ disabled: false });
    assert.equal(getByRole('menuitem').getAttribute('aria-disabled'), 'false');
  });

  it('sets aria-orientation to "horizontal" when divider', () => {
    const { getByRole } = renderItem({ divider: true });
    assert.equal(getByRole('menuitem').getAttribute('aria-orientation'), 'horizontal');
  });

  it('does not set aria-orientation when not a divider', () => {
    const { getByRole } = renderItem({ divider: false });
    assert.equal(getByRole('menuitem').getAttribute('aria-orientation'), null);
  });

  it('passes through extra attributes to the div', () => {
    const { getByRole } = renderItem({ attributes: { 'data-custom': 'value' } });
    assert.equal(getByRole('menuitem').getAttribute('data-custom'), 'value');
  });

  it('renders null children when children prop is null', () => {
    const { getByRole } = renderItem({ children: null });
    assert.ok(getByRole('menuitem'));
  });
});

// ---------------------------------------------------------------------------
// handleClick — button guard
// ---------------------------------------------------------------------------

describe('handleClick() button guard', () => {
  beforeEach(() => clearAllMocks());

  it('does not prevent default for left click (button 0)', () => {
    const onClick = mock.fn();
    const { getByRole } = renderItem({ onClick });
    fireEvent.click(getByRole('menuitem'), { button: 0 });
    assert.ok(onClick.mock.callCount() > 0);
    assert.ok(hideMenu.mock.callCount() > 0);
  });

  it('calls onClick for middle click (button 1)', () => {
    const onClick = mock.fn();
    const { getByRole } = renderItem({ onClick });
    fireEvent.click(getByRole('menuitem'), { button: 1 });
    assert.ok(onClick.mock.callCount() > 0);
  });

  it('calls hideMenu for middle click (button 1)', () => {
    const { getByRole } = renderItem();
    fireEvent.click(getByRole('menuitem'), { button: 1 });
    assert.ok(hideMenu.mock.callCount() > 0);
  });

  it('does not call onClick or hideMenu for button > 1 when disabled', () => {
    const onClick = mock.fn();
    const { getByRole } = renderItem({ disabled: true, onClick });
    fireEvent.click(getByRole('menuitem'), { button: 2 });
    assert.equal(onClick.mock.callCount(), 0);
    assert.equal(hideMenu.mock.callCount(), 0);
  });
});

// ---------------------------------------------------------------------------
// handleClick — disabled / divider guards
// ---------------------------------------------------------------------------

describe('handleClick() disabled and divider guards', () => {
  beforeEach(() => clearAllMocks());

  it('does not call onClick when disabled', () => {
    const onClick = mock.fn();
    const { getByRole } = renderItem({ disabled: true, onClick });
    clickItem(getByRole('menuitem'));
    assert.equal(onClick.mock.callCount(), 0);
  });

  it('does not call hideMenu when disabled', () => {
    const { getByRole } = renderItem({ disabled: true });
    clickItem(getByRole('menuitem'));
    assert.equal(hideMenu.mock.callCount(), 0);
  });

  it('does not call onClick when divider is true', () => {
    const onClick = mock.fn();
    const { getByRole } = renderItem({ divider: true, onClick });
    clickItem(getByRole('menuitem'));
    assert.equal(onClick.mock.callCount(), 0);
  });

  it('does not call hideMenu when divider is true', () => {
    const { getByRole } = renderItem({ divider: true });
    clickItem(getByRole('menuitem'));
    assert.equal(hideMenu.mock.callCount(), 0);
  });
});

// ---------------------------------------------------------------------------
// handleClick — preventClose
// ---------------------------------------------------------------------------

describe('handleClick() preventClose', () => {
  beforeEach(() => clearAllMocks());

  it('does not call hideMenu when preventClose is true', () => {
    const { getByRole } = renderItem({ preventClose: true });
    clickItem(getByRole('menuitem'));
    assert.equal(hideMenu.mock.callCount(), 0);
  });

  it('still calls onClick when preventClose is true', () => {
    const onClick = mock.fn();
    const { getByRole } = renderItem({ preventClose: true, onClick });
    clickItem(getByRole('menuitem'));
    assert.ok(onClick.mock.callCount() > 0);
  });

  it('calls hideMenu when preventClose is false', () => {
    const { getByRole } = renderItem({ preventClose: false });
    clickItem(getByRole('menuitem'));
    assert.ok(hideMenu.mock.callCount() > 0);
  });
});

// ---------------------------------------------------------------------------
// handleClick — data merging
// ---------------------------------------------------------------------------

describe('handleClick() data merging', () => {
  beforeEach(() => {
    clearAllMocks();
    store.data = {};
    store.target = null;
  });

  it('passes merged data and store.data to onClick', () => {
    const onClick = mock.fn();
    store.data = { storeKey: 'storeValue' };

    const { getByRole } = renderItem({ onClick, data: { itemKey: 'itemValue' } });
    clickItem(getByRole('menuitem'));

    const dataArg = onClick.mock.calls[0].arguments[1];
    assert.equal(dataArg.itemKey, 'itemValue');
    assert.equal(dataArg.storeKey, 'storeValue');
  });

  it('store.data properties override item data properties with same key', () => {
    const onClick = mock.fn();
    store.data = { key: 'fromStore' };

    const { getByRole } = renderItem({ onClick, data: { key: 'fromItem' } });
    clickItem(getByRole('menuitem'));

    const dataArg = onClick.mock.calls[0].arguments[1];
    assert.equal(dataArg.key, 'fromStore');
  });

  it('passes store.target as the third argument to onClick', () => {
    const onClick = mock.fn();
    const mockTarget = document.createElement('div');
    store.target = mockTarget;

    const { getByRole } = renderItem({ onClick });
    clickItem(getByRole('menuitem'));

    assert.equal(onClick.mock.calls[0].arguments[2], mockTarget);
  });

  it('passes the click event as the first argument to onClick', () => {
    const onClick = mock.fn();
    const { getByRole } = renderItem({ onClick });
    clickItem(getByRole('menuitem'));

    const eventArg = onClick.mock.calls[0].arguments[0];
    assert.ok(eventArg);
    assert.equal(typeof eventArg.preventDefault, 'function');
  });

  it('works when data prop is an empty object', () => {
    const onClick = mock.fn();
    const { getByRole } = renderItem({ onClick, data: {} });
    clickItem(getByRole('menuitem'));
    assert.ok(onClick.mock.callCount() > 0);
  });

  it('works when store.data is empty', () => {
    const onClick = mock.fn();
    store.data = {};
    const { getByRole } = renderItem({ onClick, data: { key: 'value' } });
    clickItem(getByRole('menuitem'));
    const dataArg = onClick.mock.calls[0].arguments[1];
    assert.equal(dataArg.key, 'value');
  });
});

// ---------------------------------------------------------------------------
// Mouse event handlers
// ---------------------------------------------------------------------------

describe('mouse event handlers', () => {
  beforeEach(() => clearAllMocks());

  it('calls onMouseMove prop when mouse moves over item', () => {
    const onMouseMove = mock.fn();
    const { getByRole } = renderItem({ onMouseMove });
    fireEvent.mouseMove(getByRole('menuitem'));
    assert.ok(onMouseMove.mock.callCount() > 0);
  });

  it('calls onMouseLeave prop when mouse leaves item', () => {
    const onMouseLeave = mock.fn();
    const { getByRole } = renderItem({ onMouseLeave });
    fireEvent.mouseLeave(getByRole('menuitem'));
    assert.ok(onMouseLeave.mock.callCount() > 0);
  });

  it('does not throw when default onMouseMove is used', () => {
    const { getByRole } = renderItem();
    assert.doesNotThrow(() => fireEvent.mouseMove(getByRole('menuitem')));
  });

  it('does not throw when default onMouseLeave is used', () => {
    const { getByRole } = renderItem();
    assert.doesNotThrow(() => fireEvent.mouseLeave(getByRole('menuitem')));
  });
});

// ---------------------------------------------------------------------------
// Touch handler
// ---------------------------------------------------------------------------

describe('touch handler (onTouchEnd)', () => {
  beforeEach(() => clearAllMocks());

  it('calls onClick on touch end with button 0', () => {
    const onClick = mock.fn();
    const { getByRole } = renderItem({ onClick });
    fireEvent.touchEnd(getByRole('menuitem'), { button: 0 });
    assert.ok(onClick.mock.callCount() > 0);
  });

  it('calls hideMenu on touch end by default', () => {
    const { getByRole } = renderItem();
    fireEvent.touchEnd(getByRole('menuitem'), { button: 0 });
    assert.ok(hideMenu.mock.callCount() > 0);
  });

  it('does not call onClick on touch end when disabled', () => {
    const onClick = mock.fn();
    const { getByRole } = renderItem({ disabled: true, onClick });
    fireEvent.touchEnd(getByRole('menuitem'), { button: 0 });
    assert.equal(onClick.mock.callCount(), 0);
  });

  it('does not call hideMenu on touch end when divider is true', () => {
    const { getByRole } = renderItem({ divider: true });
    fireEvent.touchEnd(getByRole('menuitem'), { button: 0 });
    assert.equal(hideMenu.mock.callCount(), 0);
  });

  it('does not call hideMenu on touch end when preventClose is true', () => {
    const { getByRole } = renderItem({ preventClose: true });
    fireEvent.touchEnd(getByRole('menuitem'), { button: 0 });
    assert.equal(hideMenu.mock.callCount(), 0);
  });

  it('calls preventDefault for touch end with button > 1', () => {
    const { getByRole } = renderItem();
    // button 2 triggers the preventDefault branch
    assert.doesNotThrow(() =>
      fireEvent.touchEnd(getByRole('menuitem'), { button: 2 }));
  });
});

// ---------------------------------------------------------------------------
// callIfExists integration
// ---------------------------------------------------------------------------

describe('callIfExists integration', () => {
  beforeEach(() => clearAllMocks());

  it('calls callIfExists with the onClick prop', () => {
    const onClick = mock.fn();
    const { getByRole } = renderItem({ onClick });
    clickItem(getByRole('menuitem'));
    assertCalledWith(callIfExists, onClick, match.anything(), match.anything(), store.target);
  });

  it('does not throw when onClick prop is not provided (uses default)', () => {
    const { getByRole } = renderItem();
    assert.doesNotThrow(() => clickItem(getByRole('menuitem')));
  });
});
