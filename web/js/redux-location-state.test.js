import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertMatches, match } from '#test/assert';
import { mockImplementationOnce, returns } from '#test/mock';
import { createReduxLocationActions, listenForHistoryChange } from './redux-location-state';

const makeHistory = (locationOverrides = {}) => ({
  location: {
    pathname: '/',
    search: '',
    hash: '',
    state: null,
    ...locationOverrides,
  },
  push: mock.fn(),
  replace: mock.fn(),
  listen: mock.fn(() => mock.fn()),
});

const makeStore = (state = {}) => ({
  getState: mock.fn(() => state),
  dispatch: mock.fn(),
});

const makeParamSetup = (globalConfig = {}) => ({
  global: globalConfig,
});

describe('createReduxLocationActions', () => {
  let history;
  let store;
  let reducers;
  let mapLocationToState;
  let stateToParams;

  beforeEach(() => {
    history = makeHistory();
    store = makeStore({ proj: { id: 'geographic' } });
    reducers = mock.fn((state) => state || {});
    mapLocationToState = mock.fn((state) => state);
    stateToParams = mock.fn(() => ({
      location: { pathname: '/', search: '', hash: '' },
      shouldPush: false,
    }));
  });

  describe('return value', () => {
    it('returns locationMiddleware and reducersWithLocation', () => {
      const result = createReduxLocationActions(
        makeParamSetup(),
        mapLocationToState,
        history,
        reducers,
        stateToParams,
      );
      assert.ok('locationMiddleware' in result);
      assert.ok('reducersWithLocation' in result);
    });

    it('locationMiddleware is a function', () => {
      const { locationMiddleware } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      assert.equal(typeof locationMiddleware, 'function');
    });

    it('reducersWithLocation is a function', () => {
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      assert.equal(typeof reducersWithLocation, 'function');
    });
  });

  describe('locationMiddleware', () => {
    it('calls next with the action', () => {
      const { locationMiddleware } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      const next = mock.fn();
      locationMiddleware(store)(next)({ type: 'TEST' });
      assertCalledWith(next, { type: 'TEST' });
    });

    it('returns result of next', () => {
      const { locationMiddleware } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      const next = mock.fn(() => 'next-result');
      const result = locationMiddleware(store)(next)({ type: 'TEST' });
      assert.equal(result, 'next-result');
    });

    it('calls stateToParams when state changes', () => {
      const state1 = { proj: { id: 'geographic' } };
      const state2 = { proj: { id: 'arctic' } };
      const storeObj = {
        getState: mockImplementationOnce(
          mockImplementationOnce(mock.fn(), returns(state1)),
          returns(state2),
        ),
      };
      const { locationMiddleware } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      const next = mock.fn();
      locationMiddleware(storeObj)(next)({ type: 'TEST' });
      assert.ok(stateToParams.mock.callCount() > 0);
    });

    it('does not call history.push or replace when location is unchanged', () => {
      stateToParams.mock.mockImplementation(returns({
        location: { pathname: '/', search: '', hash: '' },
        shouldPush: false,
      }));
      const storeObj = {
        getState: mockImplementationOnce(
          mockImplementationOnce(mock.fn(), returns({})),
          returns({ changed: true }),
        ),
      };
      const { locationMiddleware } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      locationMiddleware(storeObj)(mock.fn())({ type: 'TEST' });
      assert.equal(history.push.mock.callCount(), 0);
      assert.equal(history.replace.mock.callCount(), 0);
    });

    it('calls history.replace when location changes and shouldPush is false', () => {
      stateToParams.mock.mockImplementation(returns({
        location: { pathname: '/', search: '?p=arctic', hash: '' },
        shouldPush: false,
      }));
      const storeObj = {
        getState: mockImplementationOnce(
          mockImplementationOnce(mock.fn(), returns({})),
          returns({ changed: true }),
        ),
      };
      const { locationMiddleware } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      locationMiddleware(storeObj)(mock.fn())({ type: 'TEST' });
      assert.ok(history.replace.mock.callCount() > 0);
      assert.equal(history.push.mock.callCount(), 0);
    });

    it('calls history.push when shouldPush is true and pathname has not changed', () => {
      stateToParams.mock.mockImplementation(returns({
        location: { pathname: '/', search: '?p=arctic', hash: '' },
        shouldPush: true,
      }));
      const storeObj = {
        getState: mockImplementationOnce(
          mockImplementationOnce(mock.fn(), returns({})),
          returns({ changed: true }),
        ),
      };
      const { locationMiddleware } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      locationMiddleware(storeObj)(mock.fn())({ type: 'TEST' });
      assert.ok(history.push.mock.callCount() > 0);
    });

    it('does not call stateToParams when state is unchanged and pathname is unchanged', () => {
      const state = { proj: { id: 'geographic' } };
      const storeObj = {
        getState: mock.fn(returns(state)),
      };
      const { locationMiddleware } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      locationMiddleware(storeObj)(mock.fn())({ type: 'TEST' });
      assert.equal(stateToParams.mock.callCount(), 0);
    });

    it('passes correct nextLocation to history.replace with fallback values', () => {
      history = makeHistory({ pathname: '/app', search: '', hash: '#section', state: { foo: 'bar' } });
      stateToParams.mock.mockImplementation(returns({
        location: { search: '?p=arctic' },
        shouldPush: false,
      }));
      const storeObj = {
        getState: mockImplementationOnce(
          mockImplementationOnce(mock.fn(), returns({})),
          returns({ changed: true }),
        ),
      };
      const { locationMiddleware } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      locationMiddleware(storeObj)(mock.fn())({ type: 'TEST' });
      assertCalledWith(history.replace, match.objectContaining({
        search: '?p=arctic',
        pathname: '/app',
        hash: '#section',
        state: { foo: 'bar' },
      }));
    });

    it('handles stateToParams returning no location', () => {
      stateToParams.mock.mockImplementation(returns({}));
      const storeObj = {
        getState: mockImplementationOnce(
          mockImplementationOnce(mock.fn(), returns({})),
          returns({ changed: true }),
        ),
      };
      const { locationMiddleware } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      assert.doesNotThrow(() => locationMiddleware(storeObj)(mock.fn())({ type: 'TEST' }));
      assert.equal(history.replace.mock.callCount(), 0);
    });
  });

  describe('reducersWithLocation', () => {
    it('calls reducers with state and action', () => {
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      const state = { proj: { id: 'geographic' } };
      reducersWithLocation(state, { type: 'TEST' });
      assertCalledWith(reducers, state, { type: 'TEST' });
    });

    it('returns reduced state for non-POP actions', () => {
      const reducedState = { proj: { id: 'geographic' } };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      const result = reducersWithLocation({}, { type: 'TEST' });
      assert.equal(result, reducedState);
    });

    it('returns reduced state when action type is POP but payload is missing', () => {
      const reducedState = { proj: { id: 'geographic' } };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      const result = reducersWithLocation({}, { type: 'REDUX-LOCATION-POP-ACTION' });
      assert.equal(result, reducedState);
    });

    it('calls mapLocationToState on POP action with payload', () => {
      const reducedState = {
        date: {},
        proj: { id: 'geographic' },
        layers: { active: { layers: [] }, activeB: { layers: [] } },
        locationSearch: {},
        compare: {},
        charting: {},
        palettes: {},
        animation: {},
        sidebar: {},
        tour: {},
        embed: {},
        events: {},
        ui: {},
        smartHandoffs: {},
      };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '', hash: '' },
      });
      assert.ok(mapLocationToState.mock.callCount() > 0);
    });

    it('parses query parameters from location search on POP', () => {
      const paramSetup = makeParamSetup({
        p: { stateKey: 'proj.id', type: 'string' },
      });
      const reducedState = { proj: { id: 'geographic' }, layers: null };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?p=arctic', hash: '' },
      });
      assertCalledWith(mapLocationToState, reducedState, match.objectContaining({
        query: match.objectContaining({ proj: { id: 'arctic' } }),
      }));
    });

    it('omits overlayGroups from active layers when seeding baseQuery', () => {
      const reducedState = {
        layers: {
          active: { layers: [], overlayGroups: [{ groupName: 'g1' }] },
          activeB: { layers: [], overlayGroups: [] },
        },
      };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.ok(!('overlayGroups' in locationArg.query.layers.active));
    });

    it('handles null layers gracefully', () => {
      const reducedState = { layers: null };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      assert.doesNotThrow(() => reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '', hash: '' },
      }));
    });

    it('uses options.parse when defined in paramSetup', () => {
      const customParse = mock.fn(() => 'custom-parsed');
      const paramSetup = makeParamSetup({
        p: { stateKey: 'proj.id', options: { parse: customParse } },
      });
      const reducedState = { proj: {} };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?p=arctic', hash: '' },
      });
      assertCalledWith(customParse, 'arctic');
    });

    it('handles bool type parsing', () => {
      const paramSetup = makeParamSetup({
        ab: { stateKey: 'animation.isActive', type: 'bool' },
      });
      const reducedState = { animation: {} };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?ab=true', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.equal(locationArg.query.animation.isActive, true);
    });

    it('handles number type parsing', () => {
      const paramSetup = makeParamSetup({
        av: { stateKey: 'animation.speed', type: 'number' },
      });
      const reducedState = { animation: {} };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?av=5', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.equal(locationArg.query.animation.speed, 5);
    });

    it('handles array type parsing', () => {
      const paramSetup = makeParamSetup({
        s: { stateKey: 'locationSearch.coordinates', type: 'array' },
      });
      const reducedState = { locationSearch: {} };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?s=10,20', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.deepEqual(locationArg.query.locationSearch.coordinates, ['10', '20']);
    });

    it('handles object type parsing', () => {
      const paramSetup = makeParamSetup({
        e: { stateKey: 'events', type: 'object' },
      });
      const reducedState = { events: {} };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: `?e=${encodeURIComponent('{"active":true}')}`, hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.deepEqual(locationArg.query.events, { active: true });
    });

    it('handles date type parsing', () => {
      const paramSetup = makeParamSetup({
        t: { stateKey: 'date.selected', type: 'date' },
      });
      const reducedState = { date: {} };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?t=2020-01-01T00:00:00.000Z', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.ok(locationArg.query.date.selected instanceof Date);
    });

    it('ignores unknown query params', () => {
      const paramSetup = makeParamSetup({});
      const reducedState = {};
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?unknown=value', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      // Like toEqual: undefined properties count as missing.
      assertMatches(locationArg.query, {});
    });

    it('handles param without stateKey', () => {
      const paramSetup = makeParamSetup({
        p: { options: {} },
      });
      const reducedState = {};
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      assert.doesNotThrow(() => reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?p=arctic', hash: '' },
      }));
    });

    it('handles empty search string', () => {
      const reducedState = {};
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      assert.doesNotThrow(() => reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '', hash: '' },
      }));
    });

    it('handles object type with invalid JSON gracefully', () => {
      const paramSetup = makeParamSetup({
        e: { stateKey: 'events', type: 'object' },
      });
      const reducedState = { events: {} };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?e=invalidjson{', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.deepEqual(locationArg.query.events, {});
    });

    it('handles array type with empty string', () => {
      const paramSetup = makeParamSetup({
        s: { stateKey: 'locationSearch.coordinates', type: 'array' },
      });
      const reducedState = { locationSearch: {} };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?s=', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.deepEqual(locationArg.query.locationSearch.coordinates, []);
    });

    it('handles search with param that has no equals sign', () => {
      const paramSetup = makeParamSetup({
        flag: { stateKey: 'ui.flag' },
      });
      const reducedState = { ui: {} };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?flag', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.equal(locationArg.query.ui.flag, '');
    });

    it('handles null paramSetup gracefully', () => {
      reducers.mock.mockImplementation(returns({}));
      const { reducersWithLocation } = createReduxLocationActions(
        null, mapLocationToState, history, reducers, stateToParams,
      );
      assert.doesNotThrow(() => reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?p=arctic', hash: '' },
      }));
    });

    it('merges deep nested state correctly', () => {
      const paramSetup = makeParamSetup({
        p: { stateKey: 'proj.id' },
      });
      const reducedState = { proj: { id: 'geographic', crs: 'EPSG:4326' } };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?p=arctic', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.equal(locationArg.query.proj.crs, 'EPSG:4326');
      assert.equal(locationArg.query.proj.id, 'arctic');
    });
  });
});

