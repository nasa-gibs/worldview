/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertDisabled, assertInDocument } from '#test/dom';
import { clearAllMocks, esModule, mockImplementationOnce, returns } from '#test/mock';
import {
  render, fireEvent, act, waitFor,
} from '@testing-library/react';

mock.module('react-redux', {
  cache: true,
  exports: {
    connect: (mapState, mapDispatch) => {
      capturedMapState = mapState;
      capturedMapDispatch = mapDispatch;
      return (Component) => Component;
    },
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: (props) => <i data-icon={String(props.icon)} />,
  },
});
mock.module('./image-download', { cache: true, exports: { default: () => <div /> } });
mock.module('./projection', { cache: true, exports: { default: () => <div /> } });
mock.module('./info', { cache: true, exports: { default: () => <div /> } });
mock.module('./share', { cache: true, exports: { default: () => <div /> } });
mock.module('./error-boundary', {
  cache: true,
  exports: { default: ({ children }) => <div>{children}</div> },
});
mock.module('../components/util/hover-tooltip', {
  cache: true,
  exports: { default: () => <span data-testid="hover-tooltip" /> },
});
mock.module('../components/image-download/notify', {
  cache: true,
  exports: { default: () => <div /> },
});
mock.module('../components/location-search/location-search', {
  cache: true,
  exports: { default: () => <div /> },
});
mock.module('../components/about/about', { cache: true, exports: { default: () => <div /> } });
mock.module('../modules/modal/actions', {
  cache: true,
  exports: {
    openCustomContent: mock.fn((id, params) => ({ type: 'OPEN_CUSTOM_CONTENT', id, params })),
    onToggle: mock.fn(() => ({ type: 'MODAL_TOGGLE' })),
    toggleAboutModal: mock.fn((isOpen) => ({ type: 'TOGGLE_ABOUT_MODAL', isOpen })),
  },
});
mock.module('../modules/ui/actions', {
  cache: true,
  exports: esModule({
    default: mock.fn(() => ({ type: 'TOGGLE_DISTRACTION_FREE' })),
  }),
});
mock.module('../modules/notifications/actions', {
  cache: true,
  exports: {
    requestNotifications: mock.fn((location) => ({ type: 'REQUEST_NOTIFICATIONS', location })),
    setNotifications: mock.fn((notifications) => ({ type: 'SET_NOTIFICATIONS', notifications })),
  },
});
mock.module('../modules/palettes/actions', {
  cache: true,
  exports: {
    clearCustomsSnapshot: mock.fn(() => ({ type: 'CLEAR_CUSTOMS_SNAPSHOT' })),
    refreshPalettes: mock.fn((palettes) => ({ type: 'REFRESH_PALETTES', palettes })),
  },
});
mock.module('../modules/map/actions', {
  cache: true,
  exports: {
    clearRotate: mock.fn(() => ({ type: 'CLEAR_ROTATE' })),
    refreshRotation: mock.fn((rotation) => ({ type: 'REFRESH_ROTATION', rotation })),
  },
});
mock.module('../modules/layers/actions', {
  cache: true,
  exports: {
    showLayers: mock.fn((layers) => ({ type: 'SHOW_LAYERS', layers })),
    hideLayers: mock.fn((layers) => ({ type: 'HIDE_LAYERS', layers })),
  },
});
mock.module('../modules/image-download/constants', {
  cache: true,
  exports: {
    notificationWarnings: {
      palette: 'palette-warning',
      rotate: 'rotate-warning',
    },
  },
});
mock.module('../modules/palettes/util', {
  cache: true,
  exports: {
    hasCustomPaletteInActiveProjection: mock.fn(() => false),
  },
});
mock.module('../modules/location-search/actions', {
  cache: true,
  exports: {
    toggleShowLocationSearch: mock.fn(() => ({ type: 'TOGGLE_SHOW_LOCATION_SEARCH' })),
    toggleDialogVisible: mock.fn((visible) => ({ type: 'TOGGLE_DIALOG_VISIBLE', visible })),
  },
});
mock.module('../modules/location-search/util', {
  cache: true,
  exports: {
    isLocationSearchFeatureEnabled: mock.fn(() => true),
  },
});
mock.module('../modules/layers/selectors', {
  cache: true,
  exports: {
    getAllActiveLayers: mock.fn(() => []),
  },
});
mock.module('../modules/image-download/util', {
  cache: true,
  exports: {
    hasNonDownloadableVisibleLayer: mock.fn(() => false),
    getNonDownloadableLayerWarning: mock.fn(() => 'non-downloadable-warning'),
    getNonDownloadableLayers: mock.fn(() => [{ id: 'bad-layer' }]),
  },
});

