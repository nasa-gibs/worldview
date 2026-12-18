/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import {
  assertHasAttribute,
  assertHasClass,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks, mockImplementationOnce, resolves, returns } from '#test/mock';
import { render, fireEvent, waitFor } from '@testing-library/react';

mock.module('@dnd-kit/sortable', {
  cache: true,
  exports: {
    useSortable: mock.fn(() => ({
      attributes: {},
      listeners: {},
      setNodeRef: mock.fn(),
      setActivatorNodeRef: mock.fn(),
      transform: null,
      transition: null,
      isDragging: false,
    })),
  },
});
mock.module('@fortawesome/free-solid-svg-icons', {
  cache: true,
  exports: {
    faCircleDot: 'faCircleDot',
    faCircle: 'faCircle',
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, className }) => {
      const React = require('react');
      const iconStr = Array.isArray(icon) ? icon.join('-') : String(icon);
      return React.createElement('span', { 'data-testid': `fa-${iconStr}`, className });
    },
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    default: (() => {
      const React = require('react');
      return {
        UncontrolledTooltip: ({ children }) => React.createElement('div', { 'data-testid': 'tooltip' }, children),
        Dropdown: ({
          children, isOpen, toggle, className,
        }) => React.createElement(
          'div',
          { 'data-testid': 'dropdown', 'data-is-open': String(isOpen), className },
          React.createElement('button', { 'data-testid': 'dropdown-outer-toggle', onClick: toggle }),
          children,
        ),
        DropdownToggle: ({ children, onPointerDown, onMouseDown }) => React.createElement(
          'button',
          { 'data-testid': 'dropdown-toggle', onPointerDown, onMouseDown },
          children,
        ),
        DropdownMenu: ({ children }) => React.createElement('div', { 'data-testid': 'dropdown-menu' }, children),
        DropdownItem: ({
          children, id, onClick, onPointerDown, onMouseDown,
        }) => React.createElement(
          'button',
          {
            'data-testid': `dropdown-item-${id}`,
            id,
            onClick,
            onPointerDown,
            onMouseDown,
          },
          children,
        ),
      };
    })(),
  },
});
mock.module('googleTagManager', { cache: true, exports: { pushEvent: mock.fn() } });
mock.module('../../components/sidebar/paletteLegend', {
  cache: true,
  exports: {
    default: function MockPaletteLegend({ layer }) {
      const React = require('react');
      return React.createElement('div', { 'data-testid': `palette-legend-${layer.id}` });
    },
  },
});
mock.module('../../components/sidebar/layer-row-slider', {
  cache: true,
  exports: {
    default: function MockLayerRowSlider({ sliderId }) {
      const React = require('react');
      return React.createElement('div', { 'data-testid': 'layer-row-slider', id: sliderId });
    },
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    encodeId: mock.fn((id) => id),
    events: {
      on: mock.fn(),
      off: mock.fn(),
      trigger: mock.fn(),
    },
  },
});
mock.module('../../util/cmr', {
  cache: true,
  exports: {
    getConceptIds: mock.fn((layer) => {
      if (layer?.conceptIds?.length) return layer.conceptIds.map((c) => c.value);
      return layer?.collectionConceptID ? [layer.collectionConceptID] : [];
    }),
    fetchGranulesAcrossConcepts: mock.fn(() => Promise.resolve({ ok: false, entries: [] })),
  },
});
mock.module('lodash', {
  cache: true,
  exports: {
    isEmpty: mock.fn((val) => !val || (typeof val === 'object' && Object.keys(val).length === 0)),
    get: mock.fn((obj, path) => {
      if (!obj || !path) return undefined;
      try {
        return path.split('.').reduce(
          (acc, key) => (acc !== null && acc !== undefined ? acc[key] : undefined),
          obj,
        );
      } catch {
        return undefined;
      }
    }),
  },
});
mock.module('../../modules/palettes/selectors', {
  cache: true,
  exports: {
    getPalette: mock.fn(() => ({})),
    getPaletteLegends: mock.fn(() => []),
  },
});
mock.module('../../modules/modal/actions', {
  cache: true,
  exports: {
    toggleCustomContent: mock.fn(() => ({ type: 'TOGGLE_CUSTOM_CONTENT' })),
    openCustomContent: mock.fn(() => ({ type: 'OPEN_CUSTOM_CONTENT' })),
  },
});
mock.module('../../components/layer/info/info', {
  cache: true,
  exports: { default: function MockLayerInfo() { return null; } },
});
mock.module('../../components/layer/settings/layer-settings', {
  cache: true,
  exports: { default: function MockLayerSettings() { return null; } },
});
mock.module('../../modules/palettes/actions', {
  cache: true,
  exports: {
    requestPalette: mock.fn(() => ({ type: 'REQUEST_PALETTE' })),
  },
});
mock.module('../../modules/layers/actions', {
  cache: true,
  exports: {
    toggleVisibility: mock.fn(() => ({ type: 'TOGGLE_VISIBILITY' })),
    removeLayer: mock.fn(() => ({ type: 'REMOVE_LAYER' })),
    updateDayCount: mock.fn(() => ({ type: 'UPDATE_DAY_COUNT' })),
    updateGranuleLayerOptions: mock.fn(() => ({ type: 'UPDATE_GRANULE_LAYER_OPTIONS' })),
  },
});
mock.module('./orbit-track', {
  cache: true,
  exports: {
    default: function MockOrbitTrack({ trackLayer }) {
      const React = require('react');
      return React.createElement('div', { 'data-testid': `orbit-track-${trackLayer.id}` });
    },
  },
});
mock.module('./zot', {
  cache: true,
  exports: {
    default: function MockZot({ zot }) {
      const React = require('react');
      return React.createElement('div', { 'data-testid': 'zot', 'data-has-zot': String(!!zot) });
    },
  },
});
mock.module('../../modules/layers/util', {
  cache: true,
  exports: {
    isVectorLayerClickable: mock.fn(() => false),
  },
});
mock.module('../../modules/alerts/constants', {
  cache: true,
  exports: {
    MODAL_PROPERTIES: {
      vectorModalProps: { id: 'vector-modal', props: {} },
      granuleModalProps: { id: 'granule-modal', props: {} },
      zoomModalProps: { id: 'zoom-modal', props: {} },
    },
  },
});
mock.module('../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayers: mock.fn(() => []),
    makeGetDescription: mock.fn(() => mock.fn(() => 'mock-description-path')),
    getCollections: mock.fn(() => null),
    getMaxDayRange: mock.fn(() => 0),
    getLayerDayCount: mock.fn(() => 1),
    getGranuleLayer: mock.fn(() => null),
  },
});
mock.module('../../mapUI/components/kiosk/tile-measurement/utils/date-util', {
  cache: true,
  exports: {
    formatDailyDate: mock.fn(() => '2021-01-01'),
    formatSubdailyDate: mock.fn(() => '2021-01-01T00:00:00'),
  },
});
mock.module('../../modules/date/util', {
  cache: true,
  exports: {
    coverageDateFormatter: mock.fn((type, date) => String(date)),
  },
});
mock.module('../../modules/charting/actions', {
  cache: true,
  exports: {
    updateActiveChartingLayerAction: mock.fn(() => ({ type: 'UPDATE_ACTIVE_CHARTING_LAYER' })),
  },
});
mock.module('../../components/util/alert', {
  cache: true,
  exports: {
    default: function MockAlertUtil({
      id, onDismiss, onClick,
    }) {
      const React = require('react');
      return React.createElement(
        'div',
        { 'data-testid': `alert-${id}` },
        React.createElement('button', { 'data-testid': `alert-dismiss-${id}`, onClick: onDismiss }),
        React.createElement('button', { 'data-testid': `alert-action-${id}`, onClick }),
      );
    },
  },
});
mock.module('../../modules/alerts/actions', {
  cache: true,
  exports: {
    enableDDVZoomAlert: mock.fn(() => ({ type: 'ENABLE_DDV_ZOOM_ALERT' })),
    enableDDVLocationAlert: mock.fn(() => ({ type: 'ENABLE_DDV_LOCATION_ALERT' })),
    disableDDVLocationAlert: mock.fn(() => ({ type: 'DISABLE_DDV_LOCATION_ALERT' })),
    disableDDVZoomAlert: mock.fn(() => ({ type: 'DISABLE_DDV_ZOOM_ALERT' })),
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

const { default: LayerRow } = require('./layer-row');
const {
  toggleVisibility: toggleVisibilityAction,
  removeLayer: removeLayerAction,
} = require('../../modules/layers/actions');
const { toggleCustomContent, openCustomContent } = require('../../modules/modal/actions');
const { updateActiveChartingLayerAction } = require('../../modules/charting/actions');
const { requestPalette: requestPaletteAction } = require('../../modules/palettes/actions');
const util = require('../../util/util');
const {
  enableDDVZoomAlert: enableDDVZoomAlertAction,
  enableDDVLocationAlert: enableDDVLocationAlertAction,
  disableDDVLocationAlert: disableDDVLocationAlertAction,
  disableDDVZoomAlert: disableDDVZoomAlertAction,
} = require('../../modules/alerts/actions');

let capturedMakeMapStateToProps;

let capturedMapDispatchToProps;

before(() => {
  const { connect } = require('react-redux');
  capturedMakeMapStateToProps = connect.connectCapture.msp;
  capturedMapDispatchToProps = connect.connectCapture.mdp;
});

beforeEach(() => {
  clearAllMocks();
  util.encodeId.mock.mockImplementation((id) => id);
  const { useSortable } = require('@dnd-kit/sortable');
  useSortable.mock.mockImplementation(returns({
    attributes: {},
    listeners: {},
    setNodeRef: mock.fn(),
    setActivatorNodeRef: mock.fn(),
    transform: null,
    transition: null,
    isDragging: false,
  }));
});

const defaultLayer = {
  id: 'layer1',
  title: 'Test Layer',
  subtitle: 'Subtitle',
  type: 'wms',
  palette: {},
};

const defaultProps = {
  compare: { active: false, activeString: 'active' },
  layer: defaultLayer,
  compareState: 'active',
  collections: null,
  ddvLocationAlerts: [],
  ddvZoomAlerts: [],
  paletteLegends: [],
  getPalette: mock.fn(() => ({})),
  palette: { id: 'palette1' },
  renderedPalette: {},
  requestPalette: mock.fn(),
  globalTemperatureUnit: 'K',
  isCustomPalette: false,
  isDistractionFreeModeActive: false,
  isEmbedModeActive: false,
  isLoading: false,
  isMobile: false,
  zot: null,
  names: { title: 'Test Layer', subtitle: 'Subtitle' },
  onRemoveClick: mock.fn(),
  onInfoClick: mock.fn(),
  onOptionsClick: mock.fn(),
  hasClickableFeature: false,
  openVectorAlertModal: mock.fn(),
  openGranuleAlertModal: mock.fn(),
  openZoomAlertModal: mock.fn(),
  toggleVisibility: mock.fn(),
  isDisabled: false,
  isVisible: true,
  hasPalette: false,
  isInProjection: true,
  tracksForLayer: [],
  isVectorLayer: false,
  isChartableLayer: false,
  measurementDescriptionPath: 'description-path',
  isAnimating: false,
  palettes: { rendered: {}, custom: {}, isLoading: {} },
  isChartingActive: false,
  activeChartingLayer: null,
  updateActiveChartingLayer: mock.fn(),
  enableDDVZoomAlert: mock.fn(),
  enableDDVLocationAlert: mock.fn(),
  disableDDVLocationAlert: mock.fn(),
  disableDDVZoomAlert: mock.fn(),
  map: { extent: [-180, -90, 180, 90] },
  selectedDate: new Date('2021-01-01'),
  describeDomainsUrl: 'https://example.com',
  cmrBaseUrl: 'https://cmr.earthdata.nasa.gov',
};

const renderComponent = (propOverrides = {}) => render(
  <LayerRow {...defaultProps} {...propOverrides} />,
);

// ─── Rendering ────────────────────────────────────────────────────────────────

describe('LayerRow rendering', () => {
  it('renders li with correct id when isInProjection', () => {
    const { container } = renderComponent();
    const li = container.querySelector('li');
    assertInDocument(li);
    assert.equal(li.id, 'active-layer1');
  });

  it('renders placeholder li when not isInProjection', () => {
    const { container } = renderComponent({ isInProjection: false });
    assertHasClass(container.querySelector('li'), 'layer-list-placeholder');
  });

  it('renders layer title in h4', () => {
    const { getByText } = renderComponent();
    assertInDocument(getByText('Test Layer'));
  });

  it('renders subtitle paragraph', () => {
    const { container } = renderComponent();
    const p = container.querySelector('p');
    assertInDocument(p);
    assert.equal(p.innerHTML, 'Subtitle');
  });

  it('renders Zot component', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('zot'));
  });

  it('renders visibility button when not embedded and not charting', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.visibility'));
  });

  it('does not render visibility button when isEmbedModeActive', () => {
    const { container } = renderComponent({ isEmbedModeActive: true });
    assertNotInDocument(container.querySelector('.visibility'));
  });

  it('hides controls when not hovering and not isMobile', () => {
    const { queryByLabelText } = renderComponent({ isMobile: false });
    assertNotInDocument(queryByLabelText('View Options'));
  });

  it('shows dropdown when isMobile', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    assertInDocument(getByTestId('dropdown'));
  });

  it('hides subtitle when layer.shouldHide', () => {
    const { queryByText } = renderComponent({ layer: { ...defaultLayer, shouldHide: true } });
    assertNotInDocument(queryByText('Subtitle'));
  });

  it('uses wv-vector-layer class when isVectorLayer', () => {
    const { container } = renderComponent({ isVectorLayer: true });
    assertInDocument(container.querySelector('.wv-vector-layer'));
  });
});

