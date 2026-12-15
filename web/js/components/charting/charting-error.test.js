import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { render } from '@testing-library/react';
import ChartingError from './charting-error';

describe('ChartingError', () => {
  it('renders without crashing when no props are provided', () => {
    const { container } = render(<ChartingError />);
    assert.ok(container.querySelector('.charting-error-container'));
    assert.ok(container.querySelector('.charting-error-text'));
  });

  it('renders the provided msg prop correctly', () => {
    const testMessage = 'An unexpected error occurred during charting.';
    const { getByText } = render(<ChartingError msg={testMessage} />);
    assert.ok(getByText(testMessage));
  });
});