let capturedMapState;

let capturedMapDispatch;

const ToolbarContainer = require('./toolbar').default;

const {
  openCustomContent,
  onToggle,
  toggleAboutModal,
} = require('../modules/modal/actions');

const {
  requestNotifications: requestNotificationsAction,
  setNotifications,
} = require('../modules/notifications/actions');

const { clearCustomsSnapshot, refreshPalettes } = require('../modules/palettes/actions');

const { clearRotate, refreshRotation } = require('../modules/map/actions');

const { showLayers, hideLayers } = require('../modules/layers/actions');

const { isLocationSearchFeatureEnabled } = require('../modules/location-search/util');

const { getAllActiveLayers } = require('../modules/layers/selectors');

const { hasNonDownloadableVisibleLayer, getNonDownloadableLayers } = require('../modules/image-download/util');

const defaultProps = {
  activePalettes: {},
  config: { features: {}, parameters: {}, ui: { projections: {} } },
  faSize: '1x',
  hasCustomPalette: false,
  hasNonDownloadableLayer: false,
  isAboutOpen: false,
  isCompareActive: false,
  isChartingActive: false,
  isDistractionFreeModeActive: false,
  isKioskModeActive: false,
  isLocationSearchExpanded: false,
  isImageDownloadActive: true,
  isProjectionSwitchActive: true,
  isMobile: false,
  isRotated: false,
  modalIsOpen: false,
  notificationContentNumber: 0,
  notificationType: '',
  notify: mock.fn(() => Promise.resolve()),
  openModal: mock.fn(),
  openAboutModal: mock.fn(),
  refreshStateAfterImageDownload: mock.fn(),
  requestNotifications: mock.fn(),
  rotation: 0,
  shouldBeCollapsed: false,
  toggleDialogVisible: mock.fn(),
  toggleDistractionFreeModeAction: mock.fn(),
  toggleShowLocationSearch: mock.fn(),
  visibleLayersForProj: [],
};

const renderComponent = (props = {}) => render(
  <ToolbarContainer {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
  isLocationSearchFeatureEnabled.mock.mockImplementation(() => true);
});

describe('toolbar buttons', () => {
  it('renders all main buttons', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('#wv-share-button'));
    assertInDocument(container.querySelector('#wv-proj-button'));
    assertInDocument(container.querySelector('#wv-image-button'));
    assertInDocument(container.querySelector('#wv-info-button'));
    assertInDocument(container.querySelector('#wv-location-search-button'));
    assert.equal(container.querySelector('#wv-exit-distraction-free-mode-button'), null);
  });

  it('hides buttons and shows the exit button in distraction free mode', () => {
    const { container } = renderComponent({ isDistractionFreeModeActive: true });
    assert.equal(container.querySelector('#wv-share-button'), null);
    assert.equal(container.querySelector('#wv-proj-button'), null);
    assertInDocument(container.querySelector('#wv-exit-distraction-free-mode-button'));
  });

  it('hides the exit distraction free button in kiosk mode', () => {
    const { container } = renderComponent({
      isDistractionFreeModeActive: true,
      isKioskModeActive: true,
    });
    assert.equal(container.querySelector('#wv-exit-distraction-free-mode-button'), null);
  });

  it('exit distraction free button toggles distraction free mode', () => {
    const toggleDistractionFreeModeAction = mock.fn();
    const { container } = renderComponent({
      isDistractionFreeModeActive: true,
      toggleDistractionFreeModeAction,
    });
    fireEvent.click(container.querySelector('#wv-exit-distraction-free-mode-button'));
    assert.ok(toggleDistractionFreeModeAction.mock.callCount() > 0);
  });

  it('share button opens the share modal', () => {
    const openModal = mock.fn();
    const { container } = renderComponent({ openModal });
    fireEvent.click(container.querySelector('#wv-share-button'));
    assertCalledWith(openModal, 'TOOLBAR_SHARE', match.objectContaining({
      headerText: 'Share',
    }));
  });

  it('projection button opens the projection modal', () => {
    const openModal = mock.fn();
    const { container } = renderComponent({ openModal });
    fireEvent.click(container.querySelector('#wv-proj-button'));
    assertCalledWith(openModal, 'TOOLBAR_PROJECTION', match.anything());
  });

  it('projection button is hidden without config.ui.projections', () => {
    const { container } = renderComponent({ config: { features: {}, parameters: {} } });
    assert.equal(container.querySelector('#wv-proj-button'), null);
  });

  it('projection button is disabled when projection switching is inactive', () => {
    const { container } = renderComponent({ isProjectionSwitchActive: false });
    assertDisabled(container.querySelector('#wv-proj-button'));
  });

  it('info button opens the info modal', () => {
    const openModal = mock.fn();
    const { container } = renderComponent({ openModal });
    fireEvent.click(container.querySelector('#wv-info-button'));
    assertCalledWith(openModal, 'TOOLBAR_INFO', match.anything());
  });

  it('info button shows the notification status class', () => {
    const { container } = renderComponent({ notificationType: 'alert', notificationContentNumber: 4 });
    const btn = container.querySelector('#wv-info-button');
    assert.ok(btn.className.includes('wv-status-alert'));
    assert.equal(btn.getAttribute('data-content'), '4');
  });

  it('snapshot button is disabled when image download is inactive', () => {
    const { container } = renderComponent({ isImageDownloadActive: false });
    assertDisabled(container.querySelector('#wv-image-button'));
  });
});

