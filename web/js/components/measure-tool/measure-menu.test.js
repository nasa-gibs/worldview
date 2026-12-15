import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, match } from '#test/assert';
import { assertChecked, assertHasAttribute, assertInDocument, assertNotChecked } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../../modules/modal/actions', {
  cache: true,
  exports: {
    onToggle: mock.fn(() => ({ type: 'ON_TOGGLE' })),
  },
});
mock.module('../../modules/measure/actions', {
  cache: true,
  exports: {
    changeUnits: mock.fn((units) => ({ type: 'CHANGE_UNITS', units })),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    events: { trigger: mock.fn() },
  },
});
mock.module('../util/icon-list', {
  cache: true,
  exports: {
    default: function MockIconList({ list, onClick, size }) {
      return (
        <ul data-testid="icon-list" data-size={size}>
          {list.filter((item) => !item.hidden).map((item) => (
            <li key={item.key}>
              <button type="button" data-testid={item.id} onClick={() => onClick(item.key)}>
                {item.text}
              </button>
            </li>
          ))}
        </ul>
      );
    },
  },
});

const { default: MeasureMenu } = require('./measure-menu');

const mockStore = configureStore([]);

const defaultState = {
  screenSize: { isMobileDevice: false },
  modal: { customProps: { touchDevice: false } },
  measure: {
    unitOfMeasure: 'km',
    allMeasurements: { 'EPSG:4326': {} },
  },
  proj: { selected: { crs: 'EPSG:4326' } },
};

function renderMenu(stateOverrides = {}) {
  const state = {
    ...defaultState,
    ...stateOverrides,
    measure: { ...defaultState.measure, ...(stateOverrides.measure || {}) },
    modal: { ...defaultState.modal, ...(stateOverrides.modal || {}) },
  };
  const store = mockStore(state);
  const utils = render(
    <Provider store={store}>
      <MeasureMenu />
    </Provider>,
  );
  return { ...utils, store };
}

describe('MeasureMenu', () => {
  beforeEach(() => clearAllMocks());

  describe('rendering', () => {
    it('renders the unit toggle switch', () => {
      renderMenu();
      assertInDocument(screen.getByRole('checkbox', { name: /km/i }));
    });

    it('shows km label when unitOfMeasure is km', () => {
      renderMenu();
      assertInDocument(screen.getByText('km'));
    });

    it('shows mi label when unitOfMeasure is mi', () => {
      renderMenu({ measure: { unitOfMeasure: 'mi', allMeasurements: { 'EPSG:4326': {} } } });
      assertInDocument(screen.getByText('mi'));
    });

    it('unit toggle is unchecked when unit is km', () => {
      renderMenu();
      assertNotChecked(screen.getByRole('checkbox'));
    });

    it('unit toggle is checked when unit is mi', () => {
      renderMenu({ measure: { unitOfMeasure: 'mi', allMeasurements: { 'EPSG:4326': {} } } });
      assertChecked(screen.getByRole('checkbox'));
    });

    it('renders the distance and area measure buttons', () => {
      renderMenu();
      assertInDocument(screen.getByTestId('measure-distance-button'));
      assertInDocument(screen.getByTestId('measure-area-button'));
    });

    it('hides remove-measurements button when no measurements exist', () => {
      renderMenu();
      assert.equal(screen.queryByTestId('clear-measurements-button'), null);
    });

    it('shows remove-measurements button when measurements exist', () => {
      renderMenu({
        measure: {
          unitOfMeasure: 'km',
          allMeasurements: { 'EPSG:4326': { m1: {} } },
        },
      });
      assertInDocument(screen.getByTestId('clear-measurements-button'));
    });

    it('hides download-geojson button when no measurements exist', () => {
      renderMenu();
      assert.equal(screen.queryByTestId('download-geojson-button'), null);
    });

    it('shows download-geojson button when measurements exist and not mobile', () => {
      renderMenu({
        measure: {
          unitOfMeasure: 'km',
          allMeasurements: { 'EPSG:4326': { m1: {} } },
        },
        screenSize: { isMobileDevice: false },
      });
      assertInDocument(screen.getByTestId('download-geojson-button'));
    });

    it('hides download-geojson button on mobile even when measurements exist', () => {
      renderMenu({
        measure: {
          unitOfMeasure: 'km',
          allMeasurements: { 'EPSG:4326': { m1: {} } },
        },
        screenSize: { isMobileDevice: true },
      });
      assert.equal(screen.queryByTestId('download-geojson-button'), null);
    });
  });

  describe('icon list size', () => {
    it('uses small icon list for non-touch devices', () => {
      renderMenu({ modal: { customProps: { touchDevice: false } } });
      assertHasAttribute(screen.getByTestId('icon-list'), 'data-size', 'small');
    });

    it('uses large icon list for touch devices', () => {
      renderMenu({ modal: { customProps: { touchDevice: true } } });
      assertHasAttribute(screen.getByTestId('icon-list'), 'data-size', 'large');
    });
  });

  describe('interactions', () => {
    it('dispatches changeUnits with mi when toggle is checked', () => {
      const { store } = renderMenu();
      fireEvent.click(screen.getByRole('checkbox'));
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'CHANGE_UNITS', units: 'mi' }));
    });

    it('dispatches changeUnits with km when toggle is unchecked', () => {
      const { store } = renderMenu({ measure: { unitOfMeasure: 'mi', allMeasurements: { 'EPSG:4326': {} } } });
      fireEvent.click(screen.getByRole('checkbox'));
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'CHANGE_UNITS', units: 'km' }));
    });

    it('triggers measure:distance event and closes modal on distance button click', () => {
      const util = require('../../util/util');
      const { store } = renderMenu();
      fireEvent.click(screen.getByTestId('measure-distance-button'));
      assertCalledWith(util.events.trigger, 'measure:distance');
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'ON_TOGGLE' }));
    });

    it('triggers measure:area event and closes modal on area button click', () => {
      const util = require('../../util/util');
      const { store } = renderMenu();
      fireEvent.click(screen.getByTestId('measure-area-button'));
      assertCalledWith(util.events.trigger, 'measure:area');
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'ON_TOGGLE' }));
    });

    it('triggers measure:clear event on remove-measurements click', () => {
      const util = require('../../util/util');
      const { store } = renderMenu({
        measure: {
          unitOfMeasure: 'km',
          allMeasurements: { 'EPSG:4326': { m1: {} } },
        },
      });
      fireEvent.click(screen.getByTestId('clear-measurements-button'));
      assertCalledWith(util.events.trigger, 'measure:clear');
      const actions = store.getActions();
      assertContainsEqual(actions, match.objectContaining({ type: 'ON_TOGGLE' }));
    });
  });
});
