/* eslint-disable react/prop-types */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual } from '#test/assert';
import { esModule, returns, useFakeTimers } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

const layer = {
  id: 'MODIS_Terra_CorrectedReflectance_TrueColor',
  title: 'MODIS Terra CorrectedReflectance',
};

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, id, className }) => (
      <span data-testid={`fa-${icon}`} id={id} className={className} />
    ),
  },
});
mock.module('../renderSplitTitle', {
  cache: true,
  exports: {
    default: ({ layer }) => (
      <span data-testid="layer-title">{layer.id}</span>
    ),
  },
});
mock.module('../../../../modules/layers/actions', {
  cache: true,
  exports: {
    addLayer: mock.fn(() => ({ type: 'ADD_LAYER' })),
    removeLayer: mock.fn(() => ({ type: 'REMOVE_LAYER' })),
  },
});
mock.module('../../../../modules/product-picker/actions', {
  cache: true,
  exports: {
    clearSingleRecentLayer: mock.fn(() => ({ type: 'CLEAR_RECENT' })),
  },
});
mock.module('../../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayersMap: mock.fn(() => ({})),
  },
});
mock.module('../../../../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => '2023-05-01'),
  },
});
mock.module('../../../../modules/notifications/util', {
  cache: true,
  exports: {
    getLayerNoticesForLayer: mock.fn(() => null),
  },
});
mock.module('../../../../util/util', {
  cache: true,
  exports: esModule({
    default: {
      encodeId: mock.fn((id) => id),
      events: { trigger: mock.fn() },
    },
  }),
});
mock.module('../../../../util/constants', {
  cache: true,
  exports: {
    JOYRIDE_INCREMENT: 'joyride:increment',
  },
});
// Mock reactstrap so that UncontrolledTooltip doesn't try to find DOM targets
mock.module('reactstrap', {
  cache: true,
  exports: {
    UncontrolledTooltip: ({ children }) => <div>{children}</div>,
    Button: ({ children, onClick, className, color, title }) => (
      <div
        role="button"
        className={className}
        data-color={color}
        title={title}
        onClick={onClick}
      >
        {children}
      </div>
    ),
  },
});

const { default: SearchLayerRow } = require('./search-layer-row');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const mockConfigureStore = configureStore([]);

const baseState = {
  productPicker: { selectedLayer: null, categoryType: 'search' },
  screenSize: { isMobileDevice: false, screenWidth: 1200 },
  notifications: {},
  date: { selected: '2023-05-01' },
  compare: { isCompareA: true },
};