describe('location search button', () => {
  it('is not rendered when the feature is disabled', () => {
    isLocationSearchFeatureEnabled.mock.mockImplementation(() => false);
    const { container } = renderComponent();
    assert.equal(container.querySelector('#wv-location-search-button'), null);
  });

  it('toggles the search bar on desktop', () => {
    const toggleShowLocationSearch = mock.fn();
    const { container } = renderComponent({ toggleShowLocationSearch });
    fireEvent.click(container.querySelector('#wv-location-search-button'));
    assert.ok(toggleShowLocationSearch.mock.callCount() > 0);
  });

  it('opens the mobile modal on mobile', () => {
    const openModal = mock.fn();
    const { container } = renderComponent({ isMobile: true, openModal });
    fireEvent.click(container.querySelector('#wv-location-search-button'));
    assertCalledWith(openModal, 'TOOLBAR_LOCATION_SEARCH_MOBILE', match.anything());
  });

  it('is hidden on desktop when search is expanded and not collapsed', () => {
    const { container } = renderComponent({ isLocationSearchExpanded: true });
    assert.equal(container.querySelector('#wv-location-search-button'), null);
  });
});

describe('snapshot workflow (openImageDownload)', () => {
  it('opens the snapshot modal directly with no special conditions', async () => {
    const openModal = mock.fn();
    const toggleDialogVisible = mock.fn();
    const refreshStateAfterImageDownload = mock.fn();
    const { container } = renderComponent({
      openModal, toggleDialogVisible, refreshStateAfterImageDownload,
    });
    await act(async () => {
      fireEvent.click(container.querySelector('#wv-image-button'));
    });
    assertCalledWith(toggleDialogVisible, false);
    assertCalledWith(openModal, 'TOOLBAR_SNAPSHOT', match.objectContaining({
      headerText: 'Take a Snapshot',
      onClose: match.any(Function),
    }));
    const { onClose } = openModal.mock.calls.at(-1).arguments[1];
    onClose();
    assertCalledWith(refreshStateAfterImageDownload, undefined, 0, null);
  });

  it('notifies before opening when palettes, rotation and layers need resets', async () => {
    const notify = mock.fn(() => Promise.resolve());
    const openModal = mock.fn();
    const refreshStateAfterImageDownload = mock.fn();
    const activePalettes = { layer: { id: 'p' } };
    const { container } = renderComponent({
      notify,
      openModal,
      refreshStateAfterImageDownload,
      hasCustomPalette: true,
      isRotated: true,
      rotation: 45,
      hasNonDownloadableLayer: true,
      activePalettes,
      visibleLayersForProj: [{ id: 'vl' }],
    });
    await act(async () => {
      fireEvent.click(container.querySelector('#wv-image-button'));
    });
    assert.equal(notify.mock.callCount(), 2);
    assertCalledWith(notify, 'rotate', clearRotate, [{ id: 'vl' }]);
    assertCalledWith(notify, 'layers', hideLayers, [{ id: 'vl' }]);
    let onClose;
    await waitFor(() => {
      ({ onClose } = openModal.mock.calls.at(-1).arguments[1]);
    });
    onClose();
    assertCalledWith(refreshStateAfterImageDownload, undefined, 45, [{ id: 'bad-layer' }]);
  });
});

