/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, esModule, mockImplementationOnce, resolves, returns } from '#test/mock';
import { render, fireEvent, waitFor } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    default: (() => {
      const React = require('react');
      return {
        TabContent: ({ children, activeTab }) => React.createElement('div', { 'data-testid': 'tab-content', 'data-active-tab': activeTab }, children),
        TabPane: ({ children, tabId }) => React.createElement('div', { 'data-testid': `tab-pane-${tabId}` }, children),
      };
    })(),
  },
});
mock.module('googleTagManager', { cache: true, exports: { pushEvent: mock.fn() } });
mock.module('./layers-container', {
  cache: true,
  exports: {
    default: function MockLayersContainer({ isActive, compareState, height }) {
      const React = require('react');
      return React.createElement('div', {
        'data-testid': 'layers-container',
        'data-is-active': String(isActive),
        'data-compare-state': compareState,
        'data-height': String(height),
      });
    },
  },
});
mock.module('./charting', {
  cache: true,
  exports: {
    default: function MockChartingLayerMenu({
      isActive, height, compareState, chartState, chartingModeAccessible,
    }) {
      const React = require('react');
      return React.createElement('div', {
        'data-testid': 'charting-layer-menu',
        'data-is-active': String(isActive),
        'data-height': String(height),
      });
    },
  },
});
mock.module('./events', {
  cache: true,
  exports: {
    default: function MockEvents({ height, isLoading, hasRequestError }) {
      const React = require('react');
      return React.createElement('div', {
        'data-testid': 'events',
        'data-height': String(height),
        'data-is-loading': String(isLoading),
      });
    },
  },
});
mock.module('./smart-handoff', {
  cache: true,
  exports: {
    default: function MockSmartHandoff({ isActive }) {
      const React = require('react');
      return React.createElement('div', { 'data-testid': 'smart-handoff', 'data-is-active': String(isActive) });
    },
  },
});
mock.module('./compare', {
  cache: true,
  exports: {
    default: function MockCompareCase({ isActive, height }) {
      const React = require('react');
      return React.createElement('div', {
        'data-testid': 'compare-case',
        'data-is-active': String(isActive),
        'data-height': String(height),
      });
    },
  },
});
mock.module('./footer-content', {
  cache: true,
  exports: {
    default: (() => {
      const React = require('react');
      return React.forwardRef(function MockFooterContent({
        activeTab, tabTypes, chartingModeAccessible, sidebarHeight,
      }, ref) {
        return React.createElement('div', { 'data-testid': 'footer-content', ref });
      });
    })(),
  },
});
mock.module('./add-layers-content', {
  cache: true,
  exports: {
    default: (() => {
      const React = require('react');
      return React.forwardRef(function MockAddLayersContent({ isActive, compareState }, ref) {
        return React.createElement('div', {
          'data-testid': 'add-layers-content',
          'data-is-active': String(isActive),
          ref,
        });
      });
    })(),
  },
});
mock.module('../../components/sidebar/collapsed-button', {
  cache: true,
  exports: {
    default: function MockCollapsedButton({ onclick, numberOfLayers, isMobile, isEmbed }) {
      const React = require('react');
      return React.createElement('button', {
        'data-testid': 'collapsed-button',
        'data-num-layers': String(numberOfLayers),
        onClick: onclick,
      }, String(numberOfLayers));
    },
  },
});
mock.module('../../components/sidebar/nav/nav-case', {
  cache: true,
  exports: {
    default: function MockNavCase({
      activeTab, toggleSidebar, isEventsTabDisabledEmbed, isCompareMode, isChartMode,
    }) {
      const React = require('react');
      return React.createElement('div', {
        'data-testid': 'nav-case',
        'data-active-tab': activeTab,
        'data-events-tab-disabled': String(isEventsTabDisabledEmbed),
      }, React.createElement('button', { 'data-testid': 'toggle-sidebar', onClick: toggleSidebar }, 'toggle'));
    },
  },
});
mock.module('../../modules/palettes/util', {
  cache: true,
  exports: {
    loadCustom: mock.fn(() => Promise.resolve([])),
  },
});
mock.module('../../modules/palettes/actions', {
  cache: true,
  exports: {
    loadedCustomPalettes: mock.fn(() => ({ type: 'LOADED_CUSTOM_PALETTES' })),
  },
});
mock.module('../../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => new Date('2023-01-01')),
  },
});
mock.module('../../modules/link/util', {
  cache: true,
  exports: {
    getPermalink: mock.fn(() => 'https://worldview.earthdata.nasa.gov?permalink=test'),
  },
});
mock.module('../../modules/natural-events/actions', {
  cache: true,
  exports: {
    requestEvents: mock.fn(() => ({ type: 'REQUEST_EVENTS' })),
    requestSources: mock.fn(() => ({ type: 'REQUEST_SOURCES' })),
  },
});
mock.module('../../modules/layers/selectors', {
  cache: true,
  exports: {
    getAllActiveLayers: mock.fn(() => []),
  },
});
mock.module('../../modules/natural-events/selectors', {
  cache: true,
  exports: {
    getFilteredEvents: mock.fn(() => []),
  },
});
mock.module('../error-boundary', {
  cache: true,
  exports: {
    default: function MockErrorBoundary({ children }) {
      return children;
    },
  },
});
mock.module('../../modules/sidebar/actions', {
  cache: true,
  exports: {
    changeTab: mock.fn((str) => ({ type: 'CHANGE_TAB', str })),
    toggleSidebarCollapse: mock.fn(() => ({ type: 'TOGGLE_SIDEBAR_COLLAPSE' })),
    expandSidebar: mock.fn(() => ({ type: 'EXPAND_SIDEBAR' })),
  },
});
mock.module('../../main', {
  cache: true,
  exports: esModule({
    default: { location: { search: '' } },
  }),
});
mock.module('../../util/local-storage', {
  cache: true,
  exports: esModule({
    default: {
      keys: { SIDEBAR_COLLAPSED: 'SIDEBAR_COLLAPSED' },
      setItem: mock.fn(),
      getItem: mock.fn(),
    },
  }),
});
mock.module('../../util/customHooks', {
  cache: true,
  exports: esModule({
    default: mock.fn(() => undefined),
  }),
});
// ─── Mocks ───────────────────────────────────────────────────────────────────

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

