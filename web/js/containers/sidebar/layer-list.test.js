/* eslint-disable no-underscore-dangle */
/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  assertHasAttribute,
  assertHasClass,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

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
        SortableContext: ({ children }) => React.createElement(
          'div',
          { 'data-testid': 'sortable-context' },
          children,
        ),
        verticalListSortingStrategy: {},
        arrayMove: mock.fn((arr, from, to) => {
          const result = [...arr];
          const [item] = result.splice(from, 1);
          result.splice(to, 0, item);
          return result;
        }),
      };
    })(),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({
      icon, className, onClick, onPointerDown, onMouseDown,
    }) => {
      const React = require('react');
      return React.createElement('span', {
        'data-testid': `fa-icon-${icon}`,
        className,
        onClick,
        onPointerDown,
        onMouseDown,
      });
    },
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    default: (() => {
      const React = require('react');
      return {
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
        DropdownMenu: ({ children, onPointerDown, onMouseDown }) => React.createElement(
          'div',
          { 'data-testid': 'dropdown-menu', onPointerDown, onMouseDown },
          children,
        ),
        DropdownItem: ({
          children, id, onClick, onPointerDown, onMouseDown,
        }) => React.createElement(
          'button',
          {
            'data-testid': `dropdown-item-${id}`,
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
mock.module('./layer-row', {
  cache: true,
  exports: {
    default: function MockLayerRow({
      layer, compareState, isChartingActive, isDisabled, isVisible,
    }) {
      return (
        <div
          data-testid={`layer-row-${layer.id}`}
          data-compare-state={compareState}
          data-is-charting={String(isChartingActive)}
          data-is-disabled={String(isDisabled)}
          data-is-visible={String(isVisible)}
        />
      );
    },
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    encodeId: mock.fn((id) => id),
  },
});
mock.module('lodash', {
  cache: true,
  exports: {
    get: mock.fn((obj, path) => {
      if (!obj || !path) return undefined;
      return path.split('.').reduce(
        (acc, key) => (acc !== null && acc !== undefined ? acc[key] : undefined),
        obj,
      );
    }),
  },
});
mock.module('../../modules/layers/selectors', {
  cache: true,
  exports: {
    replaceSubGroup: mock.fn((layerId, nextLayerId, activeLayers) => activeLayers),
    getZotsForActiveLayers: mock.fn(() => ({ layer1: 'zot-data' })),
    getTitles: mock.fn(() => ({ title: 'Layer Title', subtitle: '' })),
    getActiveLayers: mock.fn(() => [
      { id: 'layer1', layergroup: 'Overlays', visible: true },
      { id: 'layer2', layergroup: 'Reference', visible: false },
    ]),
    memoizedAvailable: mock.fn(() => mock.fn(() => true)),
  },
});
mock.module('../../modules/layers/actions', {
  cache: true,
  exports: {
    reorderLayers: mock.fn(() => ({ type: 'REORDER_LAYERS' })),
    removeGroup: mock.fn(() => ({ type: 'REMOVE_GROUP' })),
    toggleGroupVisibility: mock.fn(() => ({ type: 'TOGGLE_GROUP_VISIBILITY' })),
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

const { default: LayerList } = require('./layer-list');
const {
  replaceSubGroup,
  getZotsForActiveLayers,
  getTitles,
  memoizedAvailable,
} = require('../../modules/layers/selectors');
const {
  reorderLayers: reorderLayersAction,
  removeGroup: removeGroupAction,
  toggleGroupVisibility: toggleGroupVisibilityAction,
} = require('../../modules/layers/actions');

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
});

const defaultLayers = [
  { id: 'layer1', projections: { 'EPSG:4326': true }, visible: true },
  { id: 'layer2', projections: { 'EPSG:4326': true }, visible: false },
];

const defaultProps = {
  activeLayers: [...defaultLayers],
  activeChartingLayer: null,
  available: mock.fn(() => true),
  collapsed: false,
  compareState: 'active',
  dragHandleProps: {},
  getNames: mock.fn(() => ({ title: 'Layer Title', subtitle: '' })),
  groupId: 'group1',
  isAnimating: false,
  isChartingActive: false,
  isMobile: false,
  layerSplit: 0,
  layers: defaultLayers,
  numVisible: 1,
  projId: 'EPSG:4326',
  reorderLayers: mock.fn(),
  removeGroup: mock.fn(),
  title: 'Test Group',
  toggleCollapse: mock.fn(),
  toggleVisibility: mock.fn(),
  zots: {},
};

const renderComponent = (propOverrides = {}) => render(
  <LayerList {...defaultProps} {...propOverrides} />,
);

// ─── Rendering ────────────────────────────────────────────────────────────────

describe('LayerList rendering', () => {
  it('renders container div with id composed of compareState and groupId', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('#active-group1'));
  });

  it('uses correct id with different compareState and groupId', () => {
    const { container } = renderComponent({ compareState: 'activeB', groupId: 'grp2' });
    assertInDocument(container.querySelector('#activeB-grp2'));
  });

  it('renders layer group header', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.layer-group-header'));
  });

  it('renders title in h3', () => {
    const { container } = renderComponent({ title: 'My Layers' });
    assert.ok(container.querySelector('.layer-group-title').textContent.includes('My Layers'));
  });

  it('appends collapsed count when collapsed is true', () => {
    const { container } = renderComponent({ collapsed: true, numVisible: 1 });
    // layersInProj = both layers (both in EPSG:4326)
    assert.ok(container.querySelector('.layer-group-title').textContent.includes('(1/2)'));
  });

  it('does not append count when collapsed is false', () => {
    const { container } = renderComponent({ collapsed: false });
    assert.ok(!container.querySelector('.layer-group-title').textContent.includes('('));
  });

  it('counts only layers in current projection for collapsed total', () => {
    const mixedLayers = [
      { id: 'layer1', projections: { 'EPSG:4326': true }, visible: true },
      { id: 'layer2', projections: { 'EPSG:3413': true }, visible: false },
    ];
    const { container } = renderComponent({
      layers: mixedLayers,
      projId: 'EPSG:4326',
      collapsed: true,
      numVisible: 1,
    });
    assert.ok(container.querySelector('.layer-group-title').textContent.includes('(1/1)'));
  });

  it('renders layer list without hidden class when not collapsed', () => {
    const { container } = renderComponent({ collapsed: false });
    assertNotHasClass(container.querySelector('.category'), 'hidden');
  });

  it('renders layer list with hidden class when collapsed', () => {
    const { container } = renderComponent({ collapsed: true });
    assertHasClass(container.querySelector('.category'), 'hidden');
  });

  it('renders a LayerRow for each layer', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('layer-row-layer1'));
    assertInDocument(getByTestId('layer-row-layer2'));
  });

  it('passes compareState to LayerRow', () => {
    const { getByTestId } = renderComponent({ compareState: 'activeB' });
    assertHasAttribute(getByTestId('layer-row-layer1'), 'data-compare-state', 'activeB');
  });

  it('passes isChartingActive to LayerRow', () => {
    const { getByTestId } = renderComponent({ isChartingActive: true });
    assertHasAttribute(getByTestId('layer-row-layer1'), 'data-is-charting', 'true');
  });

  it('passes isDisabled based on available(id)', () => {
    const available = mock.fn((id) => id !== 'layer1');
    const { getByTestId } = renderComponent({ available });
    assertHasAttribute(getByTestId('layer-row-layer1'), 'data-is-disabled', 'true');
    assertHasAttribute(getByTestId('layer-row-layer2'), 'data-is-disabled', 'false');
  });

  it('passes isVisible from layer.visible', () => {
    const { getByTestId } = renderComponent();
    assertHasAttribute(getByTestId('layer-row-layer1'), 'data-is-visible', 'true');
    assertHasAttribute(getByTestId('layer-row-layer2'), 'data-is-visible', 'false');
  });

  it('renders DndContext', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('dnd-context'));
  });

  it('renders collapse caret-down icon when not collapsed', () => {
    const { queryByTestId } = renderComponent({ collapsed: false });
    assertInDocument(queryByTestId('fa-icon-caret-down'));
  });

  it('renders collapse caret-left icon when collapsed', () => {
    const { queryByTestId } = renderComponent({ collapsed: true });
    assertInDocument(queryByTestId('fa-icon-caret-left'));
  });

  it('does not render collapse icon when isChartingActive is true', () => {
    const { queryByTestId } = renderComponent({ isChartingActive: true });
    assertNotInDocument(queryByTestId('fa-icon-caret-down'));
    assertNotInDocument(queryByTestId('fa-icon-caret-left'));
  });

  it('spreads dragHandleProps onto the header div', () => {
    const { container } = renderComponent({ dragHandleProps: { 'data-drag': 'handle' } });
    assertHasAttribute(container.querySelector('.layer-group-header'), 'data-drag', 'handle');
  });
});

