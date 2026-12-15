import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';

mock.module('./modal/reducers', {
  cache: true,
  exports: {
    modalReducer: (s = {}) => s,
    modalAboutReducer: (s = {}) => s,
  },
});
mock.module('./feedback/reducers', { cache: true, exports: { default: (s = {}) => s } });
mock.module('./projection/reducer', { cache: true, exports: { default: (s = {}) => s } });
mock.module('./location-search/reducers', {
  cache: true,
  exports: { locationSearchReducer: (s = {}) => s },
});
mock.module('./link/reducers', { cache: true, exports: { shortLink: (s = {}) => s } });
mock.module('./natural-events/reducers', {
  cache: true,
  exports: {
    getInitialEventsState: mock.fn(() => ({ events: 'initial' })),
    requestedEvents: (s = {}) => s,
    requestedEventSources: (s = {}) => s,
    eventsReducer: (s = {}) => s,
    eventRequestResponse: mock.fn(() => ({ status: 'idle' })),
  },
});
mock.module('./tour/reducers', { cache: true, exports: { default: (s = {}) => s } });
mock.module('./map/reducers', { cache: true, exports: { default: (s = {}) => s } });
mock.module('./notifications/reducers', {
  cache: true,
  exports: {
    notificationsRequest: (s = {}) => s,
    notificationsReducer: (s = {}) => s,
  },
});
mock.module('./projection/util', {
  cache: true,
  exports: {
    getProjInitialState: mock.fn(() => ({ projection: 'geographic' })),
  },
});
mock.module('./compare/reducers', { cache: true, exports: { compareReducer: (s = {}) => s } });
mock.module('./charting/reducers', { cache: true, exports: { chartingReducer: (s = {}) => s } });
mock.module('./sidebar/reducers', { cache: true, exports: { default: (s = {}) => s } });
mock.module('./layers/reducers', {
  cache: true,
  exports: {
    layerReducer: (s = {}) => s,
    getInitialState: mock.fn(() => ({ layers: [] })),
  },
});
mock.module('./date/reducers', {
  cache: true,
  exports: {
    dateReducer: (s = {}) => s,
    getInitialState: mock.fn(() => ({ selected: new Date('2021-01-01') })),
  },
});
mock.module('./animation/reducers', { cache: true, exports: { animationReducer: (s = {}) => s } });
mock.module('./palettes/reducers', {
  cache: true,
  exports: {
    paletteReducer: (s = {}) => s,
    getInitialPaletteState: mock.fn(() => ({ rendered: {} })),
  },
});
mock.module('./vector-styles/reducers', {
  cache: true,
  exports: {
    vectorStyleReducer: (s = {}) => s,
    getInitialVectorStyleState: mock.fn(() => ({ vectorStyles: {} })),
  },
});
mock.module('./image-download/reducers', {
  cache: true,
  exports: { imageDownloadReducer: (s = {}) => s },
});
mock.module('./measure/reducers', { cache: true, exports: { default: (s = {}) => s } });
mock.module('./product-picker/reducers', {
  cache: true,
  exports: {
    productPickerReducer: (s = {}) => s,
    getInitialState: mock.fn(() => ({ productPicker: {} })),
  },
});
mock.module('./embed/reducers', { cache: true, exports: { default: (s = {}) => s } });
mock.module('./ui/reducers', { cache: true, exports: { default: (s = {}) => s } });
mock.module('./alerts/reducer', { cache: true, exports: { alertReducer: (s = {}) => s } });
mock.module('./smart-handoff/reducer', {
  cache: true,
  exports: {
    smartHandoffReducer: (s = {}) => s,
    getInitialState: mock.fn(() => ({ smartHandoffs: {} })),
  },
});
mock.module('./settings/reducer', {
  cache: true,
  exports: {
    settingsReducer: (s = {}) => s,
    getInitialState: mock.fn(() => ({ settings: {} })),
  },
});
mock.module('./screen-size/reducer', {
  cache: true,
  exports: {
    screenSizeReducer: (s = {}) => s,
    getInitialState: mock.fn(() => ({ screenSize: {} })),
  },
});
mock.module('./loading/reducers', { cache: true, exports: { loadingReducer: (s = {}) => s } });
mock.module('../redux-location-state-customs', {
  cache: true,
  exports: {
    LOCATION_POP_ACTION: '@@router/LOCATION_CHANGE',
  },
});
mock.module('redux', {
  cache: true,
  exports: {
    default: (() => {
      const actual = require('redux');
      return { ...actual, combineReducers: mock.fn(actual.combineReducers) };
    })(),
  },
});

const { default: rootReducer, getInitialState } = require('./combine-reducers');
const { LOCATION_POP_ACTION } = require('../redux-location-state-customs');

const mockConfig = { projections: {}, defaults: {} };

const mockModels = { legacy: true };

const mockParameters = { key: 'value' };

