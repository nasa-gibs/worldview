/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../../../../modules/layers/actions', {
  cache: true,
  exports: {
    updateBandCombination: mock.fn((id, bandCombo, layerIndex, selectedPreset) => ({
      type: 'UPDATE_BAND_COMBINATION', id, bandCombo, layerIndex, selectedPreset,
    })),
    removeLayer: mock.fn((id) => ({ type: 'REMOVE_LAYER', id })),
  },
});
mock.module('../../../../modules/modal/actions', {
  cache: true,
  exports: {
    onClose: mock.fn(() => ({ type: 'MODAL_CLOSE' })),
  },
});
mock.module('../../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayers: mock.fn(),
  },
});
mock.module('./menu-components/band-dropdown', {
  cache: true,
  exports: {
    default: (() => {
      function MockBandsDropdown({ channel }) {
        return <div data-testid={`band-dropdown-${channel}`} />;
      }
      return MockBandsDropdown;
    })(),
  },
});
mock.module('./menu-components/preset-options', {
  cache: true,
  exports: {
    default: function MockPresetOptions() {
      return <div data-testid="preset-options" />;
    },
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => <span data-testid="fa-icon" />,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    default: (() => {
      const actual = require('reactstrap');
      return {
        ...actual,
        UncontrolledTooltip: () => null,
      };
    })(),
  },
});

const { default: BandSelection } = require('./band-selection-menu');
const { updateBandCombination, removeLayer } = require('../../../../modules/layers/actions');
const { onClose } = require('../../../../modules/modal/actions');
const { getActiveLayers } = require('../../../../modules/layers/selectors');

const mockStore = configureStore([]);

const sentinelLayer = {
  id: 'HLS_Customizable_Sentinel',
  title: 'HLS Sentinel',
  bandCombo: {
    r: 'B04',
    g: 'B03',
    b: 'B02',
    color_formula: 'Gamma RGB 2.5',
    bands_regex: 'B[0-9][0-9A-Za-z]',
  },
};

const landsatLayer = {
  id: 'HLS_Customizable_Landsat',
  title: 'HLS Landsat',
  bandCombo: {
    r: 'B05',
    g: 'B04',
    b: 'B03',
    color_formula: 'Gamma RGB 2.5',
    bands_regex: 'B[0-9][0-9]',
  },
};

const buildStore = (layer, selectedPreset = null) => mockStore({
  compare: { activeString: 'active' },
  layers: {
    active: {
      layers: [{ id: layer.id, selectedPreset }],
    },
  },
});

const renderMenu = (layer = sentinelLayer, selectedPreset = null) => {
  getActiveLayers.mock.mockImplementation(returns([layer]));
  return render(
    <Provider store={buildStore(layer, selectedPreset)}>
      <BandSelection layerObj={layer} />
    </Provider>,
  );
};

beforeEach(() => {
  clearAllMocks();
});

describe('BandSelection', () => {
  describe('layout', () => {
    it('renders the outer container', () => {
      const { container } = renderMenu();
      assertInDocument(container.querySelector('.customize-bands-container'));
    });

    it('renders PresetOptions', () => {
      renderMenu();
      assertInDocument(screen.getByTestId('preset-options'));
    });

    it('renders the Confirm Band Selection button', () => {
      renderMenu();
      assertInDocument(screen.getByRole('button', { name: /confirm band selection/i }));
    });
  });

  describe('band channel rows', () => {
    it('shows R, G, B channel rows and dropdowns when bandSelection is valid', () => {
      renderMenu();
      assertInDocument(screen.getByText('R:'));
      assertInDocument(screen.getByText('G:'));
      assertInDocument(screen.getByText('B:'));
      assertInDocument(screen.getByTestId('band-dropdown-r'));
      assertInDocument(screen.getByTestId('band-dropdown-g'));
      assertInDocument(screen.getByTestId('band-dropdown-b'));
    });

    it('hides channel rows when r band is undefined', () => {
      const layer = { ...sentinelLayer, bandCombo: { ...sentinelLayer.bandCombo, r: undefined } };
      renderMenu(layer);
      assertNotInDocument(screen.queryByText('R:'));
      assertNotInDocument(screen.queryByTestId('band-dropdown-r'));
    });

    it('hides channel rows when g band is undefined', () => {
      const layer = { ...sentinelLayer, bandCombo: { ...sentinelLayer.bandCombo, g: undefined } };
      renderMenu(layer);
      assertNotInDocument(screen.queryByText('G:'));
    });

    it('hides channel rows when b band is undefined', () => {
      const layer = { ...sentinelLayer, bandCombo: { ...sentinelLayer.bandCombo, b: undefined } };
      renderMenu(layer);
      assertNotInDocument(screen.queryByText('B:'));
    });

    it('hides channel rows when r band is the string "undefined"', () => {
      const layer = { ...sentinelLayer, bandCombo: { ...sentinelLayer.bandCombo, r: 'undefined' } };
      renderMenu(layer);
      assertNotInDocument(screen.queryByText('R:'));
    });

    it('renders the info tooltip icon when band selection is valid', () => {
      renderMenu();
      assertInDocument(screen.getByTestId('fa-icon'));
    });

    it('renders the "Select a band for each channel" heading when valid', () => {
      renderMenu();
      assertInDocument(screen.getByText('Select a band for each channel:'));
    });
  });

  describe('presetOptions', () => {
    it('renders PresetOptions for a Landsat layer', () => {
      renderMenu(landsatLayer);
      assertInDocument(screen.getByTestId('preset-options'));
    });

    it('renders PresetOptions for a Sentinel layer', () => {
      renderMenu(sentinelLayer);
      assertInDocument(screen.getByTestId('preset-options'));
    });
  });

  describe('confirmSelection', () => {
    it('dispatches removeLayer when Confirm is clicked', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /confirm band selection/i }));
      assertCalledWith(removeLayer, sentinelLayer.id);
    });

    it('dispatches updateBandCombination with the initial band selection', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /confirm band selection/i }));
      assertCalledWith(updateBandCombination, sentinelLayer.id, match.objectContaining({ r: 'B04', g: 'B03', b: 'B02' }), 0, null);
    });

    it('dispatches onClose when Confirm is clicked', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /confirm band selection/i }));
      assert.ok(onClose.mock.callCount() > 0);
    });

    it('dispatches all three actions on a single confirm click', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /confirm band selection/i }));
      assert.equal(removeLayer.mock.callCount(), 1);
      assert.equal(updateBandCombination.mock.callCount(), 1);
      assert.equal(onClose.mock.callCount(), 1);
    });

    it('passes the current selectedPreset to updateBandCombination', () => {
      const preset = { id: 'HLS_False_Color_Sentinel', title: 'Color Infrared' };
      renderMenu(sentinelLayer, preset);
      fireEvent.click(screen.getByRole('button', { name: /confirm band selection/i }));
      assertCalledWith(updateBandCombination, sentinelLayer.id, match.any(Object), 0, preset);
    });

    it('passes layerIndex 0 when the layer is first in activeLayers', () => {
      renderMenu();
      fireEvent.click(screen.getByRole('button', { name: /confirm band selection/i }));
      assertCalledWith(updateBandCombination, sentinelLayer.id, match.any(Object), 0, null);
    });
  });
});
