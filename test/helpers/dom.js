// DOM assertions for node:test, following the semantics of the
// @testing-library/jest-dom matchers they replace.
import assert from 'node:assert/strict';
import { equals } from './assert';

const describe = (el) => {
  if (!el) return String(el);
  if (el.nodeType !== 1) return el.nodeName ?? String(el);
  const html = el.outerHTML;
  return html.length > 300 ? `${html.slice(0, 300)}…` : html;
};

function check (pass, message) {
  if (!pass) {
    throw new assert.AssertionError({ message, operator: 'dom', stackStartFn: check });
  }
}

const assertElement = (el) => {
  check(el && typeof el.nodeType === 'number', `Expected a DOM node, received ${describe(el)}`);
};

const inDocument = (el) => el.ownerDocument?.contains(el) ?? false;

const classesOf = (args) => args.flatMap((names) => String(names).split(/\s+/)).filter(Boolean);

const normalize = (text) => text.replace(/\s+/g, ' ').trim();

const textMatches = (text, expected) => (
  expected instanceof RegExp ? expected.test(text) : text.includes(String(expected))
);

/** The node is attached to its document. */
export function assertInDocument (el) {
  assertElement(el);
  check(inDocument(el), `Expected element to be in the document: ${describe(el)}`);
}

/** The node is null/undefined or not attached to a document. */
export function assertNotInDocument (el) {
  check(!el || !inDocument(el), `Expected element not to be in the document: ${describe(el)}`);
}

/** The element has every given class (space-separated lists allowed), or any class if none are given. */
export function assertHasClass (el, ...classNames) {
  assertElement(el);
  const expected = classesOf(classNames);
  const pass = expected.length
    ? expected.every((name) => el.classList.contains(name))
    : el.classList.length > 0;
  check(pass, `Expected element to have class "${expected.join(' ')}", it has "${el.className}": ${describe(el)}`);
}

/** The element lacks at least one of the given classes, or has no class if none are given. */
export function assertNotHasClass (el, ...classNames) {
  assertElement(el);
  const expected = classesOf(classNames);
  const pass = expected.length
    ? !expected.every((name) => el.classList.contains(name))
    : el.classList.length === 0;
  check(pass, `Expected element not to have class "${expected.join(' ')}": ${describe(el)}`);
}

/** The element has the attribute, with the given value if one is passed. */
export function assertHasAttribute (el, name, ...value) {
  assertElement(el);
  const has = el.hasAttribute(name);
  const pass = has && (!value.length || equals(el.getAttribute(name), value[0]));
  check(pass, value.length
    ? `Expected attribute ${name}=${JSON.stringify(value[0])}, got ${has ? JSON.stringify(el.getAttribute(name)) : 'no attribute'}: ${describe(el)}`
    : `Expected element to have attribute "${name}": ${describe(el)}`);
}

/** The element lacks the attribute (or, given a value, doesn't have that value). */
export function assertNotHasAttribute (el, name, ...value) {
  assertElement(el);
  const has = el.hasAttribute(name);
  const pass = !has || (value.length > 0 && !equals(el.getAttribute(name), value[0]));
  check(pass, `Expected element not to have attribute "${name}"${value.length ? `=${JSON.stringify(value[0])}` : ''}: ${describe(el)}`);
}

/** The element's text (whitespace collapsed) contains the string or matches the RegExp. */
export function assertHasTextContent (el, expected, { normalizeWhitespace = true } = {}) {
  assertElement(el);
  const text = normalizeWhitespace ? normalize(el.textContent) : el.textContent;
  const pass = expected === '' ? text === '' : textMatches(text, expected);
  check(pass, `Expected text ${expected instanceof RegExp ? expected : JSON.stringify(expected)}, got ${JSON.stringify(text)}`);
}

/** The element's text doesn't contain the string or match the RegExp. */
export function assertNotHasTextContent (el, expected, { normalizeWhitespace = true } = {}) {
  assertElement(el);
  const text = normalizeWhitespace ? normalize(el.textContent) : el.textContent;
  const pass = expected === '' ? text !== '' : !textMatches(text, expected);
  check(pass, `Expected text not to match ${expected instanceof RegExp ? expected : JSON.stringify(expected)}, got ${JSON.stringify(text)}`);
}