// ─── Imports after mocks ──────────────────────────────────────────────────────
const { default: Sidebar } = require('./sidebar');
const googleTagManager = require('googleTagManager');
const { loadCustom: loadCustomPalette } = require('../../modules/palettes/util');
const {
  loadedCustomPalettes: loadedCustomPalettesAction,
} = require('../../modules/palettes/actions');
const { getFilteredEvents } = require('../../modules/natural-events/selectors');
const { getAllActiveLayers } = require('../../modules/layers/selectors');
const { getSelectedDate } = require('../../modules/date/selectors');
const {
  requestEvents: requestEventsActionCreator,
  requestSources: requestSourcesActionCreator,
} = require('../../modules/natural-events/actions');
const {
  changeTab: changeTabAction,
  toggleSidebarCollapse: toggleSidebarCollapseAction,
  expandSidebar: expandSidebarAction,
} = require('../../modules/sidebar/actions');
const { default: safeLocalStorage } = require('../../util/local-storage');

// ─── Shared captured connect ──────────────────────────────────────────────────

let capturedMapStateToProps;

let capturedMapDispatchToProps;

before(() => {
  const { connect } = require('react-redux');
  capturedMapStateToProps = connect.connectCapture.msp;
  capturedMapDispatchToProps = connect.connectCapture.mdp;
});

beforeEach(() => {
  clearAllMocks();
  window.history.pushState({}, '', '/');
});

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const defaultConfig = {
  features: { naturalEvents: true, smartHandoffs: true },
  layers: {},
};

const defaultProps = {
  activeTab: 'layers',
  activeString: 'active',
  changeTab: mock.fn(),
  chartingModeAccessible: false,
  collapseExpandToggle: mock.fn(),
  config: defaultConfig,
  displayStaticMap: false,
  eventsData: [],
  eventsSources: [],
  hasEventRequestError: false,
  isCollapsed: false,
  isCompareMode: false,
  isChartMode: false,
  isDataDisabled: false,
  isDistractionFreeModeActive: false,
  isEmbedModeActive: false,
  isKioskModeActive: false,
  isLoadingEvents: false,
  isMobile: false,
  loadedCustomPalettes: mock.fn(),
  mapIsRendered: false,
  numberOfLayers: 3,
  onTabClick: mock.fn(),
  requestEvents: mock.fn(),
  requestSources: mock.fn(),
  screenHeight: 800,
  selectedDate: new Date('2023-01-01'),
  selectedMap: null,
  tabTypes: { layers: true, events: true, download: true },
};

const renderComponent = (propOverrides = {}) => render(
  <Sidebar {...defaultProps} {...propOverrides} />,
);

// ─── Sidebar structure ────────────────────────────────────────────────────────

describe('Sidebar structure', () => {
  it('renders #wv-sidebar section', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('#wv-sidebar'));
  });

  it('renders #products-holder div', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('#products-holder'));
  });

  it('renders NavCase', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('nav-case'));
  });

  it('renders AddLayersContent with isActive=true when activeTab is layers', () => {
    const { getByTestId } = renderComponent({ activeTab: 'layers' });
    assertHasAttribute(getByTestId('add-layers-content'), 'data-is-active', 'true');
  });

  it('renders AddLayersContent with isActive=false when activeTab is not layers', () => {
    const { getByTestId } = renderComponent({ activeTab: 'events' });
    assertHasAttribute(getByTestId('add-layers-content'), 'data-is-active', 'false');
  });

  it('renders FooterContent when not kiosk mode', () => {
    const { getByTestId } = renderComponent({ isKioskModeActive: false });
    assertInDocument(getByTestId('footer-content'));
  });

  it('does not render FooterContent in kiosk mode', () => {
    const { queryByTestId } = renderComponent({ isKioskModeActive: true });
    assertNotInDocument(queryByTestId('footer-content'));
  });
});

// ─── Logo rendering ───────────────────────────────────────────────────────────

