import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import { fireEvent } from '@testing-library/react';

mock.module('./opacity', {
  cache: true,
  exports: { default: function MockOpacity() { return <div data-testid="opacity" />; } },
});
mock.module('./palette', {
  cache: true,
  exports: { default: function MockPalette() { return <div data-testid="palette" />; } },
});
mock.module('./palette-threshold', {
  cache: true,
  exports: { default: function MockPaletteThreshold() { return <div data-testid="palette-threshold" />; } },
});
mock.module('./classification-toggle', {
  cache: true,
  exports: { default: function MockClassificationToggle() { return <div data-testid="classification-toggle" />; } },
});
mock.module('./granule-date-list', {
  cache: true,
  exports: { default: function MockGranuleDateList() { return <div data-testid="granule-date-list" />; } },
});
mock.module('./granule-count-slider', {
  cache: true,
  exports: { default: function MockGranuleCountSlider() { return <div data-testid="granule-count-slider" />; } },
});
mock.module('./day-range-slider', {
  cache: true,
  exports: { default: function MockDayRangeSlider() { return <div data-testid="day-range-slider" />; } },
});
mock.module('./imagery-search', {
  cache: true,
  exports: { default: function MockImagerySearch() { return <div data-testid="imagery-search" />; } },
});
mock.module('./associated-layers-toggle', {
  cache: true,
  exports: { default: function MockAssociatedLayers() { return <div data-testid="associated-layers" />; } },
});
mock.module('./band-selection/band-selection-parent-info-menu', {
  cache: true,
  exports: { default: function MockBandSelection() { return <div data-testid="band-selection" />; } },
});
mock.module('../../../util/local-storage', {
  cache: true,
  exports: {
    keys: { ALLOW_GRANULE_REORDER: 'ALLOW_GRANULE_REORDER' },
    getItem: mock.fn(() => null),
  },
});
mock.module('../../../modules/palettes/util', {
  cache: true,
  exports: { palettesTranslate: mock.fn() },
});
mock.module('../../../modules/palettes/selectors', {
  cache: true,
  exports: {
    getDefaultLegend: mock.fn(),
    getCustomPalette: mock.fn(),
    getPaletteLegends: mock.fn(() => null),
    getPalette: mock.fn(() => ({ legend: { colors: [] }, squash: false, noclip: false })),
    getPaletteLegend: mock.fn(),
    isPaletteAllowed: mock.fn(() => true),
  },
});
mock.module('../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getGranuleLayer: mock.fn(() => null),
    getGranulePlatform: mock.fn(() => 'Terra'),
    getActiveLayersMap: mock.fn(() => ({})),
    getMaxDayRange: mock.fn(() => 0),
    getLayerDayCount: mock.fn(() => 1),
  },
});
mock.module('../../../modules/vector-styles/selectors', {
  cache: true,
  exports: { getVectorStyle: mock.fn() },
});
mock.module('../../../modules/palettes/actions', {
  cache: true,
  exports: {
    setThresholdRangeSquashAndNoClip: mock.fn(() => ({ type: 'SET_THRESHOLD' })),
    setCustomPalette: mock.fn(() => ({ type: 'SET_CUSTOM_PALETTE' })),
    clearCustomPalette: mock.fn(() => ({ type: 'CLEAR_CUSTOM_PALETTE' })),
    setToggledClassification: mock.fn(() => ({ type: 'SET_TOGGLED' })),
    refreshDisabledClassification: mock.fn(() => ({ type: 'REFRESH_DISABLED' })),
  },
});
mock.module('../../../modules/vector-styles/actions', {
  cache: true,
  exports: {
    setFilterRange: mock.fn(() => ({ type: 'SET_FILTER_RANGE' })),
    setStyle: mock.fn(() => ({ type: 'SET_STYLE' })),
    clearStyle: mock.fn(() => ({ type: 'CLEAR_STYLE' })),
  },
});
mock.module('../../../modules/layers/actions', {
  cache: true,
  exports: {
    updateGranuleLayerOptions: mock.fn(() => ({ type: 'UPDATE_GRANULE' })),
    resetGranuleLayerDates: mock.fn(() => ({ type: 'RESET_GRANULE' })),
    setOpacity: mock.fn(() => ({ type: 'SET_OPACITY' })),
    updateDayCount: mock.fn(() => ({ type: 'UPDATE_DAY_COUNT' })),
  },
});

