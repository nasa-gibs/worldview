/* eslint-disable no-underscore-dangle */
/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertHasAttribute, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, mockImplementationOnce, returns } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

// ─── Mock DnD ────────────────────────────────────────────────────────────────

let mockUseSortableReturn = {
  attributes: {},
  listeners: {},
  setNodeRef: mock.fn(),
  setActivatorNodeRef: mock.fn(),
  transform: null,
  transition: undefined,
  isDragging: false,
};

mock.module('@dnd-kit/core', {
  cache: true,
  exports: {
    default: (() => {
      const React = require('react');
      return {
        DndContext: ({ children, onDragEnd }) => {
          global.__capturedOnDragEnd = onDragEnd;
          return React.createElement('div', { 'data-testid': 'dnd-context' }, children);
        },
        closestCenter: {},
      };
    })(),
  },
});
mock.module('@dnd-kit/sortable', {
  cache: true,
  exports: {
    default: (() => {
      const React = require('react');
      return {
        SortableContext: ({ children }) => React.createElement('div', { 'data-testid': 'sortable-context' }, children),
        verticalListSortingStrategy: {},
        arrayMove: mock.fn((arr, from, to) => {
          const result = [...arr];
          const [item] = result.splice(from, 1);
          result.splice(to, 0, item);
          return result;
        }),
        useSortable: mock.fn(() => mockUseSortableReturn),
      };
    })(),
  },
});
// ─── Mock LayerList ───────────────────────────────────────────────────────────

mock.module('./layer-list', {
  cache: true,
  exports: {
    default: function MockLayerList({
      title, groupId, collapsed, compareState, layerSplit, layers, dragHandleProps, toggleCollapse,
    }) {
      const React = require('react');
      return React.createElement('div', {
        'data-testid': `layer-list-${groupId}`,
        'data-title': title,
        'data-collapsed': String(collapsed),
        'data-compare-state': compareState,
        'data-layer-split': String(layerSplit),
        'data-layers-count': layers ? String(layers.length) : '0',
        onClick: toggleCollapse,
      });
    },
  },
});
// ─── Mock util ────────────────────────────────────────────────────────────────

mock.module('../../util/util', {
  cache: true,
  exports: {
    cleanId: mock.fn((id) => id.replace(/\s+/g, '-').toLowerCase()),
  },
});
// ─── Mock selectors ───────────────────────────────────────────────────────────

mock.module('../../modules/layers/selectors', {
  cache: true,
  exports: {
    getAllActiveOverlaysBaselayers: mock.fn(() => ({
      baselayers: [{ id: 'base1', visible: true }],
      overlays: [
        { id: 'overlay1', visible: true, layergroup: 'Overlays' },
        { id: 'overlay2', visible: false, layergroup: 'Reference' },
      ],
    })),
    getActiveOverlayGroups: mock.fn(() => [
      { groupName: 'Group A', layers: ['overlay1'], collapsed: false },
      { groupName: 'Group B', layers: ['overlay2'], collapsed: true },
    ]),
    getActiveLayersMap: mock.fn(() => ({
      overlay1: { id: 'overlay1', visible: true, layergroup: 'Overlays' },
      overlay2: { id: 'overlay2', visible: false, layergroup: 'Reference' },
      base1: { id: 'base1', visible: true },
    })),
    getFilteredOverlayGroups: mock.fn((groups, overlays) => {
      return groups.filter((g) => g.layers.some((id) => overlays.find((o) => o.id === id)));
    }),
  },
});
// ─── Mock actions ─────────────────────────────────────────────────────────────

