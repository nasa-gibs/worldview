/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import {
  assertChecked,
  assertDisabled,
  assertEnabled,
  assertHasAttribute,
  assertHasClass,
  assertInDocument,
  assertNotChecked,
} from '#test/dom';
import { clearAllMocks, esModule, rejects, resolves } from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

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
      children, onClick, disabled, color, className,
    }) => (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        data-color={color}
        className={className}
        data-testid="pixel-test-button"
      >
        {children}
      </button>
    ),
    UncontrolledTooltip: ({
      children, id, target, placement,
    }) => (
      <div
        data-testid="tooltip"
        data-id={id}
        data-target={target}
        data-placement={placement}
      >
        {children}
      </div>
    ),
  },
});
mock.module('./tile-image-test-dropdown-selection', {
  cache: true,
  exports: esModule({
    default: ({ setLayerSelection }) => (
      <div data-testid="dropdown-selector">
        <button
          type="button"
          data-testid="dropdown-select-daily"
          onClick={() => setLayerSelection({ id: 'MODIS_Terra_CorrectedReflectance_TrueColor', period: 'daily' })}
        >
          Select Daily Layer
        </button>
        <button
          type="button"
          data-testid="dropdown-select-subdaily"
          onClick={() => setLayerSelection({ id: 'GOES-East_ABI_Band2_Red_Visible_1km', period: 'subdaily' })}
        >
          Select Subdaily Layer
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
mock.module('../../../../components/util/switch', {
  cache: true,
  exports: esModule({
    default: ({ id, label, active, toggle }) => (
      <div data-testid="switch-wrapper">
        <input
          type="checkbox"
          id={id}
          data-testid="extent-switch"
          checked={active}
          onChange={toggle}
          aria-label={label}
        />
        <label htmlFor={id}>{label}</label>
      </div>
    ),
  }),
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    transformExtent: mock.fn((extent) => [`mercator_${extent[0]}`, extent[1], extent[2], extent[3]]),
  },
});
mock.module('../../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayers: mock.fn(() => [
      { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', period: 'daily' },
      { id: 'GOES-East_ABI_Band2_Red_Visible_1km', period: 'subdaily' },
    ]),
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
      MODIS_Terra_CorrectedReflectance_TrueColor: { threshold: 0.5 },
    },
  },
});
mock.module('../../kiosk/tile-measurement/utils/date-util', {
  cache: true,
  exports: {
    formatReduxDailyDate: mock.fn(() => '2024-01-15'),
    formatReduxSubdailyDate: mock.fn(() => '2024-01-15T12:00:00Z'),
  },
});

const { default: PixelTestMode } = require('./dev-pixel-test');
const { transformExtent } = require('ol/proj');
const {
  formatReduxDailyDate,
  formatReduxSubdailyDate,
} = require('../../kiosk/tile-measurement/utils/date-util');
const fetchWMSImageExperimental = require('../utils/image-api-request-experimental');
const calculatePixels = require('../../kiosk/tile-measurement/utils/calculate-pixels');

// ─── Fixtures ─────────────────────────────────────────────────────────────────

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

function buildStore() {
  return mockStore({
    map: { ui: { selected: mockMap } },
    compare: { activeString: 'activeA' },
    date: { selected: new Date('2024-01-15T00:00:00Z') },
  });
}