describe('Logo rendering', () => {
  it('renders logo anchor element when not in kiosk mode', () => {
    const { container } = renderComponent();
    assert.equal(container.querySelector('#wv-logo').tagName, 'A');
  });

  it('renders logo span element in kiosk mode', () => {
    const { container } = renderComponent({ isKioskModeActive: true });
    assert.equal(container.querySelector('#wv-logo').tagName, 'SPAN');
  });

  it('does not render logo when displayStaticMap is true', () => {
    const { container } = renderComponent({ displayStaticMap: true });
    assertNotInDocument(container.querySelector('#wv-logo'));
  });

  it('logo href is permalink in embed mode', () => {
    const { container } = renderComponent({ isEmbedModeActive: true });
    assert.equal(container.querySelector('#wv-logo').getAttribute('href'), 'https://worldview.earthdata.nasa.gov?permalink=test');
  });

  it('logo href is / in non-embed mode', () => {
    const { container } = renderComponent({ isEmbedModeActive: false });
    assert.equal(container.querySelector('#wv-logo').getAttribute('href'), '/');
  });

  it('logo title mentions New Tab in embed mode', () => {
    const { container } = renderComponent({ isEmbedModeActive: true });
    assert.ok(container.querySelector('#wv-logo').getAttribute('title')
      .includes('New Tab'));
  });

  it('logo title mentions Reset in non-embed mode', () => {
    const { container } = renderComponent({ isEmbedModeActive: false });
    assert.ok(container.querySelector('#wv-logo').getAttribute('title')
      .includes('Reset'));
  });

  it('logo has distraction-free class when isDistractionFreeModeActive', () => {
    const { container } = renderComponent({ isDistractionFreeModeActive: true });
    assert.ok(container.querySelector('#wv-logo').className.includes('wv-logo-distraction-free-mode'));
  });

  it('logo span has distraction-free class in kiosk mode when distraction free', () => {
    const { container } = renderComponent({
      isKioskModeActive: true, isDistractionFreeModeActive: true,
    });
    assert.ok(container.querySelector('#wv-logo').className.includes('wv-logo-distraction-free-mode'));
  });

  it('renders Worldview text on desktop', () => {
    const { container } = renderComponent({ isMobile: false });
    assert.equal(container.querySelector('#wv-logo').textContent, 'Worldview');
  });

  it('renders empty logo text on mobile', () => {
    const { container } = renderComponent({ isMobile: true });
    assert.equal(container.querySelector('#wv-logo').textContent, '');
  });
});

// ─── CollapsedButton ──────────────────────────────────────────────────────────

describe('CollapsedButton', () => {
  it('renders when isCollapsed is true and not distraction free', () => {
    const { getByTestId } = renderComponent({ isCollapsed: true });
    assertInDocument(getByTestId('collapsed-button'));
  });

  it('does not render when isCollapsed is false', () => {
    const { queryByTestId } = renderComponent({ isCollapsed: false });
    assertNotInDocument(queryByTestId('collapsed-button'));
  });

  it('does not render when isDistractionFreeModeActive is true', () => {
    const { queryByTestId } = renderComponent({
      isCollapsed: true, isDistractionFreeModeActive: true,
    });
    assertNotInDocument(queryByTestId('collapsed-button'));
  });

  it('passes numberOfLayers to CollapsedButton', () => {
    const { getByTestId } = renderComponent({ isCollapsed: true, numberOfLayers: 7 });
    assertHasAttribute(getByTestId('collapsed-button'), 'data-num-layers', '7');
  });
});

// ─── getProductsToRender ──────────────────────────────────────────────────────

describe('getProductsToRender', () => {
  it('renders LayersContainer in normal mode', () => {
    const { getByTestId } = renderComponent({ activeTab: 'layers' });
    assertInDocument(getByTestId('layers-container'));
  });

  it('passes compareState to LayersContainer', () => {
    const { getByTestId } = renderComponent({ activeTab: 'layers', activeString: 'activeB' });
    assertHasAttribute(getByTestId('layers-container'), 'data-compare-state', 'activeB');
  });

  it('renders CompareCase when isCompareMode is true', () => {
    const { getByTestId } = renderComponent({ isCompareMode: true });
    assertInDocument(getByTestId('compare-case'));
  });

  it('does not render LayersContainer when isCompareMode is true', () => {
    const { queryByTestId } = renderComponent({ isCompareMode: true });
    assertNotInDocument(queryByTestId('layers-container'));
  });

  it('renders ChartingLayerMenu when isChartMode is true', () => {
    const { getByTestId } = renderComponent({ isChartMode: true });
    assertInDocument(getByTestId('charting-layer-menu'));
  });

  it('does not render LayersContainer when isChartMode is true', () => {
    const { queryByTestId } = renderComponent({ isChartMode: true });
    assertNotInDocument(queryByTestId('layers-container'));
  });

  it('compare mode takes precedence over chart mode', () => {
    const { getByTestId, queryByTestId } = renderComponent({
      isCompareMode: true, isChartMode: true,
    });
    assertInDocument(getByTestId('compare-case'));
    assertNotInDocument(queryByTestId('charting-layer-menu'));
  });
});

// ─── Events TabPane ───────────────────────────────────────────────────────────

describe('Events TabPane', () => {
  it('renders Events when activeTab is events and naturalEvents enabled', () => {
    const { getByTestId } = renderComponent({ activeTab: 'events' });
    assertInDocument(getByTestId('events'));
  });

  it('does not render Events when naturalEvents feature is false', () => {
    const config = { features: { naturalEvents: false, smartHandoffs: true }, layers: {} };
    const { queryByTestId } = renderComponent({ activeTab: 'events', config });
    assertNotInDocument(queryByTestId('events'));
  });

  it('does not render Events when activeTab is not events', () => {
    const { queryByTestId } = renderComponent({ activeTab: 'layers' });
    assertNotInDocument(queryByTestId('events'));
  });

  it('passes height to Events component', () => {
    const { getByTestId } = renderComponent({ activeTab: 'events', screenHeight: 800 });
    const height = parseInt(getByTestId('events').getAttribute('data-height'), 10);
    assert.ok(height > 0);
  });
});

