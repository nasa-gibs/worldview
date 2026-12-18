import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasTextContent, assertInDocument } from '#test/dom';
import { esModule } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

const mockDateSelector = mock.fn((props) => {
  const {
    date,
    idSuffix,
    onDateChange,
    minDate,
    maxDate,
    subDailyMode,
    isDisabled,
    isStartDate,
  } = props;

  return (
    <div data-testid={`date-selector-${isStartDate ? 'start' : 'end'}`}>
      <span data-testid={`date-${isStartDate ? 'start' : 'end'}`}>
        {date ? date.toISOString() : 'null'}
      </span>
      <span data-testid={`id-suffix-${isStartDate ? 'start' : 'end'}`}>
        {idSuffix || 'none'}
      </span>
      <span data-testid={`min-date-${isStartDate ? 'start' : 'end'}`}>
        {minDate ? minDate.toISOString() : 'null'}
      </span>
      <span data-testid={`max-date-${isStartDate ? 'start' : 'end'}`}>
        {maxDate ? maxDate.toISOString() : 'null'}
      </span>
      <span data-testid={`sub-daily-mode-${isStartDate ? 'start' : 'end'}`}>
        {String(subDailyMode)}
      </span>
      <span data-testid={`is-disabled-${isStartDate ? 'start' : 'end'}`}>
        {String(isDisabled)}
      </span>
      <button
        type="button"
        onClick={() => onDateChange(new Date('2020-01-03T00:00:00Z'))}
      >
        change
      </button>
    </div>
  );
});

mock.module('./date-selector', {
  cache: true,
  exports: esModule({
    default: (props) => mockDateSelector(props),
  }),
});

const { default: DateRangeSelector } = require('./date-range-selector');

describe('DateRangeSelector', () => {
  beforeEach(() => {
    mockDateSelector.mock.resetCalls();
  });

  it('renders start and end selectors with the correct props and class', () => {
    const startDate = new Date('2020-01-01T00:00:00Z');
    const endDate = new Date('2020-01-02T00:00:00Z');
    const minDate = new Date('2019-12-31T00:00:00Z');
    const maxDate = new Date('2020-01-10T00:00:00Z');

    const { container } = render(
      <DateRangeSelector
        startDate={startDate}
        endDate={endDate}
        minDate={minDate}
        maxDate={maxDate}
        setDateRange={mock.fn()}
        subDailyMode
        idSuffix="test-suffix"
        isDisabled={false}
      />,
    );

    assert.ok(container.firstChild.className.includes('wv-date-range-selector'));
    assertInDocument(screen.getByText('to'));

    assertHasTextContent(screen.getByTestId('date-start'), '2020-01-01T00:00:00.000Z');
    assertHasTextContent(screen.getByTestId('date-end'), '2020-01-02T00:00:00.000Z');
    assertHasTextContent(screen.getByTestId('id-suffix-start'), 'test-suffix');
    assertHasTextContent(screen.getByTestId('id-suffix-end'), 'test-suffix');
    assertHasTextContent(screen.getByTestId('min-date-start'), '2019-12-31T00:00:00.000Z');
    assertHasTextContent(screen.getByTestId('max-date-start'), '2020-01-02T00:00:00.000Z');
    assertHasTextContent(screen.getByTestId('min-date-end'), '2020-01-01T00:00:00.000Z');
    assertHasTextContent(screen.getByTestId('max-date-end'), '2020-01-10T00:00:00.000Z');
    assertHasTextContent(screen.getByTestId('sub-daily-mode-start'), 'true');
    assertHasTextContent(screen.getByTestId('sub-daily-mode-end'), 'true');
    assertHasTextContent(screen.getByTestId('is-disabled-start'), 'false');
    assertHasTextContent(screen.getByTestId('is-disabled-end'), 'false');
  });

  it('calls setDateRange with updated start date when the start selector changes', () => {
    const startDate = new Date('2020-01-01T00:00:00Z');
    const endDate = new Date('2020-01-02T00:00:00Z');
    const setDateRange = mock.fn();

    render(
      <DateRangeSelector
        startDate={startDate}
        endDate={endDate}
        minDate={startDate}
        maxDate={endDate}
        setDateRange={setDateRange}
        subDailyMode={false}
        idSuffix="start-change"
        isDisabled={false}
      />,
    );

    fireEvent.click(screen.getByTestId('date-selector-start').querySelector('button'));

    assert.equal(setDateRange.mock.callCount(), 1);
    assert.deepEqual(setDateRange.mock.calls[0].arguments[0][1], endDate);
    assert.deepEqual(setDateRange.mock.calls[0].arguments[0][0], new Date('2020-01-03T00:00:00Z'));
  });

  it('calls setDateRange with updated end date when the end selector changes', () => {
    const startDate = new Date('2020-01-01T00:00:00Z');
    const endDate = new Date('2020-01-02T00:00:00Z');
    const setDateRange = mock.fn();

    render(
      <DateRangeSelector
        startDate={startDate}
        endDate={endDate}
        minDate={startDate}
        maxDate={endDate}
        setDateRange={setDateRange}
        subDailyMode={false}
        idSuffix="end-change"
        isDisabled={false}
      />,
    );

    fireEvent.click(screen.getByTestId('date-selector-end').querySelector('button'));

    assert.equal(setDateRange.mock.callCount(), 1);
    assert.deepEqual(setDateRange.mock.calls[0].arguments[0][0], startDate);
    assert.deepEqual(setDateRange.mock.calls[0].arguments[0][1], new Date('2020-01-03T00:00:00Z'));
  });

  it('renders disabled state and supports null date values', () => {
    const setDateRange = mock.fn();

    const { container } = render(
      <DateRangeSelector
        startDate={null}
        endDate={null}
        minDate={null}
        maxDate={null}
        setDateRange={setDateRange}
        subDailyMode={false}
        idSuffix={null}
        isDisabled
      />,
    );

    assert.ok(container.firstChild.className.includes('disabled'));
    assertHasTextContent(screen.getByTestId('date-start'), 'null');
    assertHasTextContent(screen.getByTestId('date-end'), 'null');
    assertHasTextContent(screen.getByTestId('is-disabled-start'), 'true');
    assertHasTextContent(screen.getByTestId('is-disabled-end'), 'true');
  });
});
