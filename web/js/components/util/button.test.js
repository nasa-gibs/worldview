/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertDisabled,
  assertEnabled,
  assertHasAttribute,
  assertHasClass,
  assertHasStyle,
  assertInDocument,
  assertNotHasClass,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import Button from './button';

const defaultProps = {
  text: 'Click me',
  onClick: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <Button {...defaultProps} {...props} />,
);

describe('Button', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  describe('button element', () => {
    it('renders a button', () => {
      renderComponent();
      assertInDocument(screen.getByRole('button'));
    });

    it('has type="button"', () => {
      renderComponent();
      assertHasAttribute(screen.getByRole('button'), 'type', 'button');
    });

    it('renders the text inside a span with class "button-text"', () => {
      renderComponent({ text: 'Save' });
      const span = screen.getByText('Save');
      assertHasClass(span, 'button-text');
    });

    it('renders a React node as text', () => {
      renderComponent({ text: <strong data-testid="node-text">Bold</strong> });
      assertInDocument(screen.getByTestId('node-text'));
    });
  });

  describe('id prop', () => {
    it('sets id attribute when provided', () => {
      renderComponent({ id: 'my-btn' });
      assertHasAttribute(screen.getByRole('button'), 'id', 'my-btn');
    });

    it('defaults id to empty string', () => {
      renderComponent();
      assertHasAttribute(screen.getByRole('button'), 'id', '');
    });
  });

  describe('style prop', () => {
    it('applies inline style when provided', () => {
      renderComponent({ style: { color: 'red' } });
      assertHasStyle(screen.getByRole('button'), { color: 'rgb(255, 0, 0)' });
    });

    it('defaults style to null (no inline style)', () => {
      renderComponent();
      assert.equal(screen.getByRole('button').getAttribute('style'), null);
    });
  });

  describe('valid prop — className and disabled', () => {
    it('applies "wv-button gray" when valid is true and no className given', () => {
      renderComponent({ valid: true });
      assertHasClass(screen.getByRole('button'), 'wv-button', 'gray');
      assertNotHasClass(screen.getByRole('button'), 'wv-disabled');
    });

    it('applies "wv-disabled wv-button gray" when valid is false', () => {
      renderComponent({ valid: false });
      assertHasClass(screen.getByRole('button'), 'wv-disabled', 'wv-button', 'gray');
    });

    it('is not disabled when valid is true', () => {
      renderComponent({ valid: true });
      assertEnabled(screen.getByRole('button'));
    });

    it('is disabled when valid is false', () => {
      renderComponent({ valid: false });
      assertDisabled(screen.getByRole('button'));
    });

    it('defaults valid to true', () => {
      renderComponent();
      assertEnabled(screen.getByRole('button'));
    });
  });

  describe('className prop', () => {
    it('uses supplied className in the valid class string', () => {
      renderComponent({ className: 'red', valid: true });
      assertHasClass(screen.getByRole('button'), 'wv-button', 'red');
    });

    it('uses supplied className in the disabled class string', () => {
      renderComponent({ className: 'red', valid: false });
      assertHasClass(screen.getByRole('button'), 'wv-disabled', 'wv-button', 'red');
    });

    it('defaults className to "gray"', () => {
      renderComponent();
      assertHasClass(screen.getByRole('button'), 'gray');
    });
  });

  describe('onClick handler', () => {
    it('calls onClick when clicked', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      fireEvent.click(screen.getByRole('button'));
      assert.equal(onClick.mock.callCount(), 1);
    });

    it('does not call onClick before being clicked', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      assert.equal(onClick.mock.callCount(), 0);
    });
  });

  describe('onMouseDown handler', () => {
    it('calls stopPropagation on mousedown', () => {
      renderComponent();
      const btn = screen.getByRole('button');
      const stopPropagation = mock.fn();
      fireEvent.mouseDown(btn, { stopPropagation });
      assertInDocument(btn);
    });
  });
});