// ─── Download TabPane ─────────────────────────────────────────────────────────

describe('Download TabPane', () => {
  it('renders SmartHandoff when activeTab is download and smartHandoffs enabled', () => {
    const { getByTestId } = renderComponent({ activeTab: 'download' });
    assertInDocument(getByTestId('smart-handoff'));
  });

  it('does not render SmartHandoff when smartHandoffs feature is false', () => {
    const config = { features: { naturalEvents: true, smartHandoffs: false }, layers: {} };
    const { queryByTestId } = renderComponent({ activeTab: 'download', config });
    assertNotInDocument(queryByTestId('smart-handoff'));
  });

  it('does not render SmartHandoff when activeTab is not download', () => {
    const { queryByTestId } = renderComponent({ activeTab: 'layers' });
    assertNotInDocument(queryByTestId('smart-handoff'));
  });
});

// ─── Tab redirect (download → layers) ────────────────────────────────────────

describe('Tab redirect', () => {
  it('calls changeTab("layers") when isMobile and activeTab is download', () => {
    const changeTab = mock.fn();
    renderComponent({ isMobile: true, activeTab: 'download', changeTab });
    assertCalledWith(changeTab, 'layers');
  });

  it('calls changeTab("layers") when isEmbedModeActive and activeTab is download', () => {
    const changeTab = mock.fn();
    renderComponent({ isEmbedModeActive: true, activeTab: 'download', changeTab });
    assertCalledWith(changeTab, 'layers');
  });

  it('does not call changeTab when desktop non-embed with layers tab', () => {
    const changeTab = mock.fn();
    renderComponent({ activeTab: 'layers', changeTab });
    assert.equal(changeTab.mock.callCount(), 0);
  });

  it('does not call changeTab when desktop non-embed with download tab', () => {
    const changeTab = mock.fn();
    renderComponent({ isMobile: false, isEmbedModeActive: false, activeTab: 'download', changeTab });
    assert.equal(changeTab.mock.callCount(), 0);
  });
});

// ─── Sidebar styles ───────────────────────────────────────────────────────────

describe('Sidebar styles', () => {
  it('products-holder maxHeight is screenHeight px when not collapsed and not embed', () => {
    const { container } = renderComponent({
      isCollapsed: false, isEmbedModeActive: false, screenHeight: 800,
    });
    assert.equal(container.querySelector('#products-holder').style.maxHeight, '800px');
  });

  it('products-holder maxHeight is 0 when collapsed', () => {
    const { container } = renderComponent({ isCollapsed: true });
    assert.equal(container.querySelector('#products-holder').style.maxHeight, '0');
  });

  it('products-holder maxHeight is 95vh in embed mode when not collapsed', () => {
    const { container } = renderComponent({ isEmbedModeActive: true, isCollapsed: false });
    assert.equal(container.querySelector('#products-holder').style.maxHeight, '95vh');
  });

  it('products-holder has display:none when distraction free and not mobile', () => {
    const { container } = renderComponent({ isDistractionFreeModeActive: true, isMobile: false });
    assert.equal(container.querySelector('#products-holder').style.display, 'none');
  });

  it('sets #wv-sidebar position:static in mobile non-distraction-free mode', () => {
    const { container } = renderComponent({ isMobile: true, isDistractionFreeModeActive: false });
    assert.equal(container.querySelector('#wv-sidebar').style.position, 'static');
  });

  it('does not set #wv-sidebar position in desktop mode', () => {
    const { container } = renderComponent({ isMobile: false });
    assert.equal(container.querySelector('#wv-sidebar').style.position, '');
  });
});

// ─── toggleSidebar ────────────────────────────────────────────────────────────

describe('toggleSidebar', () => {
  it('calls collapseExpandToggle in mobile mode', () => {
    const collapseExpandToggle = mock.fn();
    const { getByTestId } = renderComponent({ isMobile: true, collapseExpandToggle });
    fireEvent.click(getByTestId('toggle-sidebar'));
    assert.ok(collapseExpandToggle.mock.callCount() > 0);
  });

  it('does not fire googleTagManager event in mobile mode', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    fireEvent.click(getByTestId('toggle-sidebar'));
    assert.equal(googleTagManager.pushEvent.mock.callCount(), 0);
  });

  it('calls collapseExpandToggle in desktop mode', () => {
    const collapseExpandToggle = mock.fn();
    const { getByTestId } = renderComponent({ isMobile: false, collapseExpandToggle });
    fireEvent.click(getByTestId('toggle-sidebar'));
    assert.ok(collapseExpandToggle.mock.callCount() > 0);
  });

  it('fires sidebar_chevron gtm event in desktop mode', () => {
    const { getByTestId } = renderComponent({ isMobile: false });
    fireEvent.click(getByTestId('toggle-sidebar'));
    assertCalledWith(googleTagManager.pushEvent, { event: 'sidebar_chevron' });
  });

  it('saves collapsed to localStorage when sidebar is currently expanded (desktop)', () => {
    const { getByTestId } = renderComponent({ isMobile: false, isCollapsed: false });
    fireEvent.click(getByTestId('toggle-sidebar'));
    assertCalledWith(safeLocalStorage.setItem, 'SIDEBAR_COLLAPSED', 'collapsed');
  });

  it('saves expanded to localStorage when sidebar is currently collapsed (desktop)', () => {
    const { getByTestId } = renderComponent({ isMobile: false, isCollapsed: true });
    fireEvent.click(getByTestId('toggle-sidebar'));
    assertCalledWith(safeLocalStorage.setItem, 'SIDEBAR_COLLAPSED', 'expanded');
  });

  it('CollapsedButton onclick also calls toggleSidebar in desktop mode', () => {
    const collapseExpandToggle = mock.fn();
    const { getByTestId } = renderComponent({
      isMobile: false, isCollapsed: true, collapseExpandToggle,
    });
    fireEvent.click(getByTestId('collapsed-button'));
    assert.ok(collapseExpandToggle.mock.callCount() > 0);
  });
});

