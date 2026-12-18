/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasAttribute,
  assertHasClass,
  assertHasStyle,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { useFakeTimers } from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Alert: ({ children, isOpen, id, className }) => (
      isOpen
        ? <div data-testid="alert" id={id} className={className}>{children}</div>
        : null
    ),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, className }) => (
      <span data-testid={`fa-${icon}`} className={className} />
    ),
  },
});

const { default: AlertUtil } = require('./alert');

const defaultProps = {
  id: 'test-alert',
  isOpen: true,
  message: 'Test message',
  messageTitle: 'Test title',
  noPortal: true,
};

const renderComponent = (props = {}) => render(
  <AlertUtil {...defaultProps} {...props} />,
);

beforeEach(() => {
  useFakeTimers();
  // Ensure no portal container exists unless the test creates one
  const existing = document.getElementById('wv-alert-container');
  if (existing) existing.remove();
});

afterEach(() => {
  mock.timers.runAll();
  mock.timers.reset();
  const container = document.getElementById('wv-alert-container');
  if (container) container.remove();
});

describe('AlertUtil', () => {
  describe('render — noPortal=true', () => {
    it('renders the Alert when isOpen=true', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('alert'));
    });

    it('does not render the Alert when isOpen=false', () => {
      renderComponent({ isOpen: false });
      assertNotInDocument(screen.queryByTestId('alert'));
    });

    it('renders the alert-content div', () => {
      renderComponent();
      assertInDocument(screen.getByRole('alertdialog'));
    });

    it('renders messageTitle', () => {
      renderComponent({ messageTitle: 'Warning!' });
      assertInDocument(screen.getByText('Warning!'));
    });

    it('renders message', () => {
      renderComponent({ message: 'Something went wrong.' });
      assertInDocument(screen.getByText('Something went wrong.'));
    });

    it('applies wv-alert className to the Alert', () => {
      renderComponent();
      assertHasClass(screen.getByTestId('alert'), 'wv-alert');
    });

    it('passes the id prop to the Alert', () => {
      renderComponent({ id: 'my-alert' });
      assertInDocument(document.getElementById('my-alert'));
    });

    it('passes the title prop to the alert-content div', () => {
      renderComponent({ title: 'Hover tip' });
      assertHasAttribute(screen.getByRole('alertdialog'), 'title', 'Hover tip');
    });
  });

  describe('icon', () => {
    it('renders the default exclamation-triangle icon when icon prop is empty', () => {
      renderComponent({ icon: '' });
      assertInDocument(screen.getByTestId('fa-exclamation-triangle'));
    });

    it('renders the supplied icon when icon prop is set', () => {
      renderComponent({ icon: 'info-circle' });
      assertInDocument(screen.getByTestId('fa-info-circle'));
      assertNotInDocument(screen.queryByTestId('fa-exclamation-triangle'));
    });

    it('icon has wv-alert-icon class', () => {
      renderComponent();
      assertHasClass(screen.getByTestId('fa-exclamation-triangle'), 'wv-alert-icon');
    });
  });

  describe('paddingRight — onDismiss presence', () => {
    it('sets paddingRight=8 when onDismiss is not provided', () => {
      renderComponent({ onDismiss: undefined });
      assertHasStyle(screen.getByRole('alertdialog'), { paddingRight: '8px' });
    });

    it('sets paddingRight=5 when onDismiss is provided', () => {
      renderComponent({ onDismiss: mock.fn() });
      assertHasStyle(screen.getByRole('alertdialog'), { paddingRight: '5px' });
    });
  });

  describe('close button — onDismiss', () => {
    it('does not render the close button when onDismiss is absent', () => {
      renderComponent({ onDismiss: undefined });
      assertNotInDocument(screen.queryByRole('button'));
    });

    it('renders the close button when onDismiss is provided', () => {
      renderComponent({ onDismiss: mock.fn() });
      assertInDocument(screen.getByRole('button'));
    });

    it('close button id is "<id>-close"', () => {
      renderComponent({ id: 'my-alert', onDismiss: mock.fn() });
      assertInDocument(document.getElementById('my-alert-close'));
    });

    it('close button has close-alert class', () => {
      renderComponent({ onDismiss: mock.fn() });
      assertHasClass(screen.getByRole('button'), 'close-alert');
    });

    it('renders the times icon inside the close button', () => {
      renderComponent({ onDismiss: mock.fn() });
      assertInDocument(screen.getByTestId('fa-times'));
    });
  });

  describe('closeAlert()', () => {
    it('calls onDismiss when close button is clicked', () => {
      const onDismiss = mock.fn();
      renderComponent({ onDismiss });
      act(() => { fireEvent.click(screen.getByRole('button')); });
      assert.equal(onDismiss.mock.callCount(), 1);
    });

    it('hides the alert after close button is clicked', () => {
      const onDismiss = mock.fn();
      renderComponent({ onDismiss });
      act(() => { fireEvent.click(screen.getByRole('button')); });
      assertNotInDocument(screen.queryByTestId('alert'));
    });
  });

  describe('onClick on alertdialog', () => {
    it('calls onClick prop when the alert-content area is clicked', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      act(() => { fireEvent.click(screen.getByRole('alertdialog')); });
      assert.equal(onClick.mock.callCount(), 1);
    });
  });

  describe('timeout auto-dismiss', () => {
    it('calls onDismiss after the timeout elapses', () => {
      const onDismiss = mock.fn();
      renderComponent({ timeout: 3000, onDismiss });
      assert.equal(onDismiss.mock.callCount(), 0);
      act(() => { mock.timers.tick(3000); });
      assert.equal(onDismiss.mock.callCount(), 1);
    });

    it('does not call onDismiss before timeout elapses', () => {
      const onDismiss = mock.fn();
      renderComponent({ timeout: 3000, onDismiss });
      act(() => { mock.timers.tick(2999); });
      assert.equal(onDismiss.mock.callCount(), 0);
    });

    it('does not set a timeout when timeout prop is absent', () => {
      const onDismiss = mock.fn();
      renderComponent({ onDismiss });
      act(() => { mock.timers.tick(99999); });
      assert.equal(onDismiss.mock.callCount(), 0);
    });

    it('does not set a timeout when onDismiss is absent', () => {
      // Should not throw even with a timeout value but no onDismiss
      assert.doesNotThrow(() => renderComponent({ timeout: 1000 }));
      act(() => { mock.timers.tick(1000); });
    });
  });

  describe('componentWillUnmount — clears timeout', () => {
    it('clears pending timeout on unmount without errors', () => {
      const onDismiss = mock.fn();
      const { unmount } = renderComponent({ timeout: 5000, onDismiss });
      act(() => { unmount(); });
      act(() => { mock.timers.runAll(); });
      assert.equal(onDismiss.mock.callCount(), 0);
    });

    it('unmounts cleanly when no timeout was set', () => {
      const { unmount } = renderComponent();
      assert.doesNotThrow(() => act(() => { unmount(); }));
    });
  });

  describe('portal rendering', () => {
    it('renders into the wv-alert-container portal when noPortal=false and container exists', () => {
      const portalContainer = document.createElement('div');
      portalContainer.id = 'wv-alert-container';
      document.body.appendChild(portalContainer);

      renderComponent({ noPortal: false });

      assertInDocument(portalContainer.querySelector('[data-testid="alert"]'));
    });

    it('falls back to inline render when noPortal=false but container is absent', () => {
      // No portal container in DOM
      const { container } = renderComponent({ noPortal: false });
      assertInDocument(container.querySelector('[data-testid="alert"]'));
    });

    it('renders inline (noPortal=true) regardless of portal container presence', () => {
      const portalContainer = document.createElement('div');
      portalContainer.id = 'wv-alert-container';
      document.body.appendChild(portalContainer);

      const { container } = renderComponent({ noPortal: true });
      assertInDocument(container.querySelector('[data-testid="alert"]'));
      assertNotInDocument(portalContainer.querySelector('[data-testid="alert"]'));
    });
  });
});