function styleMismatches (el, css) {
  const sandbox = el.ownerDocument.createElement('div');
  if (typeof css === 'string') {
    sandbox.style.cssText = css;
  } else {
    for (const [prop, value] of Object.entries(css)) {
      if (prop.startsWith('--')) sandbox.style.setProperty(prop, value);
      else sandbox.style[prop] = value;
    }
  }
  const computed = el.ownerDocument.defaultView.getComputedStyle(el);
  const expected = Array.from(sandbox.style, (prop) => [prop, sandbox.style.getPropertyValue(prop)]);
  return {
    expected,
    mismatched: expected.filter(([prop, value]) => computed.getPropertyValue(prop) !== value)
      .map(([prop, value]) => `${prop}: expected "${value}", got "${computed.getPropertyValue(prop)}"`),
  };
}

/** The element's computed style includes the declarations (CSS string or style object). */
export function assertHasStyle (el, css) {
  assertElement(el);
  const { expected, mismatched } = styleMismatches(el, css);
  check(expected.length > 0, `No valid CSS declarations in ${JSON.stringify(css)}`);
  check(!mismatched.length, `Style mismatch:\n  ${mismatched.join('\n  ')}\n${describe(el)}`);
}

/** At least one of the declarations doesn't apply to the element. */
export function assertNotHasStyle (el, css) {
  assertElement(el);
  const { mismatched } = styleMismatches(el, css);
  check(mismatched.length > 0, `Expected element not to have style ${JSON.stringify(css)}: ${describe(el)}`);
}

/** The form control is disabled (directly or through a disabled fieldset). */
export function assertDisabled (el) {
  assertElement(el);
  check(el.matches(':disabled'), `Expected element to be disabled: ${describe(el)}`);
}

/** The element is not disabled. */
export function assertEnabled (el) {
  assertElement(el);
  check(!el.matches(':disabled'), `Expected element to be enabled: ${describe(el)}`);
}

function isChecked (el) {
  if (el.tagName === 'INPUT' && ['checkbox', 'radio'].includes(el.type)) return el.checked;
  const role = el.getAttribute('role');
  if (['checkbox', 'radio', 'switch', 'menuitemcheckbox', 'menuitemradio'].includes(role)) {
    return el.getAttribute('aria-checked') === 'true';
  }
  throw new assert.AssertionError({ message: `Only checkboxes, radios and switches can be checked: ${describe(el)}` });
}

/** The checkbox, radio or switch is checked. */
export function assertChecked (el) {
  assertElement(el);
  check(isChecked(el), `Expected element to be checked: ${describe(el)}`);
}

/** The checkbox, radio or switch is not checked. */
export function assertNotChecked (el) {
  assertElement(el);
  check(!isChecked(el), `Expected element not to be checked: ${describe(el)}`);
}

function valueOf (el) {
  if (el.tagName === 'SELECT' && el.multiple) return Array.from(el.selectedOptions, (o) => o.value);
  if (el.tagName === 'INPUT' && el.type === 'number') {
    return el.value === '' ? null : Number(el.value);
  }
  return el.value;
}

/** The form control's value equals `expected` (numbers for number inputs). */
export function assertHasValue (el, expected) {
  assertElement(el);
  const value = valueOf(el);
  check(equals(value, expected), `Expected value ${JSON.stringify(expected)}, got ${JSON.stringify(value)}: ${describe(el)}`);
}

function isVisible (el) {
  if (!inDocument(el)) return false;
  const view = el.ownerDocument.defaultView;
  for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
    const style = view.getComputedStyle(node);
    if (node.hasAttribute('hidden') || style.display === 'none' ||
      ['hidden', 'collapse'].includes(style.visibility) || style.opacity === '0') {
      return false;
    }
    const details = node.parentElement;
    if (details?.tagName === 'DETAILS' && !details.open && node.tagName !== 'SUMMARY') return false;
  }
  return true;
}

/** The element is in the document and nothing hides it or its ancestors. */
export function assertVisible (el) {
  assertElement(el);
  check(isVisible(el), `Expected element to be visible: ${describe(el)}`);
}

/** The element is hidden or detached. */
export function assertNotVisible (el) {
  assertElement(el);
  check(!isVisible(el), `Expected element not to be visible: ${describe(el)}`);
}

/** The element has no child nodes other than comments. */
export function assertEmptyDOMElement (el) {
  assertElement(el);
  const empty = Array.from(el.childNodes).every((node) => node.nodeType === 8);
  check(empty, `Expected element to be empty: ${describe(el)}`);
}

/** `container` contains `el`. */
export function assertContainsElement (container, el) {
  assertElement(container);
  check(Boolean(el) && container.contains(el), `Expected ${describe(container)} to contain ${describe(el)}`);
}