// ─── handleWorldviewLogoClick ─────────────────────────────────────────────────

describe('handleWorldviewLogoClick', () => {
  beforeEach(() => {
    window.confirm = mock.fn();
    window.open = mock.fn();
  });

  it('does nothing when window.location.search is empty', () => {
    // default URL is '/' with empty search
    const { container } = renderComponent();
    fireEvent.click(container.querySelector('#wv-logo'));
    assert.equal(window.confirm.mock.callCount(), 0);
  });

  it('calls window.open with permalink in embed mode when confirmed', () => {
    window.history.pushState({}, '', '/?state=test');
    window.confirm = mock.fn(() => true);
    const { container } = renderComponent({ isEmbedModeActive: true });
    fireEvent.click(container.querySelector('#wv-logo'));
    assertCalledWith(window.open, 'https://worldview.earthdata.nasa.gov?permalink=test', '_blank');
  });

  it('does not call window.open when confirm cancelled in embed mode', () => {
    window.history.pushState({}, '', '/?state=test');
    window.confirm = mock.fn(() => false);
    const { container } = renderComponent({ isEmbedModeActive: true });
    fireEvent.click(container.querySelector('#wv-logo'));
    assert.equal(window.open.mock.callCount(), 0);
  });

  it('calls gtm logo_page_reset in non-embed mode when confirmed', () => {
    window.history.pushState({}, '', '/?state=test');
    window.confirm = mock.fn(() => true);
    // jsdom logs a navigation error when document.location.href is set; suppress it
    mock.method(console, 'error', () => {});
    const { container } = renderComponent({ isEmbedModeActive: false });
    fireEvent.click(container.querySelector('#wv-logo'));
    assertCalledWith(googleTagManager.pushEvent, { event: 'logo_page_reset' });
  });

  it('does not call gtm when confirm cancelled in non-embed mode', () => {
    window.history.pushState({}, '', '/?state=test');
    window.confirm = mock.fn(() => false);
    const { container } = renderComponent({ isEmbedModeActive: false });
    fireEvent.click(container.querySelector('#wv-logo'));
    assert.equal(googleTagManager.pushEvent.mock.callCount(), 0);
  });

  it('embed confirm prompt contains @NAME@ placeholder', () => {
    window.history.pushState({}, '', '/?state=test');
    window.confirm = mock.fn(() => false);
    const { container } = renderComponent({ isEmbedModeActive: true });
    fireEvent.click(container.querySelector('#wv-logo'));
    assert.ok(window.confirm.mock.calls[0].arguments[0].includes('@NAME@'));
  });

  it('non-embed confirm prompt mentions reset', () => {
    window.history.pushState({}, '', '/?state=test');
    window.confirm = mock.fn(() => false);
    const { container } = renderComponent({ isEmbedModeActive: false });
    fireEvent.click(container.querySelector('#wv-logo'));
    assert.ok(window.confirm.mock.calls[0].arguments[0].includes('reset'));
  });
});

// ─── useEffect on mount ───────────────────────────────────────────────────────

describe('useEffect on mount', () => {
  it('calls loadCustomPalette with config', () => {
    renderComponent();
    assertCalledWith(loadCustomPalette, defaultConfig);
  });

  it('calls loadedCustomPalettes with resolved palettes', async () => {
    const palettes = [{ id: 'custom1' }];
    mockImplementationOnce(loadCustomPalette, resolves(palettes));
    const loadedCustomPalettes = mock.fn();
    renderComponent({ loadedCustomPalettes });
    await waitFor(() => assertCalledWith(loadedCustomPalettes, palettes));
  });

  it('calls requestSources on mount', () => {
    const requestSources = mock.fn();
    renderComponent({ requestSources });
    assert.ok(requestSources.mock.callCount() > 0);
  });

  it('sets isEventsTabDisabledEmbed in NavCase when embed mode and layers tab', async () => {
    const { getByTestId } = renderComponent({ isEmbedModeActive: true, activeTab: 'layers' });
    await waitFor(() => {
      assertHasAttribute(getByTestId('nav-case'), 'data-events-tab-disabled', 'true');
    });
  });

  it('does not set isEventsTabDisabledEmbed when not embed mode', () => {
    const { getByTestId } = renderComponent({ isEmbedModeActive: false, activeTab: 'layers' });
    assertHasAttribute(getByTestId('nav-case'), 'data-events-tab-disabled', 'false');
  });

  it('does not set isEventsTabDisabledEmbed when embed mode but not layers tab', () => {
    const { getByTestId } = renderComponent({ isEmbedModeActive: true, activeTab: 'events' });
    assertHasAttribute(getByTestId('nav-case'), 'data-events-tab-disabled', 'false');
  });
});

// ─── useEffect update – requestEvents ────────────────────────────────────────

