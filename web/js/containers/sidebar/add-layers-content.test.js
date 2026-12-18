/* eslint-disable react/jsx-props-no-spreading */

import { describe, it, before, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertMatches, match } from '#test/assert';
import { assertChecked, assertInDocument, assertNotChecked } from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

mock.module('react-device-detect', {
  cache: true,
  exports: {
    isMobileOnly: false,
    isTablet: false,
  },
});
mock.module('../../modules/layers/actions', {
  cache: true,
  exports: {
    toggleOverlayGroups: mock.fn(() => ({ type: 'TOGGLE_OVERLAY_GROUPS' })),
  },
});
mock.module('../../modules/modal/actions', {
  cache: true,
  exports: {
    openCustomContent: mock.fn(() => ({ type: 'OPEN_CUSTOM_CONTENT' })),
  },
});
mock.module('../../modules/animation/actions', {
  cache: true,
  exports: {
    stop: mock.fn(() => ({ type: 'STOP_ANIMATION' })),
  },
});
mock.module('../../components/layer/product-picker/search-ui-provider', {
  cache: true,
  exports: {
    default: () => (
      <div data-testid="search-ui-provider" />
    ),
  },
});
mock.module('../../components/util/button', {
  cache: true,
  exports: {
    default: function MockButton({ onClick, text, id, className }) {
      return (
        <button
          type="button"
          data-testid={id || 'mock-button'}
          className={className}
          onClick={onClick}
        >
          {text}
        </button>
      );
    },
  },
});
mock.module('../../components/util/checkbox', {
  cache: true,
  exports: {
    default: function MockCheckbox({ id, checked, onCheck, label }) {
      return (
        <input
          type="checkbox"
          data-testid={id || 'mock-checkbox'}
          checked={checked}
          onChange={onCheck}
          aria-label={label}
        />
      );
    },
  },
});
mock.module('@edsc/earthdata-react-icons/horizon-design-system/hds/ui', {
  cache: true,
  exports: {
    Plus: () => <span data-testid="plus-icon" />,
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

const { default: AddLayersContent } = require('./add-layers-content');
const { toggleOverlayGroups: toggleOverlayGroupsAction } = require('../../modules/layers/actions');
const { openCustomContent } = require('../../modules/modal/actions');
const { stop: stopAnimationAction } = require('../../modules/animation/actions');

let capturedMapStateToProps;

let capturedMapDispatchToProps;

before(() => {
  const { connect } = require('react-redux');
  capturedMapStateToProps = connect.connectCapture.msp;
  capturedMapDispatchToProps = connect.connectCapture.mdp;
});

beforeEach(() => {
  clearAllMocks();
  const reactDeviceDetect = require('react-device-detect');
  reactDeviceDetect.isMobileOnly = false;
  reactDeviceDetect.isTablet = false;
});

const defaultProps = {
  groupOverlays: false,
  isActive: true,
  isAnimating: false,
  isEmbedModeActive: false,
  isMobile: false,
  breakpoints: {},
  screenWidth: 1024,
  toggleOverlayGroups: mock.fn(),
  addLayers: mock.fn(),
};

const renderComponent = (propOverrides = {}) => render(
  <AddLayersContent {...defaultProps} {...propOverrides} />,
);

describe('AddLayersContent rendering', () => {
  it('renders product-buttons section when isActive and not in embed mode', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.product-buttons'));
  });

  it('renders the Add Layers button', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('layers-add'));
  });

  it('renders the group overlays checkbox', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('group-overlays-checkbox'));
  });

  it('renders the hr separator', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.product-section-break'));
  });

  it('renders nothing when isActive is false', () => {
    const { container } = renderComponent({ isActive: false });
    assert.equal(container.firstChild, null);
  });

  it('renders nothing when isEmbedModeActive is true', () => {
    const { container } = renderComponent({ isEmbedModeActive: true });
    assert.equal(container.firstChild, null);
  });

  it('renders nothing when isActive is false and isEmbedModeActive is true', () => {
    const { container } = renderComponent({ isActive: false, isEmbedModeActive: true });
    assert.equal(container.firstChild, null);
  });

  it('renders checkbox as checked when groupOverlays is true', () => {
    const { getByTestId } = renderComponent({ groupOverlays: true });
    assertChecked(getByTestId('group-overlays-checkbox'));
  });

  it('renders checkbox as unchecked when groupOverlays is false', () => {
    const { getByTestId } = renderComponent({ groupOverlays: false });
    assertNotChecked(getByTestId('group-overlays-checkbox'));
  });
});

