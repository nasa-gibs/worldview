import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument } from '#test/dom';
import { render, screen } from '@testing-library/react';
import MonospaceDate from './monospace-date';

describe('MonospaceDate', () => {
  it('renders a span with className "monospace"', () => {
    const { container } = render(<MonospaceDate />);
    assertInDocument(container.querySelector('.monospace'));
  });

  it('renders the date string', () => {
    render(<MonospaceDate date="2024-01-15" />);
    assertInDocument(screen.getByText('2024-01-15'));
  });

  it('renders children alongside the date', () => {
    render(<MonospaceDate date="2024-01-15"><span data-testid="child">icon</span></MonospaceDate>);
    assertInDocument(screen.getByTestId('child'));
    assertInDocument(screen.getByText('2024-01-15'));
  });

  it('renders with no date and no children without throwing', () => {
    assert.doesNotThrow(() => render(<MonospaceDate />));
  });

  it('renders children without a date', () => {
    render(<MonospaceDate><span data-testid="only-child">child</span></MonospaceDate>);
    assertInDocument(screen.getByTestId('only-child'));
  });

  it('renders children before date text in DOM order', () => {
    render(<MonospaceDate date="2024-06-05"><span data-testid="prefix">T:</span></MonospaceDate>);
    const span = screen.getByText('2024-06-05').closest('.monospace');
    const children = Array.from(span.childNodes);
    const childIndex = children.findIndex((n) => n.dataset?.testid === 'prefix');
    const dateIndex = children.findIndex((n) => n.textContent === '2024-06-05');
    assert.ok(childIndex < dateIndex);
  });
});
