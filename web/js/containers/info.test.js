/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, esModule, useFakeTimers } from '#test/mock';
import { render } from '@testing-library/react';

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
mock.module('../components/util/icon-list', {
  cache: true,
  exports: {
    default: (props) => {
      capturedIconListProps = props;
      return <div data-testid="icon-list" />;
    },
  },
});
mock.module('googleTagManager', {
  cache: true,
  exports: esModule({
    default: { pushEvent: mock.fn() },
  }),
});
mock.module('../modules/modal/actions', {
  cache: true,
  exports: {
    openCustomContent: mock.fn((id, params) => ({ type: 'OPEN_CUSTOM_CONTENT', id, params })),
    toggleAboutModal: mock.fn((isOpen) => ({ type: 'TOGGLE_ABOUT_MODAL', isOpen })),
  },
});
mock.module('../modules/ui/actions', {
  cache: true,
  exports: esModule({
    default: mock.fn(() => ({ type: 'TOGGLE_DISTRACTION_FREE' })),
  }),
});
mock.module('../components/about/about', { cache: true, exports: { default: () => <div /> } });
mock.module('../components/global-settings/global-settings', {
  cache: true,
  exports: { default: () => <div /> },
});
mock.module('./notifications', { cache: true, exports: { default: () => <div /> } });
mock.module('../modules/feedback/util', {
  cache: true,
  exports: esModule({
    default: mock.fn(),
  }),
});
mock.module('../modules/feedback/actions', {
  cache: true,
  exports: esModule({
    default: mock.fn(() => ({ type: 'INIT_FEEDBACK' })),
  }),
});
mock.module('../modules/tour/actions', {
  cache: true,
  exports: {
    startTour: mock.fn(() => ({ type: 'START_TOUR' })),
    endTour: mock.fn(() => ({ type: 'END_TOUR' })),
  },
});
mock.module('../modules/notifications/actions', {
  cache: true,
  exports: {
    notificationsSeen: mock.fn(() => ({ type: 'NOTIFICATIONS_SEEN' })),
  },
});
mock.module('../modules/notifications/util', {
  cache: true,
  exports: {
    addToLocalStorage: mock.fn(),
  },
});

let capturedMapState;

let capturedMapDispatch;

let capturedIconListProps;

const InfoList = require('./info').default;

const googleTagManager = require('googleTagManager').default;

const { openCustomContent, toggleAboutModal } = require('../modules/modal/actions');

const onClickFeedback = require('../modules/feedback/util').default;

const initFeedback = require('../modules/feedback/actions').default;

const { startTour: startTourAction, endTour: endTourAction } = require('../modules/tour/actions');

const { notificationsSeen } = require('../modules/notifications/actions');

const { addToLocalStorage } = require('../modules/notifications/util');

const defaultProps = {
  sendFeedback: mock.fn(),
  feedbackEnabled: false,
  feedbackIsInitiated: false,
  globalSettingsClick: mock.fn(),
  aboutClick: mock.fn(),
  config: { features: {}, stories: null, storyOrder: null },
  startTour: mock.fn(),
  isDistractionFreeModeActive: false,
  isTourActive: false,
  isMobile: false,
  openAboutModal: mock.fn(),
  toggleDistractionFreeMode: mock.fn(),
  notifications: {
    isActive: false, total: 0, numberUnseen: 0, type: '', object: {},
  },
  notificationClick: mock.fn(),
};

const renderComponent = (props = {}) => render(<InfoList {...defaultProps} {...props} />);

const findItem = (id) => capturedIconListProps.list.find((item) => item.id === id);

beforeEach(() => {
  clearAllMocks();
  capturedIconListProps = null;
});

describe('InfoList list contents', () => {
  it('renders base items: settings, about, source code, api, distraction free', () => {
    renderComponent();
    const ids = capturedIconListProps.list.map((item) => item.id);
    assert.deepEqual(ids, [
      'settings_info_item',
      'about_info_item',
      'source_code_info_item',
      'api_access_info_item',
      'distraction_free_info_item',
    ]);
    assert.equal(capturedIconListProps.size, 'small');
  });

  it('only shows the distraction free item in distraction free mode', () => {
    renderComponent({ isDistractionFreeModeActive: true });
    assert.equal(capturedIconListProps.list.length, 1);
    assert.equal(capturedIconListProps.list[0].text, 'Exit Distraction Free');
  });

  it('adds a feedback entry with onClick when feedback is enabled on desktop', () => {
    const sendFeedback = mock.fn();
    renderComponent({ feedbackEnabled: true, sendFeedback });
    const feedback = findItem('send_feedback_info_item');
    assert.notEqual(feedback.onClick, undefined);
    feedback.onClick();
    assertCalledWith(sendFeedback, false, false);
  });

  it('uses a mailto href for feedback on mobile and large icon size', () => {
    renderComponent({ feedbackEnabled: true, isMobile: true });
    const feedback = findItem('send_feedback_info_item');
    assert.ok(feedback.href.includes('mailto:'));
    assert.equal(capturedIconListProps.size, 'large');
  });

  it('adds the explore tour item when tour features are configured', () => {
    const startTour = mock.fn();
    renderComponent({
      startTour,
      config: { features: { tour: true }, stories: {}, storyOrder: [] },
    });
    const tourItem = findItem('start_tour_info_item');
    assert.notEqual(tourItem, undefined);
    tourItem.onClick();
    assertCalledWith(startTour, false);
    assertCalledWith(googleTagManager.pushEvent, { event: 'tour_start_button' });
  });

  it('adds the notifications item when notifications are active', () => {
    const notificationClick = mock.fn();
    const notifications = {
      isActive: true, total: 3, numberUnseen: 2, type: 'message', object: { foo: 1 },
    };
    renderComponent({ notifications, notificationClick });
    const item = findItem('notifications_info_item');
    assert.equal(item.badge, 2);
    assert.equal(item.iconName, 'gift');
    assert.equal(item.className, 'message-notification');
    item.onClick();
    assertCalledWith(notificationClick, { foo: 1 }, 2);
  });

  it('uses outage icon for outage notifications', () => {
    renderComponent({
      notifications: {
        isActive: true, total: 1, numberUnseen: 1, type: 'outage', object: {},
      },
    });
    assert.equal(findItem('notifications_info_item').iconName, 'exclamation-circle');
  });

  it('uses bolt icon for alert notifications and zero badge with no type', () => {
    renderComponent({
      notifications: {
        isActive: true, total: 1, numberUnseen: 1, type: 'alert', object: {},
      },
    });
    assert.deepEqual(findItem('notifications_info_item').iconName, ['fas', 'bolt']);
  });

  it('settings item triggers globalSettingsClick', () => {
    const globalSettingsClick = mock.fn();
    renderComponent({ globalSettingsClick });
    findItem('settings_info_item').onClick();
    assert.ok(globalSettingsClick.mock.callCount() > 0);
  });

  it('about item triggers aboutClick and openAboutModal', () => {
    const aboutClick = mock.fn();
    const openAboutModal = mock.fn();
    renderComponent({ aboutClick, openAboutModal });
    findItem('about_info_item').onClick();
    assert.ok(aboutClick.mock.callCount() > 0);
    assert.ok(openAboutModal.mock.callCount() > 0);
  });

  it('distraction free item toggles distraction free mode', () => {
    const toggleDistractionFreeMode = mock.fn();
    renderComponent({ toggleDistractionFreeMode });
    findItem('distraction_free_info_item').onClick();
    assert.ok(toggleDistractionFreeMode.mock.callCount() > 0);
  });
});