describe('useEffect update – requestEvents', () => {
  it('calls requestEvents when activeTab is events with no existing data', () => {
    const requestEvents = mock.fn();
    renderComponent({ activeTab: 'events', eventsData: [], isLoadingEvents: false, requestEvents });
    assert.ok(requestEvents.mock.callCount() > 0);
  });

  it('does not call requestEvents when activeTab is not events', () => {
    const requestEvents = mock.fn();
    renderComponent({ activeTab: 'layers', requestEvents });
    assert.equal(requestEvents.mock.callCount(), 0);
  });

  it('does not call requestEvents when isLoadingEvents is true', () => {
    const requestEvents = mock.fn();
    renderComponent({ activeTab: 'events', isLoadingEvents: true, requestEvents });
    assert.equal(requestEvents.mock.callCount(), 0);
  });

  it('does not call requestEvents when eventsData is non-empty', () => {
    const requestEvents = mock.fn();
    renderComponent({ activeTab: 'events', eventsData: [{ id: '1' }], requestEvents });
    assert.equal(requestEvents.mock.callCount(), 0);
  });

  it('calls requestEvents when mapIsRendered is true and activeTab is events', () => {
    const requestEvents = mock.fn();
    renderComponent({ activeTab: 'events', mapIsRendered: true, requestEvents });
    assert.ok(requestEvents.mock.callCount() > 0);
  });
});

// ─── updateDimensions ─────────────────────────────────────────────────────────

describe('updateDimensions', () => {
  it('calculates height for non-mobile desktop (fallback footer/addLayers heights)', async () => {
    // footerHeight=20, addLayersHeight=30, tabHeight=32, groupCheckboxHeight=35
    // iconHeight=53, topOffset=10, basePadding=130
    // newHeight = 800 - (53+10+32+35+130+20+30) - 10 = 480
    const { getByTestId } = renderComponent({ screenHeight: 800, isMobile: false });
    await waitFor(() => {
      assertHasAttribute(getByTestId('layers-container'), 'data-height', '480');
    });
  });

  it('calculates height for mobile without compare mode', async () => {
    // tabHeight = compareModeHeight = 40 (no compare), groupCheckboxHeight=35
    // newHeight = 800 - (40 + 35 + 20 + 30) = 675
    const { getByTestId } = renderComponent({
      screenHeight: 800, isMobile: true, isCompareMode: false,
    });
    await waitFor(() => {
      assertHasAttribute(getByTestId('layers-container'), 'data-height', '675');
    });
  });

  it('subtracts 130 from height when isChartMode is true and height > 300', async () => {
    // non-mobile: 480 base height; isChartMode=true → 480-130=350
    const { getByTestId } = renderComponent({
      screenHeight: 800, isMobile: false, isChartMode: true,
    });
    await waitFor(() => {
      assertHasAttribute(getByTestId('charting-layer-menu'), 'data-height', '350');
    });
  });

  it('uses larger compareModeHeight for mobile in compare mode', async () => {
    // mobile + compare: tabHeight = 80
    // newHeight = 800 - (80 + 35 + 20 + 30) = 635
    const { getByTestId } = renderComponent({
      screenHeight: 800, isMobile: true, isCompareMode: true,
    });
    await waitFor(() => {
      assertHasAttribute(getByTestId('compare-case'), 'data-height', '635');
    });
  });
});

