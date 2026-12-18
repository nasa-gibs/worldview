import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => new Date('2023-06-15T00:00:00Z')),
  },
});
mock.module('../modules/date/util', {
  cache: true,
  exports: {
    formatDisplayDate: mock.fn((date) => (date ? '2023-06-15' : '')),
  },
});

const { default: SelectedDate } = require('./selected-date');

const mockConfigureStore = configureStore([]);

function renderComponent(stateOverrides = {}) {
  const store = mockConfigureStore({ date: {}, ...stateOverrides });
  store.dispatch = mock.fn();
  const result = render(
    <Provider store={store}>
      <SelectedDate />
    </Provider>,
  );
  return { ...result, store };
}

describe('SelectedDate', () => {
  beforeEach(() => {
    clearAllMocks();
    const { getSelectedDate } = require('../modules/date/selectors');
    const { formatDisplayDate } = require('../modules/date/util');
    getSelectedDate.mock.mockImplementation(returns(new Date('2023-06-15T00:00:00Z')));
    formatDisplayDate.mock.mockImplementation((date) => (date ? '2023-06-15' : ''));
  });

  it('renders the formatted selected date in a div', () => {
    const { container } = renderComponent();
    assert.equal(container.querySelector('div').textContent, '2023-06-15');
  });

  it('calls getSelectedDate with the store state', () => {
    const { getSelectedDate } = require('../modules/date/selectors');
    renderComponent();
    assert.ok(getSelectedDate.mock.callCount() > 0);
  });

  it('calls formatDisplayDate with the value returned by getSelectedDate', () => {
    const { formatDisplayDate } = require('../modules/date/util');
    const date = new Date('2023-06-15T00:00:00Z');
    const { getSelectedDate } = require('../modules/date/selectors');
    getSelectedDate.mock.mockImplementation(returns(date));
    renderComponent();
    assertCalledWith(formatDisplayDate, date);
  });

  it('renders a different date when getSelectedDate returns a different value', () => {
    const { getSelectedDate } = require('../modules/date/selectors');
    const { formatDisplayDate } = require('../modules/date/util');
    getSelectedDate.mock.mockImplementation(returns(new Date('2020-01-01T00:00:00Z')));
    formatDisplayDate.mock.mockImplementation(() => '2020-01-01');
    const { container } = renderComponent();
    assert.equal(container.querySelector('div').textContent, '2020-01-01');
  });

  it('renders an empty string when formatDisplayDate returns empty string', () => {
    const { formatDisplayDate } = require('../modules/date/util');
    formatDisplayDate.mock.mockImplementation(() => '');
    const { container } = renderComponent();
    assert.equal(container.querySelector('div').textContent, '');
  });

  it('wraps the date in a div element', () => {
    const { container } = renderComponent();
    assert.equal(container.firstChild.tagName, 'DIV');
  });
});