// ─── Layer item classes ────────────────────────────────────────────────────────

describe('getLayerItemClasses', () => {
  it('layer-visible when isVisible and not disabled', () => {
    const { container } = renderComponent({ isVisible: true });
    assertHasClass(container.querySelector('li'), 'layer-visible');
  });

  it('layer-hidden when isVisible is false', () => {
    const { container } = renderComponent({ isVisible: false });
    assertHasClass(container.querySelector('li'), 'layer-hidden');
  });

  it('layer-hidden when isDisabled', () => {
    const { container } = renderComponent({ isDisabled: true });
    assertHasClass(container.querySelector('li'), 'layer-hidden');
  });

  it('layer-hidden and mini when layer.shouldHide', () => {
    const { container } = renderComponent({ layer: { ...defaultLayer, shouldHide: true } });
    const li = container.querySelector('li');
    assertHasClass(li, 'layer-hidden');
    assertHasClass(li, 'mini');
  });

  it('disabled class when isAnimating', () => {
    const { container } = renderComponent({ isAnimating: true });
    assertHasClass(container.querySelector('li'), 'disabled');
  });

  it('zotted class when zot provided', () => {
    const { container } = renderComponent({ zot: { underZoomValue: 0 } });
    assertHasClass(container.querySelector('li'), 'zotted');
  });
});

