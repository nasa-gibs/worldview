/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertChecked,
  assertHasAttribute,
  assertHasClass,
  assertInDocument,
  assertNotChecked,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('@edsc/earthdata-react-icons/horizon-design-system/hds/ui', {
  cache: true,
  exports: {
    Check: ({ className, size }) => (
      <span data-testid="check-icon" className={className} data-size={size} />
    ),
  },
});
mock.module('./hover-tooltip', {
  cache: true,
  exports: {
    default: function HoverTooltip({ target, labelText, placement }) {
      return (
        <div
          data-testid="hover-tooltip"
          data-target={target}
          data-label={labelText}
          data-placement={placement}
        />
      );
    },
  },
});

const { default: Checkbox } = require('./checkbox');

const defaultProps = {
  id: 'test-cb',
  checked: false,
  onCheck: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <Checkbox {...defaultProps} {...props} />,
);

describe('Checkbox', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  describe('input element', () => {
    it('renders a checkbox input', () => {
      renderComponent();
      assertInDocument(screen.getByRole('checkbox'));
    });

    it('has type="checkbox"', () => {
      renderComponent();
      assertHasAttribute(screen.getByRole('checkbox'), 'type', 'checkbox');
    });

    it('sets id on the input', () => {
      renderComponent({ id: 'my-cb' });
      assertHasAttribute(screen.getByRole('checkbox'), 'id', 'my-cb');
    });

    it('sets name on the input', () => {
      renderComponent({ name: 'my-name' });
      assertHasAttribute(screen.getByRole('checkbox'), 'name', 'my-name');
    });

    it('reflects checked=true', () => {
      renderComponent({ checked: true });
      assertChecked(screen.getByRole('checkbox'));
    });

    it('reflects checked=false', () => {
      renderComponent({ checked: false });
      assertNotChecked(screen.getByRole('checkbox'));
    });

    it('applies classNames prop to input', () => {
      renderComponent({ classNames: 'extra-class' });
      assertHasClass(screen.getByRole('checkbox'), 'extra-class');
    });
  });

  describe('wrapper div', () => {
    it('renders wrapper div with id "{id}-case"', () => {
      renderComponent({ id: 'cb1' });
      assertInDocument(document.getElementById('cb1-case'));
    });

    it('includes "wv-checkbox" in wrapper className', () => {
      renderComponent();
      assertHasClass(document.getElementById('test-cb-case'), 'wv-checkbox');
    });

    it('adds "wv-checkbox-round" when isRound is true', () => {
      renderComponent({ isRound: true });
      assert.ok(document.getElementById('test-cb-case').className.includes('wv-checkbox-round'));
    });

    it('omits "wv-checkbox-round" when isRound is false', () => {
      renderComponent({ isRound: false });
      assert.ok(!document.getElementById('test-cb-case').className.includes('wv-checkbox-round'));
    });

    it('adds "checked" class when checked is true', () => {
      renderComponent({ checked: true });
      assert.ok(document.getElementById('test-cb-case').className.includes('checked'));
    });

    it('omits "checked" class when checked is false', () => {
      renderComponent({ checked: false });
      assert.ok(!document.getElementById('test-cb-case').className.includes('checked'));
    });

    it('adds "disabled" class when disabled is true', () => {
      renderComponent({ disabled: true });
      assert.ok(document.getElementById('test-cb-case').className.includes('disabled'));
    });

    it('omits "disabled" class when disabled is false', () => {
      renderComponent({ disabled: false });
      assert.ok(!document.getElementById('test-cb-case').className.includes('disabled'));
    });

    it('includes color in wrapper className', () => {
      renderComponent({ color: 'blue' });
      assert.ok(document.getElementById('test-cb-case').className.includes('blue'));
    });
  });

  describe('label', () => {
    it('renders a label pointing to the input id', () => {
      renderComponent({ id: 'cb-x', label: 'My Label' });
      const lbl = screen.getByText('My Label').closest('label');
      assertHasAttribute(lbl, 'for', 'cb-x');
    });

    it('renders label text inside a span', () => {
      renderComponent({ label: 'Hello' });
      assert.equal(screen.getByText('Hello').tagName, 'SPAN');
    });
  });

  describe('children', () => {
    it('renders children inside the wrapper', () => {
      renderComponent({ children: <span data-testid="child-node">child</span> });
      assertInDocument(screen.getByTestId('child-node'));
    });
  });

  describe('Check icon', () => {
    it('renders the Check icon when checked is true', () => {
      renderComponent({ checked: true });
      assertInDocument(screen.getByTestId('check-icon'));
    });

    it('does not render the Check icon when checked is false', () => {
      renderComponent({ checked: false });
      assertNotInDocument(screen.queryByTestId('check-icon'));
    });

    it('Check icon has class "check"', () => {
      renderComponent({ checked: true });
      assertHasClass(screen.getByTestId('check-icon'), 'check');
    });
  });

  describe('onCheck handler', () => {
    it('calls onCheck when the checkbox changes', () => {
      const onCheck = mock.fn();
      renderComponent({ onCheck, disabled: false });
      fireEvent.click(screen.getByRole('checkbox'));
      assert.equal(onCheck.mock.callCount(), 1);
    });
  });

  describe('disabled tooltip behaviour', () => {
    it('does not render HoverTooltip when disabled is false', () => {
      renderComponent({ disabled: false, title: 'tip' });
      assertNotInDocument(screen.queryByTestId('hover-tooltip'));
    });

    it('does not render HoverTooltip when disabled but id is missing', () => {
      renderComponent({ disabled: true, title: 'tip', id: undefined });
      assertNotInDocument(screen.queryByTestId('hover-tooltip'));
    });

    it('does not render HoverTooltip when disabled and id present but title is missing', () => {
      renderComponent({ disabled: true, title: undefined });
      assertNotInDocument(screen.queryByTestId('hover-tooltip'));
    });

    it('renders HoverTooltip when disabled, id, and title are all set', () => {
      renderComponent({ disabled: true, id: 'cb2', title: 'my tip' });
      assertInDocument(screen.getByTestId('hover-tooltip'));
    });

    it('passes target="#<id>-case" to HoverTooltip', () => {
      renderComponent({ disabled: true, id: 'cb3', title: 'tip' });
      assertHasAttribute(screen.getByTestId('hover-tooltip'), 'data-target', '#cb3-case');
    });

    it('passes title as labelText to HoverTooltip', () => {
      renderComponent({ disabled: true, id: 'cb4', title: 'my tooltip text' });
      assertHasAttribute(screen.getByTestId('hover-tooltip'), 'data-label', 'my tooltip text');
    });

    it('passes tooltipPlacement to HoverTooltip', () => {
      renderComponent({
        disabled: true, id: 'cb5', title: 'tip', tooltipPlacement: 'top',
      });
      assertHasAttribute(screen.getByTestId('hover-tooltip'), 'data-placement', 'top');
    });

    it('sets input title to empty string when showDisabledToolTip is true', () => {
      renderComponent({ disabled: true, id: 'cb6', title: 'my tip' });
      assertHasAttribute(screen.getByRole('checkbox'), 'title', '');
    });

    it('sets input title to the title prop when showDisabledToolTip is false', () => {
      renderComponent({ disabled: false, id: 'cb7', title: 'my tip' });
      assertHasAttribute(screen.getByRole('checkbox'), 'title', 'my tip');
    });

    it('onChange is a no-op when showDisabledToolTip is true', () => {
      const onCheck = mock.fn();
      renderComponent({
        disabled: true, id: 'cb8', title: 'tip', onCheck,
      });
      fireEvent.click(screen.getByRole('checkbox'));
      assert.equal(onCheck.mock.callCount(), 0);
    });
  });
});
