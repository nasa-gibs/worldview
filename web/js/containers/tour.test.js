/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertLastCalledWith, match } from '#test/assert';
import { assertEmptyDOMElement, assertHasAttribute, assertInDocument } from '#test/dom';
import { clearAllMocks, esModule, returns } from '#test/mock';
import {
  render, act, waitFor,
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
mock.module('../components/tour/modal-tour-start', {
  cache: true,
  exports: {
    default: (props) => {
      mockTourStartProps = props;
      return <div data-testid="tour-start" />;
    },
  },
});
mock.module('../components/tour/modal-tour-in-progress', {
  cache: true,
  exports: {
    default: (props) => {
      mockTourInProgressProps = props;
      return <div data-testid="tour-in-progress" />;
    },
  },
});
mock.module('../components/tour/modal-tour-complete', {
  cache: true,
  exports: {
    default: (props) => {
      mockTourCompleteProps = props;
      return <div data-testid="tour-complete" />;
    },
  },
});
mock.module('../components/tour/joyride-wrapper', {
  cache: true,
  exports: { default: () => <div data-testid="joyride" /> },
});
mock.module('../components/util/alert', {
  cache: true,
  exports: {
    default: (props) => {
      mockAlertProps = props;
      return <div data-testid="alert" data-message={props.message} />;
    },
  },
});
mock.module('./error-boundary', {
  cache: true,
  exports: { default: ({ children }) => <div>{children}</div> },
});
mock.module('googleTagManager', {
  cache: true,
  exports: esModule({
    default: { pushEvent: mock.fn() },
  }),
});
mock.module('../util/local-storage', {
  cache: true,
  exports: esModule({
    default: {
      enabled: true,
      keys: { HIDE_TOUR: 'hideTour', GROUP_OVERLAYS: 'groupOverlays' },
      getItem: mock.fn(() => null),
      setItem: mock.fn(),
      removeItem: mock.fn(),
    },
  }),
});
mock.module('../modules/palettes/util', {
  cache: true,
  exports: {
    preloadPalettes: mock.fn(() => Promise.resolve({ rendered: { p: 1 } })),
    hasCustomTypePalette: mock.fn(() => false),
  },
});
mock.module('../modules/palettes/actions', {
  cache: true,
  exports: {
    clearCustoms: mock.fn(() => ({ type: 'CLEAR_CUSTOMS' })),
  },
});
mock.module('../modules/palettes/constants', {
  cache: true,
  exports: {
    BULK_PALETTE_RENDERING_SUCCESS: 'BULK_PALETTE_RENDERING_SUCCESS',
    BULK_PALETTE_PRELOADING_SUCCESS: 'BULK_PALETTE_PRELOADING_SUCCESS',
  },
});
mock.module('../modules/animation/actions', {
  cache: true,
  exports: {
    stop: mock.fn(() => ({ type: 'STOP_ANIMATION' })),
  },
});
mock.module('../modules/modal/actions', {
  cache: true,
  exports: {
    onClose: mock.fn(() => ({ type: 'MODAL_CLOSE' })),
  },
});
mock.module('../redux-location-state-customs', {
  cache: true,
  exports: {
    LOCATION_POP_ACTION: 'LOCATION_POP',
  },
});
mock.module('../modules/layers/util', {
  cache: true,
  exports: {
    layersParse12: mock.fn(() => [
      { id: 'layer1', custom: false, disabled: false },
      { id: 'layer2', custom: true, disabled: false },
    ]),
  },
});
mock.module('../modules/tour/actions', {
  cache: true,
  exports: {
    startTour: mock.fn(() => ({ type: 'START_TOUR' })),
    endTour: mock.fn(() => ({ type: 'END_TOUR' })),
    selectStory: mock.fn((id) => ({ type: 'SELECT_STORY', id })),
  },
});
mock.module('../modules/product-picker/actions', {
  cache: true,
  exports: {
    resetProductPickerState: mock.fn(() => ({ type: 'RESET_PRODUCT_PICKER' })),
  },
});
mock.module('../modules/sidebar/actions', {
  cache: true,
  exports: {
    changeTab: mock.fn((str) => ({ type: 'CHANGE_TAB', str })),
  },
});
mock.module('../modules/layers/actions', {
  cache: true,
  exports: {
    toggleOverlayGroups: mock.fn(() => ({ type: 'TOGGLE_OVERLAY_GROUPS' })),
  },
});
mock.module('../main', {
  cache: true,
  exports: esModule({
    default: { location: { search: '?x=1', pathname: '/' } },
  }),
});
mock.module('../util/util', {
  cache: true,
  exports: esModule({
    default: {
      fromQueryString: mock.fn(() => ({})),
    },
  }),
});
mock.module('../modules/map/util', {
  cache: true,
  exports: {
    promiseImageryForTour: mock.fn(() => Promise.resolve('imagery')),
  },
});

let capturedMapState;

let capturedMapDispatch;

let mockTourStartProps = null;

let mockTourInProgressProps = null;

let mockTourCompleteProps = null;

let mockAlertProps = null;

const Tour = require('./tour').default;

const googleTagManager = require('googleTagManager').default;

const safeLocalStorage = require('../util/local-storage').default;

const util = require('../util/util').default;

const { preloadPalettes, hasCustomTypePalette } = require('../modules/palettes/util');

const { clearCustoms } = require('../modules/palettes/actions');

const { layersParse12 } = require('../modules/layers/util');

const { promiseImageryForTour: promiseImageryForTourUtil } = require('../modules/map/util');

const stories = {
  story1: {
    id: 'story1',
    steps: [{ stepLink: 'l=x&t=1', description: 'd1.html' }],
  },
  story2: {
    id: 'story2',
    steps: [
      {
        stepLink: 'l=a',
        description: 'd1.html',
        transition: { element: 'animation', action: 'play' },
      },
      { stepLink: 'l=b', description: 'd2.html' },
    ],
  },
};

const storyOrder = ['story1', 'story2'];

const defaultProps = {
  isActive: true,
  stories,
  storyOrder,
  currentStoryId: '',
  config: { features: {}, parameters: {} },
  map: { ui: { selected: null } },
  screenHeight: 800,
  screenWidth: 1200,
  renderedPalettes: {},
  activeTab: 'layers',
  isKioskModeActive: false,
  isEmbedModeActive: false,
  groupOverlays: true,
  selectTour: mock.fn(),
  endTour: mock.fn(),
  startTour: mock.fn(),
  processStepLink: mock.fn(),
  preProcessStepLink: mock.fn(),
  promiseImageryForTour: mock.fn(),
  resetProductPicker: mock.fn(),
  changeTab: mock.fn(),
  toggleOverlayGroups: mock.fn(),
};

const renderComponent = (props = {}) => render(<Tour {...defaultProps} {...props} />);

// helper: select story2 from the start modal and wait for in-progress modal
async function selectStory2(extraProps = {}) {
  const result = renderComponent(extraProps);
  await act(async () => {
    mockTourStartProps.selectTour({ preventDefault: mock.fn() }, stories.story2, 1, 'story2');
  });
  await waitFor(() => assert.notEqual(mockTourInProgressProps, null));
  return result;
}

beforeEach(() => {
  clearAllMocks();
  mockTourStartProps = null;
  mockTourInProgressProps = null;
  mockTourCompleteProps = null;
  mockAlertProps = null;
  safeLocalStorage.getItem.mock.mockImplementation(() => null);
  util.fromQueryString.mock.mockImplementation(returns({}));
  global.fetch = mock.fn(() => Promise.resolve({
    ok: true,
    text: () => Promise.resolve('plain description'),
  }));
});

describe('initial rendering', () => {
  it('renders the start modal when no story is selected', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('tour-start'));
    assert.equal(mockTourStartProps.modalStart, true);
    assert.equal(mockTourStartProps.checked, false);
  });

  it('renders nothing when there are no stories and the tour is inactive', () => {
    const { container } = renderComponent({
      stories: null,
      storyOrder: null,
      isActive: false,
    });
    assertEmptyDOMElement(container);
  });

  it('shows the support alert for an unknown story id', () => {
    const endTour = mock.fn();
    const { getByTestId } = renderComponent({ currentStoryId: 'unknown-story', endTour });
    assertHasAttribute(getByTestId('alert'), 'data-message', 'Sorry, this tour is no longer supported.');
    mockAlertProps.onDismiss();
    assert.ok(endTour.mock.callCount() > 0);
  });

  it('restarts the linked story when mounted with a valid story id', async () => {
    const selectTour = mock.fn();
    const processStepLink = mock.fn();
    renderComponent({ currentStoryId: 'story2', selectTour, processStepLink });
    await waitFor(() => {
      assertCalledWith(selectTour, 'story2');
      assert.ok(processStepLink.mock.callCount() > 0);
    });
  });
});