// ─── Visibility toggle ─────────────────────────────────────────────────────────

describe('Visibility toggle', () => {
  it('has layer-visible class when visible and not disabled', () => {
    const { container } = renderComponent({ isVisible: true });
    assertHasClass(container.querySelector('.visibility'), 'layer-visible');
  });

  it('has layer-hidden class when isVisible is false', () => {
    const { container } = renderComponent({ isVisible: false });
    assertHasClass(container.querySelector('.visibility'), 'layer-hidden');
  });

  it('has disabled class when isDisabled', () => {
    const { container } = renderComponent({ isDisabled: true });
    assertHasClass(container.querySelector('.visibility'), 'disabled');
  });

  it('has disabled class when layer.shouldHide', () => {
    const { container } = renderComponent({ layer: { ...defaultLayer, shouldHide: true } });
    assertHasClass(container.querySelector('.visibility'), 'disabled');
  });

  it('calls toggleVisibility on click when not disabled or animating', () => {
    const toggleVisibility = mock.fn();
    const { container } = renderComponent({ toggleVisibility, isVisible: true });
    fireEvent.click(container.querySelector('.visibility'));
    assertCalledWith(toggleVisibility, 'layer1', false);
  });

  it('does not call toggleVisibility when isAnimating', () => {
    const toggleVisibility = mock.fn();
    const { container } = renderComponent({ isAnimating: true, toggleVisibility });
    fireEvent.click(container.querySelector('.visibility'));
    assert.equal(toggleVisibility.mock.callCount(), 0);
  });

  it('does not call toggleVisibility when isDisabled', () => {
    const toggleVisibility = mock.fn();
    const { container } = renderComponent({ isDisabled: true, toggleVisibility });
    fireEvent.click(container.querySelector('.visibility'));
    assert.equal(toggleVisibility.mock.callCount(), 0);
  });

  it('shows Hide layer tooltip when visible and not disabled', () => {
    const { getAllByTestId } = renderComponent({ isVisible: true });
    const tooltips = getAllByTestId('tooltip');
    assert.equal(tooltips.some((t) => t.textContent === 'Hide layer'), true);
  });

  it('shows Show layer tooltip when not visible and not disabled', () => {
    const { getAllByTestId } = renderComponent({ isVisible: false, isDisabled: false });
    const tooltips = getAllByTestId('tooltip');
    assert.equal(tooltips.some((t) => t.textContent === 'Show layer'), true);
  });
});

// ─── getDisabledTitle ──────────────────────────────────────────────────────────

describe('getDisabledTitle', () => {
  it('shows No data message when layer has no dates', () => {
    const { getAllByTestId } = renderComponent({ isDisabled: true });
    const tooltips = getAllByTestId('tooltip');
    assert.equal(tooltips.some((t) => t.textContent.includes('No data on selected date')), true);
  });

  it('shows both dates when layer has startDate and endDate', () => {
    const { getAllByTestId } = renderComponent({
      isDisabled: true,
      layer: { ...defaultLayer, startDate: '2020-01-01', endDate: '2021-12-31', period: 'daily' },
    });
    const tooltips = getAllByTestId('tooltip');
    assert.equal(tooltips.some((t) => t.textContent.includes('2020-01-01')), true);
    assert.equal(tooltips.some((t) => t.textContent.includes('2021-12-31')), true);
  });

  it('shows Present when only startDate present', () => {
    const { getAllByTestId } = renderComponent({
      isDisabled: true,
      layer: { ...defaultLayer, startDate: '2020-01-01', period: 'daily' },
    });
    const tooltips = getAllByTestId('tooltip');
    assert.equal(tooltips.some((t) => t.textContent.includes('Present')), true);
  });
});

// ─── Mouse interactions ────────────────────────────────────────────────────────

describe('Mouse interactions', () => {
  it('shows controls on mouseOver', () => {
    const { container, getByLabelText } = renderComponent({ isMobile: false });
    fireEvent.mouseOver(container.querySelector('li'));
    assertInDocument(getByLabelText('View Options'));
  });

  it('hides controls on mouseLeave', () => {
    const { container, queryByLabelText } = renderComponent({ isMobile: false });
    fireEvent.mouseOver(container.querySelector('li'));
    fireEvent.mouseLeave(container.querySelector('li'));
    assertNotInDocument(queryByLabelText('View Options'));
  });

  it('triggers SIDEBAR_LAYER_HOVER true on mouseOver', () => {
    const { container } = renderComponent();
    fireEvent.mouseOver(container.querySelector('li'));
    assertCalledWith(util.events.trigger, 'sidebar:layer-hover', 'layer1', true);
  });

  it('triggers SIDEBAR_LAYER_HOVER false on mouseLeave', () => {
    const { container } = renderComponent();
    fireEvent.mouseOver(container.querySelector('li'));
    fireEvent.mouseLeave(container.querySelector('li'));
    assertCalledWith(util.events.trigger, 'sidebar:layer-hover', 'layer1', false);
  });

  it('does not trigger events on mouseOver when isMobile', () => {
    const { container } = renderComponent({ isMobile: true });
    util.events.trigger.mock.resetCalls();
    fireEvent.mouseOver(container.querySelector('li'));
    assert.equal(util.events.trigger.mock.callCount(), 0);
  });

  it('does not trigger events on mouseLeave when isMobile', () => {
    const { container } = renderComponent({ isMobile: true });
    util.events.trigger.mock.resetCalls();
    fireEvent.mouseLeave(container.querySelector('li'));
    assert.equal(util.events.trigger.mock.callCount(), 0);
  });
});

// ─── Controls ─────────────────────────────────────────────────────────────────

describe('Controls', () => {
  it('renders remove, options, info buttons on hover', () => {
    const { container, getByLabelText } = renderComponent({ isMobile: false });
    fireEvent.mouseOver(container.querySelector('li'));
    assertInDocument(getByLabelText('Remove Layer'));
    assertInDocument(getByLabelText('View Options'));
    assertInDocument(getByLabelText('View Description'));
  });

  it('does not render remove button when isChartingActive', () => {
    const { container, queryByLabelText } = renderComponent({ isChartingActive: true });
    fireEvent.mouseOver(container.querySelector('li'));
    assertNotInDocument(queryByLabelText('Remove Layer'));
  });

  it('does not render controls when isAnimating', () => {
    const { container, queryByLabelText } = renderComponent({ isAnimating: true });
    fireEvent.mouseOver(container.querySelector('li'));
    assertNotInDocument(queryByLabelText('View Options'));
  });

  it('calls onOptionsClick with correct args', () => {
    const onOptionsClick = mock.fn();
    const { container, getByLabelText } = renderComponent({ isMobile: false, onOptionsClick });
    fireEvent.mouseOver(container.querySelector('li'));
    fireEvent.click(getByLabelText('View Options'));
    assertCalledWith(onOptionsClick, defaultLayer, 'Test Layer', null);
  });

  it('calls onInfoClick with correct args', () => {
    const onInfoClick = mock.fn();
    const { container, getByLabelText } = renderComponent({ isMobile: false, onInfoClick });
    fireEvent.mouseOver(container.querySelector('li'));
    fireEvent.click(getByLabelText('View Description'));
    assertCalledWith(onInfoClick, defaultLayer, 'Test Layer', 'description-path', 'https://example.com');
  });
});

