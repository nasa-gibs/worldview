/* eslint-disable react/jsx-props-no-spreading */

import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render } from '@testing-library/react';

mock.module('./layer-list', {
  cache: true,
  exports: {
    default: function MockLayerList(props) {
      return (
        <div
          data-testid="layer-list"
          data-title={props.title}
          data-group-id={props.groupId}
          data-layer-count={props.layers ? props.layers.length : 0}
          data-layer-split={props.layerSplit}
          data-show-dropdown={String(props.showDropdownBtn)}
        />
      );
    },
  },
});
mock.module('../../modules/layers/selectors', {
  cache: true,
  exports: {
    getAllActiveOverlaysBaselayers: mock.fn(() => ({ baselayers: [], overlays: [] })),
    getActiveOverlayGroups: mock.fn(() => []),
    getActiveLayersMap: mock.fn(() => ({})),
    getFilteredOverlayGroups: mock.fn(() => []),
  },
});
mock.module('../../modules/charting/actions', {
  cache: true,
  exports: {
    updateActiveChartingLayerAction: mock.fn((id) => ({ type: 'UPDATE_ACTIVE_CHARTING_LAYER', id })),
  },
});
mock.module('react-redux', {
  cache: true,
  exports: {
    default: (() => {
      const actual = require('react-redux');
      const capture = {};
      const mockConnect = (msp, mdp) => {
        capture.msp = msp;
        capture.mdp = mdp;
        return (Component) => Component;
      };
      mockConnect.connectCapture = capture;
      return { ...actual, connect: mockConnect };
    })(),
  },
});

const { default: ChartingLayerMenu } = require('./charting');
const {
  getAllActiveOverlaysBaselayers,
  getActiveOverlayGroups,
  getActiveLayersMap,
  getFilteredOverlayGroups,
} = require('../../modules/layers/selectors');
const { updateActiveChartingLayerAction } = require('../../modules/charting/actions');

let capturedMapStateToProps;

let capturedMapDispatchToProps;

before(() => {
  const { connect } = require('react-redux');
  capturedMapStateToProps = connect.connectCapture.msp;
  capturedMapDispatchToProps = connect.connectCapture.mdp;
});

beforeEach(() => {
  clearAllMocks();
  getAllActiveOverlaysBaselayers.mock.mockImplementation(returns({ baselayers: [], overlays: [] }));
  getActiveOverlayGroups.mock.mockImplementation(returns([]));
  getActiveLayersMap.mock.mockImplementation(returns({}));
  getFilteredOverlayGroups.mock.mockImplementation(returns([]));
});

const defaultProps = {
  activeLayersWithPalettes: [],
  height: 500,
  isActive: true,
  isEmbedModeActive: false,
  updateActiveChartingLayer: mock.fn(),
  renderedPalettes: {},
  activeChartingLayer: null,
};

const renderComponent = (propOverrides = {}) => render(
  <ChartingLayerMenu {...defaultProps} {...propOverrides} />,
);

describe('ChartingLayerMenu rendering', () => {
  it('renders the scroll container when isActive is true', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('#layers-scroll-container'));
  });

  it('renders nothing when isActive is false', () => {
    const { container } = renderComponent({ isActive: false });
    assert.equal(container.firstChild, null);
  });

  it('renders LayerList with correct props', () => {
    const layers = [{ id: 'layer1' }, { id: 'layer2' }];
    const { getByTestId } = renderComponent({ activeLayersWithPalettes: layers });
    const list = getByTestId('layer-list');
    assertHasAttribute(list, 'data-title', 'Overlays');
    assertHasAttribute(list, 'data-group-id', 'overlays');
    assertHasAttribute(list, 'data-layer-count', '2');
    assertHasAttribute(list, 'data-layer-split', '2');
    assertHasAttribute(list, 'data-show-dropdown', 'false');
  });

  it('sets layerSplit to activeLayersWithPalettes.length', () => {
    const layers = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const { getByTestId } = renderComponent({ activeLayersWithPalettes: layers });
    assertHasAttribute(getByTestId('layer-list'), 'data-layer-split', '3');
  });

  it('always passes showDropdownBtn=false to LayerList', () => {
    const { getByTestId } = renderComponent();
    assertHasAttribute(getByTestId('layer-list'), 'data-show-dropdown', 'false');
  });
});

// ─── scrollContainerStyles ────────────────────────────────────────────────────