describe('selectTour', () => {
  it('starts the story, processes step links and fetches metadata', async () => {
    const selectTour = mock.fn();
    const processStepLink = mock.fn();
    const preProcessStepLink = mock.fn();
    await selectStory2({ selectTour, processStepLink, preProcessStepLink });
    assertCalledWith(selectTour, 'story2');
    assertCalledWith(processStepLink, 'story2', 1, 2, 'l=a&tr=story2&playanim=true&em=false', defaultProps.config, {});
    assertCalledWith(preProcessStepLink, 'l=b&tr=story2&playanim=true&em=false', defaultProps.config, defaultProps.promiseImageryForTour);
    assertCalledWith(global.fetch, 'config/metadata/stories/story2/d1.html');
    await waitFor(() => {
      assert.equal(mockTourInProgressProps.description, 'plain description');
      assert.equal(mockTourInProgressProps.metaLoaded, true);
    });
  });

  it('appends the kiosk param and skips preprocessing single-step stories', async () => {
    const processStepLink = mock.fn();
    const preProcessStepLink = mock.fn();
    renderComponent({ isKioskModeActive: true, processStepLink, preProcessStepLink });
    await act(async () => {
      mockTourStartProps.selectTour({ preventDefault: mock.fn() }, stories.story1, 0, 'story1');
    });
    assertCalledWith(processStepLink, 'story1', 1, 1, 'l=x&t=1&tr=story1&kiosk=true&em=false', defaultProps.config, {});
    assert.equal(preProcessStepLink.mock.callCount(), 0);
  });

  it('uses the error message when metadata is a full html page', async () => {
    global.fetch = mock.fn(() => Promise.resolve({
      ok: true,
      text: () => Promise.resolve('<html><body>nope</body></html>'),
    }));
    await selectStory2();
    await waitFor(() => {
      assert.equal(mockTourInProgressProps.description, '<p>There was an error loading this description.</p>');
    });
  });

  it('uses the error message when the fetch response is not ok', async () => {
    global.fetch = mock.fn(() => Promise.resolve({
      ok: false,
      text: () => Promise.resolve('ignored'),
    }));
    await selectStory2();
    await waitFor(() => {
      assert.equal(mockTourInProgressProps.description, '<p>There was an error loading this description.</p>');
    });
  });

  it('stores the fetch error when the request rejects', async () => {
    const fetchError = new Error('network');
    global.fetch = mock.fn(() => Promise.reject(fetchError));
    await selectStory2();
    await waitFor(() => {
      assert.equal(mockTourInProgressProps.description, fetchError);
      assert.equal(mockTourInProgressProps.isLoadingMeta, false);
    });
  });
});