// ─── removeLayer ──────────────────────────────────────────────────────────────

describe('removeLayer', () => {
  it('calls onRemoveClick with layer.id on remove click', () => {
    const onRemoveClick = mock.fn();
    const { container, getByLabelText } = renderComponent({ onRemoveClick });
    fireEvent.mouseOver(container.querySelector('li'));
    fireEvent.click(getByLabelText('Remove Layer'));
    assertCalledWith(onRemoveClick, 'layer1');
  });

  it('calls disableDDVLocationAlert when layer title is in ddvLocationAlerts', () => {
    const disableDDVLocationAlert = mock.fn();
    const { container, getByLabelText } = renderComponent({
      disableDDVLocationAlert,
      ddvLocationAlerts: ['Test Layer'],
    });
    fireEvent.mouseOver(container.querySelector('li'));
    fireEvent.click(getByLabelText('Remove Layer'));
    assertCalledWith(disableDDVLocationAlert, 'Test Layer');
  });

  it('calls disableDDVZoomAlert when layer title is in ddvZoomAlerts', () => {
    const disableDDVZoomAlert = mock.fn();
    const { container, getByLabelText } = renderComponent({
      disableDDVZoomAlert,
      ddvZoomAlerts: ['Test Layer'],
    });
    fireEvent.mouseOver(container.querySelector('li'));
    fireEvent.click(getByLabelText('Remove Layer'));
    assertCalledWith(disableDDVZoomAlert, 'Test Layer');
  });
});

// ─── Dropdown menu ─────────────────────────────────────────────────────────────

describe('Dropdown menu (isMobile)', () => {
  it('toggles dropdown open on toggle click', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    assertHasAttribute(getByTestId('dropdown'), 'data-is-open', 'false');
    fireEvent.click(getByTestId('dropdown-outer-toggle'));
    assertHasAttribute(getByTestId('dropdown'), 'data-is-open', 'true');
  });

  it('calls onInfoClick from dropdown info item', () => {
    const onInfoClick = mock.fn();
    const { getByTestId } = renderComponent({ isMobile: true, onInfoClick });
    fireEvent.click(getByTestId('dropdown-item-layer-info-btn-layer1'));
    assertCalledWith(onInfoClick, defaultLayer, 'Test Layer', 'description-path', 'https://example.com');
  });

  it('calls onOptionsClick from dropdown options item', () => {
    const onOptionsClick = mock.fn();
    const { getByTestId } = renderComponent({ isMobile: true, onOptionsClick });
    fireEvent.click(getByTestId('dropdown-item-layer-options-btn-layer1'));
    assertCalledWith(onOptionsClick, defaultLayer, 'Test Layer', null);
  });

  it('calls onRemoveClick from dropdown remove item', () => {
    const onRemoveClick = mock.fn();
    const { getByTestId } = renderComponent({ isMobile: true, onRemoveClick });
    fireEvent.click(getByTestId('dropdown-item-close-activelayer1'));
    assertCalledWith(onRemoveClick, 'layer1');
  });

  it('closes dropdown on second toggle', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    fireEvent.click(getByTestId('dropdown-outer-toggle'));
    fireEvent.click(getByTestId('dropdown-outer-toggle'));
    assertHasAttribute(getByTestId('dropdown'), 'data-is-open', 'false');
  });
});

// ─── Charting mode ────────────────────────────────────────────────────────────

describe('Charting mode', () => {
  it('renders radio button when isChartingActive and layer not shouldHide', () => {
    const { container } = renderComponent({ isChartingActive: true });
    assertInDocument(container.querySelector('[role="radio"]'));
  });

  it('radio button has active-chart class when layer matches activeChartingLayer', () => {
    const { container } = renderComponent({ isChartingActive: true, activeChartingLayer: 'layer1' });
    const radio = container.querySelector('[role="radio"]');
    assertHasClass(radio, 'active-chart');
    assertHasAttribute(radio, 'aria-checked', 'true');
  });

  it('radio button does not have active-chart for non-active layer', () => {
    const { container } = renderComponent({ isChartingActive: true, activeChartingLayer: 'other' });
    const radio = container.querySelector('[role="radio"]');
    assertNotHasClass(radio, 'active-chart');
    assertHasAttribute(radio, 'aria-checked', 'false');
  });

  it('calls updateActiveChartingLayer on radio click when not already active', () => {
    const updateActiveChartingLayer = mock.fn();
    const { container } = renderComponent({
      isChartingActive: true,
      activeChartingLayer: 'other',
      updateActiveChartingLayer,
    });
    fireEvent.click(container.querySelector('[role="radio"]'));
    assertCalledWith(updateActiveChartingLayer, 'layer1');
  });

  it('does not call updateActiveChartingLayer when layer already active', () => {
    const updateActiveChartingLayer = mock.fn();
    const { container } = renderComponent({
      isChartingActive: true,
      activeChartingLayer: 'layer1',
      updateActiveChartingLayer,
    });
    fireEvent.click(container.querySelector('[role="radio"]'));
    assert.equal(updateActiveChartingLayer.mock.callCount(), 0);
  });

  it('calls updateActiveChartingLayer on Enter keydown', () => {
    const updateActiveChartingLayer = mock.fn();
    const { container } = renderComponent({
      isChartingActive: true,
      activeChartingLayer: 'other',
      updateActiveChartingLayer,
    });
    fireEvent.keyDown(container.querySelector('[role="radio"]'), { key: 'Enter' });
    assertCalledWith(updateActiveChartingLayer, 'layer1');
  });

  it('does not call updateActiveChartingLayer on non-Enter keydown', () => {
    const updateActiveChartingLayer = mock.fn();
    const { container } = renderComponent({
      isChartingActive: true,
      activeChartingLayer: 'other',
      updateActiveChartingLayer,
    });
    fireEvent.keyDown(container.querySelector('[role="radio"]'), { key: 'Space' });
    assert.equal(updateActiveChartingLayer.mock.callCount(), 0);
  });

  it('renders visibility-class anchor when shouldHide and isChartingActive', () => {
    const { container } = renderComponent({
      isChartingActive: true,
      layer: { ...defaultLayer, shouldHide: true },
    });
    assertInDocument(container.querySelector('a.visibility'));
  });

  it('renders faCircleDot when layer is active charting layer', () => {
    const { getByTestId } = renderComponent({ isChartingActive: true, activeChartingLayer: 'layer1' });
    assertInDocument(getByTestId('fa-faCircleDot'));
  });

  it('renders faCircle when layer is not active charting layer', () => {
    const { getByTestId } = renderComponent({ isChartingActive: true, activeChartingLayer: 'other' });
    assertInDocument(getByTestId('fa-faCircle'));
  });
});