// ─── Layer sorting ────────────────────────────────────────────────────────────

describe('LayerList layer sorting', () => {
  const sortLayers = [
    { id: 'layerA', projections: { 'EPSG:4326': true }, visible: true, shouldHide: false },
    { id: 'layerB', projections: { 'EPSG:4326': true }, visible: false, shouldHide: true },
    { id: 'layerC', projections: { 'EPSG:4326': true }, visible: true, shouldHide: false },
  ];

  it('preserves layer order when isChartingActive is false', () => {
    const { getAllByTestId } = render(
      <LayerList {...defaultProps} layers={sortLayers} isChartingActive={false} />,
    );
    const ids = getAllByTestId(/^layer-row-/).map((el) => el.getAttribute('data-testid'));
    assert.deepEqual(ids, ['layer-row-layerA', 'layer-row-layerB', 'layer-row-layerC']);
  });

  it('sorts shouldHide=true layers to the end when isChartingActive is true', () => {
    const { getAllByTestId } = render(
      <LayerList {...defaultProps} layers={sortLayers} isChartingActive />,
    );
    const ids = getAllByTestId(/^layer-row-/).map((el) => el.getAttribute('data-testid'));
    assert.ok(ids.indexOf('layer-row-layerB') > ids.indexOf('layer-row-layerA'));
    assert.ok(ids.indexOf('layer-row-layerB') > ids.indexOf('layer-row-layerC'));
  });

  it('keeps equal shouldHide layers in original order when charting', () => {
    const equalLayers = [
      { id: 'layerX', projections: { 'EPSG:4326': true }, visible: true, shouldHide: false },
      { id: 'layerY', projections: { 'EPSG:4326': true }, visible: true, shouldHide: false },
    ];
    const { getAllByTestId } = render(
      <LayerList {...defaultProps} layers={equalLayers} isChartingActive />,
    );
    const ids = getAllByTestId(/^layer-row-/).map((el) => el.getAttribute('data-testid'));
    assert.equal(ids[0], 'layer-row-layerX');
    assert.equal(ids[1], 'layer-row-layerY');
  });
});

