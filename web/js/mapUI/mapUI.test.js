/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, assertNotContainsEqual, match } from '#test/assert';
import { clearAllMocks, esModule, resolves, returns } from '#test/mock';
import { render, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

let mockCaptured = {};

mock.module('./components/layers/addLayer', {
  cache: true,
  exports: { default: (props) => { mockCaptured.AddLayer = props; return null; } },
});
mock.module('./components/layers/removeLayer', {
  cache: true,
  exports: { default: (props) => { mockCaptured.RemoveLayer = props; return null; } },
});
mock.module('./components/create-map/createMap', {
  cache: true,
  exports: { default: (props) => { mockCaptured.CreateMap = props; return null; } },
});
mock.module('./components/granule-hover/granuleHover', {
  cache: true,
  exports: { default: (props) => { mockCaptured.GranuleHover = props; return null; } },
});
mock.module('./components/markers/markers', {
  cache: true,
  exports: { default: (props) => { mockCaptured.Markers = props; return null; } },
});
mock.module('./components/update-date/updateDate', {
  cache: true,
  exports: { default: (props) => { mockCaptured.UpdateDate = props; return null; } },
});
mock.module('./components/update-opacity/updateOpacity', {
  cache: true,
  exports: { default: (props) => { mockCaptured.UpdateOpacity = props; return null; } },
});
mock.module('./components/update-projection/updateProjection', {
  cache: true,
  exports: { default: (props) => { mockCaptured.UpdateProjection = props; return null; } },
});
mock.module('./components/mouse-move-events/mouseMoveEvents', {
  cache: true,
  exports: { default: (props) => { mockCaptured.MouseMoveEvents = props; return null; } },
});
mock.module('./components/buffer-quick-animate/bufferQuickAnimate', {
  cache: true,
  exports: { default: (props) => { mockCaptured.BufferQuickAnimate = props; return null; } },
});
mock.module('./components/kiosk/kiosk-animations/kiosk-animations', {
  cache: true,
  exports: { default: (props) => { mockCaptured.KioskAnimations = props; return null; } },
});
mock.module('./components/kiosk/tile-measurement/tile-measurement', {
  cache: true,
  exports: { default: (props) => { mockCaptured.TileMeasurement = props; return null; } },
});
mock.module('./components/kiosk/travel-mode/travelMode', {
  cache: true,
  exports: { default: (props) => { mockCaptured.TravelMode = props; return null; } },
});
mock.module('./components/eic/eic', {
  cache: true,
  exports: { default: (props) => { mockCaptured.EIC = props; return null; } },
});
mock.module('./components/update-collections/updateCollections', {
  cache: true,
  exports: { default: (props) => { mockCaptured.UpdateCollections = props; return null; } },
});
mock.module('./components/dev-test-mode/dev-test-button', {
  cache: true,
  exports: { default: (props) => { mockCaptured.DevTestButton = props; return null; } },
});
mock.module('../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayers: mock.fn(() => []),
    isRenderable: mock.fn(() => true),
    getGranuleLayer: mock.fn(() => undefined),
  },
});
mock.module('../modules/date/selectors', {
  cache: true,
  exports: { getSelectedDate: mock.fn(() => new Date('2023-01-01')) },
});
mock.module('../modules/date/util', {
  cache: true,
  exports: { getNextDateTime: mock.fn(() => new Date('2023-01-02')) },
});
mock.module('../modules/map/util', {
  cache: true,
  exports: { promiseImageryForTime: mock.fn(() => Promise.resolve()) },
});
mock.module('../modules/vector-styles/util', {
  cache: true,
  exports: { updateVectorSelection: mock.fn() },
});
mock.module('../modules/map/actions', {
  cache: true,
  exports: { updateMapExtent: mock.fn(() => ({ type: 'UPDATE_MAP_EXTENT' })) },
});
mock.module('../modules/date/actions', {
  cache: true,
  exports: {
    clearPreload: mock.fn(() => ({ type: 'CLEAR_PRELOAD' })),
    setPreload: mock.fn(() => ({ type: 'SET_PRELOAD' })),
  },
});
mock.module('../util/util', {
  cache: true,
  exports: esModule({
    default: {
      events: { on: mock.fn(), off: mock.fn(), trigger: mock.fn() },
      warn: mock.fn(),
    },
  }),
});

