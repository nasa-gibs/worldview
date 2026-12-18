/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: (props) => <span data-testid="close-icon" onClick={props.onClick} />,
  },
});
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
    toggleCustomModal: mock.fn((open, by) => ({ type: 'TOGGLE_MODAL', open, by })),
    changeCustomInterval: mock.fn((delta, scale) => ({ type: 'CHANGE_INTERVAL', delta, scale })),
  },
});

const { default: CustomIntervalSelector } = require('./custom-interval-selector');

const dateActions = require('../../../modules/date/actions');

const mockStore = configureStore([]);

function renderSelector(props = {}, stateOverrides = {}) {
  const store = mockStore({
    date: {
      customDelta: stateOverrides.customDelta,
      customInterval: stateOverrides.customInterval,
      interval: stateOverrides.interval ?? 3,
    },
  });
  store.dispatch = mock.fn();
  const utils = render(
    <Provider store={store}>
      <CustomIntervalSelector
        modalOpen={props.modalOpen ?? true}
        hasSubdailyLayers={props.hasSubdailyLayers}
      />
    </Provider>,
  );
  return { store, ...utils };
}

beforeEach(() => {
  clearAllMocks();
});

describe('CustomIntervalSelector', () => {
  it('renders nothing when the modal is closed', () => {
    const { container } = renderSelector({ modalOpen: false });
    assert.equal(container.querySelector('.custom-interval-widget'), null);
  });

  it('renders the widget and header when the modal is open', () => {
    const { getByText, container } = renderSelector({ modalOpen: true });
    assert.ok(getByText('Custom Interval Selector'));
    assert.ok(container.querySelector('.custom-interval-widget'));
  });

  it('adds the subdaily class when subdaily layers exist', () => {
    const { container } = renderSelector({ modalOpen: true, hasSubdailyLayers: true });
    assert.ok(container.querySelector('.custom-interval-widget.subdaily'));
  });

  it('dispatches a custom interval change for a valid delta', () => {
    const { getByTestId, store } = renderSelector();
    fireEvent.click(getByTestId('delta-valid'));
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
    // TIME_SCALE_TO_NUMBER.month === 2
    assertCalledWith(dateActions.changeCustomInterval, 1, 2);
  });

  it('closes the modal when the close icon is clicked', () => {
    const { getByTestId } = renderSelector();
    fireEvent.click(getByTestId('close-icon'));
    assertCalledWith(dateActions.toggleCustomModal, false, undefined);
  });

  it('closes the modal on Escape keypress', () => {
    const { container } = renderSelector();
    fireEvent.keyDown(container.querySelector('.custom-interval-widget'), { key: 'Escape' });
    assertCalledWith(dateActions.toggleCustomModal, false, undefined);
  });

  it('ignores non-Escape keypresses', () => {
    const { container } = renderSelector();
    fireEvent.keyDown(container.querySelector('.custom-interval-widget'), { key: 'Enter' });
    assert.equal(dateActions.toggleCustomModal.mock.callCount(), 0);
  });

  it('uses customDelta and customInterval from state when present', () => {
    const { getByTestId } = renderSelector({}, { customDelta: 4, customInterval: 2 });
    fireEvent.click(getByTestId('delta-valid'));
    assertCalledWith(dateActions.changeCustomInterval, 5, 2);
  });
});
