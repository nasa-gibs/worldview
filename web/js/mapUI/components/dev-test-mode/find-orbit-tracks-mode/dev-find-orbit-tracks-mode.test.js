/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, match } from '#test/assert';
import {
  assertDisabled,
  assertEnabled,
  assertHasAttribute,
  assertHasStyle,
  assertHasTextContent,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import {
  clearAllMocks,
  esModule,
  mockImplementationOnce,
  rejects,
  resolves,
  returns,
} from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

let mockUsePreviousValue;

// ─── Mocks ────────────────────────────────────────────────────────────────────

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ id, className }) => <span id={id} className={className} />,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Button: ({
      children, onClick, disabled, style, className, color, outline, active,
    }) => (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        style={style}
        className={className}
        data-color={color}
        data-outline={String(!!outline)}
        data-active={String(!!active)}
        data-testid={`btn-${typeof children === 'string'
          ? children.trim().toLowerCase()
            .replace(/\s+/g, '-')
          : 'spinner'}`}
      >
        {children}
      </button>
    ),
    ButtonGroup: ({ children }) => <div data-testid="button-group">{children}</div>,
    Badge: ({ children, color, className }) => (
      <span data-testid="badge" data-color={color} className={className}>{children}</span>
    ),
    FormGroup: ({ children, className }) => <div className={className}>{children}</div>,
    Label: ({ children }) => <label>{children}</label>,
    Spinner: ({ size, color }) => <span data-testid="spinner" data-size={size} data-color={color} />,
    UncontrolledTooltip: ({
      children, id, target, placement,
    }) => (
      <div data-testid="tooltip" data-id={id} data-target={target} data-placement={placement}>
        {children}
      </div>
    ),
  },
});
mock.module('../pixel-test-mode/tile-image-test-dropdown-selection', {
  cache: true,
  exports: esModule({
    default: ({ setLayerSelection }) => (
      <div data-testid="dropdown-selector">
        <button
          type="button"
          data-testid="dropdown-select-orbital"
          onClick={() => setLayerSelection({ id: 'VIIRS_SNPP_Orbital_Track', period: 'daily' })}
        >
          Select Orbital Layer
        </button>
        <button
          type="button"
          data-testid="dropdown-select-no-threshold"
          onClick={() => setLayerSelection({ id: 'LAYER_NO_THRESHOLD', period: 'daily' })}
        >
          Select No Threshold Layer
        </button>
      </div>
    ),
  }),
});
mock.module('ol/extent', {
  cache: true,
  exports: {
    getIntersection: mock.fn(),
    getArea: mock.fn(),
    isEmpty: mock.fn(),
  },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    transformExtent: mock.fn((extent) => [`mercator_${extent[0]}`, extent[1], extent[2], extent[3]]),
  },
});
mock.module('../../../../modules/date/actions', {
  cache: true,
  exports: {
    selectDate: mock.fn((date) => ({ type: 'SELECT_DATE', date })),
  },
});
mock.module('../../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayers: mock.fn(() => [
      { id: 'VIIRS_SNPP_Orbital_Track', layergroup: 'Orbital Track', period: 'daily' },
      { id: 'NON_ORBITAL', layergroup: 'Other', period: 'daily' },
    ]),
  },
});
mock.module('../../kiosk/tile-measurement/utils/date-util', {
  cache: true,
  exports: {
    formatReduxDailyDate: mock.fn((d) => {
      return d instanceof Date ? d.toISOString().slice(0, 10) : String(d);
    }),
    getOrbitalDates: mock.fn(() => ['2024-01-15', '2024-01-16', '2024-01-17']),
  },
});
mock.module('../utils/image-api-request-experimental', {
  cache: true,
  exports: { default: mock.fn() },
});
mock.module('../../kiosk/tile-measurement/utils/calculate-pixels', {
  cache: true,
  exports: { default: mock.fn() },
});
mock.module('../../kiosk/tile-measurement/utils/layer-data-eic', {
  cache: true,
  exports: {
    layerPixelData: {
      VIIRS_SNPP_Orbital_Track: { threshold: 0.5 },
    },
  },
});
mock.module('../../../../util/customHooks', {
  cache: true,
  exports: {
    default: mock.fn((val) => {
      const prev = mockUsePreviousValue;
      mockUsePreviousValue = val;
      return prev;
    }),
  },
});

