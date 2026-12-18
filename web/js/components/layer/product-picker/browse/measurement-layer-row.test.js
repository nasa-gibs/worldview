/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasClass, assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('reactstrap', {
  cache: true,
  exports: {
    ListGroupItem: ({ children, className, id }) => (
      <div data-testid="list-group-item" className={className} id={id}>
        {children}
      </div>
    ),
    UncontrolledTooltip: ({ children, target }) => (
      <div data-testid="uncontrolled-tooltip" data-target={target}>
        {children}
      </div>
    ),
  },
});
mock.module('../../../util/checkbox', {
  cache: true,
  exports: {
    default: ({ children, onCheck, checked, label, id, name }) => (
      <div data-testid="checkbox">
        <input
          type="checkbox"
          onClick={onCheck}
          checked={checked}
          id={id}
          data-label={label}
          data-name={name}
        />
        <label htmlFor={id}>{label}</label>
        {children}
      </div>
    ),
  },
});
mock.module('../../../selected-date', {
  cache: true,
  exports: { default: () => <span data-testid="selected-date">2026-05-27</span> },
});
mock.module('../../../util/monospace-date', {
  cache: true,
  exports: {
    default: ({ children }) => (
      <span data-testid="monospace-date">{children}</span>
    ),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, id }) => <svg data-testid={`fa-icon-${icon}`} id={id} />,
  },
});
mock.module('../../../../modules/layers/actions', {
  cache: true,
  exports: {
    addLayer: mock.fn(() => ({ type: 'ADD_LAYER' })),
    removeLayer: mock.fn(() => ({ type: 'REMOVE_LAYER' })),
  },
});
mock.module('../../../../modules/layers/selectors', {
  cache: true,
  exports: {
    available: mock.fn(() => true),
    getActiveLayersMap: mock.fn((state) => state.layers.active || {}),
  },
});
mock.module('../../../../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => '2026-05-27'),
  },
});
mock.module('../../../../modules/notifications/util', {
  cache: true,
  exports: {
    getLayerNoticesForLayer: mock.fn(() => null),
  },
});

const { default: MeasurementLayerRow } = require('./measurement-layer-row');
const { addLayer, removeLayer } = require('../../../../modules/layers/actions');
const { available } = require('../../../../modules/layers/selectors');
const { getLayerNoticesForLayer } = require('../../../../modules/notifications/util');

const mockStore = configureStore([]);

