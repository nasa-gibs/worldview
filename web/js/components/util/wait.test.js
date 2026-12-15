/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasAttribute,
  assertHasClass,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('./button', {
  cache: true,
  exports: {
    default: function MockButton({ text, onClick, id, className }) {
      return (
        <button
          type="button"
          data-testid="cancel-button"
          id={id}
          className={className}
          onClick={onClick}
        >
          {text}
        </button>
      );
    },
  },
});

const { default: Wait } = require('./wait');

const defaultProps = {
  statusText: 'Loading...',
  onCancel: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <Wait {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
});

describe('Wait', () => {
  describe('portal target', () => {
    it('renders into .wv-content when it exists in the document', () => {
      const wvContent = document.createElement('div');
      wvContent.className = 'wv-content';
      document.body.appendChild(wvContent);

      renderComponent();

      assertInDocument(wvContent.querySelector('.wv-wait-progress-overlay'));

      wvContent.remove();
    });

    it('falls back to document.body when .wv-content does not exist', () => {
      renderComponent();
      assertInDocument(document.body.querySelector('.wv-wait-progress-overlay'));
    });
  });

  describe('structure', () => {
    it('renders the overlay wrapper', () => {
      const { baseElement } = renderComponent();
      assertInDocument(baseElement.querySelector('.wv-wait-progress-overlay'));
    });

    it('renders an open dialog element', () => {
      renderComponent();
      const dialog = document.querySelector('.wv-wait-progress-dialog');
      assertInDocument(dialog);
      assertHasAttribute(dialog, 'open');
    });

    it('renders the progress message container', () => {
      renderComponent();
      assertInDocument(document.querySelector('.wv-wait-progress-message'));
    });

    it('renders statusText inside the message span', () => {
      renderComponent({ statusText: 'Please wait...' });
      assertInDocument(screen.getByText('Please wait...'));
    });

    it('renders empty statusText when not provided', () => {
      renderComponent({ statusText: '' });
      assert.equal(document.querySelector('.wv-wait-progress-message span').textContent, '');
    });
  });

  describe('Cancel button — complete=false (default)', () => {
    it('renders the Cancel button when complete=false', () => {
      renderComponent({ complete: false });
      assertInDocument(screen.getByTestId('cancel-button'));
    });

    it('Cancel button has id="wv-wait-cancel-button"', () => {
      renderComponent({ complete: false });
      assertInDocument(document.getElementById('wv-wait-cancel-button'));
    });

    it('Cancel button has class "wv-button gray"', () => {
      renderComponent({ complete: false });
      assertHasClass(screen.getByTestId('cancel-button'), 'wv-button', 'gray');
    });

    it('calls onCancel when Cancel button is clicked', () => {
      const onCancel = mock.fn();
      renderComponent({ complete: false, onCancel });
      fireEvent.click(screen.getByTestId('cancel-button'));
      assert.equal(onCancel.mock.callCount(), 1);
    });
  });

  describe('Cancel button — complete=true', () => {
    it('does not render the Cancel button when complete=true', () => {
      renderComponent({ complete: true });
      assertNotInDocument(screen.queryByTestId('cancel-button'));
    });
  });
});