// ─── Vector layer icon ────────────────────────────────────────────────────────

describe('Vector layer icon', () => {
  it('renders when isVectorLayer and isVisible', () => {
    const { container } = renderComponent({ isVectorLayer: true, isVisible: true });
    assertInDocument(container.querySelector('.layer-pointer-icon'));
  });

  it('does not render when isVisible is false', () => {
    const { container } = renderComponent({ isVectorLayer: true, isVisible: false });
    assertNotInDocument(container.querySelector('.layer-pointer-icon'));
  });

  it('has disabled class when hasClickableFeature is false', () => {
    const { container } = renderComponent({
      isVectorLayer: true,
      isVisible: true,
      hasClickableFeature: false,
    });
    assertHasClass(container.querySelector('.layer-pointer-icon'), 'disabled');
  });

  it('does not have disabled class when hasClickableFeature is true', () => {
    const { container } = renderComponent({
      isVectorLayer: true,
      isVisible: true,
      hasClickableFeature: true,
    });
    assertNotHasClass(container.querySelector('.layer-pointer-icon'), 'disabled');
  });

  it('calls openVectorAlertModal on click', () => {
    const openVectorAlertModal = mock.fn();
    const { container } = renderComponent({
      isVectorLayer: true,
      isVisible: true,
      openVectorAlertModal,
    });
    fireEvent.click(container.querySelector('.layer-pointer-icon'));
    assert.ok(openVectorAlertModal.mock.callCount() > 0);
  });
});

// ─── Chartable icon ───────────────────────────────────────────────────────────

describe('Chartable layer icon', () => {
  it('renders when isChartableLayer, isVisible, and not isChartingActive', () => {
    const { container } = renderComponent({ isChartableLayer: true, isVisible: true });
    assertInDocument(container.querySelector('.layer-chartable-icon'));
  });

  it('does not render when isChartingActive', () => {
    const { container } = renderComponent({
      isChartableLayer: true,
      isVisible: true,
      isChartingActive: true,
    });
    assertNotInDocument(container.querySelector('.layer-chartable-icon'));
  });

  it('does not render when isVisible is false', () => {
    const { container } = renderComponent({ isChartableLayer: true, isVisible: false });
    assertNotInDocument(container.querySelector('.layer-chartable-icon'));
  });
});

// ─── Palette legend ───────────────────────────────────────────────────────────

describe('Palette legend', () => {
  it('renders PaletteLegend when hasPalette and renderedPalette is not empty', () => {
    const { getByTestId } = renderComponent({
      hasPalette: true,
      renderedPalette: { id: 'palette1', maps: [] },
    });
    assertInDocument(getByTestId('palette-legend-layer1'));
  });

  it('does not render when hasPalette is false', () => {
    const { queryByTestId } = renderComponent({ hasPalette: false, renderedPalette: { id: 'p1' } });
    assertNotInDocument(queryByTestId('palette-legend-layer1'));
  });

  it('does not render when renderedPalette is empty', () => {
    const { queryByTestId } = renderComponent({ hasPalette: true, renderedPalette: {} });
    assertNotInDocument(queryByTestId('palette-legend-layer1'));
  });
});

// ─── Orbit tracks ─────────────────────────────────────────────────────────────

describe('Orbit tracks', () => {
  it('renders OrbitTrack for each track', () => {
    const tracks = [{ id: 'track1' }, { id: 'track2' }];
    const { getByTestId } = renderComponent({ tracksForLayer: tracks });
    assertInDocument(getByTestId('orbit-track-track1'));
    assertInDocument(getByTestId('orbit-track-track2'));
  });

  it('renders no OrbitTrack when tracksForLayer is empty', () => {
    const { queryByTestId } = renderComponent({ tracksForLayer: [] });
    assertNotInDocument(queryByTestId(/^orbit-track-/));
  });
});

// ─── Collection display ───────────────────────────────────────────────────────

describe('Collection display', () => {
  it('renders collection identifier when collections truthy and isVisible', () => {
    const { container } = renderComponent({ collections: { version: '6.0', type: 'NRT' }, isVisible: true });
    const span = container.querySelector('.collection-title');
    assertInDocument(span);
    assert.ok(span.textContent.includes('6.0'));
    assert.ok(span.textContent.includes('NRT'));
  });

  it('does not render collection when isVisible is false', () => {
    const { container } = renderComponent({ collections: { version: '6.0', type: 'NRT' }, isVisible: false });
    assertNotInDocument(container.querySelector('.collection-title'));
  });

  it('uses bg-secondary badge for NRT type', () => {
    const { container } = renderComponent({ collections: { version: '6.0', type: 'NRT' }, isVisible: true });
    assert.ok(container.querySelector('.collection-title').className.includes('bg-secondary'));
  });

  it('uses bg-light badge for non-NRT type', () => {
    const { container } = renderComponent({ collections: { version: '6.0', type: 'STD' }, isVisible: true });
    assert.ok(container.querySelector('.collection-title').className.includes('bg-light'));
  });
});

// ─── Sortable / drag ──────────────────────────────────────────────────────────

describe('Drag style', () => {
  it('applies zIndex 1 to li when isDragging', () => {
    const { useSortable } = require('@dnd-kit/sortable');
    useSortable.mock.mockImplementation(returns({
      attributes: {},
      listeners: {},
      setNodeRef: mock.fn(),
      setActivatorNodeRef: mock.fn(),
      transform: { x: 5, y: 10 },
      transition: '200ms',
      isDragging: true,
    }));
    const { container } = renderComponent();
    assert.equal(container.querySelector('li').style.zIndex, '1');
  });

  it('does not set zIndex when not dragging', () => {
    const { container } = renderComponent();
    assert.equal(container.querySelector('li').style.zIndex, '');
  });
});

// ─── useEffects ────────────────────────────────────────────────────────────────

describe('useEffects', () => {
  it('registers MAP_RUNNING_DATA listener on mount', () => {
    renderComponent();
    assertCalledWith(util.events.on, 'map:running-data', match.any(Function));
  });

  it('unregisters MAP_RUNNING_DATA listener on unmount', () => {
    const { unmount } = renderComponent();
    unmount();
    assertCalledWith(util.events.off, 'map:running-data', match.any(Function));
  });

  it('calls requestPalette when hasPalette and renderedPalette empty and not loading', () => {
    const requestPalette = mock.fn();
    renderComponent({ hasPalette: true, renderedPalette: {}, isLoading: false, requestPalette });
    assertCalledWith(requestPalette, 'layer1');
  });

  it('does not call requestPalette when hasPalette false', () => {
    const requestPalette = mock.fn();
    renderComponent({ hasPalette: false, renderedPalette: {}, isLoading: false, requestPalette });
    assert.equal(requestPalette.mock.callCount(), 0);
  });

  it('does not call requestPalette when renderedPalette not empty', () => {
    const requestPalette = mock.fn();
    renderComponent({
      hasPalette: true,
      renderedPalette: { maps: [] },
      isLoading: false,
      requestPalette,
    });
    assert.equal(requestPalette.mock.callCount(), 0);
  });

  it('does not call requestPalette when isLoading', () => {
    const requestPalette = mock.fn();
    renderComponent({ hasPalette: true, renderedPalette: {}, isLoading: true, requestPalette });
    assert.equal(requestPalette.mock.callCount(), 0);
  });

  it('shows buttons when isMobile prop changes from false to true', () => {
    const { rerender, queryByTestId } = render(<LayerRow {...defaultProps} isMobile={false} />);
    assertNotInDocument(queryByTestId('dropdown'));
    rerender(<LayerRow {...defaultProps} isMobile />);
    assertInDocument(queryByTestId('dropdown'));
  });
});