// ─── Dropdown visibility ──────────────────────────────────────────────────────

describe('LayerList dropdown visibility', () => {
  it('does not render dropdown before mouseEnter when isMobile is false', () => {
    const { queryByTestId } = renderComponent({ isMobile: false });
    assertNotInDocument(queryByTestId('dropdown'));
  });

  it('renders dropdown after mouseEnter when not animating and not charting', () => {
    const { container, getByTestId } = renderComponent({ isMobile: false });
    fireEvent.mouseEnter(container.querySelector('.layer-group-header'));
    assertInDocument(getByTestId('dropdown'));
  });

  it('hides dropdown after mouseLeave', () => {
    const { container, queryByTestId } = renderComponent({ isMobile: false });
    const header = container.querySelector('.layer-group-header');
    fireEvent.mouseEnter(header);
    fireEvent.mouseLeave(header);
    assertNotInDocument(queryByTestId('dropdown'));
  });

  it('always renders dropdown when isMobile is true', () => {
    const { queryByTestId } = renderComponent({ isMobile: true });
    assertInDocument(queryByTestId('dropdown'));
  });

  it('does not render dropdown when isAnimating even if isMobile', () => {
    const { queryByTestId } = renderComponent({ isMobile: true, isAnimating: true });
    assertNotInDocument(queryByTestId('dropdown'));
  });

  it('does not render dropdown when isChartingActive even if isMobile', () => {
    const { queryByTestId } = renderComponent({ isMobile: true, isChartingActive: true });
    assertNotInDocument(queryByTestId('dropdown'));
  });

  it('does not hide dropdown button on mouseLeave when menu is open', () => {
    const { container, getByTestId } = renderComponent({ isMobile: false });
    const header = container.querySelector('.layer-group-header');
    fireEvent.mouseEnter(header);
    fireEvent.click(getByTestId('dropdown-outer-toggle')); // open menu
    fireEvent.mouseLeave(header); // should not hide because menu is open
    assertInDocument(getByTestId('dropdown'));
  });

  it('hides dropdown button when menu is toggled closed', () => {
    const { container, queryByTestId, getByTestId } = renderComponent({ isMobile: false });
    const header = container.querySelector('.layer-group-header');
    fireEvent.mouseEnter(header);
    fireEvent.click(getByTestId('dropdown-outer-toggle')); // open
    fireEvent.click(getByTestId('dropdown-outer-toggle')); // close — also clears showDropdownBtn
    assertNotInDocument(queryByTestId('dropdown'));
  });

  it('dropdown isOpen starts false', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    assertHasAttribute(getByTestId('dropdown'), 'data-is-open', 'false');
  });

  it('dropdown isOpen becomes true after toggle click', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    fireEvent.click(getByTestId('dropdown-outer-toggle'));
    assertHasAttribute(getByTestId('dropdown'), 'data-is-open', 'true');
  });
});

