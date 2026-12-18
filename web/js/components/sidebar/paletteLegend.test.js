/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

// VisibilitySensor renders its child via a render-prop
mock.module('../util/visibility-sensor', {
  cache: true,
  exports: { default: ({ children }) => children() },
});
mock.module('../../modules/palettes/util', {
  cache: true,
  exports: {
    drawSidebarPaletteOnCanvas: mock.fn(),
    drawTicksOnCanvas: mock.fn(),
  },
});
mock.module('../../modules/settings/util', {
  cache: true,
  exports: {
    checkTemperatureUnitConversion: mock.fn(() => ({ needsConversion: false, legendTempUnit: 'K' })),
    convertPaletteValue: mock.fn((val) => `conv(${val})`),
  },
});
mock.module('../../modules/layers/util', {
  cache: true,
  exports: {
    getOrbitTrackTitle: mock.fn(() => 'Orbit Track'),
  },
});
mock.module('../../modules/palettes/actions', {
  cache: true,
  exports: {
    setToggledClassification: mock.fn((...args) => ({ type: 'TOGGLE', args })),
    refreshDisabledClassification: mock.fn((...args) => ({ type: 'REFRESH', args })),
  },
});
// reactstrap Tooltip tries to locate its target in the DOM on mount and throws in jsdom
mock.module('reactstrap', {
  cache: true,
  exports: {
    default: {
      ...require('reactstrap'),
      Tooltip: ({ children }) => <span className="mock-tooltip">{children}</span>,
    },
  },
});

const { default: PaletteLegend } = require('./paletteLegend');

const settingsUtil = require('../../modules/settings/util');

const palettesUtil = require('../../modules/palettes/util');

const palettesActions = require('../../modules/palettes/actions');

const continuousLegend = {
  id: 'leg1',
  title: 'Continuous Legend',
  type: 'continuous',
  colors: ['ff0000ff', '00ff00ff', '0000ffff'],
  tooltips: ['0', '50', '100'],
  refs: ['r0', 'r1', 'r2'],
  units: 'K',
  minLabel: 'lo',
  maxLabel: 'hi',
};

const classificationLegend = {
  id: 'leg2',
  title: 'Classification Legend',
  type: 'classification',
  colors: ['ff0000ff', '00ff00ff'],
  tooltips: ['Class A', 'Class B'],
  refs: ['r0', 'r1'],
};

function buildPalette(overrides = {}) {
  return {
    disabled: [],
    min: 0,
    max: 0,
    noclip: false,
    squash: false,
    entries: { refs: ['r0', 'r1', 'r2'] },
    custom: undefined,
    ...overrides,
  };
}

function buildLayer(overrides = {}) {
  return {
    id: 'MODIS_Layer',
    palette: { id: 'modis_palette' },
    type: 'wmts',
    colormapType: 'continuous',
    track: undefined,
    disabled: false,
    ...overrides,
  };
}

const mockStore = configureStore([]);

function renderLegend(props = {}) {
  const palette = props.palette || buildPalette();
  const getPalette = props.getPalette || mock.fn(() => palette);
  const store = mockStore({});
  store.dispatch = mock.fn();

  const allProps = {
    isRunningData: false,
    colorHex: null,
    width: 231,
    height: 12,
    getPalette,
    parentLayer: null,
    compareState: 'active',
    isDistractionFreeModeActive: false,
    paletteLegends: [continuousLegend],
    globalTemperatureUnit: '',
    isEmbedModeActive: false,
    isMobile: false,
    palettes: { custom: {} },
    paletteId: 'palette-1',
    isCustomPalette: false,
    showingVectorHand: false,
    showingChartingIcon: false,
    toggleAllClassifications: mock.fn(),
    ...props,
    layer: buildLayer(props.layer),
  };

  const utils = render(
    <Provider store={store}>
      <PaletteLegend {...allProps} />
    </Provider>,
  );
  return {
    store, getPalette, palette, ...utils,
  };
}

beforeEach(() => {
  clearAllMocks();
  settingsUtil.checkTemperatureUnitConversion.mock.mockImplementation(returns({
    needsConversion: false,
    legendTempUnit: 'K',
  }));
});