const { getActiveLayers, isRenderable, getGranuleLayer } = require('../modules/layers/selectors');
const { getSelectedDate } = require('../modules/date/selectors');
const { getNextDateTime } = require('../modules/date/util');
const { promiseImageryForTime } = require('../modules/map/util');
const { updateVectorSelection } = require('../modules/vector-styles/util');
const { default: util } = require('../util/util');
const { REDUX_ACTION_DISPATCHED } = require('../util/constants');
const { CHANGE_PROJECTION } = require('../modules/projection/constants');
const { CLEAR_ROTATE, REFRESH_ROTATE } = require('../modules/map/constants');
const vectorStyleConstants = require('../modules/vector-styles/constants');
const dateConstants = require('../modules/date/constants');
const layerConstants = require('../modules/layers/constants');

const ConnectedMapUI = require('./mapUI').default;

const mockStore = configureMockStore();

const collection = (arr) => ({
  forEach: (fn) => arr.forEach(fn),
  getArray: () => arr,
});

const makeMap = (layers = [], isRendered = true) => {
  const view = { calculateExtent: mock.fn(() => [0, 0, 10, 10]), animate: mock.fn() };
  return {
    getView: () => view,
    getLayers: () => collection(layers),
    isRendered: () => isRendered,
  };
};

const buildState = (overrides = {}) => {
  const { date: dateOverrides, ui: uiOverrides, ...rest } = overrides;
  return {
    compare: { active: false, activeString: 'active' },
    config: {},
    date: {
      arrowDown: undefined,
      lastArrowDirection: undefined,
      lastPreloadDate: null,
      preloaded: false,
      selected: new Date('2023-01-01'),
      selectedB: new Date('2023-01-02'),
      ...dateOverrides,
    },
    embed: {},
    layers: {},
    map: {},
    palettes: {},
    proj: { id: 'geographic' },
    vectorStyles: {},
    ui: {
      eic: '', travelMode: '', displayStaticMap: false, ...uiOverrides,
    },
    ...rest,
  };
};

const buildOwnProps = (over = {}) => {
  const selected = over.selected || makeMap();
  const props = {
    compareMapUi: {},
    config: {},
    layerCreationQueue: { add: mock.fn() },
    layerQueue: { add: mock.fn() },
    models: {},
    setUI: mock.fn(),
    ui: { selected, selectedVectors: {}, dislayStaticMap: false },
    ...over,
  };
  delete props.selected;
  return props;
};

const renderComponent = (ownProps = {}, state) => {
  const store = mockStore(state || buildState());
  const props = buildOwnProps(ownProps);
  const result = render(
    <Provider store={store}>
      <ConnectedMapUI {...props} />
    </Provider>,
  );
  return { store, props, ...result };
};

const getSubscriber = () => {
  const call = util.events.on.mock.calls.map((call) => call.arguments).find(
    (c) => c[0] === REDUX_ACTION_DISPATCHED,
  );
  return call && call[1];
};

const child = (key) => mockCaptured[key];

beforeEach(() => {
  clearAllMocks();
  mockCaptured = {};
  getActiveLayers.mock.mockImplementation(returns([]));
  isRenderable.mock.mockImplementation(() => true);
  getGranuleLayer.mock.mockImplementation(() => undefined);
  getSelectedDate.mock.mockImplementation(returns(new Date('2023-01-01')));
  getNextDateTime.mock.mockImplementation(returns(new Date('2023-01-02')));
  promiseImageryForTime.mock.mockImplementation(resolves());
});