describe('MeasurementLayerRow', () => {
  let store;

  beforeEach(() => {
    store = mockStore({
      layers: {
        active: {},
      },
      date: {
        selected: '2026-05-27',
      },
      screenSize: {
        isMobile: false,
      },
      notifications: {
        items: [],
      },
      config: {
        features: {
          dataDownload: {
            active: true,
          },
        },
      },
    });
  });

  afterEach(() => {
    clearAllMocks();
  });

  it('renders correctly with basic props', () => {
    render(
      <Provider store={store}>
        <MeasurementLayerRow
          layer={{ id: 'test-layer-1', title: 'Test Layer' }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    assertInDocument(screen.getByTestId('list-group-item'));
    assertInDocument(screen.getByTestId('checkbox'));
    assertInDocument(screen.getByText('Test Layer Title'));
  });

  it('dispatches addLayer action when checkbox is checked and layer is not enabled', () => {
    render(
      <Provider store={store}>
        <MeasurementLayerRow
          layer={{ id: 'test-layer-1', title: 'Test Layer' }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);

    assertCalledWith(addLayer, 'test-layer-1');
  });

  it('dispatches removeLayer action when checkbox is unchecked and layer is enabled', () => {
    const storeWithActiveLayer = mockStore({
      layers: {
        active: { 'test-layer-1': true },
      },
      date: {
        selected: '2026-05-27',
      },
      screenSize: {
        isMobile: false,
      },
      notifications: {
        items: [],
      },
      config: {
        features: {
          dataDownload: {
            active: true,
          },
        },
      },
    });

    render(
      <Provider store={storeWithActiveLayer}>
        <MeasurementLayerRow
          layer={{ id: 'test-layer-1', title: 'Test Layer' }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);

    assertCalledWith(removeLayer, 'test-layer-1');
  });

  it('renders unavailable icon and tooltip when layer is unavailable', () => {
    available.mock.mockImplementation(() => false);

    render(
      <Provider store={store}>
        <MeasurementLayerRow
          layer={{ id: 'test-layer-1', title: 'Test Layer' }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    assertInDocument(screen.getByTestId('fa-icon-ban'));
    assertInDocument(screen.getByTestId('uncontrolled-tooltip'));
    assertInDocument(screen.getByText(/This layer has no visible content on the selected date/));
  });

  it('renders notice icon and tooltip when layer has notices', () => {
    available.mock.mockImplementation(() => true);
    getLayerNoticesForLayer.mock.mockImplementation(() => '<div>Test Notice</div>');

    render(
      <Provider store={store}>
        <MeasurementLayerRow
          layer={{ id: 'test-layer-1', title: 'Test Layer' }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    assertInDocument(screen.getByTestId('fa-icon-exclamation-triangle'));
    assertInDocument(screen.getByTestId('uncontrolled-tooltip'));
  });

  it('renders chartable icon when layer is chartable', () => {
    render(
      <Provider store={store}>
        <MeasurementLayerRow
          layer={{
            id: 'test-layer-1',
            title: 'Test Layer',
            palette: true,
            colormapType: 'continuous',
            layerPeriod: 'Daily',
          }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    const chartableIcon = screen.getByTestId('list-group-item').querySelector('.chartable-icon');
    assertInDocument(chartableIcon);
  });

  it('handles mouse enter and leave events on chartable icon', () => {
    render(
      <Provider store={store}>
        <MeasurementLayerRow
          layer={{
            id: 'test-layer-1',
            title: 'Test Layer',
            palette: true,
            colormapType: 'continuous',
            layerPeriod: 'Daily',
          }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    const wrapper = screen.getByTestId('list-group-item').querySelector('.chartable-icon-wrapper');

    if (wrapper) {
      fireEvent.mouseEnter(wrapper);
      assertInDocument(screen.getByTestId('uncontrolled-tooltip'));

      fireEvent.mouseLeave(wrapper);
    }
  });

  it('applies unavailable class when layer is unavailable', () => {
    available.mock.mockImplementation(() => false);

    render(
      <Provider store={store}>
        <MeasurementLayerRow
          layer={{ id: 'test-layer-1', title: 'Test Layer' }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    const listItem = screen.getByTestId('list-group-item');
    assertHasClass(listItem, 'unavailable');
  });

  it('applies unavailable class when layer has notices', () => {
    available.mock.mockImplementation(() => true);
    getLayerNoticesForLayer.mock.mockImplementation(() => '<div>Notice</div>');

    render(
      <Provider store={store}>
        <MeasurementLayerRow
          layer={{ id: 'test-layer-1', title: 'Test Layer' }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    const listItem = screen.getByTestId('list-group-item');
    assertHasClass(listItem, 'unavailable');
  });

  it('replaces periods in layer id for element ids', () => {
    render(
      <Provider store={store}>
        <MeasurementLayerRow
          layer={{ id: 'test.layer.with.periods', title: 'Test Layer' }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    const listItem = screen.getByTestId('list-group-item');
    assert.equal(listItem.id, 'checkbox-case-test-layer-with-periods');
  });

  it('renders SelectedDate component in tooltip when layer is unavailable', () => {
    available.mock.mockImplementation(() => false);

    render(
      <Provider store={store}>
        <MeasurementLayerRow
          layer={{ id: 'test-layer-1', title: 'Test Layer' }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    assertInDocument(screen.getByTestId('selected-date'));
    assertInDocument(screen.getByTestId('monospace-date'));
  });

  it('displays layer notices as HTML in tooltip', () => {
    available.mock.mockImplementation(() => true);
    getLayerNoticesForLayer.mock.mockImplementation(() => '<strong>Important Notice</strong>');

    render(
      <Provider store={store}>
        <MeasurementLayerRow
          layer={{ id: 'test-layer-1', title: 'Test Layer' }}
          measurementId="test-measurement"
          title="Test Layer Title"
        />
      </Provider>,
    );

    const tooltip = screen.getByTestId('uncontrolled-tooltip');
    assert.ok(tooltip.innerHTML.includes('<strong>Important Notice</strong>'));
  });
});
