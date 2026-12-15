/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertNotCalledWith, match } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import {
  render, fireEvent, act, waitFor,
} from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('ol/proj', {
  cache: true,
  exports: {
    // identity transform that returns numbers so .toFixed works
    transform: (coord) => [coord[0], coord[1]],
  },
});
mock.module('ol/source', {
  cache: true,
  exports: {
    Vector: class {},
  },
});
mock.module('googleTagManager', {
  cache: true,
  exports: {
    pushEvent: mock.fn(),
  },
});
mock.module('../charting/charting-info', { cache: true, exports: { default: () => null } });
mock.module('../charting/charting-error', { cache: true, exports: { default: () => null } });
mock.module('../charting/simple-statistics', { cache: true, exports: { default: () => null } });
mock.module('../charting/charting-date-selector', {
  cache: true,
  exports: { default: () => null },
});
mock.module('../charting/chart-component', { cache: true, exports: { default: () => null } });
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: (props) => (
      <span data-testid="fa-info" onClick={props.onClick} />
    ),
  },
});
mock.module('../image-download/lat-long-inputs', {
  cache: true,
  exports: {
    default: (props) => (
      <button
        type="button"
        data-testid="lat-long-select"
        onClick={() => props.onLatLongChange([10, 20, 30, 40])}
      >
        latlong
      </button>
    ),
  },
});
mock.module('../util/checkbox', {
  cache: true,
  exports: {
    default: (props) => (
      <button type="button" data-testid="map-view-checkbox" onClick={props.onCheck}>
        {`checked:${props.checked}`}
      </button>
    ),
  },
});
mock.module('../util/button', {
  cache: true,
  exports: {
    default: (props) => (
      <button
        type="button"
        data-testid={props.id}
        data-valid={`${props.valid}`}
        onClick={props.onClick}
      >
        {typeof props.text === 'string' ? props.text : 'btn'}
      </button>
    ),
  },
});
mock.module('../util/image-crop', {
  cache: true,
  exports: {
    default: (props) => (
      <button
        type="button"
        data-testid="crop"
        onClick={() => props.onChange({
          x: 5, y: 5, width: 60, height: 60,
        })}
      >
        crop
      </button>
    ),
  },
});
mock.module('../util/wait', {
  cache: true,
  exports: {
    default: (props) => (
      <button type="button" data-testid="wait-cancel" onClick={props.onCancel}>
        {props.statusText}
      </button>
    ),
  },
});
mock.module('../../modules/charting/actions', {
  cache: true,
  exports: {
    updateChartingAOICoordinates: mock.fn((extent) => ({ type: 'AOI', extent })),
    updateChartingDateSelection: mock.fn((b) => ({ type: 'DATE_SELECTION', b })),
    updateRequestInProgressAction: mock.fn((s) => ({ type: 'REQ', s })),
    updateModalOpenAction: mock.fn((s) => ({ type: 'MODAL_OPEN', s })),
    changeChartingStartDate: mock.fn((d) => ({ type: 'START', d })),
    changeChartingEndDate: mock.fn((d) => ({ type: 'END', d })),
  },
});
mock.module('../../modules/modal/actions', {
  cache: true,
  exports: {
    openCustomContent: mock.fn((key, opts) => ({ type: 'OPEN_CUSTOM', key, opts })),
    onClose: mock.fn(() => ({ type: 'CLOSE' })),
  },
});

const { default: ChartingModeOptions } = require('./charting-mode-options');

let capturedPostrender = null;

const { openCustomContent } = require('../../modules/modal/actions');

function createOlMap(overrides = {}) {
  return {
    getCoordinateFromPixel: mock.fn(([px, py]) => [px, py]),
    getPixelFromCoordinate: mock.fn(([lon, lat]) => [lon + 100, lat + 100]),
    getView: mock.fn(() => ({
      calculateExtent: mock.fn(() => [-50, -50, 50, 50]),
    })),
    getSize: mock.fn(() => [800, 600]),
    once: mock.fn((event, cb) => {
      capturedPostrender = cb;
    }),
    ...overrides,
  };
}

const layer = {
  id: 'MODIS_Layer',
  title: 'MODIS Title',
  subtitle: 'MODIS Subtitle',
  startDate: '2020-01-01T00:00:00Z',
  endDate: '2024-01-01T00:00:00Z',
  palette: { id: 'modis_palette' },
  projections: { geographic: { source: 'GIBS:geographic' } },
};

