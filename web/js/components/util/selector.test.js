/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasValue, assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import Selector from './selector';

const defaultOptions = {
  values: [
    { value: 'opt1', text: 'Option 1' },
    { value: 'opt2', text: 'Option 2' },
    { value: 'opt3', text: 'Option 3' },
  ],
};

const defaultProps = {
  id: 'test-selector',
  onChange: mock.fn(),
  optionName: 'myOption',
  optionArray: defaultOptions,
  value: 'opt1',
};

const renderComponent = (props = {}) => render(
  <Selector {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
});

describe('Selector', () => {
  describe('rendering', () => {
    it('renders a select element', () => {
      renderComponent();
      assertInDocument(screen.getByRole('combobox'));
    });

    it('applies the id prop to the select element', () => {
      renderComponent({ id: 'my-select' });
      assertInDocument(document.getElementById('my-select'));
    });

    it('sets the select value to the value prop', () => {
      renderComponent({ value: 'opt2' });
      assertHasValue(screen.getByRole('combobox'), 'opt2');
    });

    it('renders the correct number of options', () => {
      renderComponent();
      assert.equal(screen.getAllByRole('option').length, 3);
    });

    it('renders each option with the correct value attribute', () => {
      renderComponent();
      const options = screen.getAllByRole('option');
      assertHasValue(options[0], 'opt1');
      assertHasValue(options[1], 'opt2');
      assertHasValue(options[2], 'opt3');
    });

    it('renders each option with the correct display text', () => {
      renderComponent();
      assertInDocument(screen.getByText('Option 1'));
      assertInDocument(screen.getByText('Option 2'));
      assertInDocument(screen.getByText('Option 3'));
    });

    it('renders with a single option', () => {
      renderComponent({
        optionArray: { values: [{ value: 'only', text: 'Only One' }] },
        value: 'only',
      });
      assert.equal(screen.getAllByRole('option').length, 1);
      assertInDocument(screen.getByText('Only One'));
    });

    it('renders with an empty options list', () => {
      renderComponent({ optionArray: { values: [] } });
      assert.equal(screen.queryAllByRole('option').length, 0);
    });
  });

  describe('onChange handler', () => {
    it('calls onChange with optionName and the selected value when changed', () => {
      const onChange = mock.fn();
      renderComponent({ onChange, optionName: 'myOption', value: 'opt1' });
      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'opt2' } });
      assert.equal(onChange.mock.callCount(), 1);
      assertCalledWith(onChange, 'myOption', 'opt2');
    });

    it('passes the correct optionName from props', () => {
      const onChange = mock.fn();
      renderComponent({ onChange, optionName: 'differentOption' });
      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'opt3' } });
      assertCalledWith(onChange, 'differentOption', 'opt3');
    });

    it('calls onChange each time the value changes', () => {
      const onChange = mock.fn();
      renderComponent({ onChange });
      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'opt2' } });
      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'opt3' } });
      assert.equal(onChange.mock.callCount(), 2);
    });
  });
});
