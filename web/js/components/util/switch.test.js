/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertChecked,
  assertHasAttribute,
  assertHasStyle,
  assertInDocument,
  assertNotChecked,
  assertNotHasStyle,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Tooltip: ({
      children, isOpen, target, toggle, id,
    }) => (
      <div data-testid="tooltip-wrapper" id={id} aria-describedby={target}>
        {isOpen && <div data-testid="tooltip-content">{children}</div>}
        <button type="button" data-testid="tooltip-toggle" onClick={toggle}>toggle</button>
      </div>
    ),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, id, tabIndex }) => (
      <span data-testid={`fa-${icon}`} id={id} tabIndex={tabIndex} />
    ),
  },
});

const { default: Switch } = require('./switch');

const defaultProps = {
  id: 'test-switch',
  active: false,
  toggle: mock.fn(),
  label: 'Test Label',
};

const renderComponent = (props = {}) => render(
  <Switch {...defaultProps} {...props} />,
);

beforeEach(() => {
  useFakeTimers();
  clearAllMocks();
});

afterEach(() => {
  mock.timers.runAll();
  mock.timers.reset();
});

describe('Switch', () => {
  describe('rendering', () => {
    it('renders the container div with react-switch class', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('.react-switch'));
    });

    it('renders the checkbox input', () => {
      renderComponent();
      assertInDocument(screen.getByRole('checkbox'));
    });

    it('applies the id prop to the checkbox input', () => {
      renderComponent({ id: 'my-switch' });
      assertInDocument(document.getElementById('my-switch'));
    });

    it('renders the label text', () => {
      renderComponent({ label: 'My Label' });
      assertInDocument(screen.getByText('My Label'));
    });

    it('checkbox is unchecked when active=false', () => {
      renderComponent({ active: false });
      assertNotChecked(screen.getByRole('checkbox'));
    });

    it('checkbox is checked when active=true', () => {
      renderComponent({ active: true });
      assertChecked(screen.getByRole('checkbox'));
    });

    it('span has aria-checked=false when active=false', () => {
      renderComponent({ active: false });
      assertHasAttribute(screen.getByRole('switch'), 'aria-checked', 'false');
    });

    it('span has aria-checked=true when active=true', () => {
      renderComponent({ active: true });
      assertHasAttribute(screen.getByRole('switch'), 'aria-checked', 'true');
    });
  });

  describe('containerClass', () => {
    it('includes react-switch by default', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('.react-switch'));
    });

    it('appends containerClassAddition when provided', () => {
      const { container } = renderComponent({ containerClassAddition: 'extra-class' });
      assertInDocument(container.querySelector('.extra-class'));
    });

    it('adds switch-thin-border class when border=true', () => {
      const { container } = renderComponent({ border: true });
      assertInDocument(container.querySelector('.switch-thin-border'));
    });

    it('does not add switch-thin-border class when border=false', () => {
      const { container } = renderComponent({ border: false });
      assertNotInDocument(container.querySelector('.switch-thin-border'));
    });
  });

  describe('color / style', () => {
    it('applies background color style when active=true and color is set', () => {
      renderComponent({ active: true, color: 'FF0000' });
      const label = document.querySelector('label.react-switch-label');
      assertHasStyle(label, { backgroundColor: '#FF0000' });
    });

    it('applies default color #007BFF when active=true and no color prop', () => {
      renderComponent({ active: true });
      const label = document.querySelector('label.react-switch-label');
      assertHasStyle(label, { backgroundColor: '#007BFF' });
    });

    it('does not apply background color style when active=false', () => {
      renderComponent({ active: false, color: 'FF0000' });
      const label = document.querySelector('label.react-switch-label');
      assertNotHasStyle(label, { backgroundColor: '#FF0000' });
    });
  });

  describe('toggleSwitch via checkbox', () => {
    it('calls toggle prop after 200ms when checkbox changes', () => {
      const toggle = mock.fn();
      renderComponent({ toggle });
      act(() => { fireEvent.click(screen.getByRole('checkbox')); });
      assert.equal(toggle.mock.callCount(), 0);
      act(() => { mock.timers.tick(200); });
      assert.equal(toggle.mock.callCount(), 1);
    });

    it('does not call toggle before 200ms', () => {
      const toggle = mock.fn();
      renderComponent({ toggle });
      act(() => { fireEvent.click(screen.getByRole('checkbox')); });
      act(() => { mock.timers.tick(199); });
      assert.equal(toggle.mock.callCount(), 0);
    });

    it('flips the checked state immediately when checkbox changes', () => {
      renderComponent({ active: false });
      act(() => { fireEvent.click(screen.getByRole('checkbox')); });
      assertChecked(screen.getByRole('checkbox'));
    });

    it('flips checked state from true to false', () => {
      renderComponent({ active: true });
      act(() => { fireEvent.click(screen.getByRole('checkbox')); });
      assertNotChecked(screen.getByRole('checkbox'));
    });
  });

  describe('toggleSwitch via label span', () => {
    it('calls toggle prop after 200ms when label text span is clicked', () => {
      const toggle = mock.fn();
      renderComponent({ toggle });
      act(() => { fireEvent.click(screen.getByRole('switch')); });
      assert.equal(toggle.mock.callCount(), 0);
      act(() => { mock.timers.tick(200); });
      assert.equal(toggle.mock.callCount(), 1);
    });

    it('flips checked state when label text span is clicked', () => {
      renderComponent({ active: true });
      act(() => { fireEvent.click(screen.getByRole('switch')); });
      assertNotChecked(screen.getByRole('checkbox'));
    });
  });

  describe('onKeyDown', () => {
    it('calls toggleSwitch on Enter key (keyCode 13)', () => {
      const toggle = mock.fn();
      renderComponent({ toggle });
      const label = document.querySelector('label.react-switch-label');
      act(() => { fireEvent.keyDown(label, { keyCode: 13 }); });
      act(() => { mock.timers.tick(200); });
      assert.equal(toggle.mock.callCount(), 1);
    });

    it('does not call toggleSwitch on other keys', () => {
      const toggle = mock.fn();
      renderComponent({ toggle });
      const label = document.querySelector('label.react-switch-label');
      act(() => { fireEvent.keyDown(label, { keyCode: 32 }); });
      act(() => { mock.timers.tick(200); });
      assert.equal(toggle.mock.callCount(), 0);
    });

    it('flips checked state on Enter key press', () => {
      renderComponent({ active: false });
      const label = document.querySelector('label.react-switch-label');
      act(() => { fireEvent.keyDown(label, { keyCode: 13 }); });
      assertChecked(screen.getByRole('checkbox'));
    });
  });

  describe('useEffect — active prop sync', () => {
    it('updates checkbox to checked when active prop changes to true', () => {
      const { rerender } = renderComponent({ active: false });
      assertNotChecked(screen.getByRole('checkbox'));
      act(() => { rerender(<Switch {...defaultProps} active />); });
      assertChecked(screen.getByRole('checkbox'));
    });

    it('updates checkbox to unchecked when active prop changes to false', () => {
      const { rerender } = renderComponent({ active: true });
      assertChecked(screen.getByRole('checkbox'));
      act(() => { rerender(<Switch {...defaultProps} active={false} />); });
      assertNotChecked(screen.getByRole('checkbox'));
    });
  });

  describe('tooltip', () => {
    it('does not render the info-circle icon when tooltip prop is absent', () => {
      renderComponent();
      assertNotInDocument(screen.queryByTestId('fa-info-circle'));
    });

    it('renders the info-circle icon when tooltip prop is provided', () => {
      renderComponent({ tooltip: 'Helpful hint' });
      assertInDocument(screen.getByTestId('fa-info-circle'));
    });

    it('info-circle icon id is "<id>-switch-tooltip"', () => {
      renderComponent({ id: 'my-switch', tooltip: 'Hint' });
      assertInDocument(document.getElementById('my-switch-switch-tooltip'));
    });

    it('tooltip content is not visible by default', () => {
      renderComponent({ tooltip: 'Helpful hint' });
      assertNotInDocument(screen.queryByTestId('tooltip-content'));
    });

    it('tooltip content becomes visible after its toggle button is clicked', () => {
      renderComponent({ tooltip: 'Helpful hint' });
      act(() => { fireEvent.click(screen.getByTestId('tooltip-toggle')); });
      assertInDocument(screen.getByTestId('tooltip-content'));
    });

    it('tooltip content text is rendered when tooltip is open', () => {
      renderComponent({ tooltip: 'My tooltip text' });
      act(() => { fireEvent.click(screen.getByTestId('tooltip-toggle')); });
      assertInDocument(screen.getByText('My tooltip text'));
    });

    it('tooltip closes again after a second toggle click', () => {
      renderComponent({ tooltip: 'Helpful hint' });
      act(() => { fireEvent.click(screen.getByTestId('tooltip-toggle')); });
      assertInDocument(screen.getByTestId('tooltip-content'));
      act(() => { fireEvent.click(screen.getByTestId('tooltip-toggle')); });
      assertNotInDocument(screen.queryByTestId('tooltip-content'));
    });
  });
});
