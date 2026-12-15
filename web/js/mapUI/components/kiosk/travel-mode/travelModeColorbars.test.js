import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import {
  assertHasAttribute,
  assertHasTextContent,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

mock.module('../../../../modules/palettes/util', {
  cache: true,
  exports: {
    drawTravelModePaletteOnCanvas: mock.fn(),
  },
});

const { default: TravelModeColorbars } = require('./travelModeColorbars');
const { drawTravelModePaletteOnCanvas } = require('../../../../modules/palettes/util');

const mockStore = configureMockStore();

// ─── Legend / palette builders ────────────────────────────────────────────────

function buildLegend(overrides = {}) {
  return {
    id: 'legend-1',
    type: 'continuous',
    title: 'Sea Surface Temperature',
    minLabel: '0',
    maxLabel: '30',
    units: '°C',
    colors: ['#ff0000', '#00ff00'],
    ...overrides,
  };
}

function buildLayer(id, legends = [buildLegend()]) {
  return {
    id,
    maps: legends.map((legend) => ({ legend })),
  };
}

function buildStore({ active = {}, rendered = {} } = {}) {
  return mockStore({
    palettes: { active, rendered },
  });
}

function renderComponent(store) {
  const s = store ?? buildStore();
  const utils = render(
    <Provider store={s}>
      <TravelModeColorbars />
    </Provider>,
  );
  return { ...utils, store: s };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('TravelModeColorbars', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  // ── TravelModeColorbars: null / empty states ───────────────────────────────

  describe('TravelModeColorbars: null / empty states', () => {
    it('renders null when both active and rendered palettes are empty', () => {
      const { container } = renderComponent(buildStore({ active: {}, rendered: {} }));
      assert.equal(container.firstChild, null);
    });

    it('renders null when palettes is null', () => {
      const { container } = renderComponent(buildStore({ active: {}, rendered: null }));
      assert.equal(container.firstChild, null);
    });

    it('renders null when all maps contain only classification legends', () => {
      const classificationLegend = buildLegend({ type: 'classification' });
      const layer = buildLayer('layer-1', [classificationLegend]);
      const { container } = renderComponent(buildStore({
        active: {},
        rendered: { 'layer-1': layer },
      }));
      assert.equal(container.firstChild, null);
    });

    it('renders null when filteredPalettes has no maps after filtering', () => {
      const layer = buildLayer('layer-1', [buildLegend({ type: 'classification' })]);
      const { container } = renderComponent(buildStore({
        active: {},
        rendered: { 'layer-1': layer },
      }));
      assert.equal(container.firstChild, null);
    });
  });

  // ── TravelModeColorbars: palette source selection ─────────────────────────

  describe('TravelModeColorbars: palette source selection', () => {
    it('uses renderedPalettes when activePalettes is empty', () => {
      const layer = buildLayer('layer-1');
      renderComponent(buildStore({
        active: {},
        rendered: { 'layer-1': layer },
      }));
      assertInDocument(screen.getByText('Sea Surface Temperature'));
    });

    it('uses activePalettes when activePalettes has entries', () => {
      const activeLayer = buildLayer('layer-active', [buildLegend({ title: 'Active Layer Title' })]);
      const renderedLayer = buildLayer('layer-rendered', [buildLegend({ title: 'Rendered Layer Title' })]);
      renderComponent(buildStore({
        active: { 'layer-active': activeLayer },
        rendered: { 'layer-rendered': renderedLayer },
      }));
      assertInDocument(screen.getByText('Active Layer Title'));
      assertNotInDocument(screen.queryByText('Rendered Layer Title'));
    });

    it('falls back to renderedPalettes when activePalettes is empty object', () => {
      const renderedLayer = buildLayer('layer-1', [buildLegend({ title: 'Rendered Title' })]);
      renderComponent(buildStore({
        active: {},
        rendered: { 'layer-1': renderedLayer },
      }));
      assertInDocument(screen.getByText('Rendered Title'));
    });
  });

  // ── TravelModeColorbars: container rendering ──────────────────────────────

  describe('TravelModeColorbars: container rendering', () => {
    it('renders the container with id "travel-mode-colorbar-container"', () => {
      const layer = buildLayer('layer-1');
      const { container } = renderComponent(buildStore({
        active: {},
        rendered: { 'layer-1': layer },
      }));
      assertInDocument(container.querySelector('#travel-mode-colorbar-container'));
    });

    it('renders one ColorBarRow per non-classification legend', () => {
      const layer = buildLayer('layer-1', [
        buildLegend({ id: 'legend-1', title: 'Temp' }),
        buildLegend({ id: 'legend-2', title: 'Pressure' }),
      ]);
      renderComponent(buildStore({
        active: {},
        rendered: { 'layer-1': layer },
      }));
      assert.ok(screen.getAllByText(/travel-mode-colorbar-row|Temp|Pressure/i));
      assertInDocument(screen.getByText('Temp'));
      assertInDocument(screen.getByText('Pressure'));
    });

    it('renders ColorBarRows for multiple layers', () => {
      const layer1 = buildLayer('layer-1', [buildLegend({ id: 'leg-1', title: 'Layer One' })]);
      const layer2 = buildLayer('layer-2', [buildLegend({ id: 'leg-2', title: 'Layer Two' })]);
      renderComponent(buildStore({
        active: {},
        rendered: { 'layer-1': layer1, 'layer-2': layer2 },
      }));
      assertInDocument(screen.getByText('Layer One'));
      assertInDocument(screen.getByText('Layer Two'));
    });

    it('skips classification legends but renders non-classification ones in the same layer', () => {
      const layer = buildLayer('layer-1', [
        buildLegend({ id: 'leg-class', type: 'classification', title: 'Classification' }),
        buildLegend({ id: 'leg-cont', type: 'continuous', title: 'Continuous' }),
      ]);
      renderComponent(buildStore({
        active: {},
        rendered: { 'layer-1': layer },
      }));
      assertNotInDocument(screen.queryByText('Classification'));
      assertInDocument(screen.getByText('Continuous'));
    });
  });

  // ── ColorBarRow: title rendering ──────────────────────────────────────────

  describe('ColorBarRow: title rendering', () => {
    it('renders the legend title', () => {
      const layer = buildLayer('layer-1', [buildLegend({ title: 'My Layer' })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(screen.getByText('My Layer'));
    });

    it('replaces "Nitric Oxide" title with "Nitrogen Dioxide"', () => {
      const layer = buildLayer('layer-1', [buildLegend({ title: 'Nitric Oxide' })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(screen.getByText('Nitrogen Dioxide'));
      assertNotInDocument(screen.queryByText('Nitric Oxide'));
    });

    it('replaces "Deep Blue Aerosol Optical Depth" with "Aerosol Optical Depth"', () => {
      const layer = buildLayer('layer-1', [buildLegend({ title: 'Deep Blue Aerosol Optical Depth' })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(screen.getByText('Aerosol Optical Depth'));
      assertNotInDocument(screen.queryByText('Deep Blue Aerosol Optical Depth'));
    });

    it('renders other titles unchanged', () => {
      const layer = buildLayer('layer-1', [buildLegend({ title: 'Carbon Monoxide' })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(screen.getByText('Carbon Monoxide'));
    });

    it('renders title in a div with class "travel-mode-colorbar-title"', () => {
      const layer = buildLayer('layer-1', [buildLegend({ title: 'My Title' })]);
      const { container } = renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertHasTextContent(container.querySelector('.travel-mode-colorbar-title'), 'My Title');
    });
  });

  // ── ColorBarRow: min/max labels ───────────────────────────────────────────

  describe('ColorBarRow: min/max labels', () => {
    it('renders minLabel with units when units are defined', () => {
      const layer = buildLayer('layer-1', [buildLegend({ minLabel: '0', units: '°C' })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(screen.getByText('0 °C'));
    });

    it('renders maxLabel with units when units are defined', () => {
      const layer = buildLayer('layer-1', [buildLegend({ maxLabel: '30', units: '°C' })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(screen.getByText('30 °C'));
    });

    it('renders minLabel without units when units are undefined', () => {
      const layer = buildLayer('layer-1', [buildLegend({ minLabel: '0', units: undefined })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(screen.getByText('0'));
    });

    it('renders maxLabel without units when units are undefined', () => {
      const layer = buildLayer('layer-1', [buildLegend({ maxLabel: '100', units: undefined })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(screen.getByText('100'));
    });

    it('renders min label in a div with class "travel-mode-colorbar-min-label"', () => {
      const layer = buildLayer('layer-1', [buildLegend({ minLabel: '-10', units: 'K' })]);
      const { container } = renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertHasTextContent(container.querySelector('.travel-mode-colorbar-min-label'), '-10 K');
    });

    it('renders max label in a div with class "travel-mode-colorbar-max-label"', () => {
      const layer = buildLayer('layer-1', [buildLegend({ maxLabel: '50', units: 'K' })]);
      const { container } = renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertHasTextContent(container.querySelector('.travel-mode-colorbar-max-label'), '50 K');
    });
  });

  // ── ColorBarRow: canvas ───────────────────────────────────────────────────

  describe('ColorBarRow: canvas', () => {
    it('renders a canvas element', () => {
      const layer = buildLayer('layer-1');
      const { container } = renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(container.querySelector('canvas'));
    });

    it('renders canvas with class "travel-mode-colorbar"', () => {
      const layer = buildLayer('layer-1');
      const { container } = renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(container.querySelector('canvas.travel-mode-colorbar'));
    });

    it('renders canvas with width 400', () => {
      const layer = buildLayer('layer-1');
      const { container } = renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertHasAttribute(container.querySelector('canvas'), 'width', '400');
    });

    it('renders canvas with height 40', () => {
      const layer = buildLayer('layer-1');
      const { container } = renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertHasAttribute(container.querySelector('canvas'), 'height', '40');
    });
  });

  // ── ColorBarRow: drawTravelModePaletteOnCanvas ────────────────────────────

  describe('ColorBarRow: drawTravelModePaletteOnCanvas', () => {
    it('calls drawTravelModePaletteOnCanvas for a continuous legend', () => {
      const layer = buildLayer('layer-1', [buildLegend({ type: 'continuous' })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assert.equal(drawTravelModePaletteOnCanvas.mock.callCount(), 1);
    });

    it('calls drawTravelModePaletteOnCanvas for a discrete legend', () => {
      const layer = buildLayer('layer-1', [buildLegend({ type: 'discrete' })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assert.equal(drawTravelModePaletteOnCanvas.mock.callCount(), 1);
    });

    it('does NOT call drawTravelModePaletteOnCanvas for a classification legend', () => {
      const layer = buildLayer('layer-1', [buildLegend({ type: 'classification' })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assert.equal(drawTravelModePaletteOnCanvas.mock.callCount(), 0);
    });

    it('calls drawTravelModePaletteOnCanvas with the correct colors', () => {
      const colors = ['#ff0000', '#00ff00', '#0000ff'];
      const layer = buildLayer('layer-1', [buildLegend({ type: 'continuous', colors })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertCalledWith(drawTravelModePaletteOnCanvas, match.anything(), colors, 400, 40);
    });

    it('calls drawTravelModePaletteOnCanvas with width 400 and height 40', () => {
      const layer = buildLayer('layer-1', [buildLegend({ type: 'continuous' })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertCalledWith(drawTravelModePaletteOnCanvas, match.anything(), match.anything(), 400, 40);
    });

    it('calls drawTravelModePaletteOnCanvas once per continuous/discrete legend', () => {
      const layer = buildLayer('layer-1', [
        buildLegend({ id: 'leg-1', type: 'continuous' }),
        buildLegend({ id: 'leg-2', type: 'discrete' }),
      ]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assert.equal(drawTravelModePaletteOnCanvas.mock.callCount(), 2);
    });

    it('does NOT call drawTravelModePaletteOnCanvas for an unrecognized legend type', () => {
      const layer = buildLayer('layer-1', [buildLegend({ type: 'unknown' })]);
      renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assert.equal(drawTravelModePaletteOnCanvas.mock.callCount(), 0);
    });
  });

  // ── ColorBarRow: DOM structure ────────────────────────────────────────────

  describe('ColorBarRow: DOM structure', () => {
    it('renders the row wrapper with class "travel-mode-colorbar-row"', () => {
      const layer = buildLayer('layer-1');
      const { container } = renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(container.querySelector('.travel-mode-colorbar-row'));
    });

    it('renders the canvas wrapper with class "travel-mode-colorbar-case"', () => {
      const layer = buildLayer('layer-1');
      const { container } = renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(container.querySelector('.travel-mode-colorbar-case'));
    });

    it('renders the label container with class "travel-mode-colorbar-label-container"', () => {
      const layer = buildLayer('layer-1');
      const { container } = renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(container.querySelector('.travel-mode-colorbar-label-container'));
    });

    it('renders the labels wrapper with class "travel-mode-colorbar-labels"', () => {
      const layer = buildLayer('layer-1');
      const { container } = renderComponent(buildStore({ active: {}, rendered: { 'layer-1': layer } }));
      assertInDocument(container.querySelector('.travel-mode-colorbar-labels'));
    });
  });
});
