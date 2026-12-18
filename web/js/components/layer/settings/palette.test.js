/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import { assertCalledWith } from '#test/assert';
import {
  assertHasClass,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('../../../modules/palettes/util', {
  cache: true,
  exports: {
    drawPaletteOnCanvas: mock.fn(),
  },
});
mock.module('../../../util/util', {
  cache: true,
  exports: {
    hexToRGBA: mock.fn((hex) => `rgba(${hex})`),
  },
});
mock.module('../../util/scrollbar', {
  cache: true,
  exports: {
    default: (() => {
      function MockScrollbar({ children }) {
        return <div data-testid="scrollbar">{children}</div>;
      }
      return MockScrollbar;
    })(),
  },
});

const { default: PaletteSelect } = require('./palette');

const canvas = document.createElement('canvas');

canvas.width = 120;

canvas.height = 10;

const continuousLegend = {
  type: 'continuous',
  colors: ['ff0000', '00ff00', '0000ff'],
  name: 'My Palette',
};

const classificationLegend = {
  type: 'classification',
  colors: ['ff0000'],
};

const layer = {
  id: 'test-layer',
  palette: { recommended: [] },
};

const defaultProps = {
  activePalette: '__default',
  canvas,
  clearCustomPalette: mock.fn(),
  getCustomPalette: mock.fn(),
  getDefaultLegend: mock.fn(() => continuousLegend),
  groupName: 'active',
  index: 0,
  layer,
  paletteOrder: [],
  palettesTranslate: mock.fn((src, tgt) => tgt),
  setCustomPalette: mock.fn(),
};

const renderPalette = (overrides = {}) => {
  const props = { ...defaultProps, ...overrides };
  return render(
    <PaletteSelect
      activePalette={props.activePalette}
      canvas={props.canvas}
      clearCustomPalette={props.clearCustomPalette}
      getCustomPalette={props.getCustomPalette}
      getDefaultLegend={props.getDefaultLegend}
      groupName={props.groupName}
      index={props.index}
      layer={props.layer}
      paletteOrder={props.paletteOrder}
      palettesTranslate={props.palettesTranslate}
      setCustomPalette={props.setCustomPalette}
    />,
  );
};

beforeEach(() => {
  clearAllMocks();
  defaultProps.getDefaultLegend.mock.mockImplementation(returns(continuousLegend));
});

describe('PaletteSelect', () => {
  describe('layout', () => {
    it('renders the Color Palette heading', () => {
      renderPalette();
      assertInDocument(screen.getByText('Color Palette'));
    });

    it('renders the scrollbar', () => {
      renderPalette();
      assertInDocument(screen.getByTestId('scrollbar'));
    });

    it('renders the default palette radio input', () => {
      renderPalette();
      // Continuous legend uses legend.name as label
      assertInDocument(screen.getByRole('radio', { name: /My Palette/i }));
    });
  });

  describe('default palette selection', () => {
    it('renders default palette as selected when activePalette is "__default"', () => {
      renderPalette({ activePalette: '__default' });
      assertHasClass(screen.getByRole('radio', { name: /My Palette/i }).closest('.wv-palette-selector-row'), 'checked');
    });

    it('renders default palette as unselected when activePalette is something else', () => {
      renderPalette({ activePalette: 'custom-id' });
      assertNotHasClass(screen.getByRole('radio', { name: /My Palette/i }).closest('.wv-palette-selector-row'), 'checked');
    });

    it('calls clearCustomPalette when default radio is clicked', () => {
      const clearCustomPalette = mock.fn();
      renderPalette({ clearCustomPalette });
      fireEvent.click(screen.getByRole('radio', { name: /My Palette/i }));
      assertCalledWith(clearCustomPalette, 'test-layer', 0, 'active');
    });
  });

  describe('classification single-color default', () => {
    it('renders single-color item for classification legend', () => {
      defaultProps.getDefaultLegend.mock.mockImplementation(returns(classificationLegend));
      renderPalette();
      assertInDocument(screen.getByText('Default'));
    });
  });

  describe('custom palettes from paletteOrder', () => {
    it('renders a custom palette entry from paletteOrder', () => {
      const customPalette = {
        id: 'custom-blue',
        name: 'Blue Palette',
        colors: ['0000ff', '0000aa'],
      };
      renderPalette({
        paletteOrder: ['custom-blue'],
        getCustomPalette: mock.fn(() => customPalette),
        palettesTranslate: mock.fn(() => ['0000ff', '0000aa']),
      });
      assertInDocument(screen.getByText('Blue Palette'));
    });

    it('calls setCustomPalette when a custom palette radio is clicked', () => {
      const customPalette = {
        id: 'custom-blue',
        name: 'Blue Palette',
        colors: ['0000ff', '0000aa'],
      };
      const setCustomPalette = mock.fn();
      renderPalette({
        paletteOrder: ['custom-blue'],
        getCustomPalette: mock.fn(() => customPalette),
        setCustomPalette,
        palettesTranslate: mock.fn(() => ['0000ff']),
      });
      fireEvent.click(screen.getByRole('radio', { name: /Blue Palette/i }));
      assertCalledWith(setCustomPalette, 'test-layer', 'custom-blue', 0, 'active');
    });

    it('skips palettes listed in layer.palette.recommended', () => {
      const layerWithRecommended = { ...layer, palette: { recommended: ['custom-blue'] } };
      renderPalette({
        layer: layerWithRecommended,
        paletteOrder: ['custom-blue'],
        getCustomPalette: mock.fn(() => ({ id: 'custom-blue', name: 'Blue', colors: ['0000ff'] })),
      });
      assertNotInDocument(screen.queryByText('Blue'));
    });
  });
});