function renderRow(ownProps = {}, stateOverrides = {}) {
  const state = {
    ...baseState,
    ...stateOverrides,
    productPicker: {
      ...baseState.productPicker,
      ...(stateOverrides.productPicker || {}),
    },
    screenSize: {
      ...baseState.screenSize,
      ...(stateOverrides.screenSize || {}),
    },
  };
  const store = mockConfigureStore(state);
  const showLayerMetadata = ownProps.showLayerMetadata || mock.fn();
  const rowLayer = ownProps.layer || layer;
  const result = render(
    <Provider store={store}>
      <SearchLayerRow
        layer={rowLayer}
        showLayerMetadata={showLayerMetadata}
      />
    </Provider>,
  );
  return { ...result, store, showLayerMetadata };
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

before(() => {
  Element.prototype.scrollIntoView = mock.fn();
});

beforeEach(() => {
  // Clear call history on all mocks without wiping implementations.
  // (jest.clearAllMocks() in Jest 30 can wipe implementations set in
  //  jest.mock() factories, so we clear selectively instead.)
  Element.prototype.scrollIntoView.mock.resetCalls();

  const util = require('../../../../util/util').default;
  util.encodeId.mock.resetCalls();
  util.events.trigger.mock.resetCalls();

  const { addLayer } = require('../../../../modules/layers/actions');
  addLayer.mock.resetCalls();

  const { removeLayer } = require('../../../../modules/layers/actions');
  removeLayer.mock.resetCalls();

  const { clearSingleRecentLayer } = require('../../../../modules/product-picker/actions');
  clearSingleRecentLayer.mock.resetCalls();

  // Reset selectors that individual tests may override.
  const { getActiveLayersMap } = require('../../../../modules/layers/selectors');
  getActiveLayersMap.mock.mockImplementation(returns({}));

  const { getLayerNoticesForLayer } = require('../../../../modules/notifications/util');
  getLayerNoticesForLayer.mock.mockImplementation(() => null);
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('SearchLayerRow', () => {
  // -------------------------------------------------------------------------
  // Row classes
  // -------------------------------------------------------------------------
  describe('row CSS classes', () => {
    it('renders base row class when layer is not selected', () => {
      const { container } = renderRow();
      const row = container.querySelector(`#${layer.id}-search-row`);
      assert.ok(row);
      assert.equal(row.className, 'search-row layers-all-layer');
    });

    it('adds "selected" class when selectedLayer matches layer', () => {
      const { container } = renderRow(
        {},
        { productPicker: { selectedLayer: layer, categoryType: 'search' } },
      );
      const row = container.querySelector(`#${layer.id}-search-row`);
      assert.ok(row.className.includes('selected'));
    });

    it('does not add "selected" class when a different layer is selected', () => {
      const { container } = renderRow(
        {},
        {
          productPicker: {
            selectedLayer: { id: 'OTHER_LAYER' },
            categoryType: 'search',
          },
        },
      );
      const row = container.querySelector(`#${layer.id}-search-row`);
      assert.ok(!row.className.includes('selected'));
    });
  });

  // -------------------------------------------------------------------------
  // Checkbox classes and SVG
  // -------------------------------------------------------------------------
  describe('checkbox state', () => {
    it('renders unchecked checkbox class without "checked" when layer is not active', () => {
      const { container } = renderRow();
      const checkboxDiv = container.querySelector('.wv-checkbox');
      assert.ok(checkboxDiv.className.includes('gray'));
      assert.ok(!checkboxDiv.className.includes('checked'));
    });

    it('renders "checked" class when layer is enabled', () => {
      const { getActiveLayersMap } = require('../../../../modules/layers/selectors');
      getActiveLayersMap.mock.mockImplementation(returns({ [layer.id]: true }));

      const { container } = renderRow();
      const checkboxDiv = container.querySelector('.wv-checkbox');
      assert.ok(checkboxDiv.className.includes('checked'));
    });

    it('does not render check SVG when layer is not enabled', () => {
      const { container } = renderRow();
      assert.equal(container.querySelector('svg.check'), null);
    });

    it('renders check SVG when layer is enabled', () => {
      const { getActiveLayersMap } = require('../../../../modules/layers/selectors');
      getActiveLayersMap.mock.mockImplementation(returns({ [layer.id]: true }));

      const { container } = renderRow();
      assert.ok(container.querySelector('svg.check'));
    });

    it('checkbox does not have "gray" when metadata is showing (layer selected)', () => {
      const { getActiveLayersMap } = require('../../../../modules/layers/selectors');
      getActiveLayersMap.mock.mockImplementation(returns({ [layer.id]: true }));

      const { container } = renderRow(
        {},
        { productPicker: { selectedLayer: layer, categoryType: 'search' } },
      );
      const checkboxDiv = container.querySelector('.wv-checkbox');
      assert.ok(!checkboxDiv.className.includes('gray'));
    });
  });

  // -------------------------------------------------------------------------
  // Chartable layer notice
  // -------------------------------------------------------------------------
  describe('chartable layer notice', () => {
    it('does not show layer-notices when no analysis and no layerNotices', () => {
      const { container } = renderRow();
      assert.equal(container.querySelector('.layer-notices'), null);
    });

    it('shows chartable notice when analysis includes Chartable (Raster-based)', () => {
      const chartableLayer = { ...layer, analysis: ['Chartable (Raster-based)'] };
      const { container } = renderRow({ layer: chartableLayer });
      assert.ok(container.querySelector('.chartable-icon'));
    });

    it('does not show chartable notice when analysis does not include Chartable', () => {
      const nonChartableLayer = { ...layer, analysis: ['Something else'] };
      const { container } = renderRow({ layer: nonChartableLayer });
      assert.equal(container.querySelector('.chartable-icon'), null);
    });

    it('sets header class to include "notice" when chartable', () => {
      const chartableLayer = { ...layer, analysis: ['Chartable (Raster-based)'] };
      const { container } = renderRow({ layer: chartableLayer });
      const header = container.querySelector('button.layers-all-header');
      assert.ok(header.className.includes('notice'));
    });
  });

  // -------------------------------------------------------------------------
  // layerNotices
  // -------------------------------------------------------------------------
  describe('layerNotices', () => {
    it('shows exclamation-triangle icon when layerNotices is set', () => {
      const { getLayerNoticesForLayer } = require('../../../../modules/notifications/util');
      getLayerNoticesForLayer.mock.mockImplementation(() => '<b>Notice!</b>');

      const { getByTestId } = renderRow();
      assert.ok(getByTestId('fa-exclamation-triangle'));
    });

    it('does not show exclamation-triangle when layerNotices is null', () => {
      const { queryByTestId } = renderRow();
      assert.equal(queryByTestId('fa-exclamation-triangle'), null);
    });

    it('sets header class to include "notice" when layerNotices present', () => {
      const { getLayerNoticesForLayer } = require('../../../../modules/notifications/util');
      getLayerNoticesForLayer.mock.mockImplementation(() => 'Some notice');

      const { container } = renderRow();
      const header = container.querySelector('button.layers-all-header');
      assert.ok(header.className.includes('notice'));
    });

    it('header class does not include "notice" when no notices and not chartable', () => {
      const { container } = renderRow();
      const header = container.querySelector('button.layers-all-header');
      assert.ok(!header.className.includes('notice'));
    });
  });

  // -------------------------------------------------------------------------
  // Delete button (recent layer mode)
  // -------------------------------------------------------------------------
  describe('delete button', () => {
    it('does not render delete button in search mode', () => {
      const { container } = renderRow();
      assert.equal(container.querySelector('.recent-layer-delete'), null);
    });

    it('does not render delete button in recent mode before hover', () => {
      const { container } = renderRow(
        {},
        { productPicker: { selectedLayer: null, categoryType: 'recent' } },
      );
      assert.equal(container.querySelector('.recent-layer-delete'), null);
    });

    it('shows delete button in recent mode after mouseEnter on non-mobile', () => {
      const { container } = renderRow(
        {},
        { productPicker: { selectedLayer: null, categoryType: 'recent' } },
      );
      const row = container.querySelector(`#${layer.id}-search-row`);
      fireEvent.mouseEnter(row);
      assert.ok(container.querySelector('.recent-layer-delete'));
    });

    it('hides delete button after mouseLeave', () => {
      const { container } = renderRow(
        {},
        { productPicker: { selectedLayer: null, categoryType: 'recent' } },
      );
      const row = container.querySelector(`#${layer.id}-search-row`);
      fireEvent.mouseEnter(row);
      fireEvent.mouseLeave(row);
      assert.equal(container.querySelector('.recent-layer-delete'), null);
    });

    it('does not show delete button on mobile even after hover', () => {
      const { container } = renderRow(
        {},
        {
          productPicker: { selectedLayer: null, categoryType: 'recent' },
          screenSize: { isMobileDevice: true, screenWidth: 375 },
        },
      );
      const row = container.querySelector(`#${layer.id}-search-row`);
      fireEvent.mouseEnter(row);
      assert.equal(container.querySelector('.recent-layer-delete'), null);
    });

    it('calls clearSingleRecentLayer with event and layer when delete button clicked', () => {
      const { clearSingleRecentLayer } = require('../../../../modules/product-picker/actions');
      const { container, store } = renderRow(
        {},
        { productPicker: { selectedLayer: null, categoryType: 'recent' } },
      );
      const row = container.querySelector(`#${layer.id}-search-row`);
      fireEvent.mouseEnter(row);
      const deleteBtn = container.querySelector('.recent-layer-delete');
      fireEvent.click(deleteBtn);
      assert.ok(clearSingleRecentLayer.mock.callCount() > 0);
      assertContainsEqual(store.getActions(), { type: 'CLEAR_RECENT' });
    });
  });

  // -------------------------------------------------------------------------
  // toggleEnabled (checkbox onChange)
  // -------------------------------------------------------------------------
  describe('toggleEnabled', () => {
    it('dispatches addLayer when layer is not enabled and checkbox is changed', () => {
      const { addLayer } = require('../../../../modules/layers/actions');
      const { container, store } = renderRow();
      const checkbox = container.querySelector(`#${layer.id}-checkbox`);
      fireEvent.click(checkbox);
      assertCalledWith(addLayer, layer.id);
      assertContainsEqual(store.getActions(), { type: 'ADD_LAYER' });
    });

    it('dispatches removeLayer when layer is enabled and checkbox is changed', () => {
      const { getActiveLayersMap } = require('../../../../modules/layers/selectors');
      getActiveLayersMap.mock.mockImplementation(returns({ [layer.id]: true }));
      const { removeLayer } = require('../../../../modules/layers/actions');

      const { container, store } = renderRow();
      const checkbox = container.querySelector(`#${layer.id}-checkbox`);
      fireEvent.click(checkbox);
      assertCalledWith(removeLayer, layer.id);
      assertContainsEqual(store.getActions(), { type: 'REMOVE_LAYER' });
    });
  });

  // -------------------------------------------------------------------------
  // onRowClick / toggleShowMetadata
  // -------------------------------------------------------------------------
  describe('onRowClick and toggleShowMetadata', () => {
    it('calls showLayerMetadata with layer.id when no layer is selected', () => {
      const showLayerMetadata = mock.fn();
      const { container } = renderRow({ showLayerMetadata });
      const header = container.querySelector('button.layers-all-header');
      fireEvent.click(header);
      assertCalledWith(showLayerMetadata, layer.id);
    });

    it('calls showLayerMetadata(null) when the same layer is already selected', () => {
      const showLayerMetadata = mock.fn();
      const { container } = renderRow(
        { showLayerMetadata },
        { productPicker: { selectedLayer: layer, categoryType: 'search' } },
      );
      const header = container.querySelector('button.layers-all-header');
      fireEvent.click(header);
      assertCalledWith(showLayerMetadata, null);
    });

    it('calls showLayerMetadata with layer.id when a different layer is selected', () => {
      const showLayerMetadata = mock.fn();
      const { container } = renderRow(
        { showLayerMetadata },
        {
          productPicker: {
            selectedLayer: { id: 'OTHER_LAYER' },
            categoryType: 'search',
          },
        },
      );
      const header = container.querySelector('button.layers-all-header');
      fireEvent.click(header);
      assertCalledWith(showLayerMetadata, layer.id);
    });

    it('triggers JOYRIDE_INCREMENT event via util.events.trigger after click', async () => {
      useFakeTimers();
      const util = require('../../../../util/util').default;
      const showLayerMetadata = mock.fn();
      const { container } = renderRow({ showLayerMetadata });
      const header = container.querySelector('button.layers-all-header');
      fireEvent.click(header);
      mock.timers.runAll();
      assertCalledWith(util.events.trigger, 'joyride:increment');
      mock.timers.reset();
    });

    it('calls scrollIntoView via setTimeout when no selectedLayer and scrollIntoView is true', async () => {
      useFakeTimers();
      const showLayerMetadata = mock.fn();
      // screenWidth < 1024 → scrollIntoView prop = true
      const { container } = renderRow(
        { showLayerMetadata },
        { screenSize: { isMobileDevice: false, screenWidth: 800 } },
      );
      const header = container.querySelector('button.layers-all-header');
      fireEvent.click(header);
      mock.timers.runAll();
      assert.ok(Element.prototype.scrollIntoView.mock.callCount() > 0);
      mock.timers.reset();
    });
  });

  // -------------------------------------------------------------------------
  // componentDidMount: scrollIntoView
  // -------------------------------------------------------------------------
  describe('componentDidMount', () => {
    it('calls scrollIntoView on mount when selectedLayer matches layer', () => {
      renderRow(
        {},
        { productPicker: { selectedLayer: layer, categoryType: 'search' } },
      );
      assertCalledWith(Element.prototype.scrollIntoView, true);
    });

    it('does not call scrollIntoView on mount when no selectedLayer', () => {
      renderRow();
      assert.equal(Element.prototype.scrollIntoView.mock.callCount(), 0);
    });

    it('does not call scrollIntoView on mount when a different layer is selected', () => {
      renderRow(
        {},
        {
          productPicker: {
            selectedLayer: { id: 'OTHER_LAYER' },
            categoryType: 'search',
          },
        },
      );
      assert.equal(Element.prototype.scrollIntoView.mock.callCount(), 0);
    });
  });

  // -------------------------------------------------------------------------
  // Layer title rendered
  // -------------------------------------------------------------------------
  describe('layer title rendering', () => {
    it('renders RenderSplitLayerTitle with the layer', () => {
      const { getByTestId } = renderRow();
      assert.equal(getByTestId('layer-title').textContent, layer.id);
    });
  });

  // -------------------------------------------------------------------------
  // Encoded ID usage
  // -------------------------------------------------------------------------
  describe('encodedId usage', () => {
    it('uses encodedId for the row id attribute', () => {
      const util = require('../../../../util/util').default;
      util.encodeId.mock.mockImplementation(() => 'encoded-layer-id');

      const { container } = renderRow();
      assert.ok(container.querySelector('#encoded-layer-id-search-row'));
    });
  });

  // -------------------------------------------------------------------------
  // Both chartable + layerNotices simultaneously
  // -------------------------------------------------------------------------
  describe('chartable + layerNotices together', () => {
    it('shows both chartable icon and exclamation-triangle when both present', () => {
      const { getLayerNoticesForLayer } = require('../../../../modules/notifications/util');
      getLayerNoticesForLayer.mock.mockImplementation(() => 'Important notice');

      const chartableLayer = { ...layer, analysis: ['Chartable (Raster-based)'] };
      const { container, getByTestId } = renderRow({ layer: chartableLayer });
      assert.ok(container.querySelector('.chartable-icon'));
      assert.ok(getByTestId('fa-exclamation-triangle'));
    });
  });
});
