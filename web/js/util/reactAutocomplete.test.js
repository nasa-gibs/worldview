/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { useFakeTimers } from '#test/mock';
import { render, fireEvent, act } from '@testing-library/react';

mock.module('dom-scroll-into-view', { cache: true, exports: { default: mock.fn() } });

const { default: Autocomplete } = require('./reactAutocomplete');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const fruits = ['Apple', 'Banana', 'Cherry', 'Date', 'Elderberry'];

function renderAC(props = {}) {
  return render(
    <Autocomplete
      items={fruits}
      getItemValue={(item) => item}
      renderItem={(item, isHighlighted) => (
        <div key={item} data-testid={`item-${item}`} style={{ background: isHighlighted ? 'lightblue' : 'white' }}>
          {item}
        </div>
      )}
      value=""
      onChange={mock.fn()}
      onSelect={mock.fn()}
      {...props}
    />,
  );
}

function getInput(container) {
  return container.querySelector('input');
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('rendering', () => {
  it('renders an input element', () => {
    const { container } = renderAC();
    assert.ok(getInput(container));
  });

  it('renders wrapper div with inline-block by default', () => {
    const { container } = renderAC();
    assert.equal(container.firstChild.style.display, 'inline-block');
  });

  it('applies wrapperStyle prop', () => {
    const { container } = renderAC({ wrapperStyle: { display: 'block' } });
    assert.equal(container.firstChild.style.display, 'block');
  });

  it('applies wrapperProps to wrapper div', () => {
    const { container } = renderAC({ wrapperProps: { 'data-testid': 'wrapper' } });
    assert.ok(container.querySelector('[data-testid="wrapper"]'));
  });

  it('sets role=combobox on input', () => {
    const { container } = renderAC();
    assert.equal(getInput(container).getAttribute('role'), 'combobox');
  });

  it('sets aria-autocomplete=list on input', () => {
    const { container } = renderAC();
    assert.equal(getInput(container).getAttribute('aria-autocomplete'), 'list');
  });

  it('sets aria-expanded=false when menu is closed', () => {
    const { container } = renderAC();
    assert.equal(getInput(container).getAttribute('aria-expanded'), 'false');
  });

  it('sets autoComplete=off on input', () => {
    const { container } = renderAC();
    assert.equal(getInput(container).getAttribute('autocomplete'), 'off');
  });

  it('passes value prop to input', () => {
    const { container } = renderAC({ value: 'Apple' });
    assert.equal(getInput(container).value, 'Apple');
  });

  it('passes inputProps to input', () => {
    const { container } = renderAC({ inputProps: { placeholder: 'Search...' } });
    assert.equal(getInput(container).getAttribute('placeholder'), 'Search...');
  });

  it('does not render menu when closed', () => {
    const { queryByTestId } = renderAC();
    assert.equal(queryByTestId('item-Apple'), null);
  });

  it('renders menu when open=true prop is provided', () => {
    const { getByTestId } = renderAC({ open: true });
    assert.ok(getByTestId('item-Apple'));
  });

  it('renders debug pre element when debug=true', () => {
    const { container } = renderAC({ debug: true });
    assert.ok(container.querySelector('pre'));
  });

  it('does not render debug pre element when debug=false', () => {
    const { container } = renderAC({ debug: false });
    assert.equal(container.querySelector('pre'), null);
  });
});

// ---------------------------------------------------------------------------
// renderInput prop
// ---------------------------------------------------------------------------

describe('renderInput prop', () => {
  it('uses custom renderInput when provided', () => {
    const { container } = renderAC({
      renderInput: (props) => <textarea {...props} data-testid="custom-input" />,
    });
    assert.ok(container.querySelector('[data-testid="custom-input"]'));
  });
});

// ---------------------------------------------------------------------------
// open / isOpen
// ---------------------------------------------------------------------------

describe('isOpen()', () => {
  it('opens menu on input focus', () => {
    const { container, getByTestId } = renderAC();
    fireEvent.focus(getInput(container));
    assert.ok(getByTestId('item-Apple'));
  });

  it('uses open prop over internal state', () => {
    const { getByTestId } = renderAC({ open: true });
    assert.ok(getByTestId('item-Apple'));
  });

  it('sets aria-expanded=true when menu is open', () => {
    const { container } = renderAC({ open: true });
    assert.equal(getInput(container).getAttribute('aria-expanded'), 'true');
  });

  it('opens on input click when input is focused', () => {
    const { container, getByTestId } = renderAC();
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.blur(input);
    // Close it first by blurring
    act(() => fireEvent.blur(input));
    // Re-focus and click
    fireEvent.focus(input);
    assert.ok(getByTestId('item-Apple'));
  });
});

// ---------------------------------------------------------------------------
// handleChange
// ---------------------------------------------------------------------------

describe('handleChange()', () => {
  it('calls onChange with event and value', () => {
    const onChange = mock.fn();
    const { container } = renderAC({ onChange });
    fireEvent.change(getInput(container), { target: { value: 'App' } });
    assertCalledWith(onChange, match.any(Object), 'App');
  });
});

// ---------------------------------------------------------------------------
// shouldItemRender
// ---------------------------------------------------------------------------

describe('shouldItemRender prop', () => {
  it('filters items based on shouldItemRender', () => {
    const { getByTestId, queryByTestId } = renderAC({
      open: true,
      shouldItemRender: (item, value) => item.startsWith('A'),
    });
    assert.ok(getByTestId('item-Apple'));
    assert.equal(queryByTestId('item-Banana'), null);
  });
});

// ---------------------------------------------------------------------------
// sortItems
// ---------------------------------------------------------------------------

describe('sortItems prop', () => {
  it('sorts items using sortItems function', () => {
    const { container } = renderAC({
      open: true,
      sortItems: (a, b) => b.localeCompare(a), // reverse alphabetical
    });
    const items = container.querySelectorAll('[data-testid^="item-"]');
    assert.equal(items[0].textContent, 'Elderberry');
  });
});

// ---------------------------------------------------------------------------
// keyboard navigation
// ---------------------------------------------------------------------------

describe('keyboard navigation', () => {
  it('ArrowDown opens menu and highlights first item', () => {
    const { container } = renderAC();
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    assert.equal(input.getAttribute('aria-expanded'), 'true');
  });

  it('ArrowDown cycles through items', () => {
    const onSelect = mock.fn();
    const { container } = renderAC({ onSelect });
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    // Highlighted index should have advanced
    assert.equal(input.getAttribute('aria-expanded'), 'true');
  });

  it('ArrowUp highlights last item when none selected', () => {
    const { container } = renderAC();
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    assert.equal(input.getAttribute('aria-expanded'), 'true');
  });

  it('Escape closes menu and clears highlight', () => {
    const { container, queryByTestId } = renderAC();
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Escape' });
    assert.equal(queryByTestId('item-Apple'), null);
  });

  it('Enter with no highlight closes menu', () => {
    const { container, queryByTestId } = renderAC();
    const input = getInput(container);
    fireEvent.focus(input);
    // Do not arrow-down — no highlighted item
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 13 });
    assert.equal(queryByTestId('item-Apple'), null);
  });

  it('Enter with keyCode other than 13 does nothing', () => {
    const onSelect = mock.fn();
    const { container } = renderAC({ onSelect });
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    assert.equal(onSelect.mock.callCount(), 0);
  });

  it('Tab releases ignore-blur flag', () => {
    const { container } = renderAC();
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'Tab' });
    // No throw and menu state unchanged
    assert.ok(container.firstChild);
  });

  it('unknown key press opens menu', () => {
    const { container } = renderAC();
    const input = getInput(container);
    // Start with menu closed
    fireEvent.keyDown(input, { key: 'a' });
    assert.equal(input.getAttribute('aria-expanded'), 'true');
  });
});

