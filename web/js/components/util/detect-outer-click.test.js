/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, act } from '@testing-library/react';
import OutsideAlerter from './detect-outer-click';

const defaultProps = {
  onClick: mock.fn(),
};

const renderComponent = (props = {}, children = <span data-testid="inner">inside</span>) => render(
  <OutsideAlerter {...defaultProps} {...props}>
    {children}
  </OutsideAlerter>,
);

beforeEach(() => {
  clearAllMocks();
  const existing = document.getElementById('wv-map');
  if (existing) existing.remove();
});

afterEach(() => {
  const existing = document.getElementById('wv-map');
  if (existing) existing.remove();
});

describe('OutsideAlerter', () => {
  describe('render', () => {
    it('renders a wrapper div', () => {
      renderComponent();
      assert.equal(screen.getByTestId('inner').parentElement.tagName, 'DIV');
    });

    it('renders children inside the wrapper', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('inner'));
    });
  });

  describe('componentDidMount — event listeners', () => {
    it('adds mousedown listener to document on mount', () => {
      const addSpy = mock.method(document, 'addEventListener');
      renderComponent();
      assertCalledWith(addSpy, 'mousedown', match.any(Function));
      addSpy.mock.restore();
    });

    it('adds touchstart listener to document on mount', () => {
      const addSpy = mock.method(document, 'addEventListener');
      renderComponent();
      assertCalledWith(addSpy, 'touchstart', match.any(Function));
      addSpy.mock.restore();
    });

    it('adds mousedown listener to #wv-map when it exists', () => {
      const mapEl = document.createElement('div');
      mapEl.setAttribute('id', 'wv-map');
      document.body.appendChild(mapEl);
      const mapAddSpy = mock.method(mapEl, 'addEventListener');

      renderComponent();

      assertCalledWith(mapAddSpy, 'mousedown', match.any(Function));
    });

    it('does not throw when #wv-map is absent', () => {
      assert.doesNotThrow(() => renderComponent());
    });
  });

  describe('componentWillUnmount — event listeners', () => {
    it('removes mousedown listener from document on unmount', () => {
      const removeSpy = mock.method(document, 'removeEventListener');
      const { unmount } = renderComponent();
      act(() => { unmount(); });
      assertCalledWith(removeSpy, 'mousedown', match.any(Function));
      removeSpy.mock.restore();
    });
  });

  describe('handleClickOutside', () => {
    it('calls onClick when mousedown fires outside the wrapper', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      act(() => { document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
      assert.equal(onClick.mock.callCount(), 1);
    });

    it('does not call onClick when mousedown fires inside the wrapper', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      const inner = screen.getByTestId('inner');
      act(() => { inner.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
      assert.equal(onClick.mock.callCount(), 0);
    });

    it('does not call onClick when disabled is true', () => {
      const onClick = mock.fn();
      renderComponent({ onClick, disabled: true });
      act(() => { document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
      assert.equal(onClick.mock.callCount(), 0);
    });

    it('calls onClick on touchstart outside the wrapper', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      act(() => { document.dispatchEvent(new TouchEvent('touchstart', { bubbles: true })); });
      assert.equal(onClick.mock.callCount(), 1);
    });

    it('does not call onClick on touchstart when disabled', () => {
      const onClick = mock.fn();
      renderComponent({ onClick, disabled: true });
      act(() => { document.dispatchEvent(new TouchEvent('touchstart', { bubbles: true })); });
      assert.equal(onClick.mock.callCount(), 0);
    });

    it('calls onClick via #wv-map mousedown when outside the wrapper', () => {
      const mapEl = document.createElement('div');
      mapEl.setAttribute('id', 'wv-map');
      document.body.appendChild(mapEl);

      const onClick = mock.fn();
      renderComponent({ onClick });

      act(() => { mapEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: false })); });
      assert.equal(onClick.mock.callCount(), 1);
    });
  });
});