// ─── mapStateToProps (factory) ────────────────────────────────────────────────

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    screenSize: { isMobileDevice: false },
    palettes: { rendered: {}, custom: {}, isLoading: {} },
    config: { layers: {}, features: {} },
    embed: { isEmbedModeActive: false },
    map: { ui: { selected: null }, extent: [-180, -90, 180, 90] },
    compare: { active: false, activeString: 'active' },
    proj: { id: 'EPSG:4326' },
    ui: { isDistractionFreeModeActive: false },
    settings: { globalTemperatureUnit: 'K' },
    animation: { isPlaying: false },
    layers: {},
    date: { selected: new Date('2021-01-01'), selectedB: new Date('2021-06-01') },
    alerts: { ddvZoomAlerts: [], ddvLocationAlerts: [] },
    ...overrides,
  });

  const ownProps = {
    layer: { id: 'layer1', palette: { id: 'palette1' } },
    isVisible: true,
    compareState: 'active',
  };

  it('maps isMobile from screenSize.isMobileDevice', () => {
    const msp = capturedMakeMapStateToProps();
    assert.equal(msp(makeState({ screenSize: { isMobileDevice: true } }), ownProps).isMobile, true);
  });

  describe('granuleCount', () => {
    const { getGranuleLayer } = require('../../modules/layers/selectors');
    const granuleOwnProps = (layer) => ({ ...ownProps, layer: { ...ownProps.layer, type: 'granule', ...layer } });

    it('defaults to DEFAULT_NUM_GRANULES before the granule layer is built', () => {
      mockImplementationOnce(getGranuleLayer, () => null);
      const msp = capturedMakeMapStateToProps();
      assert.equal(msp(makeState(), granuleOwnProps()).granuleCount, 10);
    });
  });

  it('maps isEmbedModeActive from embed', () => {
    const msp = capturedMakeMapStateToProps();
    assert.equal(msp(makeState({
      embed: { isEmbedModeActive: true },
    }), ownProps).isEmbedModeActive, true);
  });

  it('maps isAnimating from animation.isPlaying', () => {
    const msp = capturedMakeMapStateToProps();
    assert.equal(msp(makeState({ animation: { isPlaying: true } }), ownProps).isAnimating, true);
  });

  it('maps isDistractionFreeModeActive from ui', () => {
    const msp = capturedMakeMapStateToProps();
    assert.equal(msp(makeState({
      ui: { isDistractionFreeModeActive: true },
    }), ownProps).isDistractionFreeModeActive, true);
  });

  it('maps ddvZoomAlerts and ddvLocationAlerts', () => {
    const msp = capturedMakeMapStateToProps();
    const result = msp(
      makeState({ alerts: { ddvZoomAlerts: ['A'], ddvLocationAlerts: ['B'] } }),
      ownProps,
    );
    assert.deepEqual(result.ddvZoomAlerts, ['A']);
    assert.deepEqual(result.ddvLocationAlerts, ['B']);
  });

  it('hasPalette is true when layer.palette has id', () => {
    const msp = capturedMakeMapStateToProps();
    assert.equal(msp(makeState(), ownProps).hasPalette, true);
  });

  it('hasPalette is false when layer.palette is empty', () => {
    const msp = capturedMakeMapStateToProps();
    assert.equal(msp(makeState(), { ...ownProps, layer: { id: 'layer1', palette: {} } }).hasPalette, false);
  });

  it('maps compare from state.compare', () => {
    const msp = capturedMakeMapStateToProps();
    const compare = { active: true, activeString: 'active' };
    assert.deepEqual(msp(makeState({ compare }), ownProps).compare, compare);
  });

  it('maps map from state.map', () => {
    const msp = capturedMakeMapStateToProps();
    const mapState = { ui: { selected: null }, extent: [-180, -90, 180, 90] };
    assert.deepEqual(msp(makeState({ map: mapState }), ownProps).map, mapState);
  });

  it('isVectorLayer is true when layer.type is vector', () => {
    const msp = capturedMakeMapStateToProps();
    assert.equal(msp(makeState(), { ...ownProps, layer: { id: 'layer1', type: 'vector', palette: {} } }).isVectorLayer, true);
  });

  it('isVectorLayer is false for non-vector type', () => {
    const msp = capturedMakeMapStateToProps();
    assert.equal(msp(makeState(), ownProps).isVectorLayer, false);
  });

  it('selectedDate uses date.selected when activeString is active', () => {
    const selected = new Date('2021-03-15');
    const msp = capturedMakeMapStateToProps();
    const result = msp(
      makeState({ compare: { active: false, activeString: 'active' }, date: { selected, selectedB: new Date() } }),
      ownProps,
    );
    assert.deepEqual(result.selectedDate, selected);
  });

  it('selectedDate uses date.selectedB when activeString is not active', () => {
    const selectedB = new Date('2021-06-01');
    const msp = capturedMakeMapStateToProps();
    const result = msp(
      makeState({ compare: { active: false, activeString: 'activeB' }, date: { selected: new Date(), selectedB } }),
      ownProps,
    );
    assert.deepEqual(result.selectedDate, selectedB);
  });

  it('isCustomPalette truthy when palettes.custom has layer id', () => {
    const msp = capturedMakeMapStateToProps();
    const result = msp(
      makeState({ palettes: { rendered: {}, custom: { layer1: 'custom' }, isLoading: {} } }),
      ownProps,
    );
    assert.ok(result.isCustomPalette);
  });

  it('maps describeDomainsUrl from config', () => {
    const msp = capturedMakeMapStateToProps();
    const result = msp(
      makeState({ config: { layers: {}, features: { describeDomains: { url: 'https://gibs.example.com' } } } }),
      ownProps,
    );
    assert.equal(result.describeDomainsUrl, 'https://gibs.example.com');
  });
});

// ─── mapDispatchToProps ───────────────────────────────────────────────────────