// ─── mapStateToProps ──────────────────────────────────────────────────────────

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    animation: { gifActive: false },
    compare: { active: false, activeString: 'active' },
    charting: { active: false },
    config: {
      features: { naturalEvents: true, smartHandoffs: true },
      layers: {},
    },
    embed: { isEmbedModeActive: false },
    events: { isAnimatingToEvent: false },
    layers: { active: { layers: [] } },
    measure: { isActive: false },
    modal: { isOpen: false, id: null },
    map: { ui: { selected: null } },
    palettes: { rendered: {}, custom: {} },
    requestedEvents: { isLoading: false, error: null },
    requestedEventSources: { isLoading: false, error: null, response: [] },
    screenSize: { screenHeight: 800, isMobileDevice: false },
    sidebar: { activeTab: 'layers', isCollapsed: false, mobileCollapsed: false },
    ui: { isDistractionFreeModeActive: false, isKioskModeActive: false, displayStaticMap: false },
    ...overrides,
  });

  it('maps activeTab from sidebar.activeTab', () => {
    const state = makeState({ sidebar: { activeTab: 'events', isCollapsed: false, mobileCollapsed: false } });
    assert.equal(capturedMapStateToProps(state).activeTab, 'events');
  });

  it('maps activeString from compare.activeString', () => {
    const state = makeState({ compare: { active: false, activeString: 'activeB' } });
    assert.equal(capturedMapStateToProps(state).activeString, 'activeB');
  });

  it('maps isCompareMode from compare.active', () => {
    const state = makeState({ compare: { active: true, activeString: 'active' } });
    assert.equal(capturedMapStateToProps(state).isCompareMode, true);
  });

  it('maps isChartMode from charting.active', () => {
    const state = makeState({ charting: { active: true } });
    assert.equal(capturedMapStateToProps(state).isChartMode, true);
  });

  it('maps isEmbedModeActive from embed.isEmbedModeActive', () => {
    const state = makeState({ embed: { isEmbedModeActive: true } });
    assert.equal(capturedMapStateToProps(state).isEmbedModeActive, true);
  });

  it('maps isMobile from screenSize.isMobileDevice', () => {
    const state = makeState({ screenSize: { screenHeight: 800, isMobileDevice: true } });
    assert.equal(capturedMapStateToProps(state).isMobile, true);
  });

  it('maps isKioskModeActive from ui', () => {
    const state = makeState({
      ui: { isDistractionFreeModeActive: false, isKioskModeActive: true, displayStaticMap: false },
    });
    assert.equal(capturedMapStateToProps(state).isKioskModeActive, true);
  });

  it('maps isDistractionFreeModeActive from ui', () => {
    const state = makeState({
      ui: { isDistractionFreeModeActive: true, isKioskModeActive: false, displayStaticMap: false },
    });
    assert.equal(capturedMapStateToProps(state).isDistractionFreeModeActive, true);
  });

  it('maps displayStaticMap from ui.displayStaticMap', () => {
    const state = makeState({
      ui: { isDistractionFreeModeActive: false, isKioskModeActive: false, displayStaticMap: true },
    });
    assert.equal(capturedMapStateToProps(state).displayStaticMap, true);
  });

  it('maps screenHeight from screenSize.screenHeight', () => {
    const state = makeState({ screenSize: { screenHeight: 1200, isMobileDevice: false } });
    assert.equal(capturedMapStateToProps(state).screenHeight, 1200);
  });

  it('maps isLoadingEvents true when requestedEvents.isLoading is true', () => {
    const state = makeState({ requestedEvents: { isLoading: true, error: null } });
    assert.equal(capturedMapStateToProps(state).isLoadingEvents, true);
  });

  it('maps isLoadingEvents true when requestedEventSources.isLoading is true', () => {
    const state = makeState({
      requestedEventSources: { isLoading: true, error: null, response: [] },
    });
    assert.equal(capturedMapStateToProps(state).isLoadingEvents, true);
  });

  it('maps hasEventRequestError true when requestedEvents has error', () => {
    const state = makeState({ requestedEvents: { isLoading: false, error: 'network error' } });
    assert.equal(capturedMapStateToProps(state).hasEventRequestError, true);
  });

  it('maps hasEventRequestError true when requestedEventSources has error', () => {
    const state = makeState({ requestedEventSources: { isLoading: false, error: 'fail', response: [] } });
    assert.equal(capturedMapStateToProps(state).hasEventRequestError, true);
  });

  it('maps isDataDisabled from events.isAnimatingToEvent', () => {
    const state = makeState({ events: { isAnimatingToEvent: true } });
    assert.equal(capturedMapStateToProps(state).isDataDisabled, true);
  });

  it('isCollapsed uses mobileCollapsed for mobile', () => {
    const state = makeState({
      screenSize: { screenHeight: 800, isMobileDevice: true },
      sidebar: { activeTab: 'layers', isCollapsed: false, mobileCollapsed: true },
    });
    assert.equal(capturedMapStateToProps(state).isCollapsed, true);
  });

  it('isCollapsed uses sidebar.isCollapsed for desktop', () => {
    const state = makeState({ sidebar: { activeTab: 'layers', isCollapsed: true, mobileCollapsed: false } });
    assert.equal(capturedMapStateToProps(state).isCollapsed, true);
  });

  it('isCollapsed true via snapshotModalOpen', () => {
    const state = makeState({ modal: { isOpen: true, id: 'TOOLBAR_SNAPSHOT' } });
    assert.equal(capturedMapStateToProps(state).isCollapsed, true);
  });

  it('isCollapsed false when modal is open but not snapshot id', () => {
    const state = makeState({ modal: { isOpen: true, id: 'OTHER_MODAL' } });
    assert.equal(capturedMapStateToProps(state).isCollapsed, false);
  });

  it('isCollapsed true via measure.isActive', () => {
    const state = makeState({ measure: { isActive: true } });
    assert.equal(capturedMapStateToProps(state).isCollapsed, true);
  });

  it('isCollapsed true via animation.gifActive', () => {
    const state = makeState({ animation: { gifActive: true } });
    assert.equal(capturedMapStateToProps(state).isCollapsed, true);
  });

  it('numberOfLayers counts all active layers when not embed mode', () => {
    mockImplementationOnce(getAllActiveLayers, returns([{ id: 'l1', visible: true }, { id: 'l2', visible: false }]));
    const state = makeState();
    assert.equal(capturedMapStateToProps(state).numberOfLayers, 2);
  });

  it('numberOfLayers counts only visible non-Reference layers in embed mode', () => {
    mockImplementationOnce(getAllActiveLayers, returns([
      { id: 'l1', visible: true, layergroup: 'Overlays' },
      { id: 'l2', visible: false, layergroup: 'Overlays' },
      { id: 'l3', visible: true, layergroup: 'Reference' },
    ]));
    const state = makeState({ embed: { isEmbedModeActive: true } });
    assert.equal(capturedMapStateToProps(state).numberOfLayers, 1);
  });

  it('mapIsRendered is true when selectedMap.isRendered() returns true', () => {
    const mockMap = { isRendered: mock.fn(() => true) };
    const state = makeState({ map: { ui: { selected: mockMap } } });
    assert.equal(capturedMapStateToProps(state).mapIsRendered, true);
  });

  it('mapIsRendered is falsy when selectedMap is null', () => {
    const state = makeState({ map: { ui: { selected: null } } });
    assert.ok(!capturedMapStateToProps(state).mapIsRendered);
  });

  it('selectedMap comes from map.ui.selected', () => {
    const mockMap = { isRendered: mock.fn(() => false) };
    const state = makeState({ map: { ui: { selected: mockMap } } });
    assert.equal(capturedMapStateToProps(state).selectedMap, mockMap);
  });

  it('chartingModeAccessible true for qualifying layer', () => {
    const state = makeState({
      palettes: { rendered: { pal1: { maps: [{ type: 'continuous' }] } }, custom: {} },
      layers: {
        active: {
          layers: [{
            id: 'layer1', palette: { id: 'pal1' }, layerPeriod: 'Daily', disableCharting: false,
          }],
        },
      },
    });
    assert.equal(capturedMapStateToProps(state).chartingModeAccessible, true);
  });

  it('chartingModeAccessible false when no qualifying layers', () => {
    assert.equal(capturedMapStateToProps(makeState()).chartingModeAccessible, false);
  });

  it('chartingModeAccessible false when layer has disableCharting=true', () => {
    const state = makeState({
      palettes: { rendered: { pal1: { maps: [{ type: 'continuous' }] } }, custom: {} },
      layers: {
        active: {
          layers: [{
            id: 'layer1', palette: { id: 'pal1' }, layerPeriod: 'Daily', disableCharting: true,
          }],
        },
      },
    });
    assert.equal(capturedMapStateToProps(state).chartingModeAccessible, false);
  });

  it('chartingModeAccessible false when palette type is not continuous', () => {
    const state = makeState({
      palettes: { rendered: { pal1: { maps: [{ type: 'classification' }] } }, custom: {} },
      layers: {
        active: {
          layers: [{
            id: 'layer1', palette: { id: 'pal1' }, layerPeriod: 'Daily', disableCharting: false,
          }],
        },
      },
    });
    assert.equal(capturedMapStateToProps(state).chartingModeAccessible, false);
  });

  it('tabTypes.layers is always true', () => {
    assert.equal(capturedMapStateToProps(makeState()).tabTypes.layers, true);
  });

  it('tabTypes.events reflects features.naturalEvents', () => {
    const state = makeState({
      config: { features: { naturalEvents: false, smartHandoffs: true }, layers: {} },
    });
    assert.equal(capturedMapStateToProps(state).tabTypes.events, false);
  });

  it('tabTypes.download reflects features.smartHandoffs', () => {
    const state = makeState({
      config: { features: { naturalEvents: true, smartHandoffs: false }, layers: {} },
    });
    assert.equal(capturedMapStateToProps(state).tabTypes.download, false);
  });

  it('eventsSources maps from requestedEventSources.response', () => {
    const sources = [{ id: 'VIIRS' }];
    const state = makeState({
      requestedEventSources: { isLoading: false, error: null, response: sources },
    });
    assert.equal(capturedMapStateToProps(state).eventsSources, sources);
  });

  it('calls getSelectedDate with state', () => {
    const state = makeState();
    capturedMapStateToProps(state);
    assertCalledWith(getSelectedDate, state);
  });

  it('calls getFilteredEvents with state', () => {
    const state = makeState();
    capturedMapStateToProps(state);
    assertCalledWith(getFilteredEvents, state);
  });
});

