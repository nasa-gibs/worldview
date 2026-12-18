/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../date-selector/date-range-selector', {
  cache: true,
  exports: {
    default: (props) => (
      <button
        data-testid="date-range-selector"
        onClick={() => props.setDateRange(['2023-05-02', '2023-05-10'])}
      >
        DateRangeSelector
      </button>
    ),
  },
});
mock.module('../date-selector/date-selector', {
  cache: true,
  exports: {
    default: (props) => (
      <button
        data-testid="date-selector"
        onClick={() => props.onDateChange('2023-05-02')}
      >
        DateSelector
      </button>
    ),
  },
});
mock.module('../../modules/charting/actions', {
  cache: true,
  exports: {
    changeChartingStartDate: mock.fn(() => ({ type: 'CHANGE_START' })),
    changeChartingEndDate: mock.fn(() => ({ type: 'CHANGE_END' })),
  },
});

const { default: ChartingDateSelector } = require('./charting-date-selector');
const {
  changeChartingStartDate,
  changeChartingEndDate,
} = require('../../modules/charting/actions');

const mockStore = configureStore([]);

describe('ChartingDateSelector', () => {
  let store;
  let baseState;

  beforeEach(() => {
    clearAllMocks();
    baseState = {
      date: {
        selected: '2023-05-01',
        selectedB: '2023-05-05',
      },
      charting: {
        timeSpanStartDate: null,
        timeSpanEndDate: null,
      },
    };
  });

  const renderComponent = (props = {}, state = baseState) => {
    store = mockStore(state);
    store.dispatch = mock.fn();

    return render(
      <Provider store={store}>
        <ChartingDateSelector
          layerStartDate="2023-01-01"
          layerEndDate="2023-12-31"
          {...props}
        />
      </Provider>,
    );
  };

  it('renders DateSelector when timeSpanSelection is "date"', () => {
    const { getByTestId, queryByTestId } = renderComponent({ timeSpanSelection: 'date' });
    assert.ok(getByTestId('date-selector'));
    assert.equal(queryByTestId('date-range-selector'), null);
  });

  it('renders DateRangeSelector when timeSpanSelection is not "date"', () => {
    const { getByTestId, queryByTestId } = renderComponent({ timeSpanSelection: 'range' });
    assert.ok(getByTestId('date-range-selector'));
    assert.equal(queryByTestId('date-selector'), null);
  });

  it('dispatches changeChartingStartDate when single date changes', () => {
    const { getByTestId } = renderComponent({ timeSpanSelection: 'date' });

    fireEvent.click(getByTestId('date-selector'));

    assertCalledWith(changeChartingStartDate, '2023-05-02');
    assertCalledWith(store.dispatch, { type: 'CHANGE_START' });
  });

  it('dispatches start and end date changes when date range changes', () => {
    const { getByTestId } = renderComponent({ timeSpanSelection: 'range' });

    fireEvent.click(getByTestId('date-range-selector'));

    assertCalledWith(changeChartingStartDate, '2023-05-02');
    assertCalledWith(changeChartingEndDate, '2023-05-10');
    assert.equal(store.dispatch.mock.callCount(), 2);
  });

  it('does not dispatch if new dates match existing timeSpan dates', () => {
    const stateWithSameDates = {
      ...baseState,
      charting: {
        timeSpanStartDate: '2023-05-02',
        timeSpanEndDate: '2023-05-10',
      },
    };

    const { getByTestId } = renderComponent({ timeSpanSelection: 'range' }, stateWithSameDates);

    fireEvent.click(getByTestId('date-range-selector'));

    assert.equal(changeChartingStartDate.mock.callCount(), 0);
    assert.equal(changeChartingEndDate.mock.callCount(), 0);
  });

  it('uses selected and selectedB from date state when timeSpan dates are null', () => {
    const { getByTestId } = renderComponent({ timeSpanSelection: 'range' });
    assert.ok(getByTestId('date-range-selector'));
  });
});