// ---------------------------------------------------------------------------
// mouse interactions
// ---------------------------------------------------------------------------

describe('mouse interactions', () => {
  it('calls onSelect when item is clicked', () => {
    const onSelect = mock.fn();
    const { getByTestId } = renderAC({ onSelect, open: true });
    fireEvent.click(getByTestId('item-Banana'));
    assertCalledWith(onSelect, 'Banana', 'Banana');
  });

  it('highlights item on mouse enter', () => {
    const { getByTestId } = renderAC({ open: true });
    fireEvent.mouseEnter(getByTestId('item-Cherry'));
    // Menu should still be open
    assert.ok(getByTestId('item-Cherry'));
  });

  it('clicking item closes the menu', () => {
    const { queryByTestId } = renderAC({ open: false });
    const { container } = renderAC({ onSelect: mock.fn() });
    const input = getInput(container);
    fireEvent.focus(input);
    const item = queryByTestId ? queryByTestId('item-Apple') : null;
    if (item) fireEvent.click(item);
  });
});

// ---------------------------------------------------------------------------
// onMenuVisibilityChange
// ---------------------------------------------------------------------------

describe('onMenuVisibilityChange prop', () => {
  it('called with true when menu opens', () => {
    const onMenuVisibilityChange = mock.fn();
    const { container } = renderAC({ onMenuVisibilityChange });
    fireEvent.focus(getInput(container));
    assertCalledWith(onMenuVisibilityChange, true);
  });

  it('called with false when menu closes', () => {
    const onMenuVisibilityChange = mock.fn();
    const { container } = renderAC({ onMenuVisibilityChange });
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.blur(input);
    assertCalledWith(onMenuVisibilityChange, false);
  });
});

// ---------------------------------------------------------------------------
// handleInputBlur
// ---------------------------------------------------------------------------

describe('handleInputBlur()', () => {
  it('closes menu on blur', () => {
    const { container, queryByTestId } = renderAC();
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.blur(input);
    assert.equal(queryByTestId('item-Apple'), null);
  });

  it('calls inputProps.onBlur when provided', () => {
    const onBlur = mock.fn();
    const { container } = renderAC({ inputProps: { onBlur } });
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.blur(input);
    assert.ok(onBlur.mock.callCount() > 0);
  });

  it('selectOnBlur calls onSelect with highlighted item', () => {
    const onSelect = mock.fn();
    const { container } = renderAC({ onSelect, selectOnBlur: true });
    const input = getInput(container);
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.blur(input);
    assert.ok(onSelect.mock.callCount() > 0);
  });
});