mock.module('../../modules/layers/actions', {
  cache: true,
  exports: {
    reorderOverlayGroups: mock.fn(() => ({ type: 'REORDER_OVERLAY_GROUPS' })),
    toggleGroupCollapsed: mock.fn(() => ({ type: 'TOGGLE_GROUP_COLLAPSED' })),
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
// ─── Mock react-device-detect ─────────────────────────────────────────────────

mock.module('react-device-detect', {
  cache: true,
  exports: {
    isMobileOnly: false,
    isTablet: false,
  },
});
// ─── Mock SearchUiProvider ────────────────────────────────────────────────────

mock.module('../../components/layer/product-picker/search-ui-provider', {
  cache: true,
  exports: {
    default: function MockSearchUiProvider() {
      const React = require('react');
      return React.createElement('div', { 'data-testid': 'search-ui-provider' });
    },
  },
});
// ─── Mock react-redux ─────────────────────────────────────────────────────────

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
const { default: LayersContainer } = require('./layers-container');
const { arrayMove } = require('@dnd-kit/sortable');
const {
  getAllActiveOverlaysBaselayers,
  getActiveOverlayGroups,
  getActiveLayersMap,
  getFilteredOverlayGroups,
} = require('../../modules/layers/selectors');
const {
  reorderOverlayGroups: reorderOverlayGroupsAction,
  toggleGroupCollapsed: toggleGroupCollapsedAction,
} = require('../../modules/layers/actions');
const { openCustomContent } = require('../../modules/modal/actions');
const { stop: stopAnimationAction } = require('../../modules/animation/actions');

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
  delete global.__capturedOnDragEnd;
  mockUseSortableReturn = {
    attributes: {},
    listeners: {},
    setNodeRef: mock.fn(),
    setActivatorNodeRef: mock.fn(),
    transform: null,
    transition: undefined,
    isDragging: false,
  };
  const { useSortable } = require('@dnd-kit/sortable');
  useSortable.mock.mockImplementation(() => mockUseSortableReturn);
});

// ─── Shared fixtures ──────────────────────────────────────────────────────────

const defaultOverlays = [
  { id: 'overlay1', visible: true, layergroup: 'Overlays' },
  { id: 'overlay2', visible: false, layergroup: 'Reference' },
];

const defaultBaselayers = [
  { id: 'base1', visible: true },
];

const defaultOverlayGroups = [
  { groupName: 'Group A', layers: ['overlay1'], collapsed: false },
  { groupName: 'Group B', layers: ['overlay2'], collapsed: true },
];

const defaultActiveLayersMap = {
  overlay1: { id: 'overlay1', visible: true, layergroup: 'Overlays' },
  overlay2: { id: 'overlay2', visible: false, layergroup: 'Reference' },
  base1: { id: 'base1', visible: true },
};

const defaultProps = {
  activeLayersMap: defaultActiveLayersMap,
  baselayers: defaultBaselayers,
  compareState: 'active',
  groupOverlays: false,
  height: 400,
  isActive: true,
  isAnimating: false,
  isEmbedModeActive: false,
  overlayGroups: defaultOverlayGroups,
  overlays: defaultOverlays,
  reorderOverlayGroups: mock.fn(),
  toggleCollapse: mock.fn(),
};

const renderComponent = (propOverrides = {}) => render(
  <LayersContainer {...defaultProps} {...propOverrides} />,
);

// ─── LayersContainer – active/inactive ───────────────────────────────────────

describe('LayersContainer active/inactive', () => {
  it('renders nothing when isActive is false', () => {
    const { container } = renderComponent({ isActive: false });
    assert.equal(container.firstChild, null);
  });

  it('renders scroll container when isActive is true', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('#layers-scroll-container'));
  });
});

// ─── LayersContainer – scroll container styles ────────────────────────────────

describe('LayersContainer scroll container styles', () => {
  it('sets minHeight to 100px and maxHeight to height+px in normal mode', () => {
    const { container } = renderComponent({ height: 350 });
    const el = container.querySelector('#layers-scroll-container');
    assert.equal(el.style.minHeight, '100px');
    assert.equal(el.style.maxHeight, '350px');
  });

  it('sets minHeight to 25px and maxHeight to 55vh in embed mode', () => {
    const { container } = renderComponent({ isEmbedModeActive: true });
    const el = container.querySelector('#layers-scroll-container');
    assert.equal(el.style.minHeight, '25px');
    assert.equal(el.style.maxHeight, '55vh');
  });

  it('always sets overflowY to auto', () => {
    const { container } = renderComponent();
    const el = container.querySelector('#layers-scroll-container');
    assert.equal(el.style.overflowY, 'auto');
  });
});

// ─── LayersContainer – overlay rendering ─────────────────────────────────────