describe('step navigation', () => {
  it('increments through steps and completes the tour', async () => {
    const processStepLink = mock.fn();
    const changeTab = mock.fn();
    await selectStory2({ processStepLink, changeTab, activeTab: 'events' });
    assert.equal(mockTourInProgressProps.currentStep, 1);

    await act(async () => {
      mockTourInProgressProps.incrementStep({ preventDefault: mock.fn() });
    });
    assertCalledWith(changeTab, 'layers');
    assert.equal(mockTourInProgressProps.currentStep, 2);
    assertLastCalledWith(processStepLink, 'story2', 2, 2, 'l=b&tr=story2&em=false', defaultProps.config, {});

    await act(async () => {
      mockTourInProgressProps.incrementStep({ preventDefault: mock.fn() });
    });
    await waitFor(() => {
      assert.notEqual(mockTourCompleteProps, null);
      assert.equal(mockTourCompleteProps.modalComplete, true);
    });
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'tour_completed',
      story: { id: 'story2' },
    });
  });

  it('decrements steps and returns to the start modal from step one', async () => {
    const processStepLink = mock.fn();
    await selectStory2({ processStepLink });
    await act(async () => {
      mockTourInProgressProps.incrementStep({ preventDefault: mock.fn() });
    });
    assert.equal(mockTourInProgressProps.currentStep, 2);
    await act(async () => {
      mockTourInProgressProps.decreaseStep({ preventDefault: mock.fn() });
    });
    assert.equal(mockTourInProgressProps.currentStep, 1);
    assertLastCalledWith(processStepLink, 'story2', 1, 2, 'l=a&tr=story2&playanim=true&em=false', defaultProps.config, {});
    await act(async () => {
      mockTourInProgressProps.decreaseStep({ preventDefault: mock.fn() });
    });
    assert.equal(mockTourStartProps.modalStart, true);
  });
});