describe('notification requests', () => {
  it('does not request notifications without the feature flag', () => {
    const requestNotifications = mock.fn();
    renderComponent({ requestNotifications });
    assert.equal(requestNotifications.mock.callCount(), 0);
  });

  it('requests UAT notifications on test domains', () => {
    const requestNotifications = mock.fn();
    renderComponent({
      requestNotifications,
      config: {
        features: { notification: { url: 'https://status.nasa.gov' } },
        parameters: {},
      },
    });
    // jsdom origin is localhost, a test domain
    assertCalledWith(requestNotifications, 'https://status.nasa.gov?client=Worldview%20(UAT)');
  });

  it('uses mock alerts parameter when configured', () => {
    const requestNotifications = mock.fn();
    renderComponent({
      requestNotifications,
      config: {
        features: { notification: { url: 'https://status.nasa.gov' } },
        parameters: { mockAlerts: 'all' },
      },
    });
    assertCalledWith(requestNotifications, 'mock/notify_all.json');
  });

  it('uses notificationURL parameter when configured', () => {
    const requestNotifications = mock.fn();
    renderComponent({
      requestNotifications,
      config: {
        features: { notification: { url: 'https://status.nasa.gov' } },
        parameters: { notificationURL: 'custom.domain' },
      },
    });
    assertCalledWith(requestNotifications, 'https://status.nasa.gov?domain=custom.domain');
  });
});

describe('about modal lifecycle', () => {
  it('opens the about modal on mount when isAboutOpen', () => {
    const openAboutModal = mock.fn();
    renderComponent({ isAboutOpen: true, openAboutModal });
    assert.ok(openAboutModal.mock.callCount() > 0);
  });

  it('re-opens the about modal when the modal open state changes', () => {
    const openAboutModal = mock.fn();
    const { rerender } = renderComponent({ isAboutOpen: true, openAboutModal });
    openAboutModal.mock.resetCalls();
    rerender(
      <ToolbarContainer
        {...defaultProps}
        isAboutOpen
        openAboutModal={openAboutModal}
        modalIsOpen
      />,
    );
    assert.ok(openAboutModal.mock.callCount() > 0);
  });
});

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    animation: { gifActive: false },
    compare: { active: false, activeString: 'active' },
    charting: { active: false },
    events: { isAnimatingToEvent: false },
    locationSearch: { isExpanded: false },
    map: { rotation: 0, ui: { selected: {} } },
    measure: { isActive: false },
    modal: { isOpen: false, id: null },
    modalAbout: { isOpen: false },
    notifications: { numberUnseen: 2, type: 'alert' },
    palettes: { active: { p: 1 } },
    proj: { id: 'geographic' },
    screenSize: { isMobileDevice: false },
    sidebar: { activeTab: 'layers' },
    ui: { isDistractionFreeModeActive: false, isKioskModeActive: false },
    config: { features: {} },
    ...overrides,
  });

  it('maps toolbar state for desktop', () => {
    const result = capturedMapState(makeState());
    assert.equal(result.faSize, '1x');
    assert.equal(result.isImageDownloadActive, true);
    assert.equal(result.isProjectionSwitchActive, true);
    assert.equal(result.isRotated, false);
    assert.equal(result.notificationType, 'alert');
    assert.equal(result.notificationContentNumber, 2);
    assert.equal(result.shouldBeCollapsed, false);
    assert.ok(getAllActiveLayers.mock.callCount() > 0);
    assert.ok(hasNonDownloadableVisibleLayer.mock.callCount() > 0);
  });

  it('uses 2x icons on mobile', () => {
    const result = capturedMapState(makeState({ screenSize: { isMobileDevice: true } }));
    assert.equal(result.faSize, '2x');
  });

  it('disables image download in compare mode', () => {
    const result = capturedMapState(makeState({ compare: { active: true, activeString: 'active' } }));
    assert.equal(result.isImageDownloadActive, false);
  });

  it('disables image download when the download tab is active', () => {
    const result = capturedMapState(makeState({ sidebar: { activeTab: 'download' } }));
    assert.equal(result.isImageDownloadActive, false);
  });

  it('disables projection switching while animating to an event', () => {
    const result = capturedMapState(makeState({ events: { isAnimatingToEvent: true } }));
    assert.equal(result.isProjectionSwitchActive, false);
  });

  it('collapses when the snapshot modal is open', () => {
    const result = capturedMapState(makeState({ modal: { isOpen: true, id: 'TOOLBAR_SNAPSHOT' } }));
    assert.equal(result.shouldBeCollapsed, true);
  });

  it('detects rotation', () => {
    const result = capturedMapState(makeState({ map: { rotation: 30, ui: { selected: {} } } }));
    assert.equal(result.isRotated, true);
    assert.equal(result.rotation, 30);
  });
});