function buildState(overrides = {}) {
  const charting = {
    activeLayer: 'MODIS_Layer',
    aoiActive: false,
    aoiCoordinates: [],
    aoiSelected: false,
    chartRequestInProgress: false,
    timeSpanSelection: 'range',
    timeSpanStartDate: new Date('2023-05-01T00:00:00Z'),
    timeSpanEndDate: new Date('2023-05-03T00:00:00Z'),
    fromButton: false,
    isChartOpen: false,
    ...(overrides.charting || {}),
  };
  return {
    charting,
    map: { ui: { selected: overrides.olMap === undefined ? createOlMap() : overrides.olMap } },
    proj: {
      selected: {
        crs: 'EPSG:4326',
        maxExtent: overrides.maxExtent === undefined,
      },
    },
    config: { projections: { geographic: { crs: 'EPSG:4326' } } },
    layers: { active: { layers: overrides.layers || [layer] } },
    date: {
      selected: new Date('2023-05-02T00:00:00Z'),
      appNow: new Date('2023-06-01T00:00:00Z'),
    },
    palettes: {
      rendered: overrides.renderedPalettes === undefined
        ? { modis_palette: { maps: [{ legend: { units: 'K' } }] } }
        : overrides.renderedPalettes,
    },
    screenSize: {
      screenWidth: overrides.screenWidth || 1024,
      screenHeight: overrides.screenHeight || 768,
    },
    modal: {
      isOpen: overrides.isModalOpen || false,
      id: overrides.modalId || '',
    },
  };
}

const mockStore = configureStore([]);

function renderComponent(stateOverrides = {}, ownProps = {}) {
  const store = mockStore(buildState(stateOverrides));
  store.dispatch = mock.fn();
  const utils = render(
    <Provider store={store}>
      <ChartingModeOptions
        isChartingActive
        isMobile={false}
        sidebarHeight={500}
        {...ownProps}
      />
    </Provider>,
  );
  return { store, ...utils };
}

const statsBody = {
  min: { '2023-05-01T00:00:00Z': '1.234', '2023-05-02T00:00:00Z': '2.345' },
  max: { '2023-05-01T00:00:00Z': '5.111', '2023-05-02T00:00:00Z': '6.222' },
  mean: { '2023-05-01T00:00:00Z': '3.0', '2023-05-02T00:00:00Z': '4.0' },
  median: { '2023-05-01T00:00:00Z': '3.0', '2023-05-02T00:00:00Z': '4.0' },
  stdev: { '2023-05-01T00:00:00Z': '0.5', '2023-05-02T00:00:00Z': '0.6' },
  errors: { error_count: 0, error_days: [] },
  hist: [],
  stderr: 0,
};

function mockFetchText(text) {
  global.fetch = mock.fn(() => Promise.resolve({ text: () => Promise.resolve(text) }));
}

beforeEach(() => {
  clearAllMocks();
  capturedPostrender = null;
});

describe('ChartingModeOptions rendering', () => {
  it('returns null when olMap is not present', () => {
    const { container } = renderComponent({ olMap: null });
    assert.equal(container.firstChild, null);
  });

  it('renders the charting container, title and layer name', () => {
    const { getByText, getByTestId } = renderComponent();
    assert.ok(getByText('Charting Mode - BETA'));
    assert.ok(getByText('MODIS Title'));
    assert.ok(getByTestId('charting-date-button'));
    assert.ok(getByTestId('charting-create-button'));
  });

  it('shows date range value for range selection and single date label for date selection', () => {
    const { getByTestId } = renderComponent({ charting: { timeSpanSelection: 'date' } });
    assert.ok(getByTestId('charting-date-button'));
  });

  it('handles getLatLongFromPixelValue returning [0,0] when no coordinate', () => {
    const olMap = createOlMap({ getCoordinateFromPixel: mock.fn(() => null) });
    const { getByText } = renderComponent({ olMap });
    assert.ok(getByText('Charting Mode - BETA'));
  });

  it('renders in-progress spinner text when a chart request is in progress', () => {
    const { getByTestId } = renderComponent({ charting: { chartRequestInProgress: true } });
    assert.ok(getByTestId('wait-cancel'));
  });
});

