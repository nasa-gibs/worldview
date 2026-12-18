/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';
import { render } from '@testing-library/react';

mock.module('react-redux', {
  cache: true,
  exports: {
    default: {
      ...require('react-redux'),
      connect: () => (Component) => Component,
    },
  },
});

// Stand-in for Jest's automock of this module.
mock.module('../../../modules/layers/selectors', { cache: true, exports: { getActiveLayers: mock.fn() } });

const layerConstants = require('../../../modules/layers/constants');
const { getActiveLayers } = require('../../../modules/layers/selectors');

const UpdateOpacity = require('./updateOpacity').default;

const buildUiSelected = (layers = []) => ({
  selected: {
    getLayers: () => ({
      getArray: () => layers,
    }),
  },
});

const buildProps = (overrides = {}) => ({
  action: { type: layerConstants.UPDATE_OPACITY, id: 'layer-1', opacity: 0.5 },
  activeLayers: [{ id: 'layer-1', type: 'tile' }],
  activeString: 'active',
  compare: {},
  findLayer: mock.fn(),
  isCompareActive: false,
  ui: buildUiSelected(),
  updateLayerVisibilities: mock.fn(),
  ...overrides,
});

const renderComponent = (props) => render(<UpdateOpacity {...props} />);

describe('UpdateOpacity', () => {
  beforeEach(() => {
    clearAllMocks();
    getActiveLayers.mock.mockImplementation(returns([]));
  });

  describe('renders null', () => {
    it('returns null from render', () => {
      const props = buildProps();
      const { container } = renderComponent(props);
      assert.equal(container.firstChild, null);
    });
  });

  describe('useEffect — non UPDATE_OPACITY action', () => {
    it('does not call updateLayerVisibilities for an unrelated action type', () => {
      const props = buildProps({ action: { type: 'SOME_OTHER_ACTION' } });
      renderComponent(props);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 0);
    });
  });

  describe('updateOpacity — layer not found in activeLayers', () => {
    it('calls updateLayerVisibilities and returns early when def is not found', () => {
      const props = buildProps({
        activeLayers: [],
        action: { type: layerConstants.UPDATE_OPACITY, id: 'missing-layer', opacity: 0.5 },
      });
      renderComponent(props);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
      assert.equal(props.findLayer.mock.callCount(), 0);
    });
  });

  describe('updateOpacity — non-granule layer', () => {
    it('calls setOpacity on the layerGroup', () => {
      const layerGroup = { setOpacity: mock.fn() };
      const findLayer = mock.fn(returns(layerGroup));
      const props = buildProps({ findLayer });
      renderComponent(props);
      assertCalledWith(findLayer, { id: 'layer-1', type: 'tile' }, 'active');
      assertCalledWith(layerGroup.setOpacity, 0.5);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
    });

    it('also calls setOpacity on each sublayer when getLayersArray is available', () => {
      const sublayer1 = { setOpacity: mock.fn() };
      const sublayer2 = { setOpacity: mock.fn() };
      const layerGroup = {
        setOpacity: mock.fn(),
        getLayersArray: mock.fn(returns([sublayer1, sublayer2])),
      };
      const findLayer = mock.fn(returns(layerGroup));
      const props = buildProps({ findLayer });
      renderComponent(props);
      assertCalledWith(sublayer1.setOpacity, 0.5);
      assertCalledWith(sublayer2.setOpacity, 0.5);
    });

    it('calls updateLayerVisibilities and returns early when findLayer returns null', () => {
      const findLayer = mock.fn(() => null);
      const props = buildProps({ findLayer });
      renderComponent(props);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
    });

    it('calls updateLayerVisibilities and returns early when layerGroup has no setOpacity', () => {
      const layerGroup = {};
      const findLayer = mock.fn(returns(layerGroup));
      const props = buildProps({ findLayer });
      renderComponent(props);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
    });
  });

  describe('updateOpacity — granule layer, non-compare mode', () => {
    it('calls setOpacity on a matching ol-layer when group and id match', () => {
      const granuleDef = { id: 'granule-1', type: 'granule' };
      const granuleLayer = {
        className_: 'ol-layer',
        wv: { id: 'granule-1', group: 'active' },
        setOpacity: mock.fn(),
      };
      const ui = buildUiSelected([granuleLayer]);
      const props = buildProps({
        action: { type: layerConstants.UPDATE_OPACITY, id: 'granule-1', opacity: 0.7 },
        activeLayers: [granuleDef],
        activeString: 'active',
        compare: {},
        isCompareActive: false,
        ui,
      });
      renderComponent(props);
      assertCalledWith(granuleLayer.setOpacity, 0.7);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
    });

    it('does not call setOpacity when the group does not match', () => {
      const granuleDef = { id: 'granule-1', type: 'granule' };
      const granuleLayer = {
        className_: 'ol-layer',
        wv: { id: 'granule-1', group: 'activeB' },
        setOpacity: mock.fn(),
      };
      const ui = buildUiSelected([granuleLayer]);
      const props = buildProps({
        action: { type: layerConstants.UPDATE_OPACITY, id: 'granule-1', opacity: 0.7 },
        activeLayers: [granuleDef],
        activeString: 'active',
        isCompareActive: false,
        ui,
      });
      renderComponent(props);
      assert.equal(granuleLayer.setOpacity.mock.callCount(), 0);
    });

    it('does not call setOpacity when the id does not match', () => {
      const granuleDef = { id: 'granule-1', type: 'granule' };
      const granuleLayer = {
        className_: 'ol-layer',
        wv: { id: 'different-id', group: 'active' },
        setOpacity: mock.fn(),
      };
      const ui = buildUiSelected([granuleLayer]);
      const props = buildProps({
        action: { type: layerConstants.UPDATE_OPACITY, id: 'granule-1', opacity: 0.7 },
        activeLayers: [granuleDef],
        activeString: 'active',
        isCompareActive: false,
        ui,
      });
      renderComponent(props);
      assert.equal(granuleLayer.setOpacity.mock.callCount(), 0);
    });

    it('skips layers that are not ol-layer class', () => {
      const granuleDef = { id: 'granule-1', type: 'granule' };
      const nonOlLayer = {
        className_: 'other-class',
        wv: { id: 'granule-1', group: 'active' },
        setOpacity: mock.fn(),
      };
      const ui = buildUiSelected([nonOlLayer]);
      const props = buildProps({
        action: { type: layerConstants.UPDATE_OPACITY, id: 'granule-1', opacity: 0.7 },
        activeLayers: [granuleDef],
        activeString: 'active',
        isCompareActive: false,
        ui,
      });
      renderComponent(props);
      assert.equal(nonOlLayer.setOpacity.mock.callCount(), 0);
    });
  });

  describe('updateOpacity — granule layer, compare mode', () => {
    const buildCompareGranuleLayer = ({
      compareLayerGroupId,
      tileLayerId,
      tileLayerGroup,
      compareSetOpacity = mock.fn(),
    }) => {
      const tileLayer = [{ wv: { id: tileLayerId, group: tileLayerGroup } }];
      const compareLayerGroup = {
        wv: { id: compareLayerGroupId },
        getLayers: () => ({ getArray: () => tileLayer }),
        setOpacity: compareSetOpacity,
      };
      const olLayer = {
        className_: 'ol-layer',
        getLayers: () => ({ getArray: () => [compareLayerGroup] }),
      };
      return { olLayer, compareLayerGroup, tileLayer };
    };

    it('calls setOpacity on compareLayerGroup when tileLayer id and group match', () => {
      const compareSetOpacity = mock.fn();
      const { olLayer } = buildCompareGranuleLayer({
        compareLayerGroupId: 'granule-1',
        tileLayerId: 'granule-1',
        tileLayerGroup: 'active',
        compareSetOpacity,
      });

      const ui = buildUiSelected([olLayer]);
      const props = buildProps({
        action: { type: layerConstants.UPDATE_OPACITY, id: 'granule-1', opacity: 0.4 },
        activeLayers: [{ id: 'granule-1', type: 'granule' }],
        activeString: 'active',
        compare: { active: true },
        isCompareActive: true,
        ui,
      });
      renderComponent(props);
      assertCalledWith(compareSetOpacity, 0.4);
      assert.equal(props.updateLayerVisibilities.mock.callCount(), 1);
    });

    it('does not call setOpacity when compareLayerGroup id does not match the target id', () => {
      const compareSetOpacity = mock.fn();
      const { olLayer } = buildCompareGranuleLayer({
        compareLayerGroupId: 'different-granule',
        tileLayerId: 'granule-1',
        tileLayerGroup: 'active',
        compareSetOpacity,
      });

      const ui = buildUiSelected([olLayer]);
      const props = buildProps({
        action: { type: layerConstants.UPDATE_OPACITY, id: 'granule-1', opacity: 0.4 },
        activeLayers: [{ id: 'granule-1', type: 'granule' }],
        activeString: 'active',
        compare: { active: true },
        isCompareActive: true,
        ui,
      });
      renderComponent(props);
      assert.equal(compareSetOpacity.mock.callCount(), 0);
    });

    it('does not call setOpacity when tileLayer group does not match activeString', () => {
      const compareSetOpacity = mock.fn();
      const { olLayer } = buildCompareGranuleLayer({
        compareLayerGroupId: 'granule-1',
        tileLayerId: 'granule-1',
        tileLayerGroup: 'activeB',
        compareSetOpacity,
      });

      const ui = buildUiSelected([olLayer]);
      const props = buildProps({
        action: { type: layerConstants.UPDATE_OPACITY, id: 'granule-1', opacity: 0.4 },
        activeLayers: [{ id: 'granule-1', type: 'granule' }],
        activeString: 'active',
        compare: { active: true },
        isCompareActive: true,
        ui,
      });
      renderComponent(props);
      assert.equal(compareSetOpacity.mock.callCount(), 0);
    });

    it('does not call setOpacity when tileLayer id does not match', () => {
      const compareSetOpacity = mock.fn();
      const { olLayer } = buildCompareGranuleLayer({
        compareLayerGroupId: 'granule-1',
        tileLayerId: 'different-tile-id',
        tileLayerGroup: 'active',
        compareSetOpacity,
      });

      const ui = buildUiSelected([olLayer]);
      const props = buildProps({
        action: { type: layerConstants.UPDATE_OPACITY, id: 'granule-1', opacity: 0.4 },
        activeLayers: [{ id: 'granule-1', type: 'granule' }],
        activeString: 'active',
        compare: { active: true },
        isCompareActive: true,
        ui,
      });
      renderComponent(props);
      assert.equal(compareSetOpacity.mock.callCount(), 0);
    });

    it('skips compare path when compareArg is falsy even if isCompareActive is true', () => {
      const compareSetOpacity = mock.fn();
      const granuleLayer = {
        className_: 'ol-layer',
        wv: { id: 'granule-1', group: 'active' },
        setOpacity: mock.fn(),
      };
      const ui = buildUiSelected([granuleLayer]);
      const props = buildProps({
        action: { type: layerConstants.UPDATE_OPACITY, id: 'granule-1', opacity: 0.3 },
        activeLayers: [{ id: 'granule-1', type: 'granule' }],
        activeString: 'active',
        compare: null,
        isCompareActive: true,
        ui,
      });
      renderComponent(props);
      assert.equal(compareSetOpacity.mock.callCount(), 0);
      assertCalledWith(granuleLayer.setOpacity, 0.3);
    });
  });
});