describe('mapDispatchToProps', () => {
  let dispatch;
  let props;
  beforeEach(() => {
    dispatch = mock.fn();
    props = capturedMapDispatch(dispatch);
  });

  it('toggleDistractionFreeModeAction dispatches the toggle', () => {
    props.toggleDistractionFreeModeAction();
    assertCalledWith(dispatch, { type: 'TOGGLE_DISTRACTION_FREE' });
  });

  it('toggleDialogVisible dispatches visibility', () => {
    props.toggleDialogVisible(false);
    assertCalledWith(dispatch, { type: 'TOGGLE_DIALOG_VISIBLE', visible: false });
  });

  it('toggleShowLocationSearch dispatches the toggle', () => {
    props.toggleShowLocationSearch();
    assertCalledWith(dispatch, { type: 'TOGGLE_SHOW_LOCATION_SEARCH' });
  });

  it('refreshStateAfterImageDownload restores palettes, rotation and layers', () => {
    props.refreshStateAfterImageDownload({ p: 1 }, 99, [{ id: 'l' }]);
    assertCalledWith(refreshPalettes, { p: 1 });
    assertCalledWith(refreshRotation, 99);
    assertCalledWith(showLayers, [{ id: 'l' }]);
    assert.equal(dispatch.mock.callCount(), 3);
  });

  it('refreshStateAfterImageDownload skips falsy values', () => {
    props.refreshStateAfterImageDownload(undefined, 0, null);
    assert.equal(dispatch.mock.callCount(), 0);
  });

  it('openModal dispatches openCustomContent', () => {
    props.openModal('SOME_KEY', { a: 1 });
    assertCalledWith(openCustomContent, 'SOME_KEY', { a: 1 });
  });

  it('openAboutModal opens the about modal and toggles on close', () => {
    props.openAboutModal();
    assertCalledWith(openCustomContent, 'ABOUT_MODAL', match.objectContaining({
      headerText: 'About',
    }));
    const { onClose } = openCustomContent.mock.calls.at(-1).arguments[1];
    onClose();
    assertCalledWith(toggleAboutModal, false);
  });

  it('notify opens a confirmation modal and resolves on accept', async () => {
    const promise = props.notify('palette', clearCustomsSnapshot, []);
    assertCalledWith(openCustomContent, 'image_download_notify_palette', match.objectContaining({
      headerText: 'Notify',
    }));
    const { bodyComponentProps } = openCustomContent.mock.calls.at(-1).arguments[1];
    assert.equal(bodyComponentProps.bodyText, 'palette-warning');
    bodyComponentProps.cancel();
    assert.ok(onToggle.mock.callCount() > 0);
    bodyComponentProps.accept();
    assert.ok(clearCustomsSnapshot.mock.callCount() > 0);
    await promise;
  });

  it('notify uses the non-downloadable layer warning for layer type', () => {
    props.notify('layers', hideLayers, [{ id: 'vl' }]);
    const { bodyComponentProps } = openCustomContent.mock.calls.at(-1).arguments[1];
    assertCalledWith(getNonDownloadableLayers, [{ id: 'vl' }], true);
    assert.equal(bodyComponentProps.bodyText, 'non-downloadable-warning');
    bodyComponentProps.accept();
    assertCalledWith(hideLayers, [{ id: 'bad-layer' }]);
  });

  it('requestNotifications dispatches and stores returned notifications', async () => {
    mockImplementationOnce(dispatch, returns(Promise.resolve('{"notifications": [{"id": 1}]}')));
    props.requestNotifications('some/url');
    assertCalledWith(requestNotificationsAction, 'some/url');
    await waitFor(() => {
      assertCalledWith(setNotifications, [{ id: 1 }]);
    });
  });

  it('requestNotifications ignores responses without notifications', async () => {
    mockImplementationOnce(dispatch, returns(Promise.resolve('{}')));
    props.requestNotifications('some/url');
    await act(async () => {});
    assert.equal(setNotifications.mock.callCount(), 0);
  });
});