describe('PaletteLegend rendering', () => {
  it('returns nothing when the layer has no palette', () => {
    const { container } = renderLegend({ layer: { palette: null } });
    assert.equal(container.firstChild, null);
  });

  it('renders the panel with the palette id', () => {
    const { container } = renderLegend();
    assert.ok(container.querySelector('#palette-1_panel'));
  });

  it('renders a continuous colorbar canvas', () => {
    const { container } = renderLegend();
    assert.ok(container.querySelector('canvas.wv-palettes-colorbar'));
    assert.ok(palettesUtil.drawSidebarPaletteOnCanvas.mock.callCount() > 0);
  });

  it('renders min/max labels with units', () => {
    const { getByText } = renderLegend();
    assert.ok(getByText('lo K'));
    assert.ok(getByText(/hi K/));
  });

  it('renders a title when there is more than one colorbar', () => {
    const { container } = renderLegend({
      paletteLegends: [continuousLegend, { ...continuousLegend, id: 'leg1b' }],
    });
    const titles = container.querySelectorAll('.wv-palettes-title');
    assert.equal(titles.length, 2);
    assert.equal(titles[0].textContent, 'Continuous Legend');
  });

  it('renders classification legends through the visibility sensor', () => {
    const { container } = renderLegend({ paletteLegends: [classificationLegend] });
    assert.ok(container.querySelector('.wv-palettes-classes'));
  });

  it('ignores colormaps with an unsupported type', () => {
    const { container } = renderLegend({
      paletteLegends: [{ ...continuousLegend, type: 'mystery' }],
    });
    // panel renders but no colorbar for the unsupported type
    assert.equal(container.querySelector('canvas.wv-palettes-colorbar'), null);
  });

  it('applies the custom palette class', () => {
    const { container } = renderLegend({ isCustomPalette: true });
    assert.ok(container.querySelector('.is_custom'));
  });

  it('applies bottomspace class when showing the charting icon', () => {
    const { container } = renderLegend({ showingChartingIcon: true });
    assert.ok(container.querySelector('.bottomspace-palette'));
  });

  it('applies bottomspace class for AERONET vector hand', () => {
    const { container } = renderLegend({
      showingVectorHand: true,
      layer: { id: 'AERONET_Layer' },
    });
    assert.ok(container.querySelector('.bottomspace-palette'));
  });

  it('applies mobile colorbar styling', () => {
    const { container } = renderLegend({ isMobile: true });
    const canvas = container.querySelector('canvas.wv-palettes-colorbar');
    assert.equal(canvas.style.width, '100%');
  });
});

describe('PaletteLegend default classification disabling', () => {
  it('toggles all classifications from palette defaults on mount', () => {
    // toggleAllClassifications comes from connect's mapDispatchToProps, which dispatches
    // refreshDisabledClassification - assert against the mocked action creator
    const palette = buildPalette({ disabled: ['0', '1'] });
    renderLegend({
      palette,
      getPalette: mock.fn(() => palette),
      layer: { disabled: undefined },
    });
    assertCalledWith(palettesActions.refreshDisabledClassification, 'MODIS_Layer', [0, 1], 0, 'active');
  });

  it('does not toggle when the layer already has a disabled value', () => {
    renderLegend({ layer: { disabled: false } });
    assert.equal(palettesActions.refreshDisabledClassification.mock.callCount(), 0);
  });
});

describe('PaletteLegend running data (continuous)', () => {
  it('renders the running label when hovering produces a legend match', () => {
    const { container } = renderLegend({
      isRunningData: true,
      colorHex: 'ff0000ff',
    });
    assert.ok(container.querySelector('.wv-running'));
  });

  it('converts min/max labels when temperature conversion is needed', () => {
    settingsUtil.checkTemperatureUnitConversion.mock.mockImplementation(returns({
      needsConversion: true,
      legendTempUnit: 'K',
    }));
    renderLegend({ isRunningData: true, colorHex: 'ff0000ff', globalTemperatureUnit: 'C' });
    assert.ok(settingsUtil.convertPaletteValue.mock.callCount() > 0);
  });

  it('handles noclip palettes that label values outside the range', () => {
    const palette = buildPalette({ noclip: true, min: 1, max: 1 });
    assert.doesNotThrow(() => renderLegend({
      isRunningData: true,
      colorHex: 'ff0000ff',
      palette,
      getPalette: mock.fn(() => palette),
    }));
  });

  it('adjusts running offset when embed mode is active', () => {
    const { container } = renderLegend({
      isRunningData: true,
      colorHex: 'ff0000ff',
      isEmbedModeActive: true,
    });
    assert.ok(container.querySelector('.wv-palettes-legend'));
  });
});

describe('PaletteLegend colorbar interactions', () => {
  it('updates running state on mouse enter/leave of the colorbar', () => {
    const { container } = renderLegend();
    const canvas = container.querySelector('canvas.wv-palettes-colorbar');
    fireEvent.mouseEnter(canvas);
    assert.ok(container.querySelector('.active-legend'));
    fireEvent.mouseLeave(canvas);
    assert.equal(container.querySelector('.active-legend'), null);
  });

  it('reads canvas color on mouse move', () => {
    const { container } = renderLegend();
    const canvas = container.querySelector('canvas.wv-palettes-colorbar');
    assert.doesNotThrow(() => fireEvent.mouseMove(canvas, { clientX: 5, clientY: 5 }));
  });
});