const { default: LayerSettings } = require('./layer-settings');

const mockStore = configureStore([]);

const baseState = {
  config: {
    features: { customPalettes: true },
    paletteOrder: [],
    layers: {},
    vectorStyles: {},
  },
  palettes: { custom: {} },
  compare: { activeString: 'active' },
  screenSize: { screenHeight: 800 },
  settings: { globalTemperatureUnit: '' },
  layers: { active: { granulePlatform: 'Terra' } },
};

const store = mockStore(baseState);

const standardLayer = {
  id: 'MODIS_Terra_CorrRefl_TrueColor',
  opacity: 1,
  type: 'wms',
  palette: { id: 'blue-1', recommended: [] },
};

const sharedProps = {
  setOpacity: mock.fn(),
  customPalettesIsActive: true,
  palettedAllowed: true,
  getPaletteLegends: mock.fn(() => null),
  getPalette: mock.fn(() => ({ legend: { colors: [] }, squash: false, noclip: false })),
  getPaletteLegend: mock.fn(),
  getDefaultLegend: mock.fn(),
  getCustomPalette: mock.fn(),
  palettesTranslate: mock.fn(),
  paletteOrder: [],
  groupName: 'active',
  screenHeight: 800,
  granuleOptions: {},
  globalTemperatureUnit: '',
  toggleClassification: mock.fn(),
  toggleAllClassifications: mock.fn(),
  setThresholdRange: mock.fn(),
  setCustomPalette: mock.fn(),
  clearCustomPalette: mock.fn(),
  setStyle: mock.fn(),
  clearStyle: mock.fn(),
  updateGranuleLayerOptions: mock.fn(),
  resetGranuleLayerDates: mock.fn(),
};

const renderSettings = (layer = standardLayer, propOverrides = {}) => render(
  <Provider store={store}>
    <LayerSettings
      layer={layer}
      zot={propOverrides.zot}
      granuleOptions={propOverrides.granuleOptions || {}}
      setOpacity={sharedProps.setOpacity}
      customPalettesIsActive={sharedProps.customPalettesIsActive}
      palettedAllowed={sharedProps.palettedAllowed}
      getPaletteLegends={sharedProps.getPaletteLegends}
      getPalette={sharedProps.getPalette}
      getPaletteLegend={sharedProps.getPaletteLegend}
      getDefaultLegend={sharedProps.getDefaultLegend}
      getCustomPalette={sharedProps.getCustomPalette}
      palettesTranslate={sharedProps.palettesTranslate}
      paletteOrder={sharedProps.paletteOrder}
      groupName={sharedProps.groupName}
      screenHeight={sharedProps.screenHeight}
      globalTemperatureUnit={sharedProps.globalTemperatureUnit}
      toggleClassification={sharedProps.toggleClassification}
      toggleAllClassifications={sharedProps.toggleAllClassifications}
      setThresholdRange={sharedProps.setThresholdRange}
      setCustomPalette={sharedProps.setCustomPalette}
      clearCustomPalette={sharedProps.clearCustomPalette}
      setStyle={sharedProps.setStyle}
      clearStyle={sharedProps.clearStyle}
      updateGranuleLayerOptions={sharedProps.updateGranuleLayerOptions}
      resetGranuleLayerDates={sharedProps.resetGranuleLayerDates}
    />
  </Provider>,
);