describe('start modal interactions', () => {
  it('toggleModalStart closing the modal ends the tour', async () => {
    const endTour = mock.fn();
    renderComponent({ endTour });
    await act(async () => {
      mockTourStartProps.toggleModalStart({ preventDefault: mock.fn() });
    });
    assert.ok(endTour.mock.callCount() > 0);
  });

  it('hideTour stores the preference and shows the disabled alert on end', async () => {
    const endTour = mock.fn();
    const { getByTestId } = renderComponent({ endTour });
    await act(async () => {
      mockTourStartProps.hideTour();
    });
    assertCalledWith(googleTagManager.pushEvent, { event: 'tour_hide_checked' });
    assertCalledWith(safeLocalStorage.setItem, 'hideTour', match.any(Date));
    await act(async () => {
      mockTourStartProps.endTour({ preventDefault: mock.fn() });
    });
    assert.equal(endTour.mock.callCount(), 0);
    assertHasAttribute(getByTestId('alert'), 'data-message', match.stringContaining('To view these tours again'));
  });

  it('hideTour does not re-store the preference when already hidden', async () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2020-01-01');
    renderComponent();
    await act(async () => {
      mockTourStartProps.hideTour();
    });
    assert.equal(safeLocalStorage.setItem.mock.callCount(), 0);
  });

  it('showTour removes the stored preference', async () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2020-01-01');
    renderComponent();
    await act(async () => {
      mockTourStartProps.showTour();
    });
    assertCalledWith(googleTagManager.pushEvent, { event: 'tour_hide_unchecked' });
    assertCalledWith(safeLocalStorage.removeItem, 'hideTour');
  });

  it('showTour does nothing when no preference is stored', async () => {
    renderComponent();
    await act(async () => {
      mockTourStartProps.showTour();
    });
    assert.equal(safeLocalStorage.removeItem.mock.callCount(), 0);
  });

  it('endTour calls the endTour prop when no disabled alert is shown', async () => {
    const endTour = mock.fn();
    renderComponent({ endTour });
    await act(async () => {
      mockTourStartProps.endTour({ preventDefault: mock.fn() });
    });
    assert.ok(endTour.mock.callCount() > 0);
  });
});

describe('tour completion and reset', () => {
  it('resetTour returns to the start modal and records the event', async () => {
    const startTour = mock.fn();
    await selectStory2({ startTour });
    await act(async () => {
      mockTourInProgressProps.incrementStep({ preventDefault: mock.fn() });
    });
    await act(async () => {
      mockTourInProgressProps.incrementStep({ preventDefault: mock.fn() });
    });
    await waitFor(() => assert.notEqual(mockTourCompleteProps, null));
    await act(async () => {
      mockTourCompleteProps.resetTour({ preventDefault: mock.fn() });
    });
    assert.ok(startTour.mock.callCount() > 0);
    assertCalledWith(googleTagManager.pushEvent, { event: 'tour_more_stories_button' });
    assert.equal(mockTourStartProps.modalStart, true);
  });
});

describe('group overlays preference', () => {
  it('restores the preference when the tour ends', async () => {
    const toggleOverlayGroups = mock.fn();
    const { rerender } = renderComponent({
      isActive: false,
      groupOverlays: false,
      toggleOverlayGroups,
    });
    act(() => {
      rerender(
        <Tour
          {...defaultProps}
          isActive
          groupOverlays={false}
          toggleOverlayGroups={toggleOverlayGroups}
        />,
      );
    });
    act(() => {
      rerender(
        <Tour
          {...defaultProps}
          isActive={false}
          groupOverlays={false}
          toggleOverlayGroups={toggleOverlayGroups}
        />,
      );
    });
    // snapshot was true (storage not 'disabled'), groupOverlays false → restore
    assert.ok(toggleOverlayGroups.mock.callCount() > 0);
  });

  it('does not toggle when the preference matches', async () => {
    const toggleOverlayGroups = mock.fn();
    const { rerender } = renderComponent({
      isActive: false,
      groupOverlays: true,
      toggleOverlayGroups,
    });
    act(() => {
      rerender(
        <Tour {...defaultProps} isActive groupOverlays toggleOverlayGroups={toggleOverlayGroups} />,
      );
    });
    act(() => {
      rerender(
        <Tour
          {...defaultProps}
          isActive={false}
          groupOverlays
          toggleOverlayGroups={toggleOverlayGroups}
        />,
      );
    });
    assert.equal(toggleOverlayGroups.mock.callCount(), 0);
  });

  it('restores the preference on unmount while active', () => {
    const toggleOverlayGroups = mock.fn();
    const { unmount } = renderComponent({
      isActive: true,
      groupOverlays: false,
      toggleOverlayGroups,
    });
    unmount();
    assert.ok(toggleOverlayGroups.mock.callCount() > 0);
  });
});