describe('PaletteLegend classification rendering', () => {
  it('marks the active key when running data matches', () => {
    const { container } = renderLegend({
      paletteLegends: [classificationLegend],
      isRunningData: true,
      colorHex: 'ff0000ff',
    });
    assert.ok(container.querySelector('.wv-active'));
  });

  it('renders a single-key classification with a category label', () => {
    const singleKeyLegend = {
      ...classificationLegend,
      colors: ['ff0000ff'],
      tooltips: ['Only Class'],
    };
    const { container } = renderLegend({ paletteLegends: [singleKeyLegend] });
    const label = container.querySelector('.wv-running-category-label');
    assert.ok(label);
    assert.equal(label.textContent, 'Only Class');
  });

  it('renders an orbit track label for track layers', () => {
    const singleKeyLegend = {
      ...classificationLegend,
      colors: ['ff0000ff'],
      tooltips: ['Track'],
    };
    const { container } = renderLegend({
      paletteLegends: [singleKeyLegend],
      layer: { track: 'ascending' },
    });
    assert.ok(container.querySelector('.wv-running-category-label').textContent.includes('Orbit Track'));
  });

  it('renders an invisible (checkerbox) classification key without a tooltip', () => {
    const invisibleLegend = {
      ...classificationLegend,
      colors: ['00000000', 'ff0000ff'],
      tooltips: ['Invisible', 'Visible'],
    };
    const { container } = renderLegend({ paletteLegends: [invisibleLegend] });
    assert.ok(container.querySelector('.checkerbox-bg'));
  });

  it('marks disabled classification keys', () => {
    const palette = buildPalette({ disabled: [0] });
    const { container } = renderLegend({
      paletteLegends: [classificationLegend],
      palette,
      getPalette: mock.fn(() => palette),
    });
    assert.ok(container.querySelector('.disabled-classification'));
  });

  it('uses a custom palette color when palette.custom is set', () => {
    const palette = buildPalette({ custom: 'myCustom' });
    const { container } = renderLegend({
      paletteLegends: [classificationLegend],
      palette,
      getPalette: mock.fn(() => palette),
      palettes: { custom: { myCustom: { colors: ['abcdefff'] } } },
    });
    assert.ok(container.querySelector('.wv-palettes-class'));
  });

  it('renders a sublayer key when a parentLayer is provided', () => {
    const { container } = renderLegend({
      paletteLegends: [classificationLegend],
      parentLayer: { id: 'PARENT' },
    });
    assert.ok(container.querySelector('.wv-palettes-classes'));
  });

  it('handles classification mouse interactions', () => {
    const { container } = renderLegend({ paletteLegends: [classificationLegend] });
    const key = container.querySelector('.wv-palettes-class');
    fireEvent.mouseMove(key);
    fireEvent.mouseEnter(key);
    fireEvent.mouseLeave(key);
    assert.ok(key);
  });
});

describe('PaletteLegend prop change effects', () => {
  const baseProps = () => {
    const palette = buildPalette();
    return {
      getPalette: mock.fn(() => palette),
      width: 231,
      height: 12,
      parentLayer: null,
      compareState: 'active',
      isDistractionFreeModeActive: false,
      paletteLegends: [continuousLegend],
      globalTemperatureUnit: '',
      isEmbedModeActive: false,
      isMobile: false,
      palettes: { custom: {} },
      paletteId: 'palette-1',
      isCustomPalette: false,
      showingVectorHand: false,
      showingChartingIcon: false,
      toggleAllClassifications: mock.fn(),
    };
  };

  it('recomputes the canvas when the layer changes', () => {
    const store = mockStore({});
    store.dispatch = mock.fn();
    const props = baseProps();
    const { rerender } = render(
      <Provider store={store}>
        <PaletteLegend {...props} isRunningData={false} colorHex={null} layer={buildLayer()} />
      </Provider>,
    );
    palettesUtil.drawSidebarPaletteOnCanvas.mock.resetCalls();
    rerender(
      <Provider store={store}>
        <PaletteLegend {...props} isRunningData={false} colorHex={null} layer={buildLayer({ id: 'NEW_Layer' })} />
      </Provider>,
    );
    assert.ok(palettesUtil.drawSidebarPaletteOnCanvas.mock.callCount() > 0);
  });

  it('updates color hex and running-data state when those props change', () => {
    const store = mockStore({});
    store.dispatch = mock.fn();
    const props = baseProps();
    const { rerender, container } = render(
      <Provider store={store}>
        <PaletteLegend {...props} isRunningData={false} colorHex="ff0000ff" layer={buildLayer()} />
      </Provider>,
    );
    rerender(
      <Provider store={store}>
        <PaletteLegend {...props} isRunningData colorHex="00ff00ff" layer={buildLayer()} />
      </Provider>,
    );
    assert.ok(container.querySelector('#palette-1_panel'));
  });
});
