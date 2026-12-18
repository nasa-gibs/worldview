/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import { assertCalledWith } from '#test/assert';
import { assertChecked, assertInDocument, assertNotChecked, assertNotInDocument } from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../../../modules/layers/actions', {
  cache: true,
  exports: {
    addLayer: mock.fn((id) => ({ type: 'ADD_LAYER', id })),
    removeLayer: mock.fn((id) => ({ type: 'REMOVE_LAYER', id })),
  },
});
mock.module('../../../modules/layers/util', {
  cache: true,
  exports: {
    getOrbitTrackTitle: mock.fn((layer) => `${layer.title} Track`),
  },
});
mock.module('../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayersMap: mock.fn(),
  },
});
mock.module('../../util/checkbox', {
  cache: true,
  exports: {
    default: (() => {
      function MockCheckbox({
        id, checked, onCheck, label,
      }) {
        return (
          <label htmlFor={id}>
            <input
              id={id}
              type="checkbox"
              checked={checked}
              onChange={onCheck}
              data-testid={`checkbox-${id}`}
            />
            {label}
          </label>
        );
      }
      return MockCheckbox;
    })(),
  },
});

const { default: AssociatedLayersToggle } = require('./associated-layers-toggle');
const { addLayer, removeLayer } = require('../../../modules/layers/actions');
const { getActiveLayersMap } = require('../../../modules/layers/selectors');

const mockStore = configureStore([]);

const granuleLayer = { id: 'granule-1', title: 'Granule Layer (A)', type: 'granule' };

const orbitLayer = { id: 'orbit-1', title: 'Orbit Layer', track: 'ascending' };

const compositeLayer = { id: 'composite-1', title: 'Composite Layer (B)' };

const buildStore = (configLayers = {}, activeLayersMap = {}) => {
  getActiveLayersMap.mock.mockImplementation(returns(activeLayersMap));
  return mockStore({ config: { layers: configLayers } });
};

const renderToggle = (layer, configLayers = {}, activeLayersMap = {}) => render(
  <Provider store={buildStore(configLayers, activeLayersMap)}>
    <AssociatedLayersToggle layer={layer} />
  </Provider>,
);

beforeEach(() => {
  clearAllMocks();
});

describe('AssociatedLayersToggle', () => {
  describe('layout', () => {
    it('renders the Associated Layers heading', () => {
      renderToggle({ associatedLayers: [], orbitTracks: [] }, {});
      assertInDocument(screen.getByText('Associated Layers'));
    });

    it('renders the outer container', () => {
      const { container } = renderToggle({ associatedLayers: [], orbitTracks: [] }, {});
      assertInDocument(container.querySelector('.layer-orbit-tracks'));
    });
  });

  describe('layer title logic', () => {
    it('renders "Granule - " prefix for granule type layers', () => {
      renderToggle(
        { associatedLayers: ['granule-1'] },
        { 'granule-1': granuleLayer },
      );
      assertInDocument(screen.getByText(/Granule - Granule Layer/));
    });

    it('renders "Orbit Track - " prefix for layers with a track', () => {
      renderToggle(
        { associatedLayers: ['orbit-1'] },
        { 'orbit-1': orbitLayer },
      );
      assertInDocument(screen.getByText('Orbit Track - Orbit Layer Track'));
    });

    it('renders "Daily Composite - " prefix for plain layers', () => {
      renderToggle(
        { associatedLayers: ['composite-1'] },
        { 'composite-1': compositeLayer },
      );
      assertInDocument(screen.getByText(/Daily Composite - Composite Layer/));
    });

    it('splits title on "(" to remove parenthetical suffix', () => {
      renderToggle(
        { associatedLayers: ['granule-1'] },
        { 'granule-1': granuleLayer },
      );
      assertNotInDocument(screen.queryByText(/\(A\)/));
    });
  });

  describe('checkbox state', () => {
    it('renders a checked checkbox when the layer is active', () => {
      renderToggle(
        { associatedLayers: ['granule-1'] },
        { 'granule-1': granuleLayer },
        { 'granule-1': granuleLayer },
      );
      assertChecked(screen.getByTestId('checkbox-granule-1'));
    });

    it('renders an unchecked checkbox when the layer is not active', () => {
      renderToggle(
        { associatedLayers: ['granule-1'] },
        { 'granule-1': granuleLayer },
        {},
      );
      assertNotChecked(screen.getByTestId('checkbox-granule-1'));
    });
  });

  describe('checkbox interactions', () => {
    it('dispatches addLayer when an inactive layer checkbox is toggled', () => {
      renderToggle(
        { associatedLayers: ['granule-1'] },
        { 'granule-1': granuleLayer },
        {},
      );
      fireEvent.click(screen.getByTestId('checkbox-granule-1'));
      assertCalledWith(addLayer, 'granule-1');
    });

    it('dispatches removeLayer when an active layer checkbox is toggled', () => {
      renderToggle(
        { associatedLayers: ['granule-1'] },
        { 'granule-1': granuleLayer },
        { 'granule-1': granuleLayer },
      );
      fireEvent.click(screen.getByTestId('checkbox-granule-1'));
      assertCalledWith(removeLayer, 'granule-1');
    });
  });

  describe('orbit tracks', () => {
    it('renders orbit track layers from orbitTracks', () => {
      renderToggle(
        { associatedLayers: [], orbitTracks: ['orbit-1'] },
        { 'orbit-1': orbitLayer },
      );
      assertInDocument(screen.getByText('Orbit Track - Orbit Layer Track'));
    });

    it('renders both associatedLayers and orbitTracks together', () => {
      renderToggle(
        { associatedLayers: ['composite-1'], orbitTracks: ['orbit-1'] },
        { 'composite-1': compositeLayer, 'orbit-1': orbitLayer },
      );
      assertInDocument(screen.getByText(/Daily Composite - Composite Layer/));
      assertInDocument(screen.getByText('Orbit Track - Orbit Layer Track'));
    });
  });
});