// ─── Dropdown menu item actions ───────────────────────────────────────────────

describe('LayerList dropdown menu actions', () => {
  it('calls toggleVisibility with layer ids and true when Show All is clicked', () => {
    const toggleVisibility = mock.fn();
    const { getByTestId } = renderComponent({ isMobile: true, toggleVisibility });
    fireEvent.click(getByTestId('dropdown-item-show-all'));
    assertCalledWith(toggleVisibility, ['layer1', 'layer2'], true);
  });

  it('calls toggleVisibility with layer ids and false when Hide All is clicked', () => {
    const toggleVisibility = mock.fn();
    const { getByTestId } = renderComponent({ isMobile: true, toggleVisibility });
    fireEvent.click(getByTestId('dropdown-item-hide-all'));
    assertCalledWith(toggleVisibility, ['layer1', 'layer2'], false);
  });

  it('calls removeGroup with layer ids when Remove Group is clicked', () => {
    const removeGroup = mock.fn();
    const { getByTestId } = renderComponent({ isMobile: true, removeGroup });
    fireEvent.click(getByTestId('dropdown-item-remove-group'));
    assertCalledWith(removeGroup, ['layer1', 'layer2']);
  });

  it('passes correct groupLayerIds when layers change', () => {
    const toggleVisibility = mock.fn();
    const extraLayers = [
      ...defaultLayers,
      { id: 'layer3', projections: { 'EPSG:4326': true }, visible: true },
    ];
    const { getByTestId } = renderComponent({
      isMobile: true,
      layers: extraLayers,
      toggleVisibility,
    });
    fireEvent.click(getByTestId('dropdown-item-show-all'));
    assertCalledWith(toggleVisibility, ['layer1', 'layer2', 'layer3'], true);
  });
});

// ─── Collapse/expand ──────────────────────────────────────────────────────────

describe('LayerList collapse interactions', () => {
  it('calls toggleCollapse with groupId and true when not collapsed', () => {
    const toggleCollapse = mock.fn();
    const { getByTestId } = renderComponent({ toggleCollapse, collapsed: false });
    fireEvent.click(getByTestId('fa-icon-caret-down'));
    assertCalledWith(toggleCollapse, 'group1', true);
  });

  it('calls toggleCollapse with groupId and false when collapsed', () => {
    const toggleCollapse = mock.fn();
    const { getByTestId } = renderComponent({ toggleCollapse, collapsed: true });
    fireEvent.click(getByTestId('fa-icon-caret-left'));
    assertCalledWith(toggleCollapse, 'group1', false);
  });
});

// ─── stopDndActivation ────────────────────────────────────────────────────────

describe('LayerList stopDndActivation', () => {
  it('does not throw when pointer events fire on dropdown toggle', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    assert.doesNotThrow(() => {
      fireEvent.pointerDown(getByTestId('dropdown-toggle'));
      fireEvent.mouseDown(getByTestId('dropdown-toggle'));
    });
  });

  it('does not throw when pointer events fire on dropdown menu', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    assert.doesNotThrow(() => {
      fireEvent.pointerDown(getByTestId('dropdown-menu'));
      fireEvent.mouseDown(getByTestId('dropdown-menu'));
    });
  });

  it('does not throw when pointer events fire on dropdown items', () => {
    const { getByTestId } = renderComponent({ isMobile: true });
    assert.doesNotThrow(() => {
      fireEvent.pointerDown(getByTestId('dropdown-item-show-all'));
    });
  });

  it('does not throw when pointer events fire on collapse icon', () => {
    const { getByTestId } = renderComponent();
    assert.doesNotThrow(() => {
      fireEvent.pointerDown(getByTestId('fa-icon-caret-down'));
      fireEvent.mouseDown(getByTestId('fa-icon-caret-down'));
    });
  });
});

// ─── DnD onDragEnd ────────────────────────────────────────────────────────────

