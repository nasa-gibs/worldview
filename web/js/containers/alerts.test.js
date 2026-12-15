/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertEmptyDOMElement } from '#test/dom';
import { clearAllMocks, esModule } from '#test/mock';
import { render, act } from '@testing-library/react';

let mockCapturedAlerts = [];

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
mock.module('../components/util/alert', {
  cache: true,
  exports: {
    default: (props) => {
      mockCapturedAlerts.push(props);
      return <div data-testid="alert" data-message={props.message} />;
    },
  },
});
mock.module('../modules/modal/actions', {
  cache: true,
  exports: {
    openCustomContent: mock.fn((id, params) => ({ type: 'OPEN_CUSTOM_CONTENT', id, params })),
  },
});
mock.module('../modules/layers/util', {
  cache: true,
  exports: {
    hasVectorLayers: mock.fn(() => false),
  },
});
mock.module('../modules/alerts/constants', {
  cache: true,
  exports: {
    DISABLE_VECTOR_ZOOM_ALERT: 'DISABLE_VECTOR_ZOOM_ALERT',
    DISABLE_VECTOR_EXCEEDED_ALERT: 'DISABLE_VECTOR_EXCEEDED_ALERT',
    MODAL_PROPERTIES: {
      eventModalProps: { id: 'event_modal', props: { event: true } },
      compareModalProps: { id: 'compare_modal', props: { compare: true } },
      vectorModalProps: { id: 'vector_modal', props: { vector: true } },
      granuleModalProps: { id: 'granule_modal', props: { granule: true } },
      zoomModalProps: { id: 'zoom_modal', props: { zoom: true } },
    },
  },
});
mock.module('../util/local-storage', {
  cache: true,
  exports: esModule({
    default: {
      enabled: true,
      keys: {
        DISMISSED_COMPARE_ALERT: 'DISMISSED_COMPARE_ALERT',
        DISMISSED_DISTRACTION_FREE_ALERT: 'DISMISSED_DISTRACTION_FREE_ALERT',
        DISMISSED_EVENT_VIS_ALERT: 'DISMISSED_EVENT_VIS_ALERT',
        DISSMISSED_DDV_ZOOM_ALERT: 'DISSMISSED_DDV_ZOOM_ALERT',
        DISSMISSED_DDV_LOCATION_ALERT: 'DISSMISSED_DDV_LOCATION_ALERT',
      },
      getItem: mock.fn(() => null),
      setItem: mock.fn(),
    },
  }),
});
mock.module('../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayers: mock.fn(() => []),
    subdailyLayersActive: mock.fn(() => false),
  },
});

let capturedMapState;

let capturedMapDispatch;

const DismissableAlerts = require('./alerts').default;

const safeLocalStorage = require('../util/local-storage').default;

const { openCustomContent } = require('../modules/modal/actions');

const { hasVectorLayers } = require('../modules/layers/util');

const { getActiveLayers, subdailyLayersActive } = require('../modules/layers/selectors');

const defaultProps = {
  ddvZoomAlerts: [],
  ddvLocationAlerts: [],
  dismissVectorZoomAlert: mock.fn(),
  dismissVectorExceededAlert: mock.fn(),
  hasSubdailyLayers: false,
  isAnimationActive: false,
  isCompareActive: false,
  isDistractionFreeModeActive: false,
  isEmbedModeActive: false,
  isEventsActive: false,
  isSmall: false,
  isMobile: false,
  isVectorZoomAlertPresent: false,
  isVectorExceededAlertPresent: false,
  isDDVZoomAlertPresent: false,
  isDDVLocationAlertPresent: false,
  openAlertModal: mock.fn(),
  openGranuleAlertModal: mock.fn(),
  openZoomAlertModal: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <DismissableAlerts {...defaultProps} {...props} />,
);

const findAlert = (message) => mockCapturedAlerts.find((a) => a.message.includes(message));

beforeEach(() => {
  clearAllMocks();
  mockCapturedAlerts = [];
  safeLocalStorage.getItem.mock.mockImplementation(() => null);
});