describe('mapDispatchToProps', () => {
  it('toggleVisibility dispatches action', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).toggleVisibility('layer1', false);
    assertCalledWith(toggleVisibilityAction, 'layer1', false);
    assertCalledWith(dispatch, { type: 'TOGGLE_VISIBILITY' });
  });

  it('onRemoveClick dispatches removeLayerAction', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).onRemoveClick('layer1');
    assertCalledWith(removeLayerAction, 'layer1');
    assertCalledWith(dispatch, { type: 'REMOVE_LAYER' });
  });

  it('openVectorAlertModal dispatches openCustomContent', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).openVectorAlertModal();
    assertCalledWith(openCustomContent, 'vector-modal', {});
    assertCalledWith(dispatch, { type: 'OPEN_CUSTOM_CONTENT' });
  });

  it('openGranuleAlertModal dispatches openCustomContent', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).openGranuleAlertModal();
    assertCalledWith(openCustomContent, 'granule-modal', {});
  });

  it('openZoomAlertModal dispatches openCustomContent', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).openZoomAlertModal();
    assertCalledWith(openCustomContent, 'zoom-modal', {});
  });

  it('onOptionsClick dispatches toggleCustomContent', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).onOptionsClick(defaultLayer, 'Test Layer', null);
    assert.ok(toggleCustomContent.mock.callCount() > 0);
    assertCalledWith(dispatch, { type: 'TOGGLE_CUSTOM_CONTENT' });
  });

  it('onInfoClick dispatches toggleCustomContent', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).onInfoClick(defaultLayer, 'Test Layer', 'desc', 'https://example.com');
    assert.ok(toggleCustomContent.mock.callCount() > 0);
    assertCalledWith(dispatch, { type: 'TOGGLE_CUSTOM_CONTENT' });
  });

  it('requestPalette dispatches requestPaletteAction', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).requestPalette('layer1');
    assertCalledWith(requestPaletteAction, 'layer1');
    assertCalledWith(dispatch, { type: 'REQUEST_PALETTE' });
  });

  it('updateActiveChartingLayer dispatches action', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).updateActiveChartingLayer('layer1');
    assertCalledWith(updateActiveChartingLayerAction, 'layer1');
  });

  it('enableDDVZoomAlert dispatches action', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).enableDDVZoomAlert('Layer');
    assertCalledWith(enableDDVZoomAlertAction, 'Layer');
  });

  it('disableDDVZoomAlert dispatches action', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).disableDDVZoomAlert('Layer');
    assertCalledWith(disableDDVZoomAlertAction, 'Layer');
  });

  it('enableDDVLocationAlert dispatches action', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).enableDDVLocationAlert('Layer');
    assertCalledWith(enableDDVLocationAlertAction, 'Layer');
  });

  it('disableDDVLocationAlert dispatches action', () => {
    const dispatch = mock.fn();
    capturedMapDispatchToProps(dispatch).disableDDVLocationAlert('Layer');
    assertCalledWith(disableDDVLocationAlertAction, 'Layer');
  });
});

// ─── stopDndActivation and stopPropagation ────────────────────────────────────

describe('stopDndActivation and stopPropagation', () => {
  it('stopDndActivation fires without error on dropdown toggle pointerDown', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    assert.doesNotThrow(() => fireEvent.pointerDown(getByTestId('dropdown-toggle')));
  });

  it('stopDndActivation fires without error on dropdown toggle mouseDown', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    assert.doesNotThrow(() => fireEvent.mouseDown(getByTestId('dropdown-toggle')));
  });

  it('stopPropagation fires without error on options button mouseDown', () => {
    const { container, getByLabelText } = renderComponent({ isMobile: false });
    fireEvent.mouseOver(container.querySelector('li'));
    assert.doesNotThrow(() => fireEvent.mouseDown(getByLabelText('View Options')));
  });

  it('stopPropagation fires without error on info button mouseDown', () => {
    const { container, getByLabelText } = renderComponent({ isMobile: false });
    fireEvent.mouseOver(container.querySelector('li'));
    assert.doesNotThrow(() => fireEvent.mouseDown(getByLabelText('View Description')));
  });
});

// ─── Palette legend embed mode ────────────────────────────────────────────────

describe('Palette legend embed mode', () => {
  it('renders PaletteLegend in embed mode', () => {
    const { getByTestId } = renderComponent({
      hasPalette: true,
      renderedPalette: { id: 'palette1', maps: [] },
      isEmbedModeActive: true,
    });
    assertInDocument(getByTestId('palette-legend-layer1'));
  });

  it('renders PaletteLegend with compare.active=true path', () => {
    const { getByTestId } = renderComponent({
      hasPalette: true,
      renderedPalette: { id: 'palette1', maps: [] },
      compare: { active: true, activeString: 'active' },
    });
    assertInDocument(getByTestId('palette-legend-layer1'));
  });
});

// ─── DDV alert effects (initial render) ──────────────────────────────────────

describe('DDV alert effects', () => {
  it('calls disableDDVZoomAlert when titiler layer is already in zoom alerts on mount', () => {
    const disableDDVZoomAlert = mock.fn();
    renderComponent({
      layer: { ...defaultLayer, type: 'titiler' },
      ddvZoomAlerts: ['Test Layer'],
      disableDDVZoomAlert,
    });
    assertCalledWith(disableDDVZoomAlert, 'Test Layer');
  });

  it('calls disableDDVLocationAlert when titiler layer is already in location alerts on mount', () => {
    const disableDDVLocationAlert = mock.fn();
    renderComponent({
      layer: { ...defaultLayer, type: 'titiler' },
      ddvLocationAlerts: ['Test Layer'],
      disableDDVLocationAlert,
    });
    assertCalledWith(disableDDVLocationAlert, 'Test Layer');
  });
});

// ─── Async CMR effect ─────────────────────────────────────────────────────────