// ─── mapDispatchToProps ───────────────────────────────────────────────────────

describe('mapDispatchToProps', () => {
  let dispatch;
  let mapped;

  beforeEach(() => {
    dispatch = mock.fn();
    mapped = capturedMapDispatchToProps(dispatch);
  });

  it('changeTab dispatches changeTabAction', () => {
    mapped.changeTab('events');
    assertCalledWith(changeTabAction, 'events');
    assertCalledWith(dispatch, { type: 'CHANGE_TAB', str: 'events' });
  });

  it('onTabClick does nothing when str equals activeStr', () => {
    mapped.onTabClick('events', 'events');
    assert.equal(dispatch.mock.callCount(), 0);
    assert.equal(googleTagManager.pushEvent.mock.callCount(), 0);
  });

  it('onTabClick dispatches changeTabAction and fires gtm when tab changes', () => {
    mapped.onTabClick('events', 'layers');
    assertCalledWith(googleTagManager.pushEvent, { event: 'events_tab' });
    assertCalledWith(changeTabAction, 'events');
  });

  it('collapseExpandToggle dispatches toggleSidebarCollapseAction', () => {
    mapped.collapseExpandToggle();
    assert.ok(toggleSidebarCollapseAction.mock.callCount() > 0);
    assertCalledWith(dispatch, { type: 'TOGGLE_SIDEBAR_COLLAPSE' });
  });

  it('expandSidebar dispatches expandSidebarAction', () => {
    mapped.expandSidebar();
    assert.ok(expandSidebarAction.mock.callCount() > 0);
    assertCalledWith(dispatch, { type: 'EXPAND_SIDEBAR' });
  });

  it('loadedCustomPalettes dispatches loadedCustomPalettesAction', () => {
    const customs = [{ id: 'custom1' }];
    mapped.loadedCustomPalettes(customs);
    assertCalledWith(loadedCustomPalettesAction, customs);
    assertCalledWith(dispatch, { type: 'LOADED_CUSTOM_PALETTES' });
  });

  it('requestEvents dispatches requestEventsActionCreator', () => {
    mapped.requestEvents();
    assert.ok(requestEventsActionCreator.mock.callCount() > 0);
    assertCalledWith(dispatch, { type: 'REQUEST_EVENTS' });
  });

  it('requestSources dispatches requestSourcesActionCreator', () => {
    mapped.requestSources();
    assert.ok(requestSourcesActionCreator.mock.callCount() > 0);
    assertCalledWith(dispatch, { type: 'REQUEST_SOURCES' });
  });
});
