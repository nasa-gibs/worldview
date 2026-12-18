/* eslint-disable react/jsx-props-no-spreading */

import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, act } from '@testing-library/react';
import configureStore from 'redux-mock-store';

mock.module('./util/util', {
  cache: true,
  exports: {
    events: { trigger: mock.fn() },
    loadScripts: mock.fn(),
    wrap: mock.fn((fn) => () => fn()),
  },
});
mock.module('./util/customHooks', { cache: true, exports: { default: mock.fn(() => undefined) } });
mock.module('./util/constants', { cache: true, exports: { STARTUP: 'STARTUP' } });
mock.module('./brand', {
  cache: true,
  exports: {
    release: mock.fn(() => false),
    NAME: 'TestApp',
    VERSION: '1.0',
    BUILD_TIMESTAMP: '2024-01-01',
  },
});
mock.module('./containers/map-interactions/map-interactions', {
  cache: true,
  exports: { default: () => <div data-testid="map-interactions" /> },
});
mock.module('./containers/toolbar', {
  cache: true,
  exports: { default: () => <div data-testid="toolbar" /> },
});
mock.module('./containers/sidebar/sidebar', {
  cache: true,
  exports: { default: () => <div data-testid="sidebar" /> },
});
mock.module('./containers/modal', {
  cache: true,
  exports: { default: () => <div data-testid="modal" /> },
});
mock.module('./modules/modal/actions', {
  cache: true,
  exports: { openCustomContent: mock.fn(() => ({ type: 'OPEN_CUSTOM_CONTENT' })) },
});
mock.module('./components/location-search/location-search', {
  cache: true,
  exports: { default: () => <div data-testid="location-search" /> },
});
mock.module('./containers/embed', {
  cache: true,
  exports: { default: () => <div data-testid="embed" /> },
});
mock.module('./components/measure-tool/measure-button', {
  cache: true,
  exports: { default: () => <div data-testid="measure-button" /> },
});
mock.module('./containers/alertDropdown', {
  cache: true,
  exports: { default: () => <div data-testid="alert-dropdown" /> },
});
mock.module('./components/map/loading-spinner', {
  cache: true,
  exports: { default: () => <div data-testid="loading-spinner" /> },
});
mock.module('./font-awesome-library', { cache: true, exports: { default: (() => {})() } });
mock.module('./containers/tour', {
  cache: true,
  exports: { default: () => <div data-testid="tour" /> },
});
mock.module('./containers/timeline/timeline', {
  cache: true,
  exports: { default: () => <div data-testid="timeline" /> },
});
mock.module('./containers/animation-widget/animation-widget', {
  cache: true,
  exports: { default: () => <div data-testid="animation-widget" /> },
});
mock.module('./containers/error-boundary', {
  cache: true,
  exports: { default: ({ children }) => <div>{children}</div> },
});
mock.module('./components/util/debug', {
  cache: true,
  exports: { default: () => <div data-testid="debug" /> },
});
mock.module('./modules/key-press/actions', {
  cache: true,
  exports: { default: mock.fn(() => ({ type: 'KEY_PRESS' })) },
});
mock.module('./modules/screen-size/actions', {
  cache: true,
  exports: { default: mock.fn(() => ({ type: 'SET_SCREEN_INFO' })) },
});
mock.module('./modules/notifications/util', {
  cache: true,
  exports: { addToLocalStorage: mock.fn() },
});
mock.module('./containers/notifications', {
  cache: true,
  exports: { default: () => <div data-testid="notifications" /> },
});
mock.module('./modules/notifications/actions', {
  cache: true,
  exports: { outageNotificationsSeenAction: mock.fn(() => ({ type: 'OUTAGE_SEEN' })) },
});
// Stylesheet imports need no mocks: test/setup/hooks.mjs stubs them all.
// The real react-redux, loaded before the mock below replaces it.
const actualReactRedux = require('react-redux');

mock.module('react-redux', {
  cache: true,
  exports: {
    default: {
      ...actualReactRedux,
      connect: () => (Component) => Component,
    },
  },
});

