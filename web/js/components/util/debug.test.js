import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertEmptyDOMElement } from '#test/dom';
import { render } from '@testing-library/react';
import Debug from './debug';

// Suppress the expected error boundary console output for the throw test
const suppressError = () => {};

describe('Debug', () => {
  describe('normal render', () => {
    it('renders without throwing when showError is false', () => {
      assert.doesNotThrow(() => render(<Debug parameters={{ showError: false }} />));
    });

    it('renders without throwing when showError is absent', () => {
      assert.doesNotThrow(() => render(<Debug parameters={{}} />));
    });

    it('returns empty string (renders nothing visible)', () => {
      const { container } = render(<Debug parameters={{}} />);
      assertEmptyDOMElement(container);
    });
  });

  describe('error path', () => {
    it('throws an Error when showError is true', () => {
      const spy = mock.method(console, 'error', suppressError);
      assert.throws(() => render(<Debug parameters={{ showError: true }} />), /this is a test error/);
      spy.mock.restore();
    });

    it('thrown error is an instance of Error', () => {
      const spy = mock.method(console, 'error', suppressError);
      let caught;
      try {
        render(<Debug parameters={{ showError: true }} />);
      } catch (e) {
        caught = e;
      }
      assert.ok(caught instanceof Error);
      spy.mock.restore();
    });
  });
});