describe('Async CMR effect', () => {
  const cmrLayer = {
    ...defaultLayer,
    enableCMRDataFinder: true,
    conceptIds: [{ value: 'C123' }],
  };

  beforeEach(() => {
    const { fetchGranulesAcrossConcepts } = require('../../util/cmr');
    fetchGranulesAcrossConcepts.mock.mockImplementation(resolves({ ok: true, entries: [] }));
  });

  it('does not run CMR fetch when layer.enableCMRDataFinder is false', () => {
    const { fetchGranulesAcrossConcepts } = require('../../util/cmr');
    renderComponent({ layer: { ...defaultLayer, enableCMRDataFinder: false }, isVisible: true });
    assert.equal(fetchGranulesAcrossConcepts.mock.callCount(), 0);
  });

  it('does not run CMR fetch when isVisible is false', () => {
    const { fetchGranulesAcrossConcepts } = require('../../util/cmr');
    renderComponent({ layer: cmrLayer, isVisible: false });
    assert.equal(fetchGranulesAcrossConcepts.mock.callCount(), 0);
  });

  it('shows granule alert when CMR returns empty entries', async () => {
    const { findByTestId } = renderComponent({ layer: cmrLayer, isVisible: true, zot: null });
    await findByTestId('alert-granule-alert');
  });

  it('shows zoom alert when zot.underZoomValue > 0 and CMR returns empty entries', async () => {
    const { findByTestId } = renderComponent({
      layer: cmrLayer,
      isVisible: true,
      zot: { underZoomValue: 1 },
    });
    await findByTestId('alert-zoom-alert');
  });

  it('dismisses granule alert on dismiss click', async () => {
    const { findByTestId, queryByTestId } = renderComponent({
      layer: cmrLayer,
      isVisible: true,
      zot: null,
    });
    const btn = await findByTestId('alert-dismiss-granule-alert');
    fireEvent.click(btn);
    assertNotInDocument(queryByTestId('alert-granule-alert'));
  });

  it('dismisses zoom alert on dismiss click', async () => {
    const { findByTestId, queryByTestId } = renderComponent({
      layer: cmrLayer,
      isVisible: true,
      zot: { underZoomValue: 1 },
    });
    const btn = await findByTestId('alert-dismiss-zoom-alert');
    fireEvent.click(btn);
    assertNotInDocument(queryByTestId('alert-zoom-alert'));
  });

  it('calls enableDDVZoomAlert for dismissable layer when zoom alert activates', async () => {
    const enableDDVZoomAlert = mock.fn();
    renderComponent({
      layer: { ...cmrLayer, type: 'titiler' },
      isVisible: true,
      zot: { underZoomValue: 1 },
      enableDDVZoomAlert,
      ddvZoomAlerts: [],
    });
    await waitFor(() => assertCalledWith(enableDDVZoomAlert, 'Test Layer'));
  });

  it('calls enableDDVLocationAlert for dismissable layer when granule alert activates', async () => {
    const enableDDVLocationAlert = mock.fn();
    renderComponent({
      layer: { ...cmrLayer, type: 'titiler' },
      isVisible: true,
      zot: null,
      enableDDVLocationAlert,
      ddvLocationAlerts: [],
    });
    await waitFor(() => assertCalledWith(enableDDVLocationAlert, 'Test Layer'));
  });

  it('does not show alerts when CMR response is not ok', async () => {
    const { fetchGranulesAcrossConcepts } = require('../../util/cmr');
    fetchGranulesAcrossConcepts.mock.mockImplementation(resolves({ ok: false, entries: [] }));
    const { queryByTestId } = renderComponent({ layer: cmrLayer, isVisible: true });
    await waitFor(() => assert.ok(fetchGranulesAcrossConcepts.mock.callCount() > 0));
    assertNotInDocument(queryByTestId('alert-granule-alert'));
  });

  it('widens the CMR query range to cover for aggregated day ranges', async () => {
    const { fetchGranulesAcrossConcepts } = require('../../util/cmr');
    renderComponent({ layer: cmrLayer, isVisible: true, dayCount: 5 });
    await waitFor(() => assert.ok(fetchGranulesAcrossConcepts.mock.callCount() > 0));
    assert.equal(fetchGranulesAcrossConcepts.mock.calls[0].arguments[2].temporal, '2020-12-28T00:00:00.000Z/2021-01-02T00:00:00.000Z');
  });

  it('re-runs the CMR check and clears the granule alert when dayCount grows into data', async () => {
    const { fetchGranulesAcrossConcepts } = require('../../util/cmr');
    const props = {layer: cmrLayer, isVisible: true, zot: null, dayCount: 1};
    const {findByTestId, queryByTestId, rerender} = renderComponent(props);
    await findByTestId('alert-granule-alert');

    fetchGranulesAcrossConcepts.mock.mockImplementation(resolves({ ok: true, entries: [{ id: 'G1' }] }));
    const callsBefore = fetchGranulesAcrossConcepts.mock.callCount();
    rerender(<LayerRow {...defaultProps} {...props} dayCount={5} />);
    await waitFor(() => {
      assert.ok(fetchGranulesAcrossConcepts.mock.callCount() > callsBefore);
    });
    await waitFor(() => assertNotInDocument(queryByTestId('alert-granule-alert')));
  });

  it('queries all of the layer\'s concept IDs, not just the first', async () => {
    const { fetchGranulesAcrossConcepts } = require('../../util/cmr');
    const multiConceptLayer = {
      ...cmrLayer,
      conceptIds: [{ value: 'C1-VALIDATED' }, { value: 'C2-PROVISIONAL' }],
    };
    renderComponent({ layer: multiConceptLayer, isVisible: true });
    await waitFor(() => assert.ok(fetchGranulesAcrossConcepts.mock.callCount() > 0));
    assert.deepEqual(fetchGranulesAcrossConcepts.mock.calls[0].arguments[1], ['C1-VALIDATED', 'C2-PROVISIONAL']);
  });
});

// ─── Additional mapStateToProps branches ──────────────────────────────────────

describe('mapStateToProps additional', () => {
  const makeState = (overrides = {}) => ({
    screenSize: { isMobileDevice: false },
    palettes: { rendered: {}, custom: {}, isLoading: {} },
    config: { layers: {}, features: {} },
    embed: { isEmbedModeActive: false },
    map: { ui: { selected: null }, extent: [-180, -90, 180, 90] },
    compare: { active: false, activeString: 'active' },
    proj: { id: 'EPSG:4326' },
    ui: { isDistractionFreeModeActive: false },
    settings: { globalTemperatureUnit: 'K' },
    animation: { isPlaying: false },
    layers: {},
    date: { selected: new Date('2021-01-01'), selectedB: new Date('2021-06-01') },
    alerts: { ddvZoomAlerts: [], ddvLocationAlerts: [] },
    ...overrides,
  });

  it('isChartableLayer true when all charting conditions met', () => {
    const msp = capturedMakeMapStateToProps();
    const layer = {
      id: 'layer1',
      palette: { id: 'palette1' },
      layerPeriod: 'Daily',
      disableCharting: false,
    };
    const state = makeState({
      palettes: {
        rendered: { palette1: { maps: [{ type: 'continuous' }] } },
        custom: {},
        isLoading: {},
      },
    });
    assert.equal(msp(state, { layer, isVisible: true, compareState: 'active' }).isChartableLayer, true);
  });

  it('isChartableLayer false when palette type is not continuous', () => {
    const msp = capturedMakeMapStateToProps();
    const layer = { id: 'layer1', palette: { id: 'palette1' }, layerPeriod: 'Daily' };
    const state = makeState({
      palettes: {
        rendered: { palette1: { maps: [{ type: 'classification' }] } },
        custom: {},
        isLoading: {},
      },
    });
    assert.equal(msp(state, { layer, isVisible: true, compareState: 'active' }).isChartableLayer, false);
  });

  it('hasClickableFeature true when vector, visible, and isVectorLayerClickable returns true', () => {
    const { isVectorLayerClickable } = require('../../modules/layers/util');
    isVectorLayerClickable.mock.mockImplementation(() => true);
    const msp = capturedMakeMapStateToProps();
    const result = msp(
      makeState(),
      { layer: { id: 'layer1', type: 'vector', palette: {} }, isVisible: true, compareState: 'active' },
    );
    assert.equal(result.hasClickableFeature, true);
  });

  it('hasClickableFeature false when isVectorLayerClickable returns false', () => {
    const { isVectorLayerClickable } = require('../../modules/layers/util');
    isVectorLayerClickable.mock.mockImplementation(() => false);
    const msp = capturedMakeMapStateToProps();
    const result = msp(
      makeState(),
      { layer: { id: 'layer1', type: 'vector', palette: {} }, isVisible: true, compareState: 'active' },
    );
    assert.equal(result.hasClickableFeature, false);
  });

  it('globalTemperatureUnit is empty when layer.disableUnitConversion is truthy', () => {
    const msp = capturedMakeMapStateToProps();
    const result = msp(
      makeState({ settings: { globalTemperatureUnit: 'K' } }),
      { layer: { id: 'layer1', palette: {}, disableUnitConversion: true }, isVisible: true, compareState: 'active' },
    );
    assert.equal(result.globalTemperatureUnit, '');
  });

  it('tracksForLayer filters active layers matching orbitTracks', () => {
    const { getActiveLayers } = require('../../modules/layers/selectors');
    getActiveLayers.mock.mockImplementation(returns([{ id: 'track1' }, { id: 'other' }]));
    const msp = capturedMakeMapStateToProps();
    const result = msp(
      makeState(),
      { layer: { id: 'layer1', palette: {}, orbitTracks: ['track1'] }, isVisible: true, compareState: 'active' },
    );
    assert.deepEqual(result.tracksForLayer, [{ id: 'track1' }]);
  });
});
