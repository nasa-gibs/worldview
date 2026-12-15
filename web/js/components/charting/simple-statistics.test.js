import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { render } from '@testing-library/react';
import SimpleStatistics from './simple-statistics';

describe('SimpleStatistics', () => {
  const standardData = {
    date: '2023-01-01',
    statData: {
      median: '10.1234',
      mean: 15.5678,
      min: '1.2',
      max: 100.999,
      stdev: '2.3456',
    },
  };

  const largeNumberData = {
    date: '2023-01-02',
    statData: {
      median: '12345.67',
      mean: '98765.43',
      min: 0,
      max: '1000000',
      stdev: 1234.5,
    },
  };

  it('renders dates and labels correctly', () => {
    const { getByText } = render(<SimpleStatistics data={standardData} />);

    assert.ok(getByText('Date: 2023-01-01'));
    assert.ok(getByText('Median:'));
    assert.ok(getByText('Mean:'));
    assert.ok(getByText('Min:'));
    assert.ok(getByText('Max:'));
    assert.ok(getByText('Stdev:'));
    assert.ok(getByText(/Numerical analyses performed on imagery should/i));
  });

  it('formats standard numbers to three decimal places', () => {
    const { getByText } = render(<SimpleStatistics data={standardData} />);

    assert.ok(getByText('10.123'));
    assert.ok(getByText('15.568'));
    assert.ok(getByText('1.200'));
    assert.ok(getByText('2.346'));
  });

  it('formats large numbers using scientific notation precision when digits before decimal are greater than 4', () => {
    const { getByText } = render(<SimpleStatistics data={largeNumberData} />);

    assert.ok(getByText('1.23e+4'));
    assert.ok(getByText('9.88e+4'));
    assert.ok(getByText('1.00e+6'));
    assert.ok(getByText('1234.500'));
  });
});