describe('listenForHistoryChange', () => {
  let history;
  let store;
  let unsubscribe;

  beforeEach(() => {
    unsubscribe = mock.fn();
    history = {
      location: { pathname: '/', search: '', hash: '' },
      listen: mock.fn(() => unsubscribe),
    };
    store = { dispatch: mock.fn() };
  });

  it('dispatches POP action on startup with current location', () => {
    listenForHistoryChange(store, history);
    assertCalledWith(store.dispatch, {
      type: 'REDUX-LOCATION-POP-ACTION',
      payload: history.location,
    });
  });

  it('calls history.listen', () => {
    listenForHistoryChange(store, history);
    assert.ok(history.listen.mock.callCount() > 0);
  });

  it('returns the unsubscribe function from history.listen', () => {
    const result = listenForHistoryChange(store, history);
    assert.equal(result, unsubscribe);
  });

  it('dispatches POP action when history action is POP', () => {
    listenForHistoryChange(store, history);
    const listener = history.listen.mock.calls[0].arguments[0];
    const newLocation = { pathname: '/new', search: '?p=arctic', hash: '' };
    listener({ location: newLocation, action: 'POP' });
    assertCalledWith(store.dispatch, {
      type: 'REDUX-LOCATION-POP-ACTION',
      payload: newLocation,
    });
  });

  it('does not dispatch on PUSH action', () => {
    listenForHistoryChange(store, history);
    store.dispatch.mock.resetCalls();
    const listener = history.listen.mock.calls[0].arguments[0];
    listener({ location: { pathname: '/new', search: '', hash: '' }, action: 'PUSH' });
    assert.equal(store.dispatch.mock.callCount(), 0);
  });

  it('does not dispatch on REPLACE action', () => {
    listenForHistoryChange(store, history);
    store.dispatch.mock.resetCalls();
    const listener = history.listen.mock.calls[0].arguments[0];
    listener({ location: { pathname: '/new', search: '', hash: '' }, action: 'REPLACE' });
    assert.equal(store.dispatch.mock.callCount(), 0);
  });

  it('dispatches multiple POP actions for multiple POP events', () => {
    listenForHistoryChange(store, history);
    store.dispatch.mock.resetCalls();
    const listener = history.listen.mock.calls[0].arguments[0];
    listener({ location: { pathname: '/a', search: '', hash: '' }, action: 'POP' });
    listener({ location: { pathname: '/b', search: '', hash: '' }, action: 'POP' });
    assert.equal(store.dispatch.mock.callCount(), 2);
  });
});