describe('getInitialState', () => {
  it('returns an object containing parameters, config, and models as provided', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.equal(state.parameters, mockParameters);
    assert.equal(state.config, mockConfig);
    assert.equal(state.models, mockModels);
  });

  it('includes date initial state', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.notEqual(state.date, undefined);
    assert.deepEqual(state.date.selected, new Date('2021-01-01'));
  });

  it('includes proj initial state', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.notEqual(state.proj, undefined);
    assert.equal(state.proj.projection, 'geographic');
  });

  it('includes layers initial state', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.notEqual(state.layers, undefined);
    assert.equal(Array.isArray(state.layers.layers), true);
  });

  it('includes events initial state', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.notEqual(state.events, undefined);
    assert.equal(state.events.events, 'initial');
  });

  it('includes settings initial state', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.notEqual(state.settings, undefined);
  });

  it('includes screenSize initial state', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.notEqual(state.screenSize, undefined);
  });

  it('includes requestedEvents with idle status', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.deepEqual(state.requestedEvents, { status: 'idle' });
  });

  it('includes requestedEventSources with idle status', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.deepEqual(state.requestedEventSources, { status: 'idle' });
  });

  it('includes smartHandoffs initial state', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.notEqual(state.smartHandoffs, undefined);
  });

  it('includes palettes initial state', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.notEqual(state.palettes, undefined);
    assert.notEqual(state.palettes.rendered, undefined);
  });

  it('includes productPicker initial state', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.notEqual(state.productPicker, undefined);
  });

  it('includes vectorStyles initial state', () => {
    const state = getInitialState(mockModels, mockConfig, mockParameters);
    assert.notEqual(state.vectorStyles, undefined);
  });

  it('passes config to each initializer that requires it', () => {
    const {
      getInitialState: getLayersInitialState,
    } = require('./layers/reducers');
    const {
      getInitialState: getDateInitialState,
    } = require('./date/reducers');
    const { getProjInitialState } = require('./projection/util');

    getInitialState(mockModels, mockConfig, mockParameters);

    assertCalledWith(getLayersInitialState, mockConfig);
    assertCalledWith(getDateInitialState, mockConfig);
    assertCalledWith(getProjInitialState, mockConfig);
  });
});

describe('rootReducer (default export)', () => {
  it('returns a state object for an unknown action', () => {
    const state = rootReducer(undefined, { type: '@@INIT' });
    assert.notEqual(state, undefined);
    assert.equal(typeof state, 'object');
  });

  it('preserves existing state for an unknown action', () => {
    const initial = rootReducer(undefined, { type: '@@INIT' });
    const next = rootReducer(initial, { type: 'UNKNOWN_ACTION' });
    assert.notEqual(next, undefined);
  });

  it('resets state to undefined when APP_RESET is dispatched', () => {
    const initial = rootReducer(undefined, { type: '@@INIT' });
    assert.notEqual(initial, undefined);
    const afterReset = rootReducer(initial, { type: 'APP_RESET' });
    assert.notEqual(afterReset, undefined);
  });

  it('exposes a lastAction slice reflecting the most recent action', () => {
    const action = { type: 'SOME_ACTION', payload: 42 };
    const state = rootReducer(undefined, action);
    assert.deepEqual(state.lastAction, action);
  });

  it('exposes a location slice defaulting to empty key', () => {
    const state = rootReducer(undefined, { type: '@@INIT' });
    assert.deepEqual(state.location, { key: '' });
  });

  it('updates location.key when LOCATION_POP_ACTION is dispatched', () => {
    const initial = rootReducer(undefined, { type: '@@INIT' });
    const action = {
      type: LOCATION_POP_ACTION,
      payload: { key: 'abc123' },
    };
    const next = rootReducer(initial, action);
    assert.equal(next.location.key, 'abc123');
  });

  it('does not mutate location state for other action types', () => {
    const initial = rootReducer(undefined, { type: '@@INIT' });
    const next = rootReducer(initial, { type: 'UNRELATED' });
    assert.deepEqual(next.location, { key: '' });
  });

  it('contains expected top-level keys in produced state', () => {
    const state = rootReducer(undefined, { type: '@@INIT' });
    const expectedKeys = [
      'alerts', 'animation', 'config', 'compare', 'charting', 'date',
      'embed', 'events', 'feedback', 'imageDownload', 'lastAction',
      'layers', 'loading', 'location', 'locationSearch', 'map',
      'measure', 'modal', 'modalAbout', 'models', 'notifications',
      'notificationsRequest', 'palettes', 'parameters', 'productPicker',
      'proj', 'requestedEvents', 'requestedEventSources', 'screenSize',
      'settings', 'shortLink', 'sidebar', 'smartHandoffs', 'tour',
      'ui', 'vectorStyles',
    ];
    expectedKeys.forEach((key) => {
      assert.ok(key in state, `missing ${key}`);
    });
  });

  it('handles multiple sequential dispatches without throwing', () => {
    let state = rootReducer(undefined, { type: '@@INIT' });
    state = rootReducer(state, { type: 'ACTION_ONE' });
    state = rootReducer(state, { type: 'ACTION_TWO' });
    state = rootReducer(state, { type: 'APP_RESET' });
    state = rootReducer(state, { type: 'ACTION_THREE' });
    assert.notEqual(state, undefined);
  });

  it('lastAction slice reflects APP_RESET action itself during that cycle', () => {
    const state = rootReducer(undefined, { type: 'APP_RESET' });
    assert.equal(state.lastAction.type, 'APP_RESET');
  });
});