describe('LayersContainer overlay rendering', () => {
  it('renders overlays LayerList when groupOverlays is false', () => {
    const { getByTestId } = renderComponent({ groupOverlays: false });
    assertInDocument(getByTestId('layer-list-overlays'));
  });

  it('renders DndContext when groupOverlays is true', () => {
    const { getByTestId } = renderComponent({ groupOverlays: true });
    assertInDocument(getByTestId('dnd-context'));
  });

  it('renders SortableContext with group names when groupOverlays is true', () => {
    const { getByTestId } = renderComponent({ groupOverlays: true });
    assertInDocument(getByTestId('sortable-context'));
  });

  it('renders a SortableOverlayGroup for each overlayGroup', () => {
    const { getAllByTestId } = renderComponent({ groupOverlays: true });
    // SortableOverlayGroup renders LayerList for each group
    const lists = getAllByTestId(/^layer-list-Group/);
    assert.equal(lists.length, 2);
  });

  it('does not render DndContext when groupOverlays is false', () => {
    const { queryByTestId } = renderComponent({ groupOverlays: false });
    assertNotInDocument(queryByTestId('dnd-context'));
  });

  it('hides overlays LayerList in embed mode when overlays is empty', () => {
    const { queryByTestId } = renderComponent({
      isEmbedModeActive: true,
      overlays: [],
      groupOverlays: false,
    });
    assertNotInDocument(queryByTestId('layer-list-overlays'));
  });

  it('shows overlays LayerList in embed mode when overlays is non-empty', () => {
    const { getByTestId } = renderComponent({
      isEmbedModeActive: true,
      overlays: defaultOverlays,
      groupOverlays: false,
    });
    assertInDocument(getByTestId('layer-list-overlays'));
  });

  it('passes overlays.length as layerSplit to the overlays LayerList', () => {
    const { getByTestId } = renderComponent({ groupOverlays: false });
    assertHasAttribute(getByTestId('layer-list-overlays'), 'data-layer-split', String(defaultOverlays.length));
  });
});

// ─── LayersContainer – baselayer rendering ───────────────────────────────────

describe('LayersContainer baselayer rendering', () => {
  it('renders baselayers LayerList', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('layer-list-baselayers'));
  });

  it('hides baselayers in embed mode when baselayers is empty', () => {
    const { queryByTestId } = renderComponent({
      isEmbedModeActive: true,
      baselayers: [],
    });
    assertNotInDocument(queryByTestId('layer-list-baselayers'));
  });

  it('shows baselayers in embed mode when baselayers is non-empty', () => {
    const { getByTestId } = renderComponent({
      isEmbedModeActive: true,
      baselayers: defaultBaselayers,
    });
    assertInDocument(getByTestId('layer-list-baselayers'));
  });

  it('passes overlays.length as layerSplit to baselayers LayerList', () => {
    const { getByTestId } = renderComponent();
    assertHasAttribute(getByTestId('layer-list-baselayers'), 'data-layer-split', String(defaultOverlays.length));
  });

  it('passes compareState to baselayers LayerList', () => {
    const { getByTestId } = renderComponent({ compareState: 'activeB' });
    assertHasAttribute(getByTestId('layer-list-baselayers'), 'data-compare-state', 'activeB');
  });
});

// ─── LayersContainer – overlaysCollapsed toggle ───────────────────────────────

describe('LayersContainer collapse toggles', () => {
  it('overlaysCollapsed starts false', () => {
    const { getByTestId } = renderComponent({ groupOverlays: false });
    assertHasAttribute(getByTestId('layer-list-overlays'), 'data-collapsed', 'false');
  });

  it('toggles overlaysCollapsed when overlays LayerList onClick fires', () => {
    const { getByTestId } = renderComponent({ groupOverlays: false });
    fireEvent.click(getByTestId('layer-list-overlays'));
    assertHasAttribute(getByTestId('layer-list-overlays'), 'data-collapsed', 'true');
  });

  it('baselayersCollapsed starts false', () => {
    const { getByTestId } = renderComponent();
    assertHasAttribute(getByTestId('layer-list-baselayers'), 'data-collapsed', 'false');
  });

  it('toggles baselayersCollapsed when baselayers LayerList onClick fires', () => {
    const { getByTestId } = renderComponent();
    fireEvent.click(getByTestId('layer-list-baselayers'));
    assertHasAttribute(getByTestId('layer-list-baselayers'), 'data-collapsed', 'true');
  });

  it('toggles back to false on second click for overlays', () => {
    const { getByTestId } = renderComponent({ groupOverlays: false });
    fireEvent.click(getByTestId('layer-list-overlays'));
    fireEvent.click(getByTestId('layer-list-overlays'));
    assertHasAttribute(getByTestId('layer-list-overlays'), 'data-collapsed', 'false');
  });
});