const { default: FindOrbitTracksMode } = require('./dev-find-orbit-tracks-mode');
const { getIntersection, getArea, isEmpty } = require('ol/extent');
const { transformExtent } = require('ol/proj');
const {
  formatReduxDailyDate,
  getOrbitalDates,
} = require('../../kiosk/tile-measurement/utils/date-util');
const fetchWMSImageExperimental = require('../utils/image-api-request-experimental');
const calculatePixels = require('../../kiosk/tile-measurement/utils/calculate-pixels');

const mockStore = configureMockStore();

const mockView = {
  getZoom: mock.fn(() => 8),
  calculateExtent: mock.fn(() => [-100, 30, -80, 50]),
  getSize: mock.fn(() => [800, 600]),
};

const mockMap = {
  getView: mock.fn(() => mockView),
  getSize: mock.fn(() => [800, 600]),
};

const selectedDate = new Date('2024-01-15T00:00:00Z');

const latestDate = new Date('2024-01-20T00:00:00Z');

function buildStore(dateOverrides = {}) {
  return mockStore({
    map: { ui: { selected: mockMap } },
    compare: { activeString: 'activeA' },
    date: {
      selected: selectedDate,
      appNow: latestDate,
      ...dateOverrides,
    },
  });
}

function renderComponent(store) {
  const s = store ?? buildStore();
  const utils = render(
    <Provider store={s}>
      <FindOrbitTracksMode />
    </Provider>,
  );
  return { ...utils, store: s };
}

