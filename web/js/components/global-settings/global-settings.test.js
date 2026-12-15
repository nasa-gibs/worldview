import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../../modules/settings/actions', {
  cache: true,
  exports: {
    changeTemperatureUnit: mock.fn(() => ({ type: 'CHANGE_TEMP' })),
    changeDatelineVisibility: mock.fn(() => ({ type: 'CHANGE_DATELINE' })),
    changeCoordinateFormat: mock.fn(() => ({ type: 'CHANGE_COORD' })),
  },
});
mock.module('./temperature-unit-buttons', {
  cache: true,
  exports: {
    default: ({ changeTemperatureUnit }) => (
      <button data-testid="temp-btn" onClick={() => changeTemperatureUnit('F')} />
    ),
  },
});
mock.module('./coordinate-format-buttons', {
  cache: true,
  exports: {
    default: ({ changeCoordinateFormat }) => (
      <button data-testid="coord-btn" onClick={() => changeCoordinateFormat('DMS')} />
    ),
  },
});
mock.module('../util/hover-tooltip', {
  cache: true,
  exports: { default: () => <div data-testid="hover-tooltip" /> },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => <svg data-testid="fa-icon" />,
  },
});

const { default: GlobalSettings } = require('./global-settings');
const {
  changeTemperatureUnit,
  changeDatelineVisibility,
  changeCoordinateFormat,
} = require('../../modules/settings/actions');

const mockStore = configureStore([]);

describe('GlobalSettings Component', () => {
  let store;

  beforeEach(() => {
    store = mockStore({
      settings: {
        globalTemperatureUnit: 'C',
        alwaysShowDatelines: true,
        coordinateFormat: 'decimal',
      },
    });
    store.dispatch = mock.fn();
    clearAllMocks();
  });

  it('renders the component and buttons properly', () => {
    render(
      <Provider store={store}>
        <GlobalSettings />
      </Provider>,
    );
    assertInDocument(screen.getByText('Always'));
    assertInDocument(screen.getByText('On Hover'));
    assertInDocument(screen.getByText('Show Antimeridian / Approximate Date Line'));
  });

  it('dispatches toggleAlwaysShowDatelines(true) on "Always" button click', () => {
    render(
      <Provider store={store}>
        <GlobalSettings />
      </Provider>,
    );
    fireEvent.click(screen.getByText('Always'));
    assertCalledWith(changeDatelineVisibility, true);
    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('dispatches toggleAlwaysShowDatelines(false) on "On Hover" button click', () => {
    render(
      <Provider store={store}>
        <GlobalSettings />
      </Provider>,
    );
    fireEvent.click(screen.getByText('On Hover'));
    assertCalledWith(changeDatelineVisibility, false);
    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('dispatches changeTemperatureUnit action triggered by child component', () => {
    render(
      <Provider store={store}>
        <GlobalSettings />
      </Provider>,
    );
    fireEvent.click(screen.getByTestId('temp-btn'));
    assertCalledWith(changeTemperatureUnit, 'F');
    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('dispatches changeCoordinateFormat action triggered by child component', () => {
    render(
      <Provider store={store}>
        <GlobalSettings />
      </Provider>,
    );
    fireEvent.click(screen.getByTestId('coord-btn'));
    assertCalledWith(changeCoordinateFormat, 'DMS');
    assert.ok(store.dispatch.mock.callCount() > 0);
  });
});