describe('LayerList onDragEnd', () => {
  it('returns early when over is null', () => {
    const reorderLayers = mock.fn();
    renderComponent({ reorderLayers });
    global.__capturedOnDragEnd({ active: { id: 'layer1-active' }, over: null });
    assert.equal(reorderLayers.mock.callCount(), 0);
  });

  it('returns early when active.id equals over.id', () => {
    const reorderLayers = mock.fn();
    renderComponent({ reorderLayers });
    global.__capturedOnDragEnd({
      active: { id: 'layer1-active' },
      over: { id: 'layer1-active' },
    });
    assert.equal(reorderLayers.mock.callCount(), 0);
  });

  it('returns early when active.id is not found in sortableLayerIds', () => {
    const reorderLayers = mock.fn();
    renderComponent({ reorderLayers });
    global.__capturedOnDragEnd({
      active: { id: 'nonexistent-active' },
      over: { id: 'layer2-active' },
    });
    assert.equal(reorderLayers.mock.callCount(), 0);
  });

  it('calls replaceSubGroup and reorderLayers on valid drag', () => {
    const reorderLayers = mock.fn();
    renderComponent({ reorderLayers });
    global.__capturedOnDragEnd({
      active: { id: 'layer1-active' },
      over: { id: 'layer2-active' },
    });
    assert.ok(replaceSubGroup.mock.callCount() > 0);
    assert.equal(reorderLayers.mock.callCount(), 1);
  });

  it('strips compareState suffix from active.id when calling replaceSubGroup', () => {
    const reorderLayers = mock.fn();
    renderComponent({ reorderLayers, compareState: 'active' });
    global.__capturedOnDragEnd({
      active: { id: 'layer1-active' },
      over: { id: 'layer2-active' },
    });
    const [layerId] = replaceSubGroup.mock.calls[0].arguments;
    assert.equal(layerId, 'layer1');
  });

  it('passes null as nextLayerId when dragged to last position', () => {
    const reorderLayers = mock.fn();
    // 2 layers: move layer1 (idx 0) to layer2 (idx 1) → destination is last, nextLayerId = null
    renderComponent({ reorderLayers });
    global.__capturedOnDragEnd({
      active: { id: 'layer1-active' },
      over: { id: 'layer2-active' },
    });
    const [, nextLayerId] = replaceSubGroup.mock.calls[0].arguments;
    assert.equal(nextLayerId, null);
  });

  it('passes nextLayerId when dragged to non-last position', () => {
    const threeLayers = [
      { id: 'layer1', projections: { 'EPSG:4326': true }, visible: true },
      { id: 'layer2', projections: { 'EPSG:4326': true }, visible: true },
      { id: 'layer3', projections: { 'EPSG:4326': true }, visible: false },
    ];
    const reorderLayers = mock.fn();
    render(<LayerList {...defaultProps} layers={threeLayers} reorderLayers={reorderLayers} />);
    // Move layer1 (idx 0) to layer2 (idx 1):
    // arrayMove([l1,l2,l3], 0, 1) = [l2,l1,l3]; destination=1, nextIndex=2, nextLayerId='layer3'
    global.__capturedOnDragEnd({
      active: { id: 'layer1-active' },
      over: { id: 'layer2-active' },
    });
    assert.ok(replaceSubGroup.mock.callCount() > 0);
    const [, nextLayerId] = replaceSubGroup.mock.calls[0].arguments;
    assert.equal(nextLayerId, 'layer3');
  });
});