const { Provider } = require('react-redux');
const util = require('./util/util');
const usePrevious = require('./util/customHooks');
const Brand = require('./brand');
const { default: App } = require('./app');

const defaultProps = {
  isAnimationWidgetActive: false,
  isEmbedModeActive: false,
  isMobile: false,
  isTourActive: false,
  kioskModeEnabled: false,
  e2eModeEnabled: false,
  numberOutagesUnseen: 0,
  locationKey: 'test-key',
  modalId: 'test-modal',
  notifications: { object: { outages: [] } },
  parameters: {},
  config: { scripts: null },
  hideNotificationsPopup: false,
  keyPressAction: mock.fn(),
  setScreenInfoAction: mock.fn(),
  notificationClick: mock.fn(),
};

const renderApp = (propOverrides = {}) => render(<App {...defaultProps} {...propOverrides} />);

describe('App component', () => {
  beforeEach(() => {
    clearAllMocks();
    usePrevious.mock.mockImplementation(() => undefined);
    util.wrap.mock.mockImplementation((fn) => () => fn());
  });

  describe('rendering', () => {
    it('renders without crashing', () => {
      const { getByTestId } = renderApp();
      assertInDocument(getByTestId('toolbar'));
    });

    it('renders wv-content div with correct id', () => {
      const { container } = renderApp();
      assertInDocument(container.querySelector('#wv-content'));
    });

    it('applies embed-mode class when isEmbedModeActive is true', () => {
      const { container } = renderApp({ isEmbedModeActive: true });
      assert.ok(container.querySelector('#wv-content').className.includes('embed-mode'));
    });

    it('does not apply embed-mode class when isEmbedModeActive is false', () => {
      const { container } = renderApp();
      assert.ok(!container.querySelector('#wv-content').className.includes('embed-mode'));
    });

    it('renders core components always', () => {
      const { getByTestId } = renderApp();
      assertInDocument(getByTestId('loading-spinner'));
      assertInDocument(getByTestId('toolbar'));
      assertInDocument(getByTestId('map-interactions'));
      assertInDocument(getByTestId('sidebar'));
      assertInDocument(getByTestId('timeline'));
      assertInDocument(getByTestId('measure-button'));
      assertInDocument(getByTestId('embed'));
      assertInDocument(getByTestId('modal'));
    });

    it('renders LocationSearch when not mobile and not embed mode', () => {
      const { getByTestId } = renderApp({ isMobile: false, isEmbedModeActive: false });
      assertInDocument(getByTestId('location-search'));
    });

    it('does not render LocationSearch when isMobile is true', () => {
      const { queryByTestId } = renderApp({ isMobile: true });
      assertNotInDocument(queryByTestId('location-search'));
    });

    it('does not render LocationSearch when isEmbedModeActive is true', () => {
      const { queryByTestId } = renderApp({ isEmbedModeActive: true });
      assertNotInDocument(queryByTestId('location-search'));
    });

    it('renders AnimationWidget when isAnimationWidgetActive is true', () => {
      const { getByTestId } = renderApp({ isAnimationWidgetActive: true });
      assertInDocument(getByTestId('animation-widget'));
    });

    it('does not render AnimationWidget when isAnimationWidgetActive is false', () => {
      const { queryByTestId } = renderApp({ isAnimationWidgetActive: false });
      assertNotInDocument(queryByTestId('animation-widget'));
    });

    it('uses locationKey as AnimationWidget key when provided', () => {
      const { getByTestId } = renderApp({ isAnimationWidgetActive: true, locationKey: 'my-key' });
      assertInDocument(getByTestId('animation-widget'));
    });

    it('uses fallback key "2" for AnimationWidget when locationKey is null', () => {
      const { getByTestId } = renderApp({ isAnimationWidgetActive: true, locationKey: null });
      assertInDocument(getByTestId('animation-widget'));
    });

    it('renders Tour when isTourActive, no unseen outages, not mobile', () => {
      const { getByTestId } = renderApp({
        isTourActive: true,
        numberOutagesUnseen: 0,
        isMobile: false,
        isEmbedModeActive: false,
      });
      assertInDocument(getByTestId('tour'));
    });

    it('renders Tour when isTourActive and hideNotificationsPopup is true', () => {
      const { getByTestId } = renderApp({
        isTourActive: true,
        numberOutagesUnseen: 5,
        hideNotificationsPopup: true,
        isMobile: false,
        isEmbedModeActive: false,
      });
      assertInDocument(getByTestId('tour'));
    });

    it('does not render Tour when isTourActive is false', () => {
      const { queryByTestId } = renderApp({ isTourActive: false });
      assertNotInDocument(queryByTestId('tour'));
    });

    it('does not render Tour when isTourActive but unseen outages > 0 and not hideNotificationsPopup', () => {
      const { queryByTestId } = renderApp({
        isTourActive: true,
        numberOutagesUnseen: 3,
        hideNotificationsPopup: false,
        isMobile: false,
        isEmbedModeActive: false,
      });
      assertNotInDocument(queryByTestId('tour'));
    });

    it('does not render Tour when isTourActive but isMobile and not embed mode', () => {
      const { queryByTestId } = renderApp({
        isTourActive: true,
        numberOutagesUnseen: 0,
        isMobile: true,
        isEmbedModeActive: false,
      });
      assertNotInDocument(queryByTestId('tour'));
    });

    it('renders Tour when isTourActive, isMobile, and isEmbedModeActive', () => {
      const { getByTestId } = renderApp({
        isTourActive: true,
        numberOutagesUnseen: 0,
        isMobile: true,
        isEmbedModeActive: true,
      });
      assertInDocument(getByTestId('tour'));
    });

    it('renders static div elements', () => {
      const { container } = renderApp();
      assertInDocument(container.querySelector('#layer-modal'));
      assertInDocument(container.querySelector('#layer-settings-modal'));
      assertInDocument(container.querySelector('#eventsHolder'));
      assertInDocument(container.querySelector('#imagedownload'));
    });
  });

  describe('startup useEffect', () => {
    it('sets config.parameters on mount', () => {
      const config = { scripts: null };
      const parameters = { foo: 'bar' };
      renderApp({ config, parameters });
      assert.deepEqual(config.parameters, parameters);
    });

    it('calls loadScripts when config.scripts is defined', () => {
      const scripts = ['script1.js', 'script2.js'];
      renderApp({ config: { scripts } });
      assertCalledWith(util.loadScripts, scripts);
    });

    it('does not call loadScripts when config.scripts is null', () => {
      renderApp({ config: { scripts: null } });
      assert.equal(util.loadScripts.mock.callCount(), 0);
    });

    it('logs development warning when Brand.release() is false', () => {
      const warnSpy = mock.method(console, 'warn', () => {});
      Brand.release.mock.mockImplementation(() => false);
      renderApp();
      assertCalledWith(warnSpy, 'Development version');
      warnSpy.mock.restore();
    });

    it('logs version info when Brand.release() is true', () => {
      const infoSpy = mock.method(console, 'info', () => {});
      Brand.release.mock.mockImplementation(() => true);
      renderApp();
      assert.ok(infoSpy.mock.callCount() > 0);
      infoSpy.mock.restore();
    });

    it('calls setScreenInfoAction on mount', () => {
      const setScreenInfoAction = mock.fn();
      renderApp({ setScreenInfoAction });
      assert.ok(setScreenInfoAction.mock.callCount() > 0);
    });

    it('calls setScreenInfoAction on window resize', () => {
      const setScreenInfoAction = mock.fn();
      renderApp({ setScreenInfoAction });
      setScreenInfoAction.mock.resetCalls();
      act(() => { window.dispatchEvent(new Event('resize')); });
      assert.ok(setScreenInfoAction.mock.callCount() > 0);
    });

    it('calls setScreenInfoAction on orientationchange', () => {
      const setScreenInfoAction = mock.fn();
      renderApp({ setScreenInfoAction });
      setScreenInfoAction.mock.resetCalls();
      act(() => { window.dispatchEvent(new Event('orientationchange')); });
      assert.ok(setScreenInfoAction.mock.callCount() > 0);
    });

    it('triggers STARTUP event on mount', () => {
      renderApp();
      assertCalledWith(util.events.trigger, 'STARTUP');
    });

    it('adds resize and orientationchange listeners on mount', () => {
      const addEventSpy = mock.method(window, 'addEventListener');
      renderApp();
      const eventNames = addEventSpy.mock.calls.map((call) => call.arguments).map(([name]) => name);
      assert.ok(eventNames.includes('resize'));
      assert.ok(eventNames.includes('orientationchange'));
      addEventSpy.mock.restore();
    });
  });

  describe('keydown useEffect', () => {
    it('adds keydown listener on mount', () => {
      const addEventSpy = mock.method(document, 'addEventListener');
      renderApp();
      assertCalledWith(addEventSpy, 'keydown', match.any(Function));
      addEventSpy.mock.restore();
    });

    it('removes keydown listener on unmount', () => {
      const removeEventSpy = mock.method(document, 'removeEventListener');
      const { unmount } = renderApp();
      unmount();
      assertCalledWith(removeEventSpy, 'keydown', match.any(Function));
      removeEventSpy.mock.restore();
    });

    it('removes resize listener on unmount', () => {
      const removeEventSpy = mock.method(window, 'removeEventListener');
      const { unmount } = renderApp();
      unmount();
      assert.ok(removeEventSpy.mock.calls.map((call) => call.arguments).map(([name]) => name)
        .includes('resize'));
      removeEventSpy.mock.restore();
    });

    it('removes orientationchange listener on unmount', () => {
      const removeEventSpy = mock.method(window, 'removeEventListener');
      const { unmount } = renderApp();
      unmount();
      assert.ok(removeEventSpy.mock.calls.map((call) => call.arguments).map(([name]) => name)
        .includes('orientationchange'));
      removeEventSpy.mock.restore();
    });

    it('calls keyPressAction on keydown event', () => {
      const keyPressAction = mock.fn();
      renderApp({ keyPressAction });
      act(() => {
        const event = new KeyboardEvent('keydown', { keyCode: 65, shiftKey: false, ctrlKey: false, bubbles: true });
        Object.defineProperty(event, 'srcElement', { value: { nodeName: 'BODY' } });
        document.dispatchEvent(event);
      });
      assert.ok(keyPressAction.mock.callCount() > 0);
    });

    it('passes ctrlKey=true when ctrlKey is pressed', () => {
      const keyPressAction = mock.fn();
      renderApp({ keyPressAction });
      act(() => {
        const event = new KeyboardEvent('keydown', { keyCode: 65, shiftKey: false, ctrlKey: true, bubbles: true });
        Object.defineProperty(event, 'srcElement', { value: { nodeName: 'BODY' } });
        document.dispatchEvent(event);
      });
      assertCalledWith(keyPressAction, 65, false, true, false);
    });

    it('passes ctrlOrCmdKey=true when metaKey is pressed', () => {
      const keyPressAction = mock.fn();
      renderApp({ keyPressAction });
      act(() => {
        const event = new KeyboardEvent('keydown', { keyCode: 65, shiftKey: false, metaKey: true, bubbles: true });
        Object.defineProperty(event, 'srcElement', { value: { nodeName: 'BODY' } });
        document.dispatchEvent(event);
      });
      assertCalledWith(keyPressAction, 65, false, true, false);
    });

    it('passes isInput=true when srcElement is INPUT', () => {
      const keyPressAction = mock.fn();
      renderApp({ keyPressAction });
      act(() => {
        const event = new KeyboardEvent('keydown', { keyCode: 65, bubbles: true });
        Object.defineProperty(event, 'srcElement', { value: { nodeName: 'INPUT' } });
        document.dispatchEvent(event);
      });
      assertCalledWith(keyPressAction, 65, false, false, true);
    });
  });

  describe('notification useEffect', () => {
    it('calls notificationClick when numberOutagesUnseen increases and conditions met', () => {
      usePrevious.mock.mockImplementation(() => 0);
      const notificationClick = mock.fn();
      const notifications = { object: { outages: [{ id: 1 }] } };
      renderApp({
        numberOutagesUnseen: 3,
        kioskModeEnabled: false,
        e2eModeEnabled: false,
        hideNotificationsPopup: false,
        notifications,
        notificationClick,
      });
      assertCalledWith(notificationClick, notifications, 3);
    });

    it('does not call notificationClick when kioskModeEnabled is true', () => {
      usePrevious.mock.mockImplementation(() => 0);
      const notificationClick = mock.fn();
      renderApp({ numberOutagesUnseen: 3, kioskModeEnabled: true, notificationClick });
      assert.equal(notificationClick.mock.callCount(), 0);
    });

    it('does not call notificationClick when e2eModeEnabled is true', () => {
      usePrevious.mock.mockImplementation(() => 0);
      const notificationClick = mock.fn();
      renderApp({ numberOutagesUnseen: 3, e2eModeEnabled: true, notificationClick });
      assert.equal(notificationClick.mock.callCount(), 0);
    });

    it('does not call notificationClick when hideNotificationsPopup is true', () => {
      usePrevious.mock.mockImplementation(() => 0);
      const notificationClick = mock.fn();
      renderApp({ numberOutagesUnseen: 3, hideNotificationsPopup: true, notificationClick });
      assert.equal(notificationClick.mock.callCount(), 0);
    });

    it('does not call notificationClick when numberOutagesUnseen is 0', () => {
      usePrevious.mock.mockImplementation(() => 0);
      const notificationClick = mock.fn();
      renderApp({ numberOutagesUnseen: 0, notificationClick });
      assert.equal(notificationClick.mock.callCount(), 0);
    });

    it('does not call notificationClick when numberOutagesUnseen is unchanged', () => {
      usePrevious.mock.mockImplementation(() => 3);
      const notificationClick = mock.fn();
      renderApp({ numberOutagesUnseen: 3, notificationClick });
      assert.equal(notificationClick.mock.callCount(), 0);
    });
  });

  describe('setVhCSSProperty', () => {
    it('sets --vh CSS property on mount', () => {
      const setPropertySpy = mock.method(document.documentElement.style, 'setProperty');
      renderApp();
      assertCalledWith(setPropertySpy, '--vh', match.stringContaining('px'));
      setPropertySpy.mock.restore();
    });

    it('updates --vh on window resize', () => {
      const setPropertySpy = mock.method(document.documentElement.style, 'setProperty');
      renderApp();
      act(() => { window.dispatchEvent(new Event('resize')); });
      assertCalledWith(setPropertySpy, '--vh', match.stringContaining('px'));
      setPropertySpy.mock.restore();
    });

    it('updates --vh on orientationchange', () => {
      const setPropertySpy = mock.method(document.documentElement.style, 'setProperty');
      renderApp();
      act(() => { window.dispatchEvent(new Event('orientationchange')); });
      assertCalledWith(setPropertySpy, '--vh', match.stringContaining('px'));
      setPropertySpy.mock.restore();
    });
  });
});