const singleLegend = {
  id: 'legend-1',
  title: 'Legend 1',
  type: 'continuous',
  colors: ['#ff0000', '#00ff00'],
  refs: ['ref0', 'ref1'],
};

const classificationLegend = {
  id: 'legend-class',
  title: 'Classification',
  type: 'classification',
  colors: ['#ff0000', '#00ff00'],
  refs: ['ref0', 'ref1'],
};

const singleColorClassLegend = {
  id: 'legend-single-class',
  title: 'Single Class',
  type: 'classification',
  colors: ['#ff0000'],
  refs: ['ref0'],
};

const unknownTypeLegend = {
  id: 'legend-unknown',
  title: 'Unknown',
  type: 'something-else',
  colors: ['#ff0000', '#00ff00'],
  refs: ['ref0', 'ref1'],
};

const basePalette = { legend: { colors: ['#ff0000', '#00ff00'] }, squash: false, noclip: false };

beforeEach(() => {
  clearAllMocks();
  const { getPaletteLegends, getPalette, getPaletteLegend } = require('../../../modules/palettes/selectors');
  getPaletteLegends.mock.mockImplementation(() => null);
  getPalette.mock.mockImplementation(returns(basePalette));
  getPaletteLegend.mock.mockImplementation(() => null);
});

describe('LayerSettings', () => {
  describe('returns nothing when layer has no id', () => {
    it('renders nothing when layer.id is null', () => {
      const { container } = renderSettings({ id: null, opacity: 1, type: 'wms' });
      assert.equal(container.firstChild, null);
    });
  });

  describe('always rendered', () => {
    it('renders the Opacity component', () => {
      renderSettings();
      assertInDocument(screen.getByTestId('opacity'));
    });
  });

  describe('BandSelection (titiler layers)', () => {
    it('renders BandSelection for HLS_Customizable_Sentinel', () => {
      renderSettings({ ...standardLayer, id: 'HLS_Customizable_Sentinel' });
      assertInDocument(screen.getByTestId('band-selection'));
    });

    it('renders BandSelection for HLS_Customizable_Landsat', () => {
      renderSettings({ ...standardLayer, id: 'HLS_Customizable_Landsat' });
      assertInDocument(screen.getByTestId('band-selection'));
    });

    it('does not render BandSelection for non-titiler layers', () => {
      renderSettings(standardLayer);
      assertNotInDocument(screen.queryByTestId('band-selection'));
    });
  });

  describe('AssociatedLayers', () => {
    it('renders AssociatedLayers when layer has associatedLayers', () => {
      renderSettings({ ...standardLayer, associatedLayers: ['layer-1'] });
      assertInDocument(screen.getByTestId('associated-layers'));
    });

    it('renders AssociatedLayers when layer has orbitTracks', () => {
      renderSettings({ ...standardLayer, orbitTracks: ['track-1'] });
      assertInDocument(screen.getByTestId('associated-layers'));
    });

    it('does not render AssociatedLayers when no associatedLayers or orbitTracks', () => {
      renderSettings(standardLayer);
      assertNotInDocument(screen.queryByTestId('associated-layers'));
    });
  });

  describe('ImagerySearch (granule metadata)', () => {
    it('renders ImagerySearch when enableCMRDataFinder is true and no zot', () => {
      renderSettings({ ...standardLayer, enableCMRDataFinder: true });
      assertInDocument(screen.getByTestId('imagery-search'));
    });

    it('does not render ImagerySearch when enableCMRDataFinder is false', () => {
      renderSettings({ ...standardLayer, enableCMRDataFinder: false });
      assertNotInDocument(screen.queryByTestId('imagery-search'));
    });

    it('renders ImagerySearch when zot.underZoomValue is 0', () => {
      renderSettings({
        ...standardLayer,
        enableCMRDataFinder: true,
      },
      { zot: { underZoomValue: 0 }});
      assertInDocument(screen.getByTestId('imagery-search'));
    });
  });

  describe('granule settings', () => {
    const granuleLayer = { ...standardLayer, type: 'granule' };

    it('renders GranuleCountSlider for a granule layer with granule state', () => {
      const { getGranuleLayer } = require('../../../modules/layers/selectors');
      getGranuleLayer.mock.mockImplementation(returns({ dates: ['2023-01-01'], count: 5 }));
      renderSettings(granuleLayer);
      assertInDocument(screen.getByTestId('granule-count-slider'));
    });

    it('renders GranuleCountSlider before the granule layer has been built', () => {
      const { getGranuleLayer } = require('../../../modules/layers/selectors');
      getGranuleLayer.mock.mockImplementation(() => null);
      renderSettings(granuleLayer);
      assertInDocument(screen.getByTestId('granule-count-slider'));
    });

    it('does not render GranuleCountSlider for non-granule layers', () => {
      const { getGranuleLayer } = require('../../../modules/layers/selectors');
      getGranuleLayer.mock.mockImplementation(returns({ dates: ['2023-01-01'], count: 5 }));
      renderSettings(standardLayer);
      assertNotInDocument(screen.queryByTestId('granule-count-slider'));
    });

    it('renders GranuleDateList when allowGranuleReorder is set in localStorage', () => {
      const { getItem } = require('../../../util/local-storage');
      getItem.mock.mockImplementation(() => 'true');
      const { getGranuleLayer } = require('../../../modules/layers/selectors');
      getGranuleLayer.mock.mockImplementation(returns({ dates: ['2023-01-01'], count: 5 }));
      renderSettings(granuleLayer);
      assertInDocument(screen.getByTestId('granule-date-list'));
    });

    it('does not render GranuleDateList until granule dates are available', () => {
      const { getItem } = require('../../../util/local-storage');
      getItem.mock.mockImplementation(() => 'true');
      const { getGranuleLayer } = require('../../../modules/layers/selectors');
      getGranuleLayer.mock.mockImplementation(() => null);
      renderSettings(granuleLayer);
      assertNotInDocument(screen.queryByTestId('granule-date-list'));
    });
  });

  describe('renderCustomPalettes — single palette', () => {
    it('renders Palette and PaletteThreshold for a continuous single legend', () => {
      const { getPaletteLegends, getPaletteLegend } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns([singleLegend]));
      getPaletteLegend.mock.mockImplementation(returns(singleLegend));
      renderSettings(standardLayer);
      assertInDocument(screen.getByTestId('palette'));
      assertInDocument(screen.getByTestId('palette-threshold'));
    });

    it('renders ClassificationToggle for a classification legend with multiple colors', () => {
      const { getPaletteLegends, getPaletteLegend } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns([classificationLegend]));
      getPaletteLegend.mock.mockImplementation(returns(classificationLegend));
      renderSettings(standardLayer);
      assertInDocument(screen.getByTestId('classification-toggle'));
    });

    it('does not render PaletteThreshold for a classification legend', () => {
      const { getPaletteLegends, getPaletteLegend } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns([classificationLegend]));
      getPaletteLegend.mock.mockImplementation(returns(classificationLegend));
      renderSettings(standardLayer);
      assertNotInDocument(screen.queryByTestId('palette-threshold'));
    });

    it('does not render custom palettes when layer has no palette field', () => {
      const { getPaletteLegends, getPaletteLegend } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns([singleLegend]));
      getPaletteLegend.mock.mockImplementation(returns(singleLegend));
      renderSettings({ ...standardLayer, palette: undefined });
      assertNotInDocument(screen.queryByTestId('palette'));
    });
  });

  describe('renderMultiColormapCustoms — multi-palette', () => {
    const multiLegends = [
      { ...singleLegend, id: 'leg-0', title: 'Band 1' },
      { ...singleLegend, id: 'leg-1', title: 'Band 2' },
    ];

    it('renders tabbed nav for multiple palettes (continuous)', () => {
      const { getPaletteLegends } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns(multiLegends));
      renderSettings(standardLayer);
      assertInDocument(screen.getByText('Band 1'));
      assertInDocument(screen.getByText('Band 2'));
    });

    it('switches active tab when nav link is clicked', () => {
      const { getPaletteLegends } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns(multiLegends));
      renderSettings(standardLayer);
      fireEvent.click(screen.getByText('Band 2'));
      // No crash and tab content still renders
      assertInDocument(screen.getByText('Band 2'));
    });

    it('renders ClassificationToggle tab for classification legend with multiple colors', () => {
      const { getPaletteLegends } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns([
        { ...classificationLegend, id: 'leg-0', title: 'Class A' },
        { ...singleLegend, id: 'leg-1', title: 'Band B' },
      ]));
      renderSettings(standardLayer);
      assertInDocument(screen.getByTestId('classification-toggle'));
    });

    it('renders "No customizations available" tab for unknown palette type with multiple colors', () => {
      const { getPaletteLegends } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns([
        { ...unknownTypeLegend, id: 'leg-0', title: 'Unknown A' },
        { ...singleLegend, id: 'leg-1', title: 'Band B' },
      ]));
      renderSettings(standardLayer);
      assertInDocument(screen.getByText('No customizations available for this palette.'));
    });
  });

  describe('vector layer customization', () => {
    const vectorLayer = {
      id: 'vector-layer-1',
      opacity: 1,
      type: 'vector',
      palette: { id: 'blue-1', recommended: [] },
    };

    it('does not render palette customizations for Orbital Track vector layers', () => {
      const { getPaletteLegends, getPaletteLegend } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns([singleLegend]));
      getPaletteLegend.mock.mockImplementation(returns(singleLegend));
      renderSettings({ ...vectorLayer, layergroup: 'Orbital Track' });
      assertNotInDocument(screen.queryByTestId('palette'));
    });

    it('does not render palette customizations for Reference vector layers', () => {
      const { getPaletteLegends, getPaletteLegend } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns([singleLegend]));
      getPaletteLegend.mock.mockImplementation(returns(singleLegend));
      renderSettings({ ...vectorLayer, layergroup: 'Reference' });
      assertNotInDocument(screen.queryByTestId('palette'));
    });

    it('renders palette customizations for non-restricted vector layers', () => {
      const { getPaletteLegends, getPaletteLegend } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns([singleLegend]));
      getPaletteLegend.mock.mockImplementation(returns(singleLegend));
      renderSettings({ ...vectorLayer, layergroup: 'Science' });
      assertInDocument(screen.getByTestId('palette'));
    });

    it('does not render palette customizations when disableCustomPalettes is true', () => {
      const { getPaletteLegends, getPaletteLegend } = require('../../../modules/palettes/selectors');
      getPaletteLegends.mock.mockImplementation(returns([singleLegend]));
      getPaletteLegend.mock.mockImplementation(returns(singleLegend));
      renderSettings({ ...vectorLayer, layergroup: 'Science', disableCustomPalettes: true });
      assertNotInDocument(screen.queryByTestId('palette'));
    });
  });

  describe('AERONET classification layer', () => {
    it('renders ClassificationToggle for single-color AERONET classification legend in multi-palette tab', () => {
      const { getPaletteLegends } = require('../../../modules/palettes/selectors');
      // Two legends triggers renderMultiColormapCustoms;
      // AERONET id bypasses the colors.length > 1 guard
      getPaletteLegends.mock.mockImplementation(returns([
        { ...singleColorClassLegend, id: 'leg-0', title: 'Leg 0' },
        { ...singleLegend, id: 'leg-1', title: 'Leg 1' },
      ]));
      renderSettings({ ...standardLayer, id: 'AERONET_AOD_500nm' });
      assertInDocument(screen.getByTestId('classification-toggle'));
    });
  });
});
