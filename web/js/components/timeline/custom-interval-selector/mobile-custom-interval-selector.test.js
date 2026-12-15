import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('./delta-input', {
  cache: true,
  exports: {
    default: (props) => (
      <div>
        <button type="button" data-testid="delta-valid" onClick={() => props.changeDelta(5)}>v</button>
        <button type="button" data-testid="delta-invalid" onClick={() => props.changeDelta(2000)}>i</button>
      </div>
    ),
  },
});
mock.module('./interval-select', {
  cache: true,
  exports: {
    default: (props) => (
      <button type="button" data-testid="interval-select" onClick={() => props.changeZoomLevel('month')}>
        {props.zoomLevel}
      </button>
    ),
  },
});
mock.module('../../../modules/date/actions', {
  cache: true,
  exports: {
    selectInterval: mock.fn((...args) => ({ type: 'SELECT_INTERVAL', args })),
    changeCustomInterval: mock.fn((delta, scale) => ({ type: 'CHANGE_INTERVAL', delta, scale })),
  },
});

const { default: MobileCustomIntervalSelector } = require('./mobile-custom-interval-selector');

const dateActions = require('../../../modules/date/actions');

const mockStore = configureStore([]);

function renderSelector(stateOverrides = {}, ownProps = {}) {
  const store = mockStore({
    date: {
      interval: stateOverrides.interval ?? 3,
      customInterval: stateOverrides.customInterval,
      customDelta: stateOverrides.customDelta,
      customSelected: stateOverrides.customSelected ?? false,
    },
    screenSize: { isMobileDevice: stateOverrides.isMobile ?? true },
  });
  store.dispatch = mock.fn();
  const utils = render(
    <Provider store={store}>
      <MobileCustomIntervalSelector hasSubdailyLayers={ownProps.hasSubdailyLayers} />
    </Provider>,
  );
  return { store, ...utils };
}

beforeEach(() => {
  clearAllMocks();
});

describe('MobileCustomIntervalSelector', () => {
  it('renders the interval selector header and controls', () => {
    const { getByText, getByTestId } = renderSelector();
    assert.ok(getByText('Interval Selector'));
    assert.ok(getByTestId('delta-valid'));
    assert.ok(getByTestId('interval-select'));
  });

  it('dispatches a custom interval change for a valid delta', () => {
    const { getByTestId, store } = renderSelector();
    fireEvent.click(getByTestId('delta-valid'));
    // customInterval defaults to interval (3) when unset
    assertCalledWith(dateActions.changeCustomInterval, 5, 3);
    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('does not dispatch for an out-of-range delta', () => {
    const { getByTestId } = renderSelector();
    fireEvent.click(getByTestId('delta-invalid'));
    assert.equal(dateActions.changeCustomInterval.mock.callCount(), 0);
  });

  it('dispatches a custom interval change when the zoom level changes', () => {
    const { getByTestId } = renderSelector();
    fireEvent.click(getByTestId('interval-select'));
    // customDelta defaults to 1, TIME_SCALE_TO_NUMBER.month === 2
    assertCalledWith(dateActions.changeCustomInterval, 1, 2);
  });

  it('uses customDelta and customInterval from state when present', () => {
    const { getByTestId } = renderSelector({ customDelta: 7, customInterval: 4 });
    fireEvent.click(getByTestId('delta-valid'));
    assertCalledWith(dateActions.changeCustomInterval, 5, 4);
    fireEvent.click(getByTestId('interval-select'));
    assertCalledWith(dateActions.changeCustomInterval, 7, 2);
  });
});