// ─── mapStateToProps ──────────────────────────────────────────────────────────

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    embed: { isEmbedModeActive: false },
    proj: { id: 'EPSG:4326' },
    config: { layers: {} },
    map: { ui: { selected: null } },
    animation: { isPlaying: false },
    screenSize: { isMobileDevice: false },
    charting: { active: false, activeLayer: null },
    ...overrides,
  });

  it('maps projId from proj.id', () => {
    const state = makeState({ proj: { id: 'EPSG:3413' } });
    const result = capturedMapStateToProps(state, { layers: [] });
    assert.equal(result.projId, 'EPSG:3413');
  });

  it('maps isAnimating from animation.isPlaying', () => {
    const state = makeState({ animation: { isPlaying: true } });
    const result = capturedMapStateToProps(state, { layers: [] });
    assert.equal(result.isAnimating, true);
  });

  it('maps isMobile from screenSize.isMobileDevice', () => {
    const state = makeState({ screenSize: { isMobileDevice: true } });
    const result = capturedMapStateToProps(state, { layers: [] });
    assert.equal(result.isMobile, true);
  });

  it('maps isChartingActive from charting.active', () => {
    const state = makeState({ charting: { active: true, activeLayer: null } });
    const result = capturedMapStateToProps(state, { layers: [] });
    assert.equal(result.isChartingActive, true);
  });

  it('maps activeChartingLayer from charting.activeLayer', () => {
    const state = makeState({ charting: { active: false, activeLayer: 'layer2' } });
    const result = capturedMapStateToProps(state, { layers: [] });
    assert.equal(result.activeChartingLayer, 'layer2');
  });

  it('maps isEmbedModeActive from embed.isEmbedModeActive', () => {
    const state = makeState({ embed: { isEmbedModeActive: true } });
    const result = capturedMapStateToProps(state, { layers: [] });
    assert.equal(result.isEmbedModeActive, true);
  });

  it('maps zots to empty object when map.ui.selected is null', () => {
    const state = makeState({ map: { ui: { selected: null } } });
    const result = capturedMapStateToProps(state, { layers: [] });
    assert.deepEqual(result.zots, {});
    assert.equal(getZotsForActiveLayers.mock.callCount(), 0);
  });

  it('calls getZotsForActiveLayers and maps zots when map.ui.selected is truthy', () => {
    const state = makeState({ map: { ui: { selected: {} } } });
    const result = capturedMapStateToProps(state, { layers: [] });
    assertCalledWith(getZotsForActiveLayers, state);
    assert.deepEqual(result.zots, { layer1: 'zot-data' });
  });

  it('filters Reference layers from activeLayers when isEmbedModeActive', () => {
    const state = makeState({ embed: { isEmbedModeActive: true } });
    const result = capturedMapStateToProps(state, { layers: [] });
    assert.equal(result.activeLayers.every((l) => l.layergroup !== 'Reference'), true);
    assert.equal(result.activeLayers.some((l) => l.layergroup === 'Overlays'), true);
  });

  it('includes all activeLayers including Reference when not in embed mode', () => {
    const state = makeState({ embed: { isEmbedModeActive: false } });
    const result = capturedMapStateToProps(state, { layers: [] });
    assert.equal(result.activeLayers.length, 2);
    assert.equal(result.activeLayers.some((l) => l.layergroup === 'Reference'), true);
  });

  it('calculates numVisible from visible layers in ownProps.layers', () => {
    const state = makeState();
    const ownLayers = [{ visible: true }, { visible: true }, { visible: false }];
    const result = capturedMapStateToProps(state, { layers: ownLayers });
    assert.equal(result.numVisible, 2);
  });

  it('numVisible is 0 when ownProps.layers is undefined', () => {
    const state = makeState();
    const result = capturedMapStateToProps(state, {});
    assert.equal(result.numVisible, 0);
  });

  it('getNames calls getTitles with config, layerId, and projId', () => {
    const state = makeState({ proj: { id: 'EPSG:4326' }, config: { layers: {} } });
    const result = capturedMapStateToProps(state, { layers: [] });
    result.getNames('layer1');
    assertCalledWith(getTitles, state.config, 'layer1', 'EPSG:4326');
  });

  it('available calls memoizedAvailable(state) then result with layerId', () => {
    const mockFn = mock.fn(() => true);
    memoizedAvailable.mock.mockImplementation(returns(mockFn));
    const state = makeState();
    const result = capturedMapStateToProps(state, { layers: [] });
    result.available('layer1');
    assertCalledWith(memoizedAvailable, state);
    assertCalledWith(mockFn, 'layer1');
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

  it('reorderLayers dispatches reorderLayersAction with new layer array', () => {
    const newLayers = [{ id: 'layer2' }, { id: 'layer1' }];
    mapped.reorderLayers(newLayers);
    assertCalledWith(reorderLayersAction, newLayers);
    assertCalledWith(dispatch, { type: 'REORDER_LAYERS' });
  });

  it('removeGroup dispatches removeGroupAction with layer ids', () => {
    const layerIds = ['layer1', 'layer2'];
    mapped.removeGroup(layerIds);
    assertCalledWith(removeGroupAction, layerIds);
    assertCalledWith(dispatch, { type: 'REMOVE_GROUP' });
  });

  it('toggleVisibility dispatches toggleGroupVisibilityAction with layerIds and visible', () => {
    const layerIds = ['layer1', 'layer2'];
    mapped.toggleVisibility(layerIds, false);
    assertCalledWith(toggleGroupVisibilityAction, layerIds, false);
    assertCalledWith(dispatch, { type: 'TOGGLE_GROUP_VISIBILITY' });
  });
});