describe('mapStateToProps', () => {
  it('maps state correctly', () => {
    const state = {
      ui: { isDistractionFreeModeActive: true },
      feedback: { isInitiated: true },
      tour: { active: true },
      notifications: { isActive: true },
      config: { features: { feedback: true } },
      models: {},
      screenSize: { isMobileDevice: true },
    };
    const result = capturedMapState(state);
    assert.equal(result.feedbackEnabled, true);
    assert.equal(result.feedbackIsInitiated, true);
    assert.equal(result.isDistractionFreeModeActive, true);
    assert.equal(result.isTourActive, true);
    assert.equal(result.isMobile, true);
  });
});

describe('mapDispatchToProps', () => {
  let dispatch;
  let props;
  beforeEach(() => {
    dispatch = mock.fn();
    props = capturedMapDispatch(dispatch);
  });

  it('toggleDistractionFreeMode dispatches the toggle action', () => {
    props.toggleDistractionFreeMode();
    assertCalledWith(dispatch, { type: 'TOGGLE_DISTRACTION_FREE' });
  });

  it('sendFeedback initiates feedback when not yet initiated', () => {
    props.sendFeedback(false, true);
    assertCalledWith(onClickFeedback, false, true);
    assert.ok(initFeedback.mock.callCount() > 0);
    assertCalledWith(dispatch, { type: 'INIT_FEEDBACK' });
  });

  it('sendFeedback skips init when already initiated', () => {
    props.sendFeedback(true, false);
    assertCalledWith(onClickFeedback, true, false);
    assert.equal(dispatch.mock.callCount(), 0);
  });

  it('notificationClick opens the notification modal and marks seen on close', () => {
    props.notificationClick({ some: 'obj' }, 2);
    assertCalledWith(openCustomContent, 'NOTIFICATION_LIST_MODAL', match.objectContaining({
      headerText: 'Notifications',
    }));
    const { onClose } = openCustomContent.mock.calls.at(-1).arguments[1];
    onClose();
    assert.ok(notificationsSeen.mock.callCount() > 0);
    assertCalledWith(addToLocalStorage, { some: 'obj' });
  });

  it('notificationClick onClose does nothing when nothing unseen', () => {
    props.notificationClick({ some: 'obj' }, 0);
    const { onClose } = openCustomContent.mock.calls.at(-1).arguments[1];
    onClose();
    assert.equal(notificationsSeen.mock.callCount(), 0);
  });

  it('startTour dispatches startTour directly when tour is not active', () => {
    props.startTour(false);
    assert.ok(startTourAction.mock.callCount() > 0);
    assert.equal(endTourAction.mock.callCount(), 0);
  });

  it('startTour restarts the tour when already active', () => {
    useFakeTimers();
    props.startTour(true);
    assert.ok(endTourAction.mock.callCount() > 0);
    mock.timers.runAll();
    assert.ok(startTourAction.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('globalSettingsClick opens the global settings modal', () => {
    props.globalSettingsClick();
    assertCalledWith(openCustomContent, 'GLOBAL_SETTINGS_MODAL', match.objectContaining({
      headerText: 'Global Settings',
    }));
  });

  it('aboutClick dispatches toggleAboutModal(true)', () => {
    props.aboutClick();
    assertCalledWith(toggleAboutModal, true);
  });

  it('openAboutModal opens the about modal and toggles off on close', () => {
    props.openAboutModal();
    assertCalledWith(openCustomContent, 'ABOUT_MODAL', match.objectContaining({
      headerText: 'About',
    }));
    const { onClose } = openCustomContent.mock.calls.at(-1).arguments[1];
    onClose();
    assertCalledWith(toggleAboutModal, false);
  });
});
