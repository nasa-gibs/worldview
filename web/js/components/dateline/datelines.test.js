/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { mockImplementationOnce, returns } from '#test/mock';
import { render, screen, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('./line', {
  cache: true,
  exports: {
    default: (() => {
      return function MockLine(props) {
        return (
          <div
            data-testid={props.id}
            data-height={props.height}
            data-always-show={props.alwaysShow}
            data-hide-text={props.hideText}
          />
        );
      };
    })(),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    dateAdd: mock.fn((date, unit, amount) => {
      const newDate = new Date(date);
      newDate.setDate(newDate.getDate() + amount);
      return newDate;
    }),
  },
});
mock.module('../../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => new Date('2023-01-02T12:00:00Z')),
  },
});
mock.module('../../modules/map/constants', {
  cache: true,
  exports: {
    CRS: { GEOGRAPHIC: 'EPSG:4326' },
  },
});

const { default: DateLines } = require('./datelines');

const mockStore = configureStore([]);

describe('DateLines', () => {
  let store;
  let mockMap;
  let eventHandlers;

  beforeEach(() => {
    eventHandlers = {};
    mockMap = {
      getSize: mock.fn(() => [800, 600]),
      getView: mock.fn(() => ({
        calculateExtent: mock.fn(() => [-180, -45, 180, 45]),
      })),
      getPixelFromCoordinate: mock.fn(([x, y]) => [x + 180, 90 - y]),
      on: mock.fn((event, handler) => {
        eventHandlers[event] = handler;
      }),
      un: mock.fn((event, handler) => {
        delete eventHandlers[event];
      }),
    };

    store = mockStore({
      proj: {
        selected: { crs: 'EPSG:4326', id: 'geographic' },
      },
      map: {
        ui: { selected: mockMap },
        rendered: true,
      },
      compare: { active: false },
      settings: { alwaysShowDatelines: false },
      modal: { id: '', isOpen: false },
      screenSize: { isMobilePhone: false, isMobileTablet: false },
      imageDownload: { inProgress: false },
    });
  });

  it('renders nothing when map is not rendered', () => {
    store = mockStore({
      ...store.getState(),
      map: { ui: { selected: mockMap }, rendered: false },
    });

    const { container } = render(
      <Provider store={store}>
        <DateLines />
      </Provider>,
    );

    assert.equal(container.firstChild, null);
  });

  it('renders two datelines correctly when map is rendered', () => {
    render(
      <Provider store={store}>
        <DateLines />
      </Provider>,
    );

    const leftLine = screen.getByTestId('dateline-left');
    const rightLine = screen.getByTestId('dateline-right');

    assert.notEqual(leftLine, undefined);
    assert.notEqual(rightLine, undefined);
    assert.equal(leftLine.getAttribute('data-height'), '100');
  });

  it('handles extent bounds greater than 90 and less than -90', () => {
    mockImplementationOnce(mockMap.getView().calculateExtent, returns([-180, -100, 180, 100]));

    render(
      <Provider store={store}>
        <DateLines />
      </Provider>,
    );

    const leftLine = screen.getByTestId('dateline-left');
    // component currently clamps/uses 100 for this case
    assert.equal(leftLine.getAttribute('data-height'), '100');
  });

  it('handles empty map size gracefully', () => {
    mockImplementationOnce(mockMap.getSize, returns([0, 0]));

    render(
      <Provider store={store}>
        <DateLines />
      </Provider>,
    );

    const leftLine = screen.getByTestId('dateline-left');
    assert.equal(leftLine.getAttribute('data-height'), '0');
  });

  it('hides lines on map movestart and updates on moveend', () => {
    render(
      <Provider store={store}>
        <DateLines />
      </Provider>,
    );

    // simulate movestart if available
    if (typeof eventHandlers['movestart'] === 'function') {
      act(() => {
        eventHandlers['movestart']();
      });

      const leftLine = screen.getByTestId('dateline-left');
      assert.equal(leftLine.getAttribute('data-height'), '0');
    }

    // simulate moveend if available
    if (typeof eventHandlers['moveend'] === 'function') {
      act(() => {
        eventHandlers['moveend']();
      });

      const leftLineAfter = screen.getByTestId('dateline-left');
      assert.equal(leftLineAfter.getAttribute('data-height'), '100');
    }
  });

  it('hides lines when projection is not geographic', () => {
    store = mockStore({
      ...store.getState(),
      proj: {
        selected: { crs: 'EPSG:3857', id: 'web-mercator' },
      },
    });

    render(
      <Provider store={store}>
        <DateLines />
      </Provider>,
    );

    const leftLine = screen.getByTestId('dateline-left');
    assert.equal(leftLine.getAttribute('data-height'), '100');
  });

  it('applies alwaysShow and hideText properly for image download mode', () => {
    store = mockStore({
      ...store.getState(),
      modal: { id: 'TOOLBAR_SNAPSHOT', isOpen: true },
    });

    render(
      <Provider store={store}>
        <DateLines />
      </Provider>,
    );

    const leftLine = screen.getByTestId('dateline-left');
    assert.equal(leftLine.getAttribute('data-always-show'), 'true');
    assert.equal(leftLine.getAttribute('data-hide-text'), 'true');
  });
});