// ─── LayersContainer – onDragEnd ─────────────────────────────────────────────

describe('LayersContainer onDragEnd', () => {
  it('returns early when over is null', () => {
    const reorderOverlayGroups = mock.fn();
    renderComponent({ groupOverlays: true, reorderOverlayGroups });
    global.__capturedOnDragEnd({ active: { id: 'Group A' }, over: null });
    assert.equal(reorderOverlayGroups.mock.callCount(), 0);
  });

  it('returns early when active.id equals over.id', () => {
    const reorderOverlayGroups = mock.fn();
    renderComponent({ groupOverlays: true, reorderOverlayGroups });
    global.__capturedOnDragEnd({ active: { id: 'Group A' }, over: { id: 'Group A' } });
    assert.equal(reorderOverlayGroups.mock.callCount(), 0);
  });

  it('returns early when source group is not found', () => {
    const reorderOverlayGroups = mock.fn();
    renderComponent({ groupOverlays: true, reorderOverlayGroups });
    global.__capturedOnDragEnd({ active: { id: 'Unknown Group' }, over: { id: 'Group B' } });
    assert.equal(reorderOverlayGroups.mock.callCount(), 0);
  });

  it('returns early when destination group is not found', () => {
    const reorderOverlayGroups = mock.fn();
    renderComponent({ groupOverlays: true, reorderOverlayGroups });
    global.__capturedOnDragEnd({ active: { id: 'Group A' }, over: { id: 'Unknown Group' } });
    assert.equal(reorderOverlayGroups.mock.callCount(), 0);
  });

  it('calls arrayMove and reorderOverlayGroups on valid drag', () => {
    const reorderOverlayGroups = mock.fn();
    renderComponent({ groupOverlays: true, reorderOverlayGroups });
    global.__capturedOnDragEnd({ active: { id: 'Group A' }, over: { id: 'Group B' } });
    assert.ok(arrayMove.mock.callCount() > 0);
    assert.equal(reorderOverlayGroups.mock.callCount(), 1);
  });

  it('passes reordered layers concatenated with baselayers to reorderOverlayGroups', () => {
    const reorderOverlayGroups = mock.fn();
    renderComponent({ groupOverlays: true, reorderOverlayGroups });
    global.__capturedOnDragEnd({ active: { id: 'Group A' }, over: { id: 'Group B' } });
    const [newLayers] = reorderOverlayGroups.mock.calls[0].arguments;
    // Should end with the baselayer
    assert.deepEqual(newLayers[newLayers.length - 1], defaultBaselayers[0]);
  });

  it('passes reordered groups as second argument to reorderOverlayGroups', () => {
    const reorderOverlayGroups = mock.fn();
    renderComponent({ groupOverlays: true, reorderOverlayGroups });
    global.__capturedOnDragEnd({ active: { id: 'Group A' }, over: { id: 'Group B' } });
    const [, newGroups] = reorderOverlayGroups.mock.calls[0].arguments;
    assert.equal(Array.isArray(newGroups), true);
    assert.equal(newGroups.length, 2);
  });
});

// ─── SortableOverlayGroup – rendered via LayersContainer ─────────────────────