describe('MapUI rendering', () => {
  it('mounts without errors and renders child components', () => {
    renderComponent();
    assert.notEqual(child('CreateMap'), undefined);
    assert.notEqual(child('UpdateProjection'), undefined);
    assert.notEqual(child('Markers'), undefined);
  });

  it('derives state props from the store (mapStateToProps)', () => {
    renderComponent();
    assert.notEqual(child('UpdateProjection').ui, undefined);
    assert.notEqual(child('CreateMap').config, undefined);
  });

  it('renders EIC / kiosk children when EIC mode is active', () => {
    const state = buildState({
      ui: { eic: 'on', travelMode: 'on', displayStaticMap: false },
    });
    renderComponent({}, state);
    assert.notEqual(child('EIC'), undefined);
    assert.notEqual(child('KioskAnimations'), undefined);
    assert.notEqual(child('TileMeasurement'), undefined);
    assert.notEqual(child('TravelMode'), undefined);
  });

  it('runs mapStateToProps for varied store state without throwing', () => {
    const state = buildState({
      ui: { eic: 'on', travelMode: 'on', displayStaticMap: true },
      compare: { active: true, activeString: 'activeB' },
      date: {
        arrowDown: 'left',
        lastArrowDirection: 'left',
        lastPreloadDate: new Date('2023-01-01'),
        preloaded: true,
      },
    });
    assert.doesNotThrow(() => renderComponent({}, state));
  });

  it('registers and removes the REDUX_ACTION_DISPATCHED listener', () => {
    const { unmount } = renderComponent();
    assertCalledWith(util.events.on, REDUX_ACTION_DISPATCHED, match.any(Function));
    unmount();
    assertCalledWith(util.events.off, REDUX_ACTION_DISPATCHED, match.any(Function));
  });

  it('dispatches updateMapExtent + clearPreload through mapDispatchToProps', () => {
    const { store } = renderComponent();
    act(() => { child('CreateMap').updateExtent(); });
    assertContainsEqual(store.getActions(), { type: 'UPDATE_MAP_EXTENT' });
    assertContainsEqual(store.getActions(), { type: 'CLEAR_PRELOAD' });
  });
});

describe('subscribeToStore', () => {
  it('handles CHANGE_PROJECTION and a variety of action types without throwing', () => {
    renderComponent();
    const subscriber = getSubscriber();
    [
      CHANGE_PROJECTION,
      layerConstants.ADD_LAYER,
      layerConstants.REMOVE_LAYER,
      dateConstants.SELECT_DATE,
      layerConstants.UPDATE_OPACITY,
      'UNKNOWN_ACTION_TYPE',
    ].forEach((type) => {
      act(() => { subscriber({ type }); });
    });
    assert.notEqual(getSubscriber(), undefined);
  });

  it('animates the view back to 0 on CLEAR_ROTATE', () => {
    const selected = makeMap();
    renderComponent({ ui: { selected, selectedVectors: {} } });
    act(() => { getSubscriber()({ type: CLEAR_ROTATE }); });
    assertCalledWith(selected.getView().animate, { duration: 500, rotation: 0 });
  });

  it('animates to the requested rotation on REFRESH_ROTATE', () => {
    const selected = makeMap();
    renderComponent({ ui: { selected, selectedVectors: {} } });
    act(() => { getSubscriber()({ type: REFRESH_ROTATE, rotation: 1.2 }); });
    assertCalledWith(selected.getView().animate, { rotation: 1.2, duration: 500 });
  });

  it('runs updateVectorSelections on SET_SELECTED_VECTORS', () => {
    const { props } = renderComponent();
    act(() => {
      getSubscriber()({
        type: vectorStyleConstants.SET_SELECTED_VECTORS,
        payload: { layerA: true },
      });
    });
    assert.ok(updateVectorSelection.mock.callCount() > 0);
    assert.deepEqual(props.ui.selectedVectors, { layerA: true });
  });

  it('preloads tiles on CHANGE_INTERVAL', () => {
    const { props } = renderComponent();
    act(() => { getSubscriber()({ type: dateConstants.CHANGE_INTERVAL }); });
    assert.ok(props.layerQueue.add.mock.callCount() > 0);
  });

  it('handles ARROW_DOWN', () => {
    renderComponent();
    assert.doesNotThrow(() => act(() => { getSubscriber()({ type: dateConstants.ARROW_DOWN }); }));
  });
});

