import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  callIfExists,
  hasOwnProp,
  uniqueId,
  cssClasses,
  store,
  canUseDOM,
} from './helpers'; // Update path as needed

// ---------------------------------------------------------------------------
// callIfExists
// ---------------------------------------------------------------------------

describe('callIfExists()', () => {
  it('calls the function when it is a function', () => {
    const fn = mock.fn();
    callIfExists(fn);
    assert.equal(fn.mock.callCount(), 1);
  });

  it('passes all additional arguments to the function', () => {
    const fn = mock.fn();
    callIfExists(fn, 'a', 'b', 'c');
    assertCalledWith(fn, 'a', 'b', 'c');
  });

  it('returns the result of the function call', () => {
    const fn = mock.fn(() => 42);
    const result = callIfExists(fn);
    assert.equal(result, 42);
  });

  it('returns false when func is not a function', () => {
    assert.equal(callIfExists(null), false);
    assert.equal(callIfExists(undefined), false);
    assert.equal(callIfExists(42), false);
    assert.equal(callIfExists('string'), false);
    assert.equal(callIfExists({}), false);
  });

  it('does not throw when func is null', () => {
    assert.doesNotThrow(() => callIfExists(null));
  });

  it('does not throw when func is undefined', () => {
    assert.doesNotThrow(() => callIfExists(undefined));
  });

  it('handles functions that return falsy values', () => {
    assert.equal(callIfExists(() => 0), 0);
    assert.equal(callIfExists(() => ''), '');
    assert.equal(callIfExists(() => null), null);
    assert.equal(callIfExists(() => false), false);
  });
});

// ---------------------------------------------------------------------------
// hasOwnProp
// ---------------------------------------------------------------------------

describe('hasOwnProp()', () => {
  it('returns true for a direct own property', () => {
    const obj = { key: 'value' };
    assert.equal(hasOwnProp(obj, 'key'), true);
  });

  it('returns false for an inherited property', () => {
    const parent = { inherited: true };
    const child = Object.create(parent);
    assert.equal(hasOwnProp(child, 'inherited'), false);
  });

  it('returns false for a property that does not exist', () => {
    assert.equal(hasOwnProp({}, 'missing'), false);
  });

  it('returns true for a property with an undefined value', () => {
    const obj = { key: undefined };
    assert.equal(hasOwnProp(obj, 'key'), true);
  });

  it('returns true for a property with a falsy value', () => {
    const obj = { key: null };
    assert.equal(hasOwnProp(obj, 'key'), true);
  });

  it('works correctly with objects that have a custom hasOwnProperty', () => {
    const obj = { hasOwnProperty: () => false, realProp: true };
    // Uses Object.prototype.hasOwnProperty so custom override is ignored
    assert.equal(hasOwnProp(obj, 'realProp'), true);
  });
});

// ---------------------------------------------------------------------------
// uniqueId
// ---------------------------------------------------------------------------

describe('uniqueId()', () => {
  it('returns a string', () => {
    assert.equal(typeof uniqueId(), 'string');
  });

  it('returns a non-empty string', () => {
    assert.ok(uniqueId().length > 0);
  });

  it('returns different values on successive calls', () => {
    const ids = new Set(Array.from({ length: 100 }, () => uniqueId()));
    // Allow for a tiny collision probability — at least 95 unique out of 100
    assert.ok(ids.size > 95);
  });

  it('returns a string derived from base-36', () => {
    const id = uniqueId();
    // base-36 characters: 0-9 and a-z
    assert.match(id, /^[0-9a-z]+$/);
  });
});

// ---------------------------------------------------------------------------
// cssClasses
// ---------------------------------------------------------------------------

describe('cssClasses', () => {
  it('is an object', () => {
    assert.equal(typeof cssClasses, 'object');
  });

  it('has the correct menu class', () => {
    assert.equal(cssClasses.menu, 'react-contextmenu');
  });

  it('has the correct menuVisible class', () => {
    assert.equal(cssClasses.menuVisible, 'react-contextmenu--visible');
  });

  it('has the correct menuWrapper class', () => {
    assert.equal(cssClasses.menuWrapper, 'react-contextmenu-wrapper');
  });

  it('has the correct menuItem class', () => {
    assert.equal(cssClasses.menuItem, 'react-contextmenu-item');
  });

  it('has the correct menuItemActive class', () => {
    assert.equal(cssClasses.menuItemActive, 'react-contextmenu-item--active');
  });

  it('has the correct menuItemDisabled class', () => {
    assert.equal(cssClasses.menuItemDisabled, 'react-contextmenu-item--disabled');
  });

  it('has the correct menuItemDivider class', () => {
    assert.equal(cssClasses.menuItemDivider, 'react-contextmenu-item--divider');
  });

  it('has the correct menuItemSelected class', () => {
    assert.equal(cssClasses.menuItemSelected, 'react-contextmenu-item--selected');
  });

  it('has the correct subMenu class', () => {
    assert.equal(cssClasses.subMenu, 'react-contextmenu-submenu');
  });

  it('has exactly 9 class entries', () => {
    assert.equal(Object.keys(cssClasses).length, 9);
  });
});

// ---------------------------------------------------------------------------
// store
// ---------------------------------------------------------------------------

describe('store', () => {
  it('is an object', () => {
    assert.equal(typeof store, 'object');
  });

  it('is initially empty', () => {
    assert.deepEqual(store, {});
  });

  it('can have properties assigned to it', () => {
    store.testKey = 'testValue';
    assert.equal(store.testKey, 'testValue');
    delete store.testKey;
  });
});

// ---------------------------------------------------------------------------
// canUseDOM
// ---------------------------------------------------------------------------

describe('canUseDOM', () => {
  it('is a boolean', () => {
    assert.equal(typeof canUseDOM, 'boolean');
  });

  it('is true in a jsdom environment (window and document are available)', () => {
    // Jest runs in jsdom by default, so window and document.createElement exist
    assert.equal(canUseDOM, true);
  });
});