describe('mapStateToProps', () => {
  it('maps tour state', () => {
    const state = {
      screenSize: { screenWidth: 1300, screenHeight: 700 },
      config: { stories, storyOrder },
      tour: { active: true, selected: 'story1' },
      palettes: { rendered: { r: 1 } },
      models: {},
      compare: { activeString: 'active' },
      map: { ui: {} },
      sidebar: { activeTab: 'events' },
      ui: { isKioskModeActive: true },
      embed: { isEmbedModeActive: false },
      layers: { active: { groupOverlays: true } },
    };
    const result = capturedMapState(state);
    assert.equal(result.isActive, true);
    assert.equal(result.currentStoryId, 'story1');
    assert.equal(result.stories, stories);
    assert.equal(result.storyOrder, storyOrder);
    assert.equal(result.isKioskModeActive, true);
    assert.equal(result.screenWidth, 1300);
    assert.deepEqual(result.renderedPalettes, { r: 1 });
    assert.equal(result.activeTab, 'events');
    assert.equal(result.groupOverlays, true);
    result.promiseImageryForTour(['l'], '2020-01-01', 'active');
    assertCalledWith(promiseImageryForTourUtil, state, ['l'], '2020-01-01', 'active');
  });
});

describe('mapDispatchToProps', () => {
  let dispatch;
  let props;
  beforeEach(() => {
    dispatch = mock.fn();
    props = capturedMapDispatch(dispatch);
  });

  it('dispatches the simple actions', () => {
    props.startTour();
    assertCalledWith(dispatch, { type: 'START_TOUR' });
    props.endTour();
    assertCalledWith(dispatch, { type: 'END_TOUR' });
    props.selectTour('story1');
    assertCalledWith(dispatch, { type: 'SELECT_STORY', id: 'story1' });
    props.resetProductPicker();
    assertCalledWith(dispatch, { type: 'RESET_PRODUCT_PICKER' });
    props.changeTab('layers');
    assertCalledWith(dispatch, { type: 'CHANGE_TAB', str: 'layers' });
    props.toggleOverlayGroups();
    assertCalledWith(dispatch, { type: 'TOGGLE_OVERLAY_GROUPS' });
  });

  it('processStepLink dispatches stop, close and location pop without palettes', () => {
    props.processStepLink('story1', 1, 2, 'l=a&tr=story1', { config: true }, {});
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'tour_selected_story',
      story: { id: 'story1', selectedStep: 1, totalSteps: 2 },
    });
    assertCalledWith(dispatch, { type: 'STOP_ANIMATION' });
    assertCalledWith(dispatch, { type: 'MODAL_CLOSE' });
    assert.equal(clearCustoms.mock.callCount(), 0);
    assertCalledWith(dispatch, {
      type: 'LOCATION_POP',
      payload: match.objectContaining({ search: 'l=a&tr=story1' }),
    });
  });

  it('processStepLink clears customs when palettes are rendered', () => {
    props.processStepLink('story1', 1, 2, 'l=a', { config: true }, { rendered: 1 });
    assert.ok(clearCustoms.mock.callCount() > 0);
  });

  it('processStepLink preloads palettes for custom palette layers', async () => {
    util.fromQueryString.mock.mockImplementation(returns({ l: 'layers(custom)', l1: 'layersB(custom)' }));
    hasCustomTypePalette.mock.mockImplementation(() => true);
    props.processStepLink('story1', 1, 2, 'l=layers(custom)', { config: true }, {});
    assert.ok(layersParse12.mock.callCount() > 0);
    assert.ok(preloadPalettes.mock.callCount() > 0);
    await waitFor(() => {
      assertCalledWith(dispatch, {
        type: 'BULK_PALETTE_RENDERING_SUCCESS',
        rendered: { p: 1 },
      });
      assertCalledWith(dispatch, {
        type: 'LOCATION_POP',
        payload: match.anything(),
      });
    });
  });

  it('preProcessStepLink preloads palettes and promises imagery for both layer sets', async () => {
    util.fromQueryString.mock.mockImplementation(returns({
      l: 'layersA', t: '2020-01-01', l1: 'layersB', t1: '2020-01-02',
    }));
    const promiseImageryForTour = mock.fn(() => Promise.resolve());
    await props.preProcessStepLink('l=layersA', { config: true }, promiseImageryForTour);
    assert.ok(preloadPalettes.mock.callCount() > 0);
    await waitFor(() => {
      assertCalledWith(dispatch, {
        type: 'BULK_PALETTE_PRELOADING_SUCCESS',
        tourStoryPalettes: { p: 1 },
      });
      assert.equal(promiseImageryForTour.mock.callCount(), 2);
      assertCalledWith(promiseImageryForTour, match.any(Array), '2020-01-02', 'activeB');
    });
  });
});
