/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import React from 'react';
import { act } from 'react-dom/test-utils';
import { render, fireEvent, screen } from '@testing-library/react';
import DateInputColumn from './date-input-column';
import { MONTH_STRING_ARRAY } from '../../modules/date/constants';

describe('DateInputColumn', () => {
  const getDefaultProps = () => ({
    date: new Date(2020, 0, 1),
    value: '1',
    fontSize: 14,
    idSuffix: 'test',
    isValid: true,
    isStartDate: false,
    isEndDate: false,
    isDisabled: false,
    isKioskModeActive: false,
    maxDate: new Date(2100, 0, 1),
    minDate: new Date(1970, 0, 1),
    onFocus: mock.fn(),
    updateDate: mock.fn(),
    updateTimeUnitInput: mock.fn(),
    subDailyMode: false,
    type: 'month',
  });

  beforeEach(() => {
    clearAllMocks();
    document.body.innerHTML = '';
  });

  it('prevents default on enter, tab, and shift-tab in onKeyPress', () => {
    const preventDefault = mock.fn();
    const stopPropagation = mock.fn();

    DateInputColumn.onKeyPress({ keyCode: 13, preventDefault, stopPropagation, shiftKey: false });
    assert.ok(preventDefault.mock.callCount() > 0);
    assert.ok(stopPropagation.mock.callCount() > 0);

    preventDefault.mock.resetCalls();
    stopPropagation.mock.resetCalls();

    DateInputColumn.onKeyPress({ keyCode: 9, preventDefault, stopPropagation, shiftKey: false });
    assert.ok(preventDefault.mock.callCount() > 0);
    assert.ok(stopPropagation.mock.callCount() > 0);

    preventDefault.mock.resetCalls();
    stopPropagation.mock.resetCalls();

    DateInputColumn.onKeyPress({ keyCode: 9, preventDefault, stopPropagation, shiftKey: true });
    assert.ok(preventDefault.mock.callCount() > 0);
    assert.ok(stopPropagation.mock.callCount() > 0);
  });

  it('renders with initial props and updates value when props change', () => {
    const { rerender } = render(<DateInputColumn {...getDefaultProps()} />);
    const input = screen.getByRole('textbox');

    assert.equal(input.value, '1');
    assert.equal(input.id, 'month-test');
    assert.equal(input.getAttribute('size'), '3');

    rerender(<DateInputColumn {...getDefaultProps()} value="12" />);
    assert.equal(screen.getByRole('textbox').value, '12');
  });

  it('adjusts size when type equals "year"', () => {
    render(<DateInputColumn {...getDefaultProps()} type="year" />);
    assert.equal(screen.getByRole('textbox').getAttribute('size'), '4');
  });

  it('adjusts size when type equals "month"', () => {
    render(<DateInputColumn {...getDefaultProps()} type="month" />);
    assert.equal(screen.getByRole('textbox').getAttribute('size'), '3');
  });

  it('moves focus to the next input for start date day and wraps to year end', () => {
    useFakeTimers();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} type="day" isStartDate />);

    const input = screen.getByRole('textbox');
    input.blur = mock.fn();

    const next = document.createElement('input');
    next.id = 'year-test-end';
    next.focus = mock.fn();
    document.body.appendChild(next);

    act(() => {
      ref.current.nextInput();
      mock.timers.runAll();
    });

    assert.ok(input.blur.mock.callCount() > 0);
    assert.ok(next.focus.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('moves focus to the previous input for start date year and wraps to day end', () => {
    useFakeTimers();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} type="year" isStartDate />);

    const input = screen.getByRole('textbox');
    input.blur = mock.fn();

    const previous = document.createElement('input');
    previous.id = 'day-test-end';
    previous.focus = mock.fn();
    document.body.appendChild(previous);

    act(() => {
      ref.current.prevInput();
      mock.timers.runAll();
    });

    assert.ok(input.blur.mock.callCount() > 0);
    assert.ok(previous.focus.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('increments and decrements date on arrow key presses', () => {
    const updateDate = mock.fn();
    render(<DateInputColumn {...getDefaultProps()} updateDate={updateDate} type="month" />);
    const input = screen.getByRole('textbox');

    fireEvent.keyUp(input, { keyCode: 38 });
    assert.equal(updateDate.mock.callCount(), 1);

    fireEvent.keyUp(input, { keyCode: 40 });
    assert.equal(updateDate.mock.callCount(), 2);
  });

  it('uses prevInput when shift-tab is pressed', () => {
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} type="month" />);
    ref.current.prevInput = mock.fn();

    const input = screen.getByRole('textbox');
    fireEvent.keyUp(input, { keyCode: 9, shiftKey: true });

    assert.ok(ref.current.prevInput.mock.callCount() > 0);
  });

  it('sanitizes month input and converts numeric month to string', () => {
    const updateTimeUnitInput = mock.fn();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} updateTimeUnitInput={updateTimeUnitInput} type="month" />);

    const result = ref.current.sanitizeInput('3');

    assert.notEqual(result, null);
    assertCalledWith(updateTimeUnitInput, 'month', MONTH_STRING_ARRAY[2]);
  });

  it('pads single-digit hour input with a leading zero', () => {
    const updateTimeUnitInput = mock.fn();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} updateTimeUnitInput={updateTimeUnitInput} type="hour" />);

    const result = ref.current.sanitizeInput('3');

    assert.notEqual(result, null);
    assertCalledWith(updateTimeUnitInput, 'hour', '03');
  });

  it('keeps old value on invalid blur and converts valid month blur', () => {
    const updateTimeUnitInput = mock.fn();
    const { rerender } = render(<DateInputColumn {...getDefaultProps()} updateTimeUnitInput={updateTimeUnitInput} type="month" value="01" />);
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '3' } });
    fireEvent.blur(input);
    assert.equal(input.value, MONTH_STRING_ARRAY[2]);
    assertCalledWith(updateTimeUnitInput, 'month', MONTH_STRING_ARRAY[2]);

    rerender(<DateInputColumn {...getDefaultProps()} value="2020" type="year" />);
    const invalidInput = screen.getByRole('textbox');
    fireEvent.change(invalidInput, { target: { value: 'abcd' } });
    fireEvent.blur(invalidInput);
    assert.equal(invalidInput.value, '2020');
  });

  it('updates state in onChange to uppercase', () => {
    render(<DateInputColumn {...getDefaultProps()} />);
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: 'ab' } });
    assert.equal(input.value, 'AB');
  });

  it('handles focus by selecting and reporting focus type', () => {
    const onFocus = mock.fn();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} onFocus={onFocus} type="year" />);
    const input = screen.getByRole('textbox');
    input.select = mock.fn();

    fireEvent.focus(input);

    assert.ok(input.select.mock.callCount() > 0);
    assert.equal(ref.current.state.selected, true);
    assertCalledWith(onFocus, 'year');
  });

  it('handles blur on invalid input for day type', () => {
    render(<DateInputColumn {...getDefaultProps()} type="day" value="15" />);
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '32' } });
    fireEvent.blur(input);
    assert.equal(input.value, '15');
  });

  it('pads single-digit day input with leading zero on blur', () => {
    render(<DateInputColumn {...getDefaultProps()} type="day" value="01" />);
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '5' } });
    fireEvent.blur(input);
    assert.equal(input.value, '05');
  });

  it('validates year input on blur', () => {
    const updateTimeUnitInput = mock.fn();
    render(<DateInputColumn {...getDefaultProps()} updateTimeUnitInput={updateTimeUnitInput} type="year" value="2020" />);
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '2050' } });
    fireEvent.blur(input);
    assert.equal(input.value, '2050');
    assert.ok(updateTimeUnitInput.mock.callCount() > 0);
  });

  it('validates minute input and pads with leading zero', () => {
    const updateTimeUnitInput = mock.fn();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} updateTimeUnitInput={updateTimeUnitInput} type="minute" />);

    const result = ref.current.sanitizeInput('5');

    assert.notEqual(result, null);
    assertCalledWith(updateTimeUnitInput, 'minute', '05');
  });

  it('validates day input', () => {
    const updateTimeUnitInput = mock.fn();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} updateTimeUnitInput={updateTimeUnitInput} type="day" />);

    const result = ref.current.sanitizeInput('15');

    assert.notEqual(result, null);
    assertCalledWith(updateTimeUnitInput, 'day', '15');
  });

  it('handles onTouchCancel event like blur', () => {
    render(<DateInputColumn {...getDefaultProps()} type="month" value="01" />);
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '3' } });
    fireEvent.touchCancel(input);
    assert.equal(input.value, MONTH_STRING_ARRAY[2]);
  });

  it('handles onTouchStart event like focus', () => {
    const onFocus = mock.fn();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} onFocus={onFocus} type="year" />);
    const input = screen.getByRole('textbox');
    input.select = mock.fn();

    fireEvent.touchStart(input);

    assert.ok(input.select.mock.callCount() > 0);
    assert.equal(ref.current.state.selected, true);
    assertCalledWith(onFocus, 'year');
  });

  it('does not call changeDate when disabled and arrow key is pressed', () => {
    const updateDate = mock.fn();
    render(<DateInputColumn {...getDefaultProps()} updateDate={updateDate} isDisabled type="month" />);
    const input = screen.getByRole('textbox');

    fireEvent.keyUp(input, { keyCode: 38 });
    assert.equal(updateDate.mock.callCount(), 0);

    fireEvent.keyUp(input, { keyCode: 40 });
    assert.equal(updateDate.mock.callCount(), 0);
  });

  it('handles arrow up and down with disabled state', () => {
    const updateDate = mock.fn();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} updateDate={updateDate} type="month" isDisabled />);

    ref.current.changeDate(1);
    assert.equal(updateDate.mock.callCount(), 0);

    ref.current.changeDate(-1);
    assert.equal(updateDate.mock.callCount(), 0);
  });

  it('wraps to start date year when at end of start date inputs', () => {
    useFakeTimers();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} type="day" isStartDate subDailyMode={false} />);

    const input = screen.getByRole('textbox');
    input.blur = mock.fn();

    const next = document.createElement('input');
    next.id = 'year-test-end';
    next.focus = mock.fn();
    document.body.appendChild(next);

    act(() => {
      ref.current.nextInput();
      mock.timers.runAll();
    });

    assert.ok(next.focus.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('wraps to end date minute when navigating with subdaily mode', () => {
    useFakeTimers();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} type="minute" isStartDate subDailyMode />);

    const input = screen.getByRole('textbox');
    input.blur = mock.fn();

    const next = document.createElement('input');
    next.id = 'year-test-end';
    next.focus = mock.fn();
    document.body.appendChild(next);

    act(() => {
      ref.current.nextInput();
      mock.timers.runAll();
    });

    assert.ok(next.focus.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('wraps to end date day when at start of start date year without subdaily', () => {
    useFakeTimers();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} type="year" isStartDate subDailyMode={false} />);

    const input = screen.getByRole('textbox');
    input.blur = mock.fn();

    const prev = document.createElement('input');
    prev.id = 'day-test-end';
    prev.focus = mock.fn();
    document.body.appendChild(prev);

    act(() => {
      ref.current.prevInput();
      mock.timers.runAll();
    });

    assert.ok(prev.focus.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('wraps to end date minute when at start of start date year with subdaily', () => {
    useFakeTimers();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} type="year" isStartDate subDailyMode />);

    const input = screen.getByRole('textbox');
    input.blur = mock.fn();

    const prev = document.createElement('input');
    prev.id = 'minute-test-end';
    prev.focus = mock.fn();
    document.body.appendChild(prev);

    act(() => {
      ref.current.prevInput();
      mock.timers.runAll();
    });

    assert.ok(prev.focus.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('moves to next input when end date and at last position', () => {
    useFakeTimers();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} type="day" isEndDate subDailyMode={false} />);

    const input = screen.getByRole('textbox');
    input.blur = mock.fn();

    const next = document.createElement('input');
    next.id = 'year-test-start';
    next.focus = mock.fn();
    document.body.appendChild(next);

    act(() => {
      ref.current.nextInput();
      mock.timers.runAll();
    });

    assert.ok(next.focus.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('moves to previous input when end date and at first position', () => {
    useFakeTimers();
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} type="year" isEndDate subDailyMode={false} />);

    const input = screen.getByRole('textbox');
    input.blur = mock.fn();

    const prev = document.createElement('input');
    prev.id = 'day-test-start';
    prev.focus = mock.fn();
    document.body.appendChild(prev);

    act(() => {
      ref.current.prevInput();
      mock.timers.runAll();
    });

    assert.ok(prev.focus.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('renders with correct aria-label', () => {
    render(<DateInputColumn {...getDefaultProps()} type="year" idSuffix="test" />);
    const input = screen.getByRole('textbox');

    assert.equal(input.getAttribute('aria-label'), 'year-test input');
  });

  it('renders with correct aria-label for start date', () => {
    render(<DateInputColumn {...getDefaultProps()} type="month" idSuffix="test" isStartDate />);
    const input = screen.getByRole('textbox');

    assert.equal(input.getAttribute('aria-label'), 'month-test-start input');
  });

  it('renders with correct aria-label for end date', () => {
    render(<DateInputColumn {...getDefaultProps()} type="day" idSuffix="test" isEndDate />);
    const input = screen.getByRole('textbox');

    assert.equal(input.getAttribute('aria-label'), 'day-test-end input');
  });

  it('applies invalid-input class when isValid is false', () => {
    render(<DateInputColumn {...getDefaultProps()} isValid={false} />);
    const input = screen.getByRole('textbox');

    assert.ok(input.className.includes('invalid-input'));
  });

  it('applies selected class to container when focused', () => {
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} type="month" />);
    const input = screen.getByRole('textbox');
    input.select = mock.fn();

    fireEvent.focus(input);

    const container = input.closest('.input-wrapper');
    assert.ok(container.className.includes('selected'));
  });

  it('removes selected class on blur', () => {
    const ref = React.createRef();
    render(<DateInputColumn ref={ref} {...getDefaultProps()} type="month" value="01" />);
    const input = screen.getByRole('textbox');
    input.select = mock.fn();

    fireEvent.focus(input);
    assert.equal(ref.current.state.selected, true);

    fireEvent.blur(input);
    assert.equal(ref.current.state.selected, false);
  });

  it('applies fontSize style when provided', () => {
    render(<DateInputColumn {...getDefaultProps()} fontSize={20} />);
    const input = screen.getByRole('textbox');

    assert.equal(input.style.fontSize, '20px');
  });

  it('applies red border when invalid', () => {
    render(<DateInputColumn {...getDefaultProps()} isValid={false} />);
    const container = screen.getByRole('textbox').closest('.input-wrapper');

    assert.equal(container.style.borderColor, 'rgb(255, 0, 0)');
  });
});