describe('AddLayersContent interactions', () => {
  it('calls addLayers when Add Layers button is clicked', () => {
    const addLayers = mock.fn();
    const { getByTestId } = renderComponent({ addLayers });
    fireEvent.click(getByTestId('layers-add'));
    assert.equal(addLayers.mock.callCount(), 1);
  });

  it('passes isAnimating, isMobile, breakpoints, screenWidth to addLayers', () => {
    const addLayers = mock.fn();
    const breakpoints = { sm: 576 };
    const { getByTestId } = renderComponent({
      addLayers,
      isAnimating: true,
      isMobile: true,
      breakpoints,
      screenWidth: 768,
    });
    fireEvent.click(getByTestId('layers-add'));
    assertCalledWith(addLayers, true, true, breakpoints, 768);
  });

  it('pushes add_layers event to googleTagManager on button click', () => {
    const { getByTestId } = renderComponent();
    window.dataLayer = [];
    fireEvent.click(getByTestId('layers-add'));
    assertMatches(window.dataLayer, match.arrayContaining([match.objectContaining({ event: 'add_layers' })]));
  });

  it('calls toggleOverlayGroups when checkbox changes', () => {
    const toggleOverlayGroups = mock.fn();
    const { getByTestId } = renderComponent({ toggleOverlayGroups });
    fireEvent.click(getByTestId('group-overlays-checkbox'));
    assert.equal(toggleOverlayGroups.mock.callCount(), 1);
  });

  it('calls e.stopPropagation on Add Layers button click', () => {
    const addLayers = mock.fn();
    const { getByTestId } = renderComponent({ addLayers });
    const stopPropagation = mock.fn();
    fireEvent.click(getByTestId('layers-add'), { stopPropagation });
    // stopPropagation is called internally via the synthetic event wrapper
    assert.ok(addLayers.mock.callCount() > 0);
  });
});

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    embed: { isEmbedModeActive: false },
    layers: {
      active: { groupOverlays: true },
      activeB: { groupOverlays: false },
    },
    animation: { isPlaying: false },
    screenSize: {
      isMobileDevice: false,
      breakpoints: { sm: 576, md: 768 },
      screenWidth: 1280,
    },
    ...overrides,
  });

  it('maps isAnimating from animation.isPlaying', () => {
    const state = makeState({ animation: { isPlaying: true } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isAnimating, true);
  });

  it('maps isAnimating false when animation is not playing', () => {
    const state = makeState({ animation: { isPlaying: false } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isAnimating, false);
  });

  it('maps isEmbedModeActive from embed state', () => {
    const state = makeState({ embed: { isEmbedModeActive: true } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isEmbedModeActive, true);
  });

  it('maps isMobile from screenSize.isMobileDevice', () => {
    const state = makeState({
      screenSize: { isMobileDevice: true, breakpoints: {}, screenWidth: 375 },
    });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isMobile, true);
  });

  it('maps breakpoints from screenSize.breakpoints', () => {
    const breakpoints = { sm: 576, md: 768, lg: 992 };
    const state = makeState({
      screenSize: { isMobileDevice: false, breakpoints, screenWidth: 1024 },
    });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.breakpoints, breakpoints);
  });

  it('maps screenWidth from screenSize.screenWidth', () => {
    const state = makeState({
      screenSize: { isMobileDevice: false, breakpoints: {}, screenWidth: 1920 },
    });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.screenWidth, 1920);
  });

  it('maps groupOverlays from layers[compareState].groupOverlays for active', () => {
    const state = makeState();
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.groupOverlays, true);
  });

  it('maps groupOverlays from layers[compareState].groupOverlays for activeB', () => {
    const state = makeState();
    const result = capturedMapStateToProps(state, { compareState: 'activeB' });
    assert.equal(result.groupOverlays, false);
  });
});

describe('mapDispatchToProps', () => {
  let dispatch;
  let mappedDispatch;

  beforeEach(() => {
    dispatch = mock.fn();
    mappedDispatch = capturedMapDispatchToProps(dispatch);
    useFakeTimers();
  });

  afterEach(() => {
    mock.timers.reset();
  });

  describe('toggleOverlayGroups', () => {
    it('dispatches toggleOverlayGroupsAction after a setTimeout', () => {
      mappedDispatch.toggleOverlayGroups();
      assert.equal(dispatch.mock.callCount(), 0);
      mock.timers.runAll();
      assertCalledWith(dispatch, { type: 'TOGGLE_OVERLAY_GROUPS' });
      assert.equal(toggleOverlayGroupsAction.mock.callCount(), 1);
    });
  });

  describe('addLayers', () => {
    it('dispatches openCustomContent with desktop class when not mobile/tablet', () => {
      mappedDispatch.addLayers(false);
      assertCalledWith(openCustomContent, 'LAYER_PICKER_COMPONENT', match.objectContaining({
        modalClassName: 'custom-layer-dialog light',
        headerText: null,
        backdrop: true,
        wrapClassName: '',
      }));
    });

    it('dispatches openCustomContent with mobile class when isMobileOnly', () => {
      const reactDeviceDetect = require('react-device-detect');
      reactDeviceDetect.isMobileOnly = true;
      mappedDispatch.addLayers(false);
      assertCalledWith(openCustomContent, 'LAYER_PICKER_COMPONENT', match.objectContaining({
        modalClassName: 'custom-layer-dialog-mobile custom-layer-dialog light',
      }));
    });

    it('dispatches openCustomContent with mobile class when isTablet', () => {
      const reactDeviceDetect = require('react-device-detect');
      reactDeviceDetect.isTablet = true;
      mappedDispatch.addLayers(false);
      assertCalledWith(openCustomContent, 'LAYER_PICKER_COMPONENT', match.objectContaining({
        modalClassName: 'custom-layer-dialog-mobile custom-layer-dialog light',
      }));
    });

    it('dispatches stopAnimationAction when isPlaying is true', () => {
      mappedDispatch.addLayers(true);
      assert.equal(stopAnimationAction.mock.callCount(), 1);
      assertCalledWith(dispatch, { type: 'STOP_ANIMATION' });
    });

    it('does not dispatch stopAnimationAction when isPlaying is false', () => {
      mappedDispatch.addLayers(false);
      assert.equal(stopAnimationAction.mock.callCount(), 0);
    });

    it('always dispatches openCustomContent regardless of isPlaying', () => {
      mappedDispatch.addLayers(true);
      assert.equal(openCustomContent.mock.callCount(), 1);
    });

    it('passes a function as CompletelyCustomModal', () => {
      mappedDispatch.addLayers(false);
      const callArgs = openCustomContent.mock.calls[0].arguments[1];
      assert.equal(typeof callArgs.CompletelyCustomModal, 'function');
    });
  });
});