describe('updateExtent', () => {
  it('updates the map extent and clears preload when the map is rendered', () => {
    const selected = makeMap([], true);
    const { store } = renderComponent({ ui: { selected, selectedVectors: {} } });
    act(() => { child('CreateMap').updateExtent(); });
    assertContainsEqual(store.getActions(), { type: 'UPDATE_MAP_EXTENT' });
    assertContainsEqual(store.getActions(), { type: 'CLEAR_PRELOAD' });
  });

  it('does not clear preload when the map is not rendered', () => {
    const selected = makeMap([], false);
    const { store } = renderComponent({ ui: { selected, selectedVectors: {} } });
    act(() => { child('CreateMap').updateExtent(); });
    assertContainsEqual(store.getActions(), { type: 'UPDATE_MAP_EXTENT' });
    assertNotContainsEqual(store.getActions(), { type: 'CLEAR_PRELOAD' });
  });
});

describe('updateLayerVisibilities', () => {
  it('returns early when no map is selected', () => {
    renderComponent({ ui: { selected: null, selectedVectors: {} } });
    assert.doesNotThrow(() => act(() => { child('RemoveLayer').updateLayerVisibilities(); }));
  });

  it('sets visibility for a plain (non-compare, non-granule) layer', () => {
    const layer = {
      wv: { id: 'l1', group: 'active' },
      get: (k) => ({ date: undefined, granuleGroup: undefined, group: undefined }[k]),
      setVisible: mock.fn(),
      getLayers: () => collection([]),
    };
    const selected = makeMap([layer]);
    renderComponent({ ui: { selected, selectedVectors: {} } });
    act(() => { child('RemoveLayer').updateLayerVisibilities(); });
    assertCalledWith(layer.setVisible, true);
  });

  it('handles compare-group layers with granule subgroups', () => {
    isRenderable.mock.mockImplementation(() => false);
    const granuleTile = {
      wv: { id: 'g-tile', group: 'active' },
      get: () => undefined,
      setVisible: mock.fn(),
      getLayers: () => collection([]),
    };
    const granuleSubLayer = {
      wv: { id: 'g-sub', group: 'active' },
      get: (k) => (k === 'granuleGroup' ? true : undefined),
      setVisible: mock.fn(),
      getLayers: () => collection([granuleTile]),
    };
    const noWvSubLayer = {
      wv: null,
      get: () => undefined,
      setVisible: mock.fn(),
      getLayers: () => collection([]),
    };
    const groupLayer = {
      wv: null,
      get: (k) => (k === 'group' ? 'active' : undefined),
      setVisible: mock.fn(),
      getLayers: () => collection([noWvSubLayer, granuleSubLayer]),
    };
    const selected = makeMap([groupLayer]);
    renderComponent({ ui: { selected, selectedVectors: {} } });
    act(() => { child('RemoveLayer').updateLayerVisibilities(); });
    assertCalledWith(groupLayer.setVisible, true);
    assertCalledWith(granuleSubLayer.setVisible, true);
    assert.ok(granuleTile.setVisible.mock.callCount() > 0);
  });
});