describe('ChartingLayerMenu scroll container styles', () => {
  it('applies height-based maxHeight when not in embed mode', () => {
    const { container } = renderComponent({ height: 400, isEmbedModeActive: false });
    const el = container.querySelector('#layers-scroll-container');
    assert.equal(el.style.maxHeight, '400px');
    assert.equal(el.style.minHeight, '100px');
  });

  it('applies 55vh maxHeight and 25px minHeight in embed mode', () => {
    const { container } = renderComponent({ isEmbedModeActive: true });
    const el = container.querySelector('#layers-scroll-container');
    assert.equal(el.style.maxHeight, '55vh');
    assert.equal(el.style.minHeight, '25px');
  });

  it('sets overflowY to auto', () => {
    const { container } = renderComponent();
    const el = container.querySelector('#layers-scroll-container');
    assert.equal(el.style.overflowY, 'auto');
  });
});

// ─── useEffect ────────────────────────────────────────────────────────────────

describe('ChartingLayerMenu useEffect', () => {
  it('calls updateActiveChartingLayer with first non-hidden layer id when renderedPalettes is non-empty and activeChartingLayer is null', () => {
    const updateActiveChartingLayer = mock.fn();
    const activeLayersWithPalettes = [
      { id: 'layer-a', shouldHide: false },
      { id: 'layer-b', shouldHide: false },
    ];
    renderComponent({
      updateActiveChartingLayer,
      activeChartingLayer: null,
      renderedPalettes: { palette1: {} },
      activeLayersWithPalettes,
    });
    assertCalledWith(updateActiveChartingLayer, 'layer-a');
  });

  it('skips hidden layers and picks first visible one', () => {
    const updateActiveChartingLayer = mock.fn();
    const activeLayersWithPalettes = [
      { id: 'hidden-layer', shouldHide: true },
      { id: 'visible-layer', shouldHide: false },
    ];
    renderComponent({
      updateActiveChartingLayer,
      activeChartingLayer: null,
      renderedPalettes: { palette1: {} },
      activeLayersWithPalettes,
    });
    assertCalledWith(updateActiveChartingLayer, 'visible-layer');
  });

  it('does not call updateActiveChartingLayer when activeChartingLayer is already set', () => {
    const updateActiveChartingLayer = mock.fn();
    renderComponent({
      updateActiveChartingLayer,
      activeChartingLayer: 'existing-layer',
      renderedPalettes: { palette1: {} },
      activeLayersWithPalettes: [{ id: 'layer-a', shouldHide: false }],
    });
    assert.equal(updateActiveChartingLayer.mock.callCount(), 0);
  });

  it('does not call updateActiveChartingLayer when renderedPalettes is empty', () => {
    const updateActiveChartingLayer = mock.fn();
    renderComponent({
      updateActiveChartingLayer,
      activeChartingLayer: null,
      renderedPalettes: {},
      activeLayersWithPalettes: [{ id: 'layer-a', shouldHide: false }],
    });
    assert.equal(updateActiveChartingLayer.mock.callCount(), 0);
  });

  it('re-runs when renderedPalettes changes', () => {
    const updateActiveChartingLayer = mock.fn();
    const activeLayersWithPalettes = [{ id: 'layer-a', shouldHide: false }];
    const { rerender } = renderComponent({
      updateActiveChartingLayer,
      activeChartingLayer: null,
      renderedPalettes: {},
      activeLayersWithPalettes,
    });
    assert.equal(updateActiveChartingLayer.mock.callCount(), 0);

    const newPalettes = { palette1: {} };
    rerender(
      <ChartingLayerMenu
        {...defaultProps}
        updateActiveChartingLayer={updateActiveChartingLayer}
        activeChartingLayer={null}
        renderedPalettes={newPalettes}
        activeLayersWithPalettes={activeLayersWithPalettes}
      />,
    );
    assertCalledWith(updateActiveChartingLayer, 'layer-a');
  });
});

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    compare: { active: false },
    charting: { active: true, activeLayer: null },
    embed: { isEmbedModeActive: false },
    layers: {
      active: { groupOverlays: false },
      activeB: { groupOverlays: true },
    },
    animation: { isPlaying: false },
    screenSize: { isMobileDevice: false },
    palettes: { rendered: {} },
    ...overrides,
  });

  beforeEach(() => {
    getAllActiveOverlaysBaselayers.mock.mockImplementation(
      returns({ baselayers: [], overlays: [] }),
    );
    getActiveLayersMap.mock.mockImplementation(returns({}));
    getActiveOverlayGroups.mock.mockImplementation(returns([]));
    getFilteredOverlayGroups.mock.mockImplementation(returns([]));
  });

  it('maps isAnimating from animation.isPlaying', () => {
    const state = makeState({ animation: { isPlaying: true } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isAnimating, true);
  });

  it('maps isCompareActive from compare.active', () => {
    const state = makeState({ compare: { active: true } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isCompareActive, true);
  });

  it('maps isChartingActive from charting.active', () => {
    const state = makeState({ charting: { active: true, activeLayer: null } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isChartingActive, true);
  });

  it('maps activeChartingLayer from charting.activeLayer', () => {
    const state = makeState({ charting: { active: true, activeLayer: 'layer-x' } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.activeChartingLayer, 'layer-x');
  });

  it('maps isEmbedModeActive from embed state', () => {
    const state = makeState({ embed: { isEmbedModeActive: true } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isEmbedModeActive, true);
  });

  it('maps isMobile from screenSize.isMobileDevice', () => {
    const state = makeState({ screenSize: { isMobileDevice: true } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isMobile, true);
  });

  it('maps groupOverlays from layers[compareState]', () => {
    const state = makeState();
    assert.equal(capturedMapStateToProps(state, { compareState: 'active' }).groupOverlays, false);
    assert.equal(capturedMapStateToProps(state, { compareState: 'activeB' }).groupOverlays, true);
  });

  it('calls getActiveLayersMap with state', () => {
    const state = makeState();
    capturedMapStateToProps(state, { compareState: 'active' });
    assertCalledWith(getActiveLayersMap, state);
  });

  it('uses getActiveOverlayGroups when groupOverlays is true', () => {
    const state = makeState();
    capturedMapStateToProps(state, { compareState: 'activeB' });
    assertCalledWith(getActiveOverlayGroups, state);
  });

  it('returns empty overlayGroups when groupOverlays is false', () => {
    const state = makeState();
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.deepEqual(result.overlayGroups, []);
    assert.equal(getActiveOverlayGroups.mock.callCount(), 0);
  });

  it('maps renderedPalettes from palettes.rendered', () => {
    const rendered = { pal1: {} };
    const state = makeState({ palettes: { rendered } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.renderedPalettes, rendered);
  });

  it('filters hidden and Reference layers in embed mode', () => {
    const overlays = [
      { id: 'vis', visible: true, layergroup: 'Science', palette: { id: 'p1' }, layerPeriod: 'Daily', disableCharting: false },
      { id: 'hidden', visible: false, layergroup: 'Science', palette: { id: 'p2' }, layerPeriod: 'Daily', disableCharting: false },
      { id: 'ref', visible: true, layergroup: 'Reference', palette: { id: 'p3' }, layerPeriod: 'Daily', disableCharting: false },
    ];
    const baselayers = [
      { id: 'base-vis', visible: true },
      { id: 'base-hidden', visible: false },
    ];
    getAllActiveOverlaysBaselayers.mock.mockImplementation(returns({ baselayers, overlays }));
    const state = makeState({ embed: { isEmbedModeActive: true }, palettes: { rendered: {} } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.deepEqual(result.overlays.map((l) => l.id), ['vis']);
    assert.deepEqual(result.baselayers.map((l) => l.id), ['base-vis']);
    assert.ok(getFilteredOverlayGroups.mock.callCount() > 0);
  });

  it('does not filter layers when not in embed mode', () => {
    const overlays = [
      { id: 'vis', visible: true, layergroup: 'Science', palette: { id: 'p1' }, layerPeriod: 'Daily', disableCharting: false },
      { id: 'hidden', visible: false, layergroup: 'Science', palette: { id: 'p2' }, layerPeriod: 'Daily', disableCharting: false },
    ];
    getAllActiveOverlaysBaselayers.mock.mockImplementation(returns({ baselayers: [], overlays }));
    const state = makeState({ palettes: { rendered: {} } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.overlays.length, 2);
    assert.equal(getFilteredOverlayGroups.mock.callCount(), 0);
  });

  describe('activeLayersWithPalettes shouldHide logic', () => {
    it('shouldHide is false for a qualifying continuous daily layer with rendered palette', () => {
      const overlay = {
        id: 'good',
        visible: true,
        layergroup: 'Science',
        palette: { id: 'pal1' },
        layerPeriod: 'Daily',
        disableCharting: false,
      };
      getAllActiveOverlaysBaselayers.mock.mockImplementation(
        returns({ baselayers: [], overlays: [overlay] }),
      );
      const rendered = { pal1: { maps: [{ type: 'continuous' }] } };
      const state = makeState({ palettes: { rendered } });
      const result = capturedMapStateToProps(state, { compareState: 'active' });
      assert.equal(result.activeLayersWithPalettes[0].shouldHide, false);
    });

    it('shouldHide is true when layer has no palette', () => {
      const overlay = {
        id: 'no-palette',
        visible: true,
        layergroup: 'Science',
        layerPeriod: 'Daily',
        disableCharting: false,
      };
      getAllActiveOverlaysBaselayers.mock.mockImplementation(
        returns({ baselayers: [], overlays: [overlay] }),
      );
      const state = makeState({ palettes: { rendered: {} } });
      const result = capturedMapStateToProps(state, { compareState: 'active' });
      assert.equal(result.activeLayersWithPalettes[0].shouldHide, true);
    });

    it('shouldHide is true when palette is not rendered', () => {
      const overlay = {
        id: 'unrendered',
        visible: true,
        layergroup: 'Science',
        palette: { id: 'unrendered-pal' },
        layerPeriod: 'Daily',
        disableCharting: false,
      };
      getAllActiveOverlaysBaselayers.mock.mockImplementation(
        returns({ baselayers: [], overlays: [overlay] }),
      );
      const state = makeState({ palettes: { rendered: {} } });
      const result = capturedMapStateToProps(state, { compareState: 'active' });
      assert.equal(result.activeLayersWithPalettes[0].shouldHide, true);
    });

    it('shouldHide is true when palette type is not continuous', () => {
      const overlay = {
        id: 'classification',
        visible: true,
        layergroup: 'Science',
        palette: { id: 'pal-cls' },
        layerPeriod: 'Daily',
        disableCharting: false,
      };
      getAllActiveOverlaysBaselayers.mock.mockImplementation(
        returns({ baselayers: [], overlays: [overlay] }),
      );
      const rendered = { 'pal-cls': { maps: [{ type: 'classification' }] } };
      const state = makeState({ palettes: { rendered } });
      const result = capturedMapStateToProps(state, { compareState: 'active' });
      assert.equal(result.activeLayersWithPalettes[0].shouldHide, true);
    });

    it('shouldHide is true when layerPeriod is not Daily', () => {
      const overlay = {
        id: 'monthly',
        visible: true,
        layergroup: 'Science',
        palette: { id: 'pal-m' },
        layerPeriod: 'Monthly',
        disableCharting: false,
      };
      getAllActiveOverlaysBaselayers.mock.mockImplementation(
        returns({ baselayers: [], overlays: [overlay] }),
      );
      const rendered = { 'pal-m': { maps: [{ type: 'continuous' }] } };
      const state = makeState({ palettes: { rendered } });
      const result = capturedMapStateToProps(state, { compareState: 'active' });
      assert.equal(result.activeLayersWithPalettes[0].shouldHide, true);
    });

    it('shouldHide is true when disableCharting is true', () => {
      const overlay = {
        id: 'disabled',
        visible: true,
        layergroup: 'Science',
        palette: { id: 'pal-d' },
        layerPeriod: 'Daily',
        disableCharting: true,
      };
      getAllActiveOverlaysBaselayers.mock.mockImplementation(
        returns({ baselayers: [], overlays: [overlay] }),
      );
      const rendered = { 'pal-d': { maps: [{ type: 'continuous' }] } };
      const state = makeState({ palettes: { rendered } });
      const result = capturedMapStateToProps(state, { compareState: 'active' });
      assert.equal(result.activeLayersWithPalettes[0].shouldHide, true);
    });
  });
});

describe('mapDispatchToProps', () => {
  it('updateActiveChartingLayer dispatches updateActiveChartingLayerAction', () => {
    const dispatch = mock.fn();
    const { updateActiveChartingLayer } = capturedMapDispatchToProps(dispatch);
    updateActiveChartingLayer('my-layer');
    assertCalledWith(updateActiveChartingLayerAction, 'my-layer');
    assertCalledWith(dispatch, { type: 'UPDATE_ACTIVE_CHARTING_LAYER', id: 'my-layer' });
  });
});
