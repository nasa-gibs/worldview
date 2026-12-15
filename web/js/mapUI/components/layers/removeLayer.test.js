/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

// ─── Mocks ────────────────────────────────────────────────────────────────────

mock.module('../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayerGroup: mock.fn(),
  },
});

const { default: ConnectedRemoveLayer } = require('./removeLayer');
const { getActiveLayerGroup } = require('../../../modules/layers/selectors');

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const mockStore = configureMockStore();

const mockOlLayer = { id: 'mock-ol-layer' };

function buildMockLayerGroup() {
  return {
    getLayers: mock.fn(() => ({
      remove: mock.fn(),
    })),
  };
}

function buildStore(compareOverride = {}) {
  return mockStore({
    compare: {
      active: false,
      activeString: 'active',
      ...compareOverride,
    },
    map: { ui: { selected: {} } },
  });
}

function buildProps(overrides = {}) {
  return {
    action: { layersToRemove: [{ id: 'MODIS_Terra_CorrectedReflectance_TrueColor' }] },
    findLayer: mock.fn(() => mockOlLayer),
    ui: { selected: { removeLayer: mock.fn() } },
    updateLayerVisibilities: mock.fn(),
    ...overrides,
  };
}

function renderComponent(props, store) {
  const s = store ?? buildStore();
  const utils = render(
    <Provider store={s}>
      <ConnectedRemoveLayer {...props} />
    </Provider>,
  );
  return { ...utils, store: s };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('RemoveLayer', () => {
  beforeEach(() => {
    clearAllMocks();
    getActiveLayerGroup.mock.mockImplementation(() => null);
  });

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders null (no DOM output)', () => {
      const props = buildProps({ action: {} });
      const { container } = renderComponent(props);
      assert.equal(container.firstChild, null);
    });
  });

  // ── useEffect guard: no layersToRemove ────────────────────────────────────

  describe('useEffect guard: action.layersToRemove is absent', () => {
    it('does NOT call findLayer when action has no layersToRemove', () => {
      const props = buildProps({ action: {} });
      renderComponent(props);
      assert.equal(props.findLayer.mock.callCount(), 0);
    });

    it('does NOT call updateLayerVisibilities when action has no layersToRemove', () => {
      const props = buildProps({ action: {} });
      renderComponent(props);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 0);
    });

    it('does NOT call ui.selected.removeLayer when action has no layersToRemove', () => {
      const props = buildProps({ action: {} });
      renderComponent(props);
      assert.equal(props.ui.selected.removeLayer.mock.callCount(), 0);
    });
  });

  // ── removeLayer: compare NOT active ───────────────────────────────────────

  describe('removeLayer: compare not active (ui.selected.removeLayer path)', () => {
    it('calls findLayer with each def and compare.activeString', () => {
      const store = buildStore({ active: false, activeString: 'active' });
      const props = buildProps();
      renderComponent(props, store);
      assertCalledWith(props.findLayer, { id: 'MODIS_Terra_CorrectedReflectance_TrueColor' }, 'active');
    });

    it('calls ui.selected.removeLayer with the resolved OL layer', () => {
      const store = buildStore({ active: false, activeString: 'active' });
      const props = buildProps();
      renderComponent(props, store);
      assertCalledWith(props.ui.selected.removeLayer, mockOlLayer);
    });

    it('does NOT call getActiveLayerGroup when compare is not active', () => {
      const store = buildStore({ active: false });
      const props = buildProps();
      renderComponent(props, store);
      assert.equal(getActiveLayerGroup.mock.callCount(), 0);
    });

    it('calls updateLayerVisibilities after removing all layers', () => {
      const store = buildStore({ active: false });
      const props = buildProps();
      renderComponent(props, store);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
    });

    it('calls removeLayer for each def in layersToRemove', () => {
      const store = buildStore({ active: false, activeString: 'active' });
      const props = buildProps({
        action: {
          layersToRemove: [
            { id: 'MODIS_Terra_CorrectedReflectance_TrueColor' },
            { id: 'VIIRS_SNPP_CorrectedReflectance_TrueColor' },
          ],
        },
      });
      renderComponent(props, store);
      assert.equal(props.findLayer.mock.callCount(), 2);
      assert.equal(props.ui.selected.removeLayer.mock.callCount(), 2);
    });

    it('calls updateLayerVisibilities exactly once even when removing multiple layers', () => {
      const store = buildStore({ active: false });
      const props = buildProps({
        action: {
          layersToRemove: [
            { id: 'layer-a' },
            { id: 'layer-b' },
            { id: 'layer-c' },
          ],
        },
      });
      renderComponent(props, store);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
    });
  });

  // ── removeLayer: compare IS active ────────────────────────────────────────

  describe('removeLayer: compare active (layerGroup.getLayers().remove path)', () => {
    it('calls getActiveLayerGroup with the map and compare state from the store', () => {
      const mockLayerGroup = buildMockLayerGroup();
      getActiveLayerGroup.mock.mockImplementation(returns(mockLayerGroup));
      const store = buildStore({ active: true, activeString: 'active' });
      const props = buildProps();
      renderComponent(props, store);
      assertCalledWith(getActiveLayerGroup, match.objectContaining({
        map: match.anything(),
        compare: match.objectContaining({ active: true }),
      }));
    });

    it('does NOT call ui.selected.removeLayer when compare is active', () => {
      const mockLayerGroup = buildMockLayerGroup();
      getActiveLayerGroup.mock.mockImplementation(returns(mockLayerGroup));
      const store = buildStore({ active: true });
      const props = buildProps();
      renderComponent(props, store);
      assert.equal(props.ui.selected.removeLayer.mock.callCount(), 0);
    });

    it('calls updateLayerVisibilities after removing in compare mode', () => {
      const mockLayerGroup = buildMockLayerGroup();
      getActiveLayerGroup.mock.mockImplementation(returns(mockLayerGroup));
      const store = buildStore({ active: true });
      const props = buildProps();
      renderComponent(props, store);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
    });

    it('does NOT call layerGroup.getLayers().remove when getActiveLayerGroup returns null', () => {
      getActiveLayerGroup.mock.mockImplementation(() => null);
      const store = buildStore({ active: true });
      const props = buildProps();
      renderComponent(props, store);
      assert.equal(props.ui.selected.removeLayer.mock.callCount(), 0);
    });

    it('still calls updateLayerVisibilities when layerGroup is null', () => {
      getActiveLayerGroup.mock.mockImplementation(() => null);
      const store = buildStore({ active: true });
      const props = buildProps();
      renderComponent(props, store);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
    });

    it('calls findLayer with compare.activeString from the store', () => {
      const mockLayerGroup = buildMockLayerGroup();
      getActiveLayerGroup.mock.mockImplementation(returns(mockLayerGroup));
      const store = buildStore({ active: true, activeString: 'activeB' });
      const props = buildProps();
      renderComponent(props, store);
      assertCalledWith(props.findLayer, match.anything(), 'activeB');
    });
  });

  // ── mapStateToProps ────────────────────────────────────────────────────────

  describe('mapStateToProps', () => {
    it('passes compare from the store to the component', () => {
      const store = buildStore({ active: true, activeString: 'activeB' });
      const mockLayerGroup = buildMockLayerGroup();
      getActiveLayerGroup.mock.mockImplementation(returns(mockLayerGroup));
      const props = buildProps();
      renderComponent(props, store);
      assertCalledWith(props.findLayer, match.anything(), 'activeB');
    });

    it('passes map from the store to getActiveLayerGroup', () => {
      const mockLayerGroup = buildMockLayerGroup();
      getActiveLayerGroup.mock.mockImplementation(returns(mockLayerGroup));
      const store = buildStore({ active: true });
      const props = buildProps();
      renderComponent(props, store);
      assertCalledWith(getActiveLayerGroup, match.objectContaining({ map: match.anything() }));
    });
  });
});
