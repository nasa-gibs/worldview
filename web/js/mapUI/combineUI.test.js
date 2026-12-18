/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertMatches, match } from '#test/assert';
import { clearAllMocks, esModule, useFakeTimers } from '#test/mock';
import { render, act } from '@testing-library/react';
import configureMockStore from 'redux-mock-store';

let mockMapProps;

mock.module('cachai', { cache: true, exports: { default: mock.fn(() => ({ clear: mock.fn() })) } });
mock.module('p-queue', { cache: true, exports: { default: mock.fn(() => ({ add: mock.fn() })) } });
mock.module('../map/runningdata', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('../map/compare/compare', {
  cache: true,
  exports: { default: mock.fn(() => ({ compare: true })) },
});
mock.module('../map/layerbuilder', {
  cache: true,
  exports: {
    default: mock.fn(() => ({
      createLayer: mock.fn(),
      layerKey: mock.fn(),
    })),
  },
});
mock.module('../util/util', {
  cache: true,
  exports: esModule({
    default: {
      events: { trigger: mock.fn(), on: mock.fn(), off: mock.fn() },
      warn: mock.fn(),
    },
  }),
});
mock.module('./mapUI', {
  cache: true,
  exports: { default: (props) => { mockMapProps = props; return null; } },
});

const {
  MAP_MOUSE_OUT,
  MAP_MOVE_END,
  MAP_MOUSE_MOVE,
  MAP_SINGLE_CLICK,
  MAP_CONTEXT_MENU,
  REDUX_ACTION_DISPATCHED,
} = require('../util/constants');
const { default: util } = require('../util/util');

const CombineUI = require('./combineUI').default;

const mockStore = configureMockStore();

const buildStore = (state = { lastAction: { type: 'SOME_ACTION' } }) => mockStore(state);

const buildProps = (overrides = {}) => ({
  models: { map: {} },
  config: { projections: {} },
  store: buildStore(),
  ...overrides,
});

const renderComponent = (props) => render(<CombineUI {...props} />);

beforeEach(() => {
  clearAllMocks();
  mockMapProps = undefined;
});

describe('CombineUI', () => {
  it('renders MapUI with the expected props', () => {
    const props = buildProps();
    renderComponent(props);
    assert.notEqual(mockMapProps, undefined);
    assert.equal(mockMapProps.models, props.models);
    assert.equal(mockMapProps.config, props.config);
    assert.notEqual(mockMapProps.ui, undefined);
    assert.equal(typeof mockMapProps.setUI, 'function');
    assert.notEqual(mockMapProps.layerQueue, undefined);
    assert.notEqual(mockMapProps.layerCreationQueue, undefined);
    assert.notEqual(mockMapProps.compareMapUi, undefined);
  });

  it('seeds the ui state with the expected default shape', () => {
    renderComponent(buildProps());
    const { ui } = mockMapProps;
    assert.equal(ui.mapIsbeingDragged, false);
    assert.equal(ui.mapIsbeingZoomed, false);
    assert.deepEqual(ui.proj, {});
    assert.equal(ui.selected, null);
    assert.deepEqual(ui.markers, []);
    assert.equal(ui.processingPromise, null);
    assert.equal(typeof ui.createLayer, 'function');
    assert.equal(typeof ui.layerKey, 'function');
  });

  it('subscribes to the store and triggers REDUX_ACTION_DISPATCHED when notified', () => {
    const props = buildProps();
    renderComponent(props);

    act(() => { props.store.dispatch({ type: 'ANY' }); });
    assertCalledWith(util.events.trigger, REDUX_ACTION_DISPATCHED, { type: 'SOME_ACTION' });
  });

  it('blurs focused inputs when a non-input element is clicked', () => {
    renderComponent(buildProps());

    const input = document.createElement('input');
    document.body.appendChild(input);
    const blurSpy = mock.method(input, 'blur');

    const div = document.createElement('div');
    document.body.appendChild(div);
    div.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    assert.ok(blurSpy.mock.callCount() > 0);

    document.body.removeChild(input);
    document.body.removeChild(div);
  });

  it('registers OL map mouse handlers once maps exist in ui.proj', () => {
    useFakeTimers();
    try {
      renderComponent(buildProps());
      const { setUI } = mockMapProps;

      const element = document.createElement('div');
      const elementAddSpy = mock.method(element, 'addEventListener');
      const map = {
        getTargetElement: () => element,
        getView: () => ({
          getProjection: () => ({ getCode: () => 'EPSG:4326' }),
        }),
        on: mock.fn(),
      };

      act(() => {
        setUI((prev) => ({ ...prev, proj: { geographic: map } }));
      });

      act(() => { mock.timers.runAll(); });

      assertCalledWith(elementAddSpy, 'mouseleave', match.any(Function));
      const onEvents = map.on.mock.calls.map((call) => call.arguments[0]);
      assertMatches(
        onEvents,
        match.arrayContaining(['moveend', 'pointermove', 'singleclick', 'contextmenu']),
      );

      const mouseleaveHandler = elementAddSpy.mock.calls
        .map((call) => call.arguments)
        .find((c) => c[0] === 'mouseleave')[1];
      mouseleaveHandler({ type: 'mouseleave' });
      assertCalledWith(util.events.trigger, MAP_MOUSE_OUT, { type: 'mouseleave' });

      const handlerFor = (name) => map.on.mock.calls
        .map((call) => call.arguments)
        .find((c) => c[0] === name)[1];
      handlerFor('moveend')({ e: 1 });
      handlerFor('pointermove')({ e: 2 });
      handlerFor('singleclick')({ e: 3 });
      handlerFor('contextmenu')({ e: 4 });

      assertCalledWith(util.events.trigger, MAP_MOVE_END, { e: 1 }, map, 'EPSG:4326');
      assertCalledWith(util.events.trigger, MAP_MOUSE_MOVE, { e: 2 }, map, 'EPSG:4326');
      assertCalledWith(util.events.trigger, MAP_SINGLE_CLICK, { e: 3 }, map, 'EPSG:4326');
      assertCalledWith(util.events.trigger, MAP_CONTEXT_MENU, { e: 4 }, map, 'EPSG:4326');
    } finally {
      mock.timers.reset();
    }
  });
});