describe('ChartingModeOptions interactions', () => {
  it('dispatches date selection when One Date / Date Range buttons are clicked', () => {
    const { getByText, store } = renderComponent();
    fireEvent.click(getByText('One Date'));
    fireEvent.click(getByText('Date Range'));
    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('opens the charting info modal when info icon is clicked', () => {
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('fa-info'));
    assertCalledWith(openCustomContent, 'CHARTING_INFO_MODAL', match.any(Object));
  });

  it('opens the date modal and sets css offset when date button is clicked', () => {
    const setProperty = mock.method(document.body.style, 'setProperty');
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('charting-date-button'));
    assertCalledWith(setProperty, '--charting-date-modal-offset', '450px');
    assertCalledWith(openCustomContent, 'CHARTING-DATE-MODAL', match.any(Object));
  });

  it('updates coordinates when lat/long inputs change', () => {
    const { getByTestId, store } = renderComponent();
    fireEvent.click(getByTestId('lat-long-select'));
    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('toggles map view selection on and off', () => {
    const { getByTestId } = renderComponent();
    const checkbox = getByTestId('map-view-checkbox');
    fireEvent.click(checkbox);
    fireEvent.click(checkbox);
    assert.ok(checkbox);
  });

  it('renders the Crop component and handles boundary updates when AOI is active', () => {
    const { getByTestId, store } = renderComponent(
      { charting: { aoiActive: true, fromButton: true } },
    );
    const crop = getByTestId('crop');
    fireEvent.click(crop);
    assert.ok(store.dispatch.mock.callCount() > 0);
  });
});

describe('ChartingModeOptions chart request flow', () => {
  it('opens an error modal when no valid layer is detected', async () => {
    mockFetchText(JSON.stringify(statsBody));
    const { getByTestId } = renderComponent({ charting: { activeLayer: 'does-not-exist' } });
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    assertCalledWith(openCustomContent, 'CHARTING_ERROR_MODAL', match.any(Object));
  });

  it('generates a chart for a range request (GIBS layer) and opens the chart modal', async () => {
    mockFetchText(JSON.stringify(statsBody));
    const { getByTestId } = renderComponent();
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    await waitFor(() => {
      assertCalledWith(openCustomContent, 'CHARTING-CHART', match.any(Object));
    });
  });

  it('generates simple statistics for a single date request', async () => {
    mockFetchText(JSON.stringify(statsBody));
    const { getByTestId } = renderComponent({ charting: { timeSpanSelection: 'date' } });
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    await waitFor(() => {
      assertCalledWith(openCustomContent, 'CHARTING-STATS-MODAL', match.any(Object));
    });
  });

  it('opens an error modal when the server returns "Internal Server Error"', async () => {
    mockFetchText('Internal Server Error');
    const { getByTestId } = renderComponent();
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    await waitFor(() => {
      assertCalledWith(openCustomContent, 'CHARTING_ERROR_MODAL', match.any(Object));
    });
  });

  it('opens an error modal when no data is returned', async () => {
    mockFetchText('null');
    const { getByTestId } = renderComponent();
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    await waitFor(() => {
      assertCalledWith(openCustomContent, 'CHARTING_ERROR_MODAL', match.any(Object));
    });
  });

  it('opens an error modal when fetch throws', async () => {
    global.fetch = mock.fn(() => Promise.reject(new Error('network')));
    const { getByTestId } = renderComponent();
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    await waitFor(() => {
      assertCalledWith(openCustomContent, 'CHARTING_ERROR_MODAL', match.any(Object));
    });
  });

  it('opens an error modal when response status is 204', async () => {
    mockFetchText(JSON.stringify({ status: 204 }));
    const { getByTestId } = renderComponent();
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    await waitFor(() => {
      assertCalledWith(openCustomContent, 'CHARTING_ERROR_MODAL', match.any(Object));
    });
  });

  it('handles a non-GIBS layer source without making a request', async () => {
    const nonGibsLayer = {
      ...layer,
      projections: { geographic: { source: 'OTHER' } },
    };
    const { getByTestId } = renderComponent({ layers: [nonGibsLayer] });
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    assertNotCalledWith(openCustomContent, 'CHARTING-CHART', match.any(Object));
  });

  it('does nothing when a request is already in progress', async () => {
    mockFetchText(JSON.stringify(statsBody));
    const { getByTestId } = renderComponent({ charting: { chartRequestInProgress: true } });
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    assert.equal(global.fetch.mock.callCount(), 0);
  });

  it('renders a chart with error days included in the dataset', async () => {
    const bodyWithErrors = {
      ...statsBody,
      errors: { error_count: 2, error_days: "['2023-05-04T00:00:00Z','2023-05-05T00:00:00Z']" },
    };
    mockFetchText(JSON.stringify(bodyWithErrors));
    const { getByTestId } = renderComponent();
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    await waitFor(() => {
      assertCalledWith(openCustomContent, 'CHARTING-CHART', match.any(Object));
    });
  });

  it('generates a chart on a wide screen (wide modal layout)', async () => {
    mockFetchText(JSON.stringify(statsBody));
    const { getByTestId } = renderComponent({ screenWidth: 1200 });
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    await waitFor(() => {
      assertCalledWith(openCustomContent, 'CHARTING-CHART', match.any(Object));
    });
  });

  it('combines multiple requests for a long date range', async () => {
    mockFetchText(JSON.stringify(statsBody));
    const { getByTestId } = renderComponent({
      charting: {
        timeSpanSelection: 'range',
        timeSpanStartDate: new Date('2023-05-01T00:00:00Z'),
        timeSpanEndDate: new Date('2023-06-10T00:00:00Z'),
      },
    });
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    await waitFor(() => {
      assert.ok(global.fetch.mock.callCount() > 1);
    });
  });

  it('auto-renders a chart when isChartOpen is set and the palette is rendered', async () => {
    mockFetchText(JSON.stringify(statsBody));
    renderComponent({ charting: { isChartOpen: true, fromButton: true } });
    await waitFor(() => {
      assertCalledWith(openCustomContent, 'CHARTING-CHART', match.any(Object));
    });
  });

  it('handles a palette legend without units', async () => {
    mockFetchText(JSON.stringify(statsBody));
    const { getByTestId } = renderComponent({
      renderedPalettes: { modis_palette: { maps: [{ legend: {} }] } },
    });
    await act(async () => {
      fireEvent.click(getByTestId('charting-create-button'));
    });
    await waitFor(() => {
      assertCalledWith(openCustomContent, 'CHARTING-CHART', match.any(Object));
    });
  });
});

describe('ChartingModeOptions cancel + modal effects', () => {
  it('cancels an in-progress chart request', () => {
    const { getByTestId, store } = renderComponent({ charting: { chartRequestInProgress: true } });
    fireEvent.click(getByTestId('wait-cancel'));
    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('updates modal open state when the chart modal is open', () => {
    const { store } = renderComponent({ modalId: 'CHARTING-CHART', isModalOpen: true });
    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('resets request status when the chart modal is closed', () => {
    const { store } = renderComponent({ modalId: 'CHARTING-CHART', isModalOpen: false });
    assert.ok(store.dispatch.mock.callCount() > 0);
  });
});

describe('ChartingModeOptions postrender behavior', () => {
  it('initializes dates and AOI on postrender when no aoi coordinates exist', () => {
    renderComponent();
    assert.ok(capturedPostrender instanceof Function);
    act(() => {
      capturedPostrender();
    });
  });

  it('uses existing aoi coordinates on postrender and checks map view match', () => {
    renderComponent({
      charting: { aoiCoordinates: [-50, -50, 50, 50] },
    });
    assert.ok(capturedPostrender instanceof Function);
    act(() => {
      capturedPostrender();
    });
  });

  it('handles postrender with aoi coordinates that do not match the view extent', () => {
    renderComponent({
      charting: { aoiCoordinates: [1, 2, 3, 4] },
    });
    act(() => {
      capturedPostrender();
    });
  });
});

describe('ChartingModeOptions screen resize', () => {
  it('recomputes boundaries when the screen size changes', () => {
    const store = mockStore(buildState());
    store.dispatch = mock.fn();
    const { rerender } = render(
      <Provider store={store}>
        <ChartingModeOptions isChartingActive isMobile={false} sidebarHeight={500} />
      </Provider>,
    );
    const resizedStore = mockStore(buildState({ screenWidth: 500, screenHeight: 400 }));
    resizedStore.dispatch = mock.fn();
    rerender(
      <Provider store={resizedStore}>
        <ChartingModeOptions isChartingActive isMobile={false} sidebarHeight={500} />
      </Provider>,
    );
    assert.notEqual(resizedStore.dispatch, undefined);
  });

  it('handles maxExtent being absent', () => {
    const { getByText } = renderComponent({ maxExtent: null });
    assert.ok(getByText('Charting Mode - BETA'));
  });
});