describe('internal helpers via integration', () => {
  let history;
  let reducers;
  let mapLocationToState;
  let stateToParams;

  beforeEach(() => {
    history = makeHistory();
    reducers = mock.fn((state) => state || {});
    mapLocationToState = mock.fn((state) => state);
    stateToParams = mock.fn(() => ({
      location: { pathname: '/', search: '', hash: '' },
      shouldPush: false,
    }));
  });

  describe('parseSearch', () => {
    it('handles search without leading ?', () => {
      const paramSetup = makeParamSetup({
        p: { stateKey: 'proj.id' },
      });
      reducers.mock.mockImplementation(returns({}));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: 'p=arctic', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.equal(locationArg.query.proj.id, 'arctic');
    });

    it('handles null search', () => {
      reducers.mock.mockImplementation(returns({}));
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      assert.doesNotThrow(() => reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: null, hash: '' },
      }));
    });

    it('handles encoded URI components in search', () => {
      const paramSetup = makeParamSetup({
        p: { stateKey: 'proj.id' },
      });
      reducers.mock.mockImplementation(returns({}));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?p=arct%69c', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.equal(locationArg.query.proj.id, 'arctic');
    });

    it('handles malformed percent encoding gracefully', () => {
      const paramSetup = makeParamSetup({
        p: { stateKey: 'proj.id' },
      });
      reducers.mock.mockImplementation(returns({}));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      assert.doesNotThrow(() => reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?p=%ZZ', hash: '' },
      }));
    });
  });

  describe('omitOverlayGroups', () => {
    it('returns value as-is when not an object', () => {
      const reducedState = { layers: { active: null, activeB: null } };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      assert.doesNotThrow(() => reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '', hash: '' },
      }));
    });

    it('returns value as-is when no overlayGroups property', () => {
      const reducedState = {
        layers: {
          active: { layers: [], groupOverlays: true },
          activeB: { layers: [] },
        },
      };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.deepEqual(locationArg.query.layers.active.groupOverlays, true);
    });

    it('omits overlayGroups from activeB as well', () => {
      const reducedState = {
        layers: {
          active: { layers: [] },
          activeB: { layers: [], overlayGroups: [{ groupName: 'g1' }] },
        },
      };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        makeParamSetup(), mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.ok(!('overlayGroups' in locationArg.query.layers.activeB));
    });
  });

  describe('mergeDeep', () => {
    it('deep merges patch into base for plain objects', () => {
      const paramSetup = makeParamSetup({
        p: { stateKey: 'proj.id' },
      });
      const reducedState = { proj: { id: 'geographic', crs: 'EPSG:4326', maxExtent: [-180, -90, 180, 90] } };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?p=arctic', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.equal(locationArg.query.proj.crs, 'EPSG:4326');
      assert.deepEqual(locationArg.query.proj.maxExtent, [-180, -90, 180, 90]);
      assert.equal(locationArg.query.proj.id, 'arctic');
    });

    it('replaces arrays rather than merging', () => {
      const paramSetup = makeParamSetup({
        s: { stateKey: 'locationSearch.coordinates', type: 'array' },
      });
      const reducedState = { locationSearch: { coordinates: [0, 0] } };
      reducers.mock.mockImplementation(returns(reducedState));
      const { reducersWithLocation } = createReduxLocationActions(
        paramSetup, mapLocationToState, history, reducers, stateToParams,
      );
      reducersWithLocation({}, {
        type: 'REDUX-LOCATION-POP-ACTION',
        payload: { pathname: '/', search: '?s=10,20', hash: '' },
      });
      const locationArg = mapLocationToState.mock.calls[0].arguments[1];
      assert.deepEqual(locationArg.query.locationSearch.coordinates, ['10', '20']);
    });
  });
});