describe('findLayer', () => {
  it('finds a top-level layer by wv id', () => {
    const layer = { wv: { id: 'l1' }, get: () => undefined };
    const selected = { ...makeMap(), getLayers: () => collection([layer]) };
    renderComponent({ ui: { selected, selectedVectors: {} } });
    const found = child('RemoveLayer').findLayer({ id: 'l1' }, 'active');
    assert.equal(found, layer);
  });

  it('descends into a compare group to find the layer', () => {
    const innerLayer = { wv: { id: 'l2' }, get: () => undefined };
    const groupLayer = {
      wv: null,
      get: (k) => (k === 'group' ? 'active' : undefined),
      getLayers: () => collection([innerLayer]),
    };
    const selected = { ...makeMap(), getLayers: () => collection([groupLayer]) };
    renderComponent({ ui: { selected, selectedVectors: {} } });
    const found = child('RemoveLayer').findLayer({ id: 'l2' }, 'active');
    assert.equal(found, innerLayer);
  });
});

describe('getGranuleOptions', () => {
  it('returns an empty object for non-granule layers', () => {
    renderComponent();
    const result = child('UpdateProjection').getGranuleOptions({}, { id: 'l1', type: 'wmts' }, 'active');
    assert.deepEqual(result, {});
  });

  it('returns granule state when available', () => {
    getGranuleLayer.mock.mockImplementation(returns({ dates: ['2023-01-01'], count: 20, geometry: { g: 1 } }));
    renderComponent();
    const result = child('UpdateProjection').getGranuleOptions(
      {},
      { id: 'gran', count: 10, type: 'granule' },
      'active',
    );
    assert.deepEqual(result, {
      granuleDates: ['2023-01-01'],
      granuleCount: 20,
      geometry: { g: 1 },
    });
  });

  it('falls back to the def count and resets dates when reset matches', () => {
    getGranuleLayer.mock.mockImplementation(returns({ dates: ['2023-01-01'], count: undefined, geometry: undefined }));
    renderComponent();
    const result = child('UpdateProjection').getGranuleOptions(
      {},
      { id: 'gran', count: 10, type: 'granule' },
      'active',
      { reset: 'gran' },
    );
    assert.equal(result.granuleDates, false);
    assert.equal(result.granuleCount, 10);
  });

  it('returns undefined granule fields when there is no granule state', () => {
    getGranuleLayer.mock.mockImplementation(() => undefined);
    renderComponent();
    const result = child('UpdateProjection').getGranuleOptions(
      {},
      { id: 'gran', count: 7, type: 'granule' },
      'active',
    );
    assert.equal(result.granuleCount, 7);
    assert.equal(result.granuleDates, undefined);
  });
});

describe('preloadNextTiles', () => {
  it('does nothing when the static map is displayed', async () => {
    const { props } = renderComponent({
      ui: { selected: makeMap(), selectedVectors: {}, dislayStaticMap: true },
    });
    await act(async () => { await child('AddLayer').preloadNextTiles(); });
    assert.equal(props.layerQueue.add.mock.callCount(), 0);
  });

  it('queues imagery for the next and previous dates', async () => {
    const { props } = renderComponent();
    await act(async () => { await child('AddLayer').preloadNextTiles(); });
    assert.ok(props.layerQueue.add.mock.callCount() > 0);
  });

  it('dispatches setPreload and queues one date when preloaded with an arrow direction', async () => {
    const state = buildState({ date: { preloaded: true, lastArrowDirection: 'right' } });
    const { props, store } = renderComponent({}, state);
    await act(async () => { await child('AddLayer').preloadNextTiles(); });
    assertContainsEqual(store.getActions(), { type: 'SET_PRELOAD' });
    assert.equal(props.layerQueue.add.mock.callCount(), 1);
  });
});

describe('preloadForCompareMode', () => {
  it('preloads only the active side when compare is inactive', async () => {
    const { props } = renderComponent();
    await act(async () => { await child('CreateMap').preloadForCompareMode(); });
    assert.ok(props.layerQueue.add.mock.callCount() > 0);
  });

  it('preloads both sides when compare is active', async () => {
    const state = buildState({ compare: { active: true, activeString: 'active' } });
    const { props } = renderComponent({}, state);
    await act(async () => { await child('CreateMap').preloadForCompareMode(); });
    assert.ok(props.layerQueue.add.mock.callCount() > 0);
  });
});