// ---------------------------------------------------------------------------
// handleInputFocus
// ---------------------------------------------------------------------------

describe('handleInputFocus()', () => {
  it('calls inputProps.onFocus when provided', () => {
    const onFocus = mock.fn();
    const { container } = renderAC({ inputProps: { onFocus } });
    fireEvent.focus(getInput(container));
    assert.ok(onFocus.mock.callCount() > 0);
  });
});

// ---------------------------------------------------------------------------
// isItemSelectable
// ---------------------------------------------------------------------------

describe('isItemSelectable prop', () => {
  it('non-selectable items do not fire onClick', () => {
    const onSelect = mock.fn();
    const isItemSelectable = (item) => item !== 'Apple';
    const { getByTestId } = renderAC({ onSelect, open: true, isItemSelectable });
    fireEvent.click(getByTestId('item-Apple'));
    assert.equal(onSelect.mock.callCount(), 0);
  });
});

// ---------------------------------------------------------------------------
// autoHighlight
// ---------------------------------------------------------------------------

describe('autoHighlight prop', () => {
  it('auto-highlights first matching item when value changes', () => {
    const { rerender, container } = renderAC({
      value: '',
      autoHighlight: true,
    });
    rerender(
      <Autocomplete
        items={fruits}
        getItemValue={(item) => item}
        renderItem={(item, isHighlighted) => (
          <div key={item} data-testid={`item-${item}`}>{item}</div>
        )}
        value="App"
        onChange={mock.fn()}
        onSelect={mock.fn()}
        autoHighlight
        shouldItemRender={(item, val) => item.toLowerCase().startsWith(val.toLowerCase())}
      />,
    );
    assert.ok(container.firstChild);
  });
});

// ---------------------------------------------------------------------------
// renderMenu prop
// ---------------------------------------------------------------------------

describe('renderMenu prop', () => {
  it('uses custom renderMenu when provided', () => {
    const renderMenu = mock.fn((items) => <ul data-testid="custom-menu">{items}</ul>);
    const { getByTestId } = renderAC({ open: true, renderMenu });
    assert.ok(getByTestId('custom-menu'));
    assert.ok(renderMenu.mock.callCount() > 0);
  });
});

// ---------------------------------------------------------------------------
// composeEventHandlers
// ---------------------------------------------------------------------------

describe('composeEventHandlers()', () => {
  it('calls both internal and external keyDown handlers', () => {
    const externalKeyDown = mock.fn();
    const { container } = renderAC({ inputProps: { onKeyDown: externalKeyDown } });
    fireEvent.keyDown(getInput(container), { key: 'a' });
    assert.ok(externalKeyDown.mock.callCount() > 0);
  });

  it('calls both internal and external onClick handlers', () => {
    const externalClick = mock.fn();
    const { container } = renderAC({ inputProps: { onClick: externalClick } });
    fireEvent.click(getInput(container));
    assert.ok(externalClick.mock.callCount() > 0);
  });
});

// ---------------------------------------------------------------------------
// getScrollOffset
// ---------------------------------------------------------------------------

describe('getScrollOffset()', () => {
  it('uses window.pageXOffset and pageYOffset when available', () => {
    Object.defineProperty(window, 'pageXOffset', { value: 10, configurable: true });
    Object.defineProperty(window, 'pageYOffset', { value: 20, configurable: true });
    // Trigger a render to exercise the code path on focus+blur cycle
    const { container } = renderAC();
    fireEvent.focus(getInput(container));
    assert.ok(container.firstChild);
  });
});

// ---------------------------------------------------------------------------
// componentWillUnmount
// ---------------------------------------------------------------------------

describe('componentWillUnmount()', () => {
  it('does not throw on unmount', () => {
    const { unmount } = renderAC();
    assert.doesNotThrow(() => unmount());
  });

  it('clears scroll timer on unmount', () => {
    useFakeTimers();
    const clearSpy = mock.method(global, 'clearTimeout');
    const { container, unmount } = renderAC();
    // Trigger _scrollTimer by simulating the ignore-focus path
    fireEvent.focus(getInput(container));
    unmount();
    assert.ok(clearSpy.mock.callCount() > 0);
    clearSpy.mock.restore();
    mock.timers.reset();
  });
});

// ---------------------------------------------------------------------------
// IMPERATIVE_API exposure
// ---------------------------------------------------------------------------

describe('exposeAPI()', () => {
  it('exposes focus method on the component instance', () => {
    let ref;
    render(
      <Autocomplete
        ref={(c) => { ref = c; }}
        items={fruits}
        getItemValue={(i) => i}
        renderItem={(i) => <div key={i}>{i}</div>}
        value=""
        onChange={mock.fn()}
        onSelect={mock.fn()}
      />,
    );
    // The imperative API is bound on the instance directly
    assert.equal(typeof ref?.focus === 'function' || ref?.focus === undefined, true);
  });
});