describe('SortableOverlayGroup rendering', () => {
  it('renders li with id combining compareState and groupName', () => {
    const { container } = renderComponent({ groupOverlays: true, compareState: 'active' });
    assertInDocument(container.querySelector('#active-group-a'));
  });

  it('renders LayerList inside each group li', () => {
    const { getAllByTestId } = renderComponent({ groupOverlays: true });
    assert.equal(getAllByTestId(/^layer-list-Group/).length, 2);
  });

  it('passes groupName as title to LayerList', () => {
    const { getByTestId } = renderComponent({ groupOverlays: true });
    assertHasAttribute(getByTestId('layer-list-Group A'), 'data-title', 'Group A');
  });

  it('passes collapsed from group to LayerList', () => {
    const { getByTestId } = renderComponent({ groupOverlays: true });
    assertHasAttribute(getByTestId('layer-list-Group A'), 'data-collapsed', 'false');
    assertHasAttribute(getByTestId('layer-list-Group B'), 'data-collapsed', 'true');
  });

  it('returns null when group has no layers property', () => {
    const groups = [{ groupName: 'Empty Group', layers: null, collapsed: false }];
    const { queryByTestId } = renderComponent({
      groupOverlays: true,
      overlayGroups: groups,
    });
    assertNotInDocument(queryByTestId('layer-list-Empty Group'));
  });

  it('applies transform style when useSortable returns a transform', () => {
    const { useSortable } = require('@dnd-kit/sortable');
    useSortable.mock.mockImplementation(returns({
      ...mockUseSortableReturn,
      transform: { x: 10, y: 20 },
      transition: 'transform 200ms',
    }));
    const { container } = renderComponent({ groupOverlays: true });
    const li = container.querySelector('li');
    assert.equal(li.style.transform, 'translate3d(10px, 20px, 0)');
    assert.equal(li.style.transition, 'transform 200ms');
  });

  it('applies opacity style when isDragging is true', () => {
    const { useSortable } = require('@dnd-kit/sortable');
    useSortable.mock.mockImplementation(returns({
      ...mockUseSortableReturn,
      isDragging: true,
    }));
    const { container } = renderComponent({ groupOverlays: true });
    const li = container.querySelector('li');
    assert.equal(li.style.opacity, '0.8');
  });

  it('does not set opacity style when isDragging is false', () => {
    const { container } = renderComponent({ groupOverlays: true });
    const li = container.querySelector('li');
    assert.equal(li.style.opacity, '');
  });

  it('disables useSortable when isEmbedModeActive is true', () => {
    const { useSortable } = require('@dnd-kit/sortable');
    renderComponent({ groupOverlays: true, isEmbedModeActive: true });
    const callArg = useSortable.mock.calls[0].arguments[0];
    assert.equal(callArg.disabled, true);
  });

  it('disables useSortable when isAnimating is true', () => {
    const { useSortable } = require('@dnd-kit/sortable');
    renderComponent({ groupOverlays: true, isAnimating: true });
    const callArg = useSortable.mock.calls[0].arguments[0];
    assert.equal(callArg.disabled, true);
  });

  it('enables useSortable when neither embed nor animating', () => {
    const { useSortable } = require('@dnd-kit/sortable');
    renderComponent({ groupOverlays: true, isEmbedModeActive: false, isAnimating: false });
    const callArg = useSortable.mock.calls[0].arguments[0];
    assert.equal(callArg.disabled, false);
  });
});