function renderComponent(store) {
  const s = store ?? buildStore();
  const utils = render(
    <Provider store={s}>
      <PixelTestMode />
    </Provider>,
  );
  return { ...utils, store: s };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('PixelTestMode', () => {
  let mockImgInstance;

  beforeEach(() => {
    clearAllMocks();
    mock.method(console, 'log', () => {});
    mock.method(console, 'error', () => {});

    mockImgInstance = { src: null, onload: null, onerror: null };
    mock.method(global, 'Image', () => mockImgInstance);

    fetchWMSImageExperimental.mock.mockImplementation(resolves('mock-wms-url'));
    calculatePixels.mock.mockImplementation(resolves(0.5));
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

    it('renders the "Pixel Test Mode" heading', () => {
      renderComponent();
      assertInDocument(screen.getByText('Pixel Test Mode'));
    });

    it('renders the heading as an h5 element', () => {
      renderComponent();
      assert.equal(screen.getByText('Pixel Test Mode').tagName, 'H5');
    });

    it('renders the heading with correct classes', () => {
      renderComponent();
      assertHasClass(screen.getByText('Pixel Test Mode'), 'h5', 'fw-bold', 'me-1');
    });

    it('renders the info icon with correct id', () => {
      renderComponent();
      assertInDocument(document.getElementById('pixel-test-info-icon'));
    });

    it('renders the tooltip with correct id', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('tooltip'), 'data-id', 'pixel-test-tooltip');
    });

    it('renders the tooltip with correct target', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('tooltip'), 'data-target', 'pixel-test-info-icon');
    });

    it('renders the tooltip with placement "right"', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('tooltip'), 'data-placement', 'right');
    });

    it('renders the tooltip with correct content', () => {
      renderComponent();
      assertInDocument(screen.getByText('Used to test the ratio of black pixels in an image tile. See PixelTestMode component.'));
    });

    it('renders the horizontal divider span', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('span.border-top'));
    });

    it('renders the "Pixel Test" button', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('pixel-test-button'));
    });

    it('renders the "Pixel Test" button with color "primary"', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('pixel-test-button'), 'data-color', 'primary');
    });

    it('renders the "Pixel Test" button with class "mb-3"', () => {
      renderComponent();
      assertHasClass(screen.getByTestId('pixel-test-button'), 'mb-3');
    });

    it('renders the DropdownSelector', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('dropdown-selector'));
    });

    it('renders the Switch', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('extent-switch'));
    });

    it('renders the Switch with correct label', () => {
      renderComponent();
      assertInDocument(screen.getByText('Use current visual extent as bounding box'));
    });

    it('renders the outer wrapper with correct classes', () => {
      const { container } = renderComponent();
      assertHasClass(container.firstChild, 'd-flex', 'flex-column', 'justify-content-center', 'align-items-center', 'mt-3');
    });
  });

  // ── buttonDisabled logic ───────────────────────────────────────────────────

  describe('buttonDisabled logic', () => {
    it('disables "Pixel Test" when no layer is selected', () => {
      renderComponent();
      assertDisabled(screen.getByTestId('pixel-test-button'));
    });

    it('enables "Pixel Test" after a layer is selected', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      assertEnabled(screen.getByTestId('pixel-test-button'));
    });
  });

  // ── Switch / visualMapExtentSetting ───────────────────────────────────────

  describe('Switch / visualMapExtentSetting', () => {
    it('renders Switch as unchecked by default', () => {
      renderComponent();
      assertNotChecked(screen.getByTestId('extent-switch'));
    });

    it('toggles Switch to checked when clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('extent-switch'));
      assertChecked(screen.getByTestId('extent-switch'));
    });

    it('toggles Switch back to unchecked on second click', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('extent-switch'));
      fireEvent.click(screen.getByTestId('extent-switch'));
      assertNotChecked(screen.getByTestId('extent-switch'));
    });

    it('does NOT call transformExtent when visualMapExtentSetting is false', async () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });
      assert.equal(transformExtent.mock.callCount(), 0);
    });

    it('calls transformExtent with EPSG:4326 -> EPSG:3857 when visualMapExtentSetting is true', async () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      fireEvent.click(screen.getByTestId('extent-switch'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });
      assertCalledWith(transformExtent, [-100, 30, -80, 50], 'EPSG:4326', 'EPSG:3857');
    });

    it('passes mercatorExtent to fetchWMSImageExperimental when visualMapExtentSetting is true', async () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      fireEvent.click(screen.getByTestId('extent-switch'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
      });
      assertCalledWith(
        fetchWMSImageExperimental,
        match.any(String),
        match.any(String),
        match.arrayContaining([match.anything()]),
      );
    });

    it('passes undefined extent to fetchWMSImageExperimental when visualMapExtentSetting is false', async () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
      });
      assertCalledWith(fetchWMSImageExperimental, match.any(String), match.any(String), undefined);
    });
  });

  // ── formatDate ────────────────────────────────────────────────────────────

  describe('formatDate', () => {
    it('calls formatReduxDailyDate when layer period is "daily"', async () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
      });
      assert.equal(formatReduxDailyDate.mock.callCount(), 1);
      assert.equal(formatReduxSubdailyDate.mock.callCount(), 0);
    });

    it('calls formatReduxSubdailyDate when layer period is "subdaily"', async () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-subdaily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
      });
      assert.equal(formatReduxSubdailyDate.mock.callCount(), 1);
      assert.equal(formatReduxDailyDate.mock.callCount(), 0);
    });

    it('passes the selectedDate from the store to formatReduxDailyDate', async () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
      });
      assertCalledWith(formatReduxDailyDate, new Date('2024-01-15T00:00:00Z'));
    });
  });

  // ── makeMeasurementRequest ─────────────────────────────────────────────────

  describe('makeMeasurementRequest', () => {
    it('calls fetchWMSImageExperimental with layerId and formattedDate', async () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
      });
      assertCalledWith(fetchWMSImageExperimental, 'MODIS_Terra_CorrectedReflectance_TrueColor', '2024-01-15', undefined);
    });

    it('sets img.src to the returned wmsImage url', async () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
        await Promise.resolve();
      });
      assert.equal(mockImgInstance.src, 'mock-wms-url');
    });

    it('calls calculatePixels with wmsImage when img.onload fires', async () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });
      assertCalledWith(calculatePixels, 'mock-wms-url');
    });

    it('logs pixel ratio and threshold message when threshold exists', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.3));
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });
      assertCalledWith(console.log, match.stringContaining('The current threshold for MODIS_Terra_CorrectedReflectance_TrueColor is 50%'));
    });

    it('logs pixel ratio with "no current threshold" message when no threshold exists', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.3));
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-no-threshold'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });
      assertCalledWith(console.log, match.stringContaining('There is no current threshold for LAYER_NO_THRESHOLD'));
    });

    it('logs the correct black pixel ratio percentage', async () => {
      calculatePixels.mock.mockImplementation(resolves(0.25));
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
        await Promise.resolve();
        if (mockImgInstance.onload) await mockImgInstance.onload();
      });
      assertCalledWith(console.log, match.stringContaining('25%'));
    });

    it('calls console.error on img.onerror', async () => {
      const mockError = new Error('image error');
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
        await Promise.resolve();
        if (mockImgInstance.onerror) mockImgInstance.onerror(mockError);
      });
      assertCalledWith(console.error, match.stringContaining('No image available for MODIS_Terra_CorrectedReflectance_TrueColor on 2024-01-15'), mockError);
    });

    it('calls console.error when fetchWMSImageExperimental throws', async () => {
      fetchWMSImageExperimental.mock.mockImplementation(rejects(new Error('fetch failed')));
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      await act(async () => {
        fireEvent.click(screen.getByTestId('pixel-test-button'));
      });
      assertCalledWith(console.error, match.stringContaining('No image available for MODIS_Terra_CorrectedReflectance_TrueColor on 2024-01-15'), match.any(Error));
    });

    it('does not call fetchWMSImageExperimental before the button is clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-select-daily'));
      assert.equal(fetchWMSImageExperimental.mock.callCount(), 0);
    });
  });
});