// Helpers to set up a component ready to click "Search For Imagery"
function selectLayerAndMethod(layerTestId = 'dropdown-select-orbital', methodBtnId = 'btn-forwards') {
  fireEvent.click(screen.getByTestId(layerTestId));
  fireEvent.click(screen.getByTestId(methodBtnId));
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('FindOrbitTracksMode', () => {
  let mockImgInstance;

  beforeEach(() => {
    clearAllMocks();
    mockUsePreviousValue = undefined;

    mockView.getZoom.mock.mockImplementation(() => 8);
    mockView.calculateExtent.mock.mockImplementation(returns([-100, 30, -80, 50]));
    mockView.getSize.mock.mockImplementation(returns([800, 600]));
    mock.method(console, 'log', () => {});
    mock.method(console, 'error', () => {});

    // Capture the Image instance so tests can trigger onload/onerror
    mockImgInstance = { src: null, onload: null, onerror: null };
    mock.method(global, 'Image', () => mockImgInstance);

    // Default: valid extent overlap (>25%)
    getIntersection.mock.mockImplementation(returns([-95, 32, -85, 45]));
    getArea.mock.mockImplementation(() => 50);
    isEmpty.mock.mockImplementation(() => false);

    fetchWMSImageExperimental.mock.mockImplementation(resolves('mock-wms-url'));
    calculatePixels.mock.mockImplementation(resolves(0.5));
    getOrbitalDates.mock.mockImplementation(returns(['2024-01-15', '2024-01-16', '2024-01-17']));
    formatReduxDailyDate.mock.mockImplementation((d) => (
      d instanceof Date ? d.toISOString().slice(0, 10) : String(d)
    ));
  });

  afterEach(() => {
    console.log.mock.restore();
    console.error.mock.restore();
    global.Image.mock.restore();
  });

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders without crashing', () => {
      assert.doesNotThrow(() => renderComponent());
    });

    it('renders the "Orbit Track Test Mode" heading', () => {
      renderComponent();
      assertInDocument(screen.getByText('Orbit Track Test Mode'));
    });

    it('renders the tooltip with correct target', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('tooltip'), 'data-target', 'orbit-track-test-info-icon');
    });

    it('renders the tooltip with correct id', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('tooltip'), 'data-id', 'orbit-track-test-tooltip');
    });

    it('renders the tooltip with correct content', () => {
      renderComponent();
      assertInDocument(screen.getByText('Find nearest imagery date with orbit tracks for current extent'));
    });

    it('renders the tooltip with placement "right"', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('tooltip'), 'data-placement', 'right');
    });

    it('renders the minimum zoom badge with value 7', () => {
      renderComponent();
      assertHasTextContent(screen.getAllByTestId('badge')[0], '7');
    });

    it('renders the current zoom badge with the map zoom value', () => {
      renderComponent();
      assertHasTextContent(screen.getAllByTestId('badge')[1], '8.00');
    });

    it('renders the current zoom badge as "success" when zoom >= 7', () => {
      renderComponent();
      assertHasAttribute(screen.getAllByTestId('badge')[1], 'data-color', 'success');
    });

    it('renders the current zoom badge as "danger" when zoom < 7', () => {
      mockView.getZoom.mock.mockImplementation(() => 4);
      renderComponent();
      assertHasAttribute(screen.getAllByTestId('badge')[1], 'data-color', 'danger');
    });

    it('renders the DropdownSelector', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('dropdown-selector'));
    });

    it('renders the "Select a date search method" label', () => {
      renderComponent();
      assertInDocument(screen.getByText('Select a date search method'));
    });

    it('renders Forwards, Backwards, and Both buttons', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('btn-forwards'));
      assertInDocument(screen.getByTestId('btn-backwards'));
      assertInDocument(screen.getByTestId('btn-both'));
    });

    it('renders the "Search For Imagery" button', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('btn-search-for-imagery'));
    });

    it('renders "No date found" in the badge initially', () => {
      renderComponent();
      assertInDocument(screen.getByText('No date found'));
    });

    it('renders the "Date Found:" label', () => {
      renderComponent();
      assertInDocument(screen.getByText('Date Found:'));
    });

    it('renders the "Take Me There" button', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('btn-take-me-there'));
    });

    it('renders "Search For Imagery" button with orange background', () => {
      renderComponent();
      assertHasStyle(screen.getByTestId('btn-search-for-imagery'), { backgroundColor: '#d54e21' });
    });

    it('renders "Take Me There" button with orange background', () => {
      renderComponent();
      assertHasStyle(screen.getByTestId('btn-take-me-there'), { backgroundColor: '#d54e21' });
    });
  });

  // ── buttonDisabled logic ───────────────────────────────────────────────────

  describe('buttonDisabled logic', () => {
    it('disables "Search For Imagery" when no layer selected and no search method', () => {
      renderComponent();
      assertDisabled(screen.getByTestId('btn-search-for-imagery'));
    });

    it('disables "Search For Imagery" when layer selected but searchMethod is 0', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-orbital'));
      assertDisabled(screen.getByTestId('btn-search-for-imagery'));
    });

    it('disables "Search For Imagery" when searchMethod set but no layer selected', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('btn-forwards'));
      assertDisabled(screen.getByTestId('btn-search-for-imagery'));
    });

    it('disables "Search For Imagery" when zoom < 7', () => {
      mockView.getZoom.mock.mockImplementation(() => 5);
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-orbital'));
      fireEvent.click(screen.getByTestId('btn-forwards'));
      assertDisabled(screen.getByTestId('btn-search-for-imagery'));
    });

    it('enables "Search For Imagery" when layer selected, searchMethod set, and zoom >= 7', () => {
      renderComponent();
      selectLayerAndMethod();
      assertEnabled(screen.getByTestId('btn-search-for-imagery'));
    });

    it('disables "Take Me There" when dateFound is null', () => {
      renderComponent();
      assertDisabled(screen.getByTestId('btn-take-me-there'));
    });
  });

  // ── searchMethod buttons ───────────────────────────────────────────────────

  describe('searchMethod buttons', () => {
    it('sets Forwards active when clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('btn-forwards'));
      assertHasAttribute(screen.getByTestId('btn-forwards'), 'data-active', 'true');
    });

    it('sets Backwards active when clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('btn-backwards'));
      assertHasAttribute(screen.getByTestId('btn-backwards'), 'data-active', 'true');
    });

    it('sets Both active when clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('btn-both'));
      assertHasAttribute(screen.getByTestId('btn-both'), 'data-active', 'true');
    });

    it('deactivates the previous search method when a new one is clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('btn-forwards'));
      fireEvent.click(screen.getByTestId('btn-backwards'));
      assertHasAttribute(screen.getByTestId('btn-forwards'), 'data-active', 'false');
      assertHasAttribute(screen.getByTestId('btn-backwards'), 'data-active', 'true');
    });

    it('passes searchMethod value to getOrbitalDates', async () => {
      renderComponent();
      selectLayerAndMethod('dropdown-select-orbital', 'btn-backwards');
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assertCalledWith(getOrbitalDates, match.any(String), match.any(String), 2);
    });
  });

  // ── verifyExtent ───────────────────────────────────────────────────────────

  describe('verifyExtent', () => {
    it('logs "No intersection" and returns false when isEmpty is true', async () => {
      isEmpty.mock.mockImplementation(() => true);
      renderComponent();
      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assertCalledWith(console.log, 'No intersection');
      assert.equal(fetchWMSImageExperimental.mock.callCount(), 0);
    });

    it('stops loading after empty intersection', async () => {
      isEmpty.mock.mockImplementation(() => true);
      renderComponent();
      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assertNotInDocument(screen.queryByTestId('spinner'));
    });

    it('logs percentOfMapView when extent is valid', async () => {
      mockImplementationOnce(getArea, () => 50);
      mockImplementationOnce(getArea, () => 100);
      renderComponent();
      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assertCalledWith(console.log, 'percentOfMapView', 50);
    });

    it('returns false and logs warning when percent <= 25', async () => {
      mockImplementationOnce(getArea, () => 10);
      mockImplementationOnce(getArea, () => 100);
      renderComponent();
      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assertCalledWith(console.log, match.stringContaining('Only 10%'));
      assert.equal(fetchWMSImageExperimental.mock.callCount(), 0);
    });

    it('proceeds to fetch imagery when percent > 25', async () => {
      mockImplementationOnce(getArea, () => 50);
      mockImplementationOnce(getArea, () => 100);
      renderComponent();
      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assert.ok(fetchWMSImageExperimental.mock.callCount() > 0);
    });

    it('calls getIntersection with the US extent and currentExtent', async () => {
      renderComponent();
      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assertCalledWith(
        getIntersection,
        [-125.0799167388867, 22.176358212699427, -62.489596269417106, 57.01542814447728],
        [-100, 30, -80, 50],
      );
    });
  });

  // ── getOrbitalDateRange ────────────────────────────────────────────────────

  describe('getOrbitalDateRange', () => {
    it('calls formatReduxDailyDate for both selectedDate and latestDate', async () => {
      renderComponent();
      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assert.equal(formatReduxDailyDate.mock.callCount(), 2);
    });

    it('calls getOrbitalDates with correct arguments', async () => {
      renderComponent();
      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assertCalledWith(
        getOrbitalDates,
        selectedDate.toISOString().slice(0, 10),
        latestDate.toISOString().slice(0, 10),
        1,
      );
    });
  });

  // ── makeMeasurementRequest ─────────────────────────────────────────────────

  describe('makeMeasurementRequest', () => {
    it('calls transformExtent with EPSG:4326 -> EPSG:3857', async () => {
      renderComponent();
      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assertCalledWith(transformExtent, [-100, 30, -80, 50], 'EPSG:4326', 'EPSG:3857');
    });

    it('calls fetchWMSImageExperimental with layerId, date, and mercatorExtent', async () => {
      renderComponent();
      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assertCalledWith(fetchWMSImageExperimental, 'VIIRS_SNPP_Orbital_Track', '2024-01-15', match.arrayContaining([match.anything()]));
    });

    it('sets img.src to the wmsImage url after fetch', async () => {
      renderComponent();
      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });
      assert.equal(mockImgInstance.src, 'mock-wms-url');
    });

    it('resolves with blackPixelRatio when img.onload fires', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.5));
      renderComponent();
      selectLayerAndMethod();

      fetchWMSImageExperimental.mock.mockImplementation(async () => {
        return 'mock-wms-url';
      });

      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });

      assertCalledWith(calculatePixels, 'mock-wms-url');
    });

    it('logs pixel message with threshold when layer has pixel data', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.3));
      renderComponent();
      selectLayerAndMethod();

      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });

      assertCalledWith(console.log, match.stringContaining('VIIRS_SNPP_Orbital_Track'));
    });

    it('logs pixel message without threshold when layer has no pixel data', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.3));
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-no-threshold'));
      fireEvent.click(screen.getByTestId('btn-forwards'));

      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });

      assertCalledWith(console.log, match.stringContaining('There is no current threshold for LAYER_NO_THRESHOLD'));
    });

    it('calls console.error and returns undefined when fetchWMSImageExperimental throws', async () => {
      fetchWMSImageExperimental.mock.mockImplementation(rejects(new Error('fetch failed')));
      renderComponent();
      selectLayerAndMethod();

      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });

      assertCalledWith(console.error, match.stringContaining('No image available'), match.any(Error));
    });
  });

  // ── findOrbitalImagery loop ────────────────────────────────────────────────

  describe('findOrbitalImagery loop', () => {
    it('shows spinners while loading', async () => {
      renderComponent();
      selectLayerAndMethod();
      fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      assert.equal(screen.getAllByTestId('spinner').length, 2);
    });

    it('logs "No imagery found" when imageryRequest is 100', async () => {
      calculatePixels.mock.mockImplementation(resolves(1)); // 1 * 100 = 100
      getOrbitalDates.mock.mockImplementation(returns(['2024-01-15']));
      renderComponent();
      selectLayerAndMethod();

      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });

      assertCalledWith(console.log, 'No imagery found for ', '2024-01-15');
    });

    it('logs "No imagery found" when imageryRequest is falsy (undefined)', async () => {
      fetchWMSImageExperimental.mock.mockImplementation(rejects(new Error('fail')));
      getOrbitalDates.mock.mockImplementation(returns(['2024-01-15']));
      renderComponent();
      selectLayerAndMethod();

      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
      });

      assertCalledWith(console.log, 'No imagery found for ', '2024-01-15');
    });

    it('sets dateFound and stops loading when imagery is found', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.5)); // 50% — not 100, not falsy
      getOrbitalDates.mock.mockImplementation(returns(['2024-01-15']));
      renderComponent();
      selectLayerAndMethod();

      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });

      assertInDocument(screen.getByText('2024-01-15'));
      assertNotInDocument(screen.queryByTestId('spinner'));
    });

    it('logs "Imagery found" with correct date and ratio when found', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.5));
      getOrbitalDates.mock.mockImplementation(returns(['2024-01-15']));
      renderComponent();
      selectLayerAndMethod();

      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });

      assertCalledWith(console.log, 'Imagery found for ', '2024-01-15', ' with ', 50, '% black pixels');
    });

    it('enables "Take Me There" button after dateFound is set', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.5));
      getOrbitalDates.mock.mockImplementation(returns(['2024-01-15']));
      renderComponent();
      selectLayerAndMethod();

      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });

      assertEnabled(screen.getByTestId('btn-take-me-there'));
    });
  });

  // ── moveToDate ─────────────────────────────────────────────────────────────

  describe('moveToDate', () => {
    async function setupWithDateFound(date = '2024-03-15') {
      calculatePixels.mock.mockImplementation(resolves(0.5));
      getOrbitalDates.mock.mockImplementation(returns([date]));
      const { store } = renderComponent();
      selectLayerAndMethod();

      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });

      return { store };
    }

    it('dispatches SELECT_DATE when "Take Me There" is clicked', async () => {
      const { store } = await setupWithDateFound();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-take-me-there'));
      });
      assertContainsEqual(store.getActions(), match.objectContaining({ type: 'SELECT_DATE' }));
    });

    it('dispatches SELECT_DATE with correct year/month/day parsed from dateFound', async () => {
      const { store } = await setupWithDateFound('2024-03-15');
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-take-me-there'));
      });
      const dispatched = store.getActions().find((a) => a.type === 'SELECT_DATE');
      assert.deepEqual(dispatched.date, new Date(2024, 2, 15, 12, 0, 0));
    });

    it('dispatches SELECT_DATE with hour set to 12', async () => {
      const { store } = await setupWithDateFound('2024-06-01');
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-take-me-there'));
      });
      const dispatched = store.getActions().find((a) => a.type === 'SELECT_DATE');
      assert.equal(dispatched.date.getHours(), 12);
    });
  });

  // ── useEffect — reset dateFound on date change ────────────────────────────

  describe('useEffect — reset dateFound when selectedDate changes', () => {
    it('clears dateFound when selectedDate changes while dateFound is set', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.5));
      getOrbitalDates.mock.mockImplementation(returns(['2024-01-15']));
      const store1 = buildStore();
      const { rerender } = render(
        <Provider store={store1}>
          <FindOrbitTracksMode />
        </Provider>,
      );

      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });

      assertInDocument(screen.getByText('2024-01-15'));

      const store2 = buildStore({ selected: new Date('2024-02-01T00:00:00Z'), appNow: latestDate });
      await act(async () => {
        rerender(
          <Provider store={store2}>
            <FindOrbitTracksMode />
          </Provider>,
        );
      });

      assertInDocument(screen.getByText('No date found'));
    });

    it('does not clear dateFound when selectedDate is unchanged', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.5));
      getOrbitalDates.mock.mockImplementation(returns(['2024-01-15']));
      const store1 = buildStore();
      const { rerender } = render(
        <Provider store={store1}>
          <FindOrbitTracksMode />
        </Provider>,
      );

      selectLayerAndMethod();
      await act(async () => {
        fireEvent.click(screen.getByTestId('btn-search-for-imagery'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });

      assertInDocument(screen.getByText('2024-01-15'));

      await act(async () => {
        rerender(
          <Provider store={store1}>
            <FindOrbitTracksMode />
          </Provider>,
        );
      });

      assertInDocument(screen.getByText('2024-01-15'));
    });
  });
});
