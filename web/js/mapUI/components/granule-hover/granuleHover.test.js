/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, esModule, returns } from '#test/mock';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

mock.module('../../../util/util', {
  cache: true,
  exports: esModule({
    default: {
      events: {
        on: mock.fn(),
        off: mock.fn(),
      },
    },
  }),
});
mock.module('../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveGranuleFootPrints: mock.fn(),
  },
});

const { default: ConnectedGranuleHover } = require('./granuleHover');
const { GRANULE_HOVERED, GRANULE_HOVER_UPDATE } = require('../../../util/constants');
const { default: util } = require('../../../util/util');
const { getActiveGranuleFootPrints } = require('../../../modules/layers/selectors');

const mockStore = configureMockStore();

const mockProjectionCode = 'EPSG:4326';

const mockProjection = {
  getCode: mock.fn(() => mockProjectionCode),
};

const mockView = {
  getProjection: mock.fn(() => mockProjection),
};

const mockSelectedMap = {
  getView: mock.fn(() => mockView),
};

const mockAddFootprint = mock.fn();

const mockUpdateFootprint = mock.fn();

const mockGranuleFootprintLayer = {
  addFootprint: mockAddFootprint,
  updateFootprint: mockUpdateFootprint,
};

function buildGranuleFootprints(proj = mockProjectionCode, layer = mockGranuleFootprintLayer) {
  return { [proj]: layer };
}

function buildStore(stateOverrides = {}) {
  return mockStore({
    layers: {},
    ...stateOverrides,
  });
}

function buildProps(overrides = {}) {
  return {
    granuleFootprints: buildGranuleFootprints(),
    ui: { selected: mockSelectedMap },
    ...overrides,
  };
}

function renderComponent(props, store) {
  const s = store ?? buildStore();
  const utils = render(
    <Provider store={s}>
      <ConnectedGranuleHover {...props} />
    </Provider>,
  );
  return { ...utils, store: s };
}

function getHandler(eventName) {
  const call = util.events.on.mock.calls.map((call) => call.arguments).find(
    ([event]) => event === eventName,
  );
  return call ? call[1] : null;
}