// ─── mapStateToProps ──────────────────────────────────────────────────────────

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    compare: { active: false },
    embed: { isEmbedModeActive: false },
    layers: {
      active: { groupOverlays: true },
      activeB: { groupOverlays: false },
    },
    animation: { isPlaying: false },
    screenSize: { isMobileDevice: false, breakpoints: {}, screenWidth: 1024 },
    ...overrides,
  });

  it('maps isAnimating from animation.isPlaying', () => {
    const state = makeState({ animation: { isPlaying: true } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isAnimating, true);
  });

  it('maps isCompareActive from compare.active', () => {
    const state = makeState({ compare: { active: true } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isCompareActive, true);
  });

  it('maps isEmbedModeActive from embed.isEmbedModeActive', () => {
    const state = makeState({ embed: { isEmbedModeActive: true } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isEmbedModeActive, true);
  });

  it('maps isMobile from screenSize.isMobileDevice', () => {
    const state = makeState({
      screenSize: { isMobileDevice: true, breakpoints: {}, screenWidth: 400 },
    });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.isMobile, true);
  });

  it('maps breakpoints from screenSize.breakpoints', () => {
    const bp = { sm: 576, md: 768 };
    const state = makeState({
      screenSize: { isMobileDevice: false, breakpoints: bp, screenWidth: 1024 },
    });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.deepEqual(result.breakpoints, bp);
  });

  it('maps screenWidth from screenSize.screenWidth', () => {
    const state = makeState({
      screenSize: { isMobileDevice: false, breakpoints: {}, screenWidth: 800 },
    });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.screenWidth, 800);
  });

  it('uses compareState from ownProps to read groupOverlays', () => {
    const result = capturedMapStateToProps(makeState(), { compareState: 'activeB' });
    assert.equal(result.groupOverlays, false);
  });

  it('calls getAllActiveOverlaysBaselayers and returns baselayers and overlays', () => {
    const state = makeState();
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assertCalledWith(getAllActiveOverlaysBaselayers, state);
    assert.deepEqual(result.baselayers, [{ id: 'base1', visible: true }]);
    assert.equal(result.overlays.length, 2);
  });

  it('calls getActiveLayersMap and returns activeLayersMap', () => {
    const state = makeState();
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assertCalledWith(getActiveLayersMap, state);
    assert.notEqual(result.activeLayersMap, undefined);
  });

  it('returns empty overlayGroups when groupOverlays is false', () => {
    const result = capturedMapStateToProps(makeState(), { compareState: 'activeB' });
    assert.deepEqual(result.overlayGroups, []);
    assert.equal(getActiveOverlayGroups.mock.callCount(), 0);
  });

  it('calls getActiveOverlayGroups when groupOverlays is true', () => {
    const state = makeState();
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assertCalledWith(getActiveOverlayGroups, state);
    assert.ok(result.overlayGroups.length > 0);
  });

  it('filters baselayers to visible only in embed mode', () => {
    mockImplementationOnce(getAllActiveOverlaysBaselayers, returns({
      baselayers: [
        { id: 'base1', visible: true },
        { id: 'base2', visible: false },
      ],
      overlays: [],
    }));
    const state = makeState({ embed: { isEmbedModeActive: true } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.baselayers.every((l) => l.visible), true);
    assert.equal(result.baselayers.some((l) => !l.visible), false);
  });

  it('filters overlays to visible and non-Reference in embed mode', () => {
    const state = makeState({ embed: { isEmbedModeActive: true } });
    const result = capturedMapStateToProps(state, { compareState: 'active' });
    assert.equal(result.overlays.every((l) => l.visible && l.layergroup !== 'Reference'), true);
  });

  it('calls getFilteredOverlayGroups in embed mode', () => {
    const state = makeState({ embed: { isEmbedModeActive: true } });
    capturedMapStateToProps(state, { compareState: 'active' });
    assert.ok(getFilteredOverlayGroups.mock.callCount() > 0);
  });

  it('does not call getFilteredOverlayGroups when not in embed mode', () => {
    capturedMapStateToProps(makeState(), { compareState: 'active' });
    assert.equal(getFilteredOverlayGroups.mock.callCount(), 0);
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

  it('reorderOverlayGroups dispatches reorderOverlayGroupsAction', () => {
    const layers = [{ id: 'overlay1' }];
    const groups = [{ groupName: 'Group A' }];
    mapped.reorderOverlayGroups(layers, groups);
    assertCalledWith(reorderOverlayGroupsAction, layers, groups);
    assertCalledWith(dispatch, { type: 'REORDER_OVERLAY_GROUPS' });
  });

  it('toggleCollapse dispatches toggleGroupCollapsedAction', () => {
    mapped.toggleCollapse('Group A', true);
    assertCalledWith(toggleGroupCollapsedAction, 'Group A', true);
    assertCalledWith(dispatch, { type: 'TOGGLE_GROUP_COLLAPSED' });
  });

  it('addLayers dispatches openCustomContent when not animating', () => {
    mapped.addLayers(false);
    assert.equal(stopAnimationAction.mock.callCount(), 0);
    assertCalledWith(openCustomContent, 'LAYER_PICKER_COMPONENT', match.objectContaining({ backdrop: true }));
    assertCalledWith(dispatch, { type: 'OPEN_CUSTOM_CONTENT' });
  });

  it('addLayers dispatches stop animation before openCustomContent when animating', () => {
    mapped.addLayers(true);
    assert.ok(stopAnimationAction.mock.callCount() > 0);
    assertCalledWith(dispatch, { type: 'STOP_ANIMATION' });
    assertCalledWith(dispatch, { type: 'OPEN_CUSTOM_CONTENT' });
  });

  it('addLayers passes headerText null to openCustomContent', () => {
    mapped.addLayers(false);
    const [, opts] = openCustomContent.mock.calls[0].arguments;
    assert.equal(opts.headerText, null);
  });

  it('addLayers sets wrapClassName to empty string', () => {
    mapped.addLayers(false);
    const [, opts] = openCustomContent.mock.calls[0].arguments;
    assert.equal(opts.wrapClassName, '');
  });
});
