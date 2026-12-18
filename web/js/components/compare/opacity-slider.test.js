/* eslint-disable react/prop-types */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('../util/monospace-date', {
  cache: true,
  exports: {
    default: (() => {
      return function DummyMonospaceDate({ date }) {
        return <span data-testid="monospace-date">{date}</span>;
      };
    })(),
  },
});

const { default: OpacitySlider } = require('./opacity-slider');

describe('OpacitySlider', () => {
  it('renders correctly with same dates', () => {
    render(<OpacitySlider value={50} onSlide={mock.fn()} dateA="2023-01-01" dateB="2023-01-01" />);

    assert.notEqual(screen.getByText('A'), undefined);
    assert.notEqual(screen.getByText('B'), undefined);
    assert.notEqual(screen.getByText('50 %'), undefined);

    const dates = screen.getAllByTestId('monospace-date');
    assert.equal(dates[0].textContent, '');
    assert.equal(dates[1].textContent, '');
  });

  it('renders correctly with different dates', () => {
    render(<OpacitySlider value={75} onSlide={mock.fn()} dateA="2023-01-01" dateB="2023-01-02" />);

    const dates = screen.getAllByTestId('monospace-date');
    assert.equal(dates[0].textContent, ': 2023-01-01');
    assert.equal(dates[1].textContent, ': 2023-01-02');
  });

  it('calls onSlide and updates current value when slider is changed', () => {
    const onSlideMock = mock.fn();
    render(<OpacitySlider value={50} onSlide={onSlideMock} dateA="2023-01-01" dateB="2023-01-02" />);

    const slider = screen.getByRole('slider');
    fireEvent.change(slider, { target: { value: '80' } });

    assertCalledWith(onSlideMock, 80);
    assert.notEqual(screen.getByText('80 %'), undefined);
  });
});