describe('GranuleHover', () => {
  beforeEach(() => {
    clearAllMocks();
    util.events.on = mock.fn();
    mockProjection.getCode.mock.mockImplementation(returns(mockProjectionCode));
    getActiveGranuleFootPrints.mock.mockImplementation(returns({}));
  });

  // ── Rendering ──────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders null (no DOM output)', () => {
      const { container } = renderComponent(buildProps());
      assert.equal(container.firstChild, null);
    });
  });

  // ── events.on registration ─────────────────────────────────────────────────

  describe('events.on registration', () => {
    it('registers a GRANULE_HOVERED handler', () => {
      renderComponent(buildProps());
      assertCalledWith(util.events.on, GRANULE_HOVERED, match.any(Function));
    });

    it('registers a GRANULE_HOVER_UPDATE handler', () => {
      renderComponent(buildProps());
      assertCalledWith(util.events.on, GRANULE_HOVER_UPDATE, match.any(Function));
    });

    it('registers exactly two event handlers', () => {
      renderComponent(buildProps());
      assert.equal(util.events.on.mock.callCount(), 2);
    });
  });

  // ── onGranuleHover ─────────────────────────────────────────────────────────

  describe('onGranuleHover', () => {
    it('calls addFootprint when proj exists in granuleFootprints', () => {
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVERED);
      handler('TERRA', '2024-01-15');
      assert.equal(mockAddFootprint.mock.callCount(), 1);
    });

    it('calls addFootprint with geometry and date when platform and date are provided', () => {
      const mockGeometry = { type: 'Polygon', coordinates: [] };
      getActiveGranuleFootPrints.mock.mockImplementation(returns({ '2024-01-15': mockGeometry }));
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVERED);
      handler('TERRA', '2024-01-15');
      assertCalledWith(mockAddFootprint, mockGeometry, '2024-01-15');
    });

    it('calls addFootprint with undefined geometry when platform is falsy', () => {
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVERED);
      handler(null, '2024-01-15');
      assertCalledWith(mockAddFootprint, undefined, '2024-01-15');
    });

    it('calls addFootprint with undefined geometry when date is falsy', () => {
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVERED);
      handler('TERRA', null);
      assertCalledWith(mockAddFootprint, undefined, null);
    });

    it('calls addFootprint with undefined geometry when both platform and date are falsy', () => {
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVERED);
      handler(null, null);
      assertCalledWith(mockAddFootprint, undefined, null);
    });

    it('does NOT call addFootprint when proj is not in granuleFootprints', () => {
      const props = buildProps({ granuleFootprints: {} });
      renderComponent(props);
      const handler = getHandler(GRANULE_HOVERED);
      handler('TERRA', '2024-01-15');
      assert.equal(mockAddFootprint.mock.callCount(), 0);
    });

    it('calls getActiveGranuleFootPrints with state when platform and date are provided', () => {
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVERED);
      handler('TERRA', '2024-01-15');
      assert.equal(getActiveGranuleFootPrints.mock.callCount(), 1);
    });

    it('does NOT call getActiveGranuleFootPrints when platform is falsy', () => {
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVERED);
      handler(null, '2024-01-15');
      assert.equal(getActiveGranuleFootPrints.mock.callCount(), 0);
    });

    it('does NOT call getActiveGranuleFootPrints when date is falsy', () => {
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVERED);
      handler('TERRA', null);
      assert.equal(getActiveGranuleFootPrints.mock.callCount(), 0);
    });

    it('uses the correct projection code from ui.selected', () => {
      mockProjection.getCode.mock.mockImplementation(() => 'EPSG:3413');
      const props = buildProps({
        granuleFootprints: { 'EPSG:3413': mockGranuleFootprintLayer },
      });
      renderComponent(props);
      const handler = getHandler(GRANULE_HOVERED);
      handler('TERRA', '2024-01-15');
      assert.equal(mockAddFootprint.mock.callCount(), 1);
    });
  });

  // ── onGranuleHoverUpdate ───────────────────────────────────────────────────

  describe('onGranuleHoverUpdate', () => {
    it('calls updateFootprint when proj exists, platform and date provided, and geometry exists', () => {
      const mockGeometry = { type: 'Polygon', coordinates: [] };
      getActiveGranuleFootPrints.mock.mockImplementation(returns({ '2024-01-15': mockGeometry }));
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVER_UPDATE);
      handler('TERRA', '2024-01-15');
      assertCalledWith(mockUpdateFootprint, mockGeometry, '2024-01-15');
    });

    it('does NOT call updateFootprint when proj is not in granuleFootprints', () => {
      renderComponent(buildProps({ granuleFootprints: {} }));
      const handler = getHandler(GRANULE_HOVER_UPDATE);
      handler('TERRA', '2024-01-15');
      assert.equal(mockUpdateFootprint.mock.callCount(), 0);
    });

    it('does NOT call updateFootprint when geometry is undefined (platform falsy)', () => {
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVER_UPDATE);
      handler(null, '2024-01-15');
      assert.equal(mockUpdateFootprint.mock.callCount(), 0);
    });

    it('does NOT call updateFootprint when geometry is undefined (date falsy)', () => {
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVER_UPDATE);
      handler('TERRA', null);
      assert.equal(mockUpdateFootprint.mock.callCount(), 0);
    });

    it('does NOT call updateFootprint when geometry is not found in active footprints', () => {
      getActiveGranuleFootPrints.mock.mockImplementation(returns({}));
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVER_UPDATE);
      handler('TERRA', '2024-01-15');
      assert.equal(mockUpdateFootprint.mock.callCount(), 0);
    });

    it('calls getActiveGranuleFootPrints with state when platform and date are provided', () => {
      const mockGeometry = { type: 'Polygon', coordinates: [] };
      getActiveGranuleFootPrints.mock.mockImplementation(returns({ '2024-01-15': mockGeometry }));
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVER_UPDATE);
      handler('TERRA', '2024-01-15');
      assert.equal(getActiveGranuleFootPrints.mock.callCount(), 1);
    });

    it('does NOT call getActiveGranuleFootPrints when platform is falsy', () => {
      renderComponent(buildProps());
      const handler = getHandler(GRANULE_HOVER_UPDATE);
      handler(null, '2024-01-15');
      assert.equal(getActiveGranuleFootPrints.mock.callCount(), 0);
    });

    it('uses the correct projection code from ui.selected', () => {
      mockProjection.getCode.mock.mockImplementation(() => 'EPSG:3413');
      const mockGeometry = { type: 'Polygon', coordinates: [] };
      getActiveGranuleFootPrints.mock.mockImplementation(returns({ '2024-01-15': mockGeometry }));
      const props = buildProps({
        granuleFootprints: { 'EPSG:3413': mockGranuleFootprintLayer },
      });
      renderComponent(props);
      const handler = getHandler(GRANULE_HOVER_UPDATE);
      handler('TERRA', '2024-01-15');
      assert.equal(mockUpdateFootprint.mock.callCount(), 1);
    });
  });

  // ── mapStateToProps ────────────────────────────────────────────────────────

  describe('mapStateToProps', () => {
    it('passes the full Redux state as the "state" prop', () => {
      const customState = { layers: { active: [] }, date: { selected: new Date() } };
      const store = buildStore(customState);
      const props = buildProps();
      renderComponent(props, store);
      const handler = getHandler(GRANULE_HOVERED);
      const mockGeometry = { type: 'Polygon' };
      getActiveGranuleFootPrints.mock.mockImplementation(returns({ '2024-01-15': mockGeometry }));
      handler('TERRA', '2024-01-15');
      assertCalledWith(getActiveGranuleFootPrints, match.objectContaining(customState));
    });
  });
});