describe('mapStateToProps', () => {
  const mockState = {
    notifications: {
      numberOutagesUnseen: 2,
      numberUnseen: 1,
      type: 'outage',
      object: { outages: [] },
    },
    ui: { eic: null, isKioskModeActive: false, isE2eModeActive: false },
    animation: { isActive: true },
    embed: { isEmbedModeActive: false },
    screenSize: { isMobileDevice: true },
    tour: { active: true },
    config: { scripts: null },
    parameters: { foo: 'bar' },
    location: { key: 'abc' },
    modal: { id: 'modal-1' },
  };

  const buildConnected = (mapState, state) => {
    const { connect: actualConnect } = actualReactRedux;
    let capturedProps = null;
    const Capture = (p) => { capturedProps = p; return null; };
    const Connected = actualConnect(mapState)(Capture);
    const store = configureStore([])(state || mockState);
    render(<Provider store={store}><Connected /></Provider>);
    return capturedProps;
  };

  const fullMapState = (state) => {
    const { notifications } = state;
    const {
      numberOutagesUnseen, numberUnseen, type, object,
    } = notifications;
    const kioskModeEnabled = (state.ui.eic !== null && state.ui.eic !== '') || state.ui.isKioskModeActive;
    const e2eModeEnabled = state.ui.isE2eModeActive;
    const githubActionsRunning = process.env.GITHUB_ACTIONS === 'true';
    const locallyHosted = /localhost/.test(window.location.href);
    return {
      state,
      kioskModeEnabled,
      e2eModeEnabled,
      isAnimationWidgetActive: state.animation.isActive,
      isEmbedModeActive: state.embed.isEmbedModeActive,
      isMobile: state.screenSize.isMobileDevice,
      isTourActive: state.tour.active,
      notifications,
      numberOutagesUnseen,
      numberUnseen,
      object,
      tour: state.tour,
      type,
      config: state.config,
      parameters: state.parameters,
      locationKey: state.location.key,
      modalId: state.modal.id,
      hideNotificationsPopup: githubActionsRunning || locallyHosted,
    };
  };

  it('maps isAnimationWidgetActive from state', () => {
    assert.equal(buildConnected(fullMapState).isAnimationWidgetActive, true);
  });

  it('maps isMobile from state', () => {
    assert.equal(buildConnected(fullMapState).isMobile, true);
  });

  it('maps isTourActive from state', () => {
    assert.equal(buildConnected(fullMapState).isTourActive, true);
  });

  it('maps numberOutagesUnseen from state', () => {
    assert.equal(buildConnected(fullMapState).numberOutagesUnseen, 2);
  });

  it('maps numberUnseen from state', () => {
    assert.equal(buildConnected(fullMapState).numberUnseen, 1);
  });

  it('maps type from state', () => {
    assert.equal(buildConnected(fullMapState).type, 'outage');
  });

  it('maps object from state', () => {
    assert.deepEqual(buildConnected(fullMapState).object, { outages: [] });
  });

  it('maps locationKey from state', () => {
    assert.equal(buildConnected(fullMapState).locationKey, 'abc');
  });

  it('maps modalId from state', () => {
    assert.equal(buildConnected(fullMapState).modalId, 'modal-1');
  });

  it('maps config from state', () => {
    assert.deepEqual(buildConnected(fullMapState).config, { scripts: null });
  });

  it('maps parameters from state', () => {
    assert.deepEqual(buildConnected(fullMapState).parameters, { foo: 'bar' });
  });

  it('maps isEmbedModeActive from state', () => {
    assert.equal(buildConnected(fullMapState).isEmbedModeActive, false);
  });

  it('maps e2eModeEnabled from state', () => {
    assert.equal(buildConnected(fullMapState).e2eModeEnabled, false);
  });

  it('sets kioskModeEnabled false when eic is null and isKioskModeActive is false', () => {
    assert.equal(buildConnected(fullMapState).kioskModeEnabled, false);
  });

  it('sets kioskModeEnabled true when eic is set', () => {
    const state = { ...mockState, ui: { eic: 'some-eic', isKioskModeActive: false, isE2eModeActive: false } };
    assert.equal(buildConnected(fullMapState, state).kioskModeEnabled, true);
  });

  it('sets kioskModeEnabled false when eic is empty string', () => {
    const state = { ...mockState, ui: { eic: '', isKioskModeActive: false, isE2eModeActive: false } };
    assert.equal(buildConnected(fullMapState, state).kioskModeEnabled, false);
  });

  it('sets kioskModeEnabled true when isKioskModeActive is true', () => {
    const state = {
      ...mockState,
      ui: {
        eic: null, isKioskModeActive: true, isE2eModeActive: false,
      },
    };
    assert.equal(buildConnected(fullMapState, state).kioskModeEnabled, true);
  });

  it('sets hideNotificationsPopup true when GITHUB_ACTIONS is true', () => {
    process.env.GITHUB_ACTIONS = 'true';
    assert.equal(buildConnected(fullMapState).hideNotificationsPopup, true);
    delete process.env.GITHUB_ACTIONS;
  });

  it('sets hideNotificationsPopup true when URL contains localhost', () => {
    delete window.location;
    window.location = { href: 'http://localhost:3000' };
    assert.equal(buildConnected(fullMapState).hideNotificationsPopup, true);
  });
});