describe('DismissableAlerts render', () => {
  it('renders nothing when no alerts are present', () => {
    const { container } = renderComponent();
    assert.equal(container.querySelectorAll('[data-testid="alert"]').length, 0);
  });

  it('returns null in embed mode', () => {
    const { container } = renderComponent({ isEmbedModeActive: true, isEventsActive: true });
    assertEmptyDOMElement(container);
  });

  it('returns null when distraction free mode is active on initial load', () => {
    const { container } = renderComponent({ isDistractionFreeModeActive: true });
    assertEmptyDOMElement(container);
  });

  it('shows the distraction free alert after leaving and re-entering', () => {
    const { rerender } = renderComponent({ isDistractionFreeModeActive: true });
    // leaving distraction free mode clears the init load flag
    act(() => {
      rerender(<DismissableAlerts {...defaultProps} isDistractionFreeModeActive={false} />);
    });
    mockCapturedAlerts = [];
    act(() => {
      rerender(<DismissableAlerts {...defaultProps} isDistractionFreeModeActive />);
    });
    const alert = findAlert('distraction free mode');
    assert.notEqual(alert, undefined);
    act(() => { alert.onDismiss(); });
    assertCalledWith(safeLocalStorage.setItem, 'DISMISSED_DISTRACTION_FREE_ALERT', true);
  });

  it('shows the events alert and supports click and dismiss', () => {
    const openAlertModal = mock.fn();
    renderComponent({ isEventsActive: true, openAlertModal });
    const alert = findAlert('Events may not be visible');
    assert.notEqual(alert, undefined);
    alert.onClick();
    assertCalledWith(openAlertModal, { id: 'event_modal', props: { event: true } });
    act(() => { alert.onDismiss(); });
    assertCalledWith(safeLocalStorage.setItem, 'DISMISSED_EVENT_VIS_ALERT', true);
    assert.equal(mockCapturedAlerts.filter((a) => a.message.includes('Events may not')).length, 1);
  });

  it('does not show the events alert when previously dismissed', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => 'true');
    renderComponent({ isEventsActive: true });
    assert.equal(findAlert('Events may not be visible'), undefined);
  });

  it('does not show events or compare alerts on small screens', () => {
    renderComponent({ isEventsActive: true, isCompareActive: true, isSmall: true });
    assert.equal(mockCapturedAlerts.length, 0);
  });

  it('shows the compare alert with click and dismiss', () => {
    const openAlertModal = mock.fn();
    renderComponent({ isCompareActive: true, openAlertModal });
    const alert = findAlert('comparison mode');
    assert.notEqual(alert, undefined);
    alert.onClick();
    assertCalledWith(openAlertModal, { id: 'compare_modal', props: { compare: true } });
    act(() => { alert.onDismiss(); });
    assertCalledWith(safeLocalStorage.setItem, 'DISMISSED_COMPARE_ALERT', true);
  });

  it('shows the vector zoom alert with dismiss callback from props', () => {
    const dismissVectorZoomAlert = mock.fn();
    const openAlertModal = mock.fn();
    renderComponent({ isVectorZoomAlertPresent: true, dismissVectorZoomAlert, openAlertModal });
    const alert = findAlert('Vector features may not be clickable');
    alert.onClick();
    assertCalledWith(openAlertModal, { id: 'vector_modal', props: { vector: true } });
    alert.onDismiss();
    assert.ok(dismissVectorZoomAlert.mock.callCount() > 0);
  });

  it('shows the vector exceeded alert', () => {
    const dismissVectorExceededAlert = mock.fn();
    renderComponent({ isVectorExceededAlertPresent: true, dismissVectorExceededAlert });
    const alert = findAlert('Too many results');
    alert.onDismiss();
    assert.ok(dismissVectorExceededAlert.mock.callCount() > 0);
  });

  it('shows the animation data alert on mobile with subdaily layers', () => {
    renderComponent({ isMobile: true, isAnimationActive: true, hasSubdailyLayers: true });
    const alert = findAlert('large amount of data');
    assert.notEqual(alert, undefined);
    alert.onDismiss();
  });

  it('shows DDV zoom alerts per layer', () => {
    const openZoomAlertModal = mock.fn();
    renderComponent({
      isDDVZoomAlertPresent: true,
      ddvZoomAlerts: ['Layer One', 'Layer Two'],
      openZoomAlertModal,
    });
    const zoomAlerts = mockCapturedAlerts.filter((a) => a.message.includes('zoom level'));
    assert.equal(zoomAlerts.length, 2);
    assert.equal(zoomAlerts[0].onClick, openZoomAlertModal);
    act(() => { zoomAlerts[0].onDismiss(); });
    assertCalledWith(safeLocalStorage.setItem, 'DISSMISSED_DDV_ZOOM_ALERT', true);
  });

  it('shows DDV location alerts per layer', () => {
    const openGranuleAlertModal = mock.fn();
    renderComponent({
      isDDVLocationAlertPresent: true,
      ddvLocationAlerts: ['Layer Three'],
      openGranuleAlertModal,
    });
    const locationAlerts = mockCapturedAlerts.filter((a) => a.message.includes('location or date'));
    assert.equal(locationAlerts.length, 1);
    assert.equal(locationAlerts[0].onClick, openGranuleAlertModal);
    act(() => { locationAlerts[0].onDismiss(); });
    assertCalledWith(safeLocalStorage.setItem, 'DISSMISSED_DDV_LOCATION_ALERT', true);
  });
});

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    embed: { isEmbedModeActive: false },
    events: { selected: { id: 'event1' } },
    sidebar: { activeTab: 'events' },
    compare: { active: true },
    alerts: {
      isVectorZoomAlertPresent: true,
      isVectorExceededAlertPresent: true,
      isDDVZoomAlertPresent: false,
      isDDVLocationAlertPresent: false,
      ddvZoomAlerts: [],
      ddvLocationAlerts: [],
    },
    ui: { isDistractionFreeModeActive: false },
    animation: { isActive: false },
    screenSize: { screenWidth: 1200, breakpoints: { small: 740 }, isMobileDevice: false },
    ...overrides,
  });

  it('maps alert state with vector layers present', () => {
    hasVectorLayers.mock.mockImplementation(() => true);
    const result = capturedMapState(makeState());
    assert.equal(result.isEventsActive, true);
    assert.equal(result.isCompareActive, true);
    assert.equal(result.isVectorZoomAlertPresent, true);
    assert.equal(result.isVectorExceededAlertPresent, true);
    assert.equal(result.isSmall, false);
    assert.ok(getActiveLayers.mock.callCount() > 0);
    assert.ok(subdailyLayersActive.mock.callCount() > 0);
  });

  it('vector alerts are false without active vector layers', () => {
    hasVectorLayers.mock.mockImplementation(() => false);
    const result = capturedMapState(makeState());
    assert.equal(result.isVectorZoomAlertPresent, false);
    assert.equal(result.isVectorExceededAlertPresent, false);
  });

  it('isEventsActive is false when no event selected', () => {
    const result = capturedMapState(makeState({ events: { selected: {} } }));
    assert.equal(result.isEventsActive, false);
  });
});

describe('mapDispatchToProps', () => {
  let dispatch;
  let props;
  beforeEach(() => {
    dispatch = mock.fn();
    props = capturedMapDispatch(dispatch);
  });

  it('openAlertModal dispatches openCustomContent with given props', () => {
    props.openAlertModal({ id: 'my_modal', props: { a: 1 } });
    assertCalledWith(openCustomContent, 'my_modal', { a: 1 });
  });

  it('openGranuleAlertModal uses granule modal props', () => {
    props.openGranuleAlertModal();
    assertCalledWith(openCustomContent, 'granule_modal', { granule: true });
  });

  it('openZoomAlertModal uses zoom modal props', () => {
    props.openZoomAlertModal();
    assertCalledWith(openCustomContent, 'zoom_modal', { zoom: true });
  });

  it('dismiss actions dispatch the disable types', () => {
    props.dismissVectorZoomAlert();
    assertCalledWith(dispatch, { type: 'DISABLE_VECTOR_ZOOM_ALERT' });
    props.dismissVectorExceededAlert();
    assertCalledWith(dispatch, { type: 'DISABLE_VECTOR_EXCEEDED_ALERT' });
  });
});