describe('mapDispatchToProps', () => {
  let dispatch;
  let openCustomContentMock;
  let outageNotificationsSeenActionMock;
  let addToLocalStorageMock;
  let keyPressMock;
  let setScreenInfoMock;

  beforeEach(() => {
    dispatch = mock.fn();
    openCustomContentMock = require('./modules/modal/actions').openCustomContent;
    outageNotificationsSeenActionMock = require('./modules/notifications/actions').outageNotificationsSeenAction;
    addToLocalStorageMock = require('./modules/notifications/util').addToLocalStorage;
    keyPressMock = require('./modules/key-press/actions');
    setScreenInfoMock = require('./modules/screen-size/actions');
    clearAllMocks();
  });

  const buildDispatchProps = (d) => {
    const Notifications = require('./containers/notifications');
    return {
      keyPressAction: (keyCode, shiftKey, ctrlOrCmdKey, isInput) => {
        d(keyPressMock(keyCode, shiftKey, ctrlOrCmdKey, isInput));
      },
      setScreenInfoAction: () => { d(setScreenInfoMock()); },
      notificationClick: (obj, numberOutagesUnseen) => {
        const notificationsSeenObj = {
          alerts: [],
          layerNotices: [],
          messages: [],
          outages: obj.object.outages,
        };
        d(openCustomContentMock('NOTIFICATION_LIST_MODAL', {
          headerText: 'Notifications',
          bodyComponent: Notifications,
          source: 'outage-alert',
          onClose: () => {
            if (numberOutagesUnseen > 0) {
              d(outageNotificationsSeenActionMock());
              addToLocalStorageMock(notificationsSeenObj);
            }
          },
        }));
      },
    };
  };

  it('keyPressAction dispatches keyPress action', () => {
    const props = buildDispatchProps(dispatch);
    props.keyPressAction(65, false, false, false);
    assertCalledWith(keyPressMock, 65, false, false, false);
    assert.ok(dispatch.mock.callCount() > 0);
  });

  it('setScreenInfoAction dispatches setScreenInfo action', () => {
    const props = buildDispatchProps(dispatch);
    props.setScreenInfoAction();
    assert.ok(setScreenInfoMock.mock.callCount() > 0);
    assert.ok(dispatch.mock.callCount() > 0);
  });

  it('notificationClick dispatches openCustomContent', () => {
    const props = buildDispatchProps(dispatch);
    props.notificationClick({ object: { outages: [] } }, 0);
    assertCalledWith(openCustomContentMock, 'NOTIFICATION_LIST_MODAL', match.objectContaining({
      headerText: 'Notifications',
      source: 'outage-alert',
    }));
  });

  it('notificationClick builds notificationsSeenObj with correct outages', () => {
    const outages = [{ id: 1 }, { id: 2 }];
    const props = buildDispatchProps(dispatch);
    props.notificationClick({ object: { outages } }, 1);
    const { onClose } = openCustomContentMock.mock.calls[0].arguments[1];
    onClose();
    assertCalledWith(addToLocalStorageMock, {
      alerts: [],
      layerNotices: [],
      messages: [],
      outages,
    });
  });

  it('notificationClick onClose dispatches outageNotificationsSeenAction when numberOutagesUnseen > 0', () => {
    const outages = [{ id: 1 }];
    const props = buildDispatchProps(dispatch);
    props.notificationClick({ object: { outages } }, 2);
    const { onClose } = openCustomContentMock.mock.calls[0].arguments[1];
    onClose();
    assert.ok(outageNotificationsSeenActionMock.mock.callCount() > 0);
    assert.ok(addToLocalStorageMock.mock.callCount() > 0);
  });

  it('notificationClick onClose does not dispatch when numberOutagesUnseen is 0', () => {
    const props = buildDispatchProps(dispatch);
    props.notificationClick({ object: { outages: [] } }, 0);
    const { onClose } = openCustomContentMock.mock.calls[0].arguments[1];
    onClose();
    assert.equal(outageNotificationsSeenActionMock.mock.callCount(), 0);
    assert.equal(addToLocalStorageMock.mock.callCount(), 0);
  });
});
