import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';

mock.module('./util/util', {
  cache: true,
  exports: {
    fromQueryString: mock.fn(),
    dateAdd: mock.fn(() => new Date('2019-12-25T00:00:00Z')),
    toISOStringSeconds: mock.fn((d) => d.toISOString().split('.')[0] + 'Z'),
  },
});
mock.module('immutability-helper', {
  cache: true,
  exports: {
    default: mock.fn((state, update) => {
      if (update.$merge) return { ...state, ...update.$merge };
      const key = Object.keys(update)[0];
      if (update[key].$set !== undefined) return { ...state, [key]: update[key].$set };
      if (key === 'tour') return { ...state, tour: { ...state.tour, active: update.tour.active.$set } };
      return state;
    }),
  },
});
mock.module('./modules/date/util', {
  cache: true,
  exports: {
    serializeDate: mock.fn(),
    serializeDateWrapper: mock.fn(),
    serializeDateBWrapper: mock.fn(),
    serializeDateChartingWrapper: mock.fn(),
    tryCatchDate: mock.fn((str, fallback) => fallback),
    parsePermalinkDate: mock.fn((now) => now),
    mapLocationToDateState: mock.fn((params, state) => state),
  },
});
mock.module('./modules/tour/util', {
  cache: true,
  exports: {
    checkTourBuildTimestamp: mock.fn(() => false),
    mapLocationToTourState: mock.fn((params, state) => state),
  },
});
mock.module('./modules/map/util', {
  cache: true,
  exports: {
    getMapParameterSetup: mock.fn(() => ({ mapParam: 'mapValue' })),
  },
});
mock.module('./modules/natural-events/util', {
  cache: true,
  exports: {
    parseEvent: mock.fn(),
    serializeEvent: mock.fn(),
    serializeCategories: mock.fn(),
    mapLocationToEventFilterState: mock.fn((params, state) => state),
    serializeEventFilterDates: mock.fn(),
    parseEventFilterDates: mock.fn(),
  },
});
mock.module('./modules/compare/util', {
  cache: true,
  exports: {
    mapLocationToCompareState: mock.fn((params, state) => state),
  },
});
mock.module('./modules/charting/util', {
  cache: true,
  exports: {
    mapLocationToChartingState: mock.fn((params, state) => state),
  },
});
mock.module('./modules/projection/util', {
  cache: true,
  exports: {
    mapLocationToProjState: mock.fn((params, state) => state),
    parseProjection: mock.fn((str) => str),
  },
});
mock.module('./modules/layers/util', {
  cache: true,
  exports: {
    layersParse12: mock.fn(),
    serializeLayers: mock.fn(),
    serializeGroupOverlays: mock.fn(),
    mapLocationToLayerState: mock.fn((params, state) => state),
  },
});
mock.module('./modules/layers/selectors', {
  cache: true,
  exports: {
    resetLayers: mock.fn(() => []),
    subdailyLayersActive: mock.fn(() => false),
  },
});
mock.module('./modules/natural-events/reducers', {
  cache: true,
  exports: {
    getInitialEventsState: mock.fn(() => ({
      active: false,
      showAll: true,
      showAllTracks: false,
      selectedDates: {},
      selectedCategories: [],
    })),
  },
});
mock.module('./modules/palettes/util', {
  cache: true,
  exports: {
    mapLocationToPaletteState: mock.fn((params, state) => state),
  },
});
mock.module('./modules/embed/util', {
  cache: true,
  exports: {
    mapLocationToEmbedState: mock.fn((params, state) => state),
  },
});
mock.module('./modules/animation/util', {
  cache: true,
  exports: {
    mapLocationToAnimationState: mock.fn((params, state) => state),
  },
});
mock.module('./modules/location-search/util', {
  cache: true,
  exports: {
    mapLocationToLocationSearchState: mock.fn((params, state) => state),
    serializeCoordinatesWrapper: mock.fn(),
  },
});
mock.module('./modules/sidebar/util', {
  cache: true,
  exports: { default: mock.fn((params, state) => state) },
});
mock.module('./modules/smart-handoff/util', {
  cache: true,
  exports: {
    serializeSmartHandoff: mock.fn(),
    parseSmartHandoff: mock.fn(),
  },
});

const { mapLocationToState, getParamObject } = require('./location');
const util = require('./util/util');
const { checkTourBuildTimestamp } = require('./modules/tour/util');
const { getMapParameterSetup } = require('./modules/map/util');
const { getInitialEventsState } = require('./modules/natural-events/reducers');
const { resetLayers } = require('./modules/layers/selectors');

const makeState = (overrides = {}) => ({
  config: {
    pageLoadTime: new Date('2020-01-01T00:00:00Z'),
    initialDate: new Date('2020-01-01T00:00:00Z'),
    features: {},
    parameters: {},
  },
  date: { selected: new Date('2020-01-01T00:00:00Z') },
  proj: { id: 'geographic' },
  layers: {
    active: {layers: [], groupOverlays: true },
    activeB: { layers: [], groupOverlays: true },
  },
  compare: { active: false, isCompareA: true, mode: 'swipe', value: 50 },
  charting: { active: false },
  animation: { isActive: false },
  sidebar: {},
  tour: { active: false, selected: '' },
  embed: { isEmbedModeActive: false },
  events: { active: false },
  ui: {},
  palettes: {},
  locationSearch: { coordinates: [] },
  smartHandoffs: '',
  modalAbout: { isOpen: false },
  ...overrides,
});

describe('mapLocationToState', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  it('returns state unchanged when location.search is empty', () => {
    const state = makeState();
    const result = mapLocationToState(state, { search: '' });
    assert.equal(result, state);
  });

  it('returns state unchanged when location.search is null', () => {
    const state = makeState();
    const result = mapLocationToState(state, { search: null });
    assert.equal(result, state);
  });

  it('calls util.fromQueryString when location.search is provided', () => {
    util.fromQueryString.mock.mockImplementation(returns({}));
    const state = makeState();
    mapLocationToState(state, { search: '?t=2020-01-01', query: {} });
    assertCalledWith(util.fromQueryString, '?t=2020-01-01');
  });

  it('uses location.query as initial stateFromLocation', () => {
    util.fromQueryString.mock.mockImplementation(returns({}));
    const state = makeState();
    const query = { someKey: 'someValue' };
    mapLocationToState(state, { search: '?t=2020-01-01', query });
    assert.ok(util.fromQueryString.mock.callCount() > 0);
  });

  it('uses empty object when location.query is undefined', () => {
    util.fromQueryString.mock.mockImplementation(returns({}));
    const state = makeState();
    assert.doesNotThrow(() => mapLocationToState(state, { search: '?t=2020-01-01' }));
  });

  it('calls all mapLocation functions when search is provided', () => {
    util.fromQueryString.mock.mockImplementation(returns({}));
    const {
      mapLocationToDateState,
    } = require('./modules/date/util');
    const {
      mapLocationToProjState,
    } = require('./modules/projection/util');
    const {
      mapLocationToLayerState,
    } = require('./modules/layers/util');
    const {
      mapLocationToCompareState,
    } = require('./modules/compare/util');
    const {
      mapLocationToPaletteState,
    } = require('./modules/palettes/util');
    const {
      mapLocationToAnimationState,
    } = require('./modules/animation/util');
    const {
      mapLocationToEmbedState,
    } = require('./modules/embed/util');
    const {
      mapLocationToEventFilterState,
    } = require('./modules/natural-events/util');

    const state = makeState();
    mapLocationToState(state, { search: '?t=2020-01-01', query: {} });

    assert.ok(mapLocationToDateState.mock.callCount() > 0);
    assert.ok(mapLocationToProjState.mock.callCount() > 0);
    assert.ok(mapLocationToLayerState.mock.callCount() > 0);
    assert.ok(mapLocationToCompareState.mock.callCount() > 0);
    assert.ok(mapLocationToPaletteState.mock.callCount() > 0);
    assert.ok(mapLocationToAnimationState.mock.callCount() > 0);
    assert.ok(mapLocationToEmbedState.mock.callCount() > 0);
    assert.ok(mapLocationToEventFilterState.mock.callCount() > 0);
  });

  it('merges stateFromLocation into state', () => {
    util.fromQueryString.mock.mockImplementation(returns({}));
    const { mapLocationToProjState } = require('./modules/projection/util');
    mapLocationToProjState.mock.mockImplementation(returns({ proj: { id: 'arctic' } }));

    const state = makeState();
    const result = mapLocationToState(state, { search: '?p=arctic', query: {} });
    assert.notEqual(result, undefined);
  });

  it('sets tour.active to true when checkTourBuildTimestamp returns true and tour features exist', () => {
    checkTourBuildTimestamp.mock.mockImplementation(() => true);
    const state = makeState({
      config: {
        pageLoadTime: new Date('2020-01-01T00:00:00Z'),
        initialDate: new Date('2020-01-01T00:00:00Z'),
        features: { tour: true },
        stories: [{ id: 'story1' }],
        storyOrder: ['story1'],
        parameters: {},
      },
    });
    const result = mapLocationToState(state, { search: '' });
    assert.equal(result.tour.active, true);
  });

  it('does not set tour.active when checkTourBuildTimestamp returns false', () => {
    checkTourBuildTimestamp.mock.mockImplementation(() => false);
    const state = makeState({
      config: {
        pageLoadTime: new Date('2020-01-01T00:00:00Z'),
        initialDate: new Date('2020-01-01T00:00:00Z'),
        features: { tour: true },
        stories: [{ id: 'story1' }],
        storyOrder: ['story1'],
        parameters: {},
      },
    });
    const result = mapLocationToState(state, { search: '' });
    assert.equal(result.tour.active, false);
  });

  it('does not set tour.active when features.tour is missing', () => {
    checkTourBuildTimestamp.mock.mockImplementation(() => true);
    const state = makeState({
      config: {
        pageLoadTime: new Date('2020-01-01T00:00:00Z'),
        initialDate: new Date('2020-01-01T00:00:00Z'),
        features: {},
        stories: [{ id: 'story1' }],
        storyOrder: ['story1'],
        parameters: {},
      },
    });
    const result = mapLocationToState(state, { search: '' });
    assert.equal(result.tour.active, false);
  });

  it('does not set tour.active when stories is missing', () => {
    checkTourBuildTimestamp.mock.mockImplementation(() => true);
    const state = makeState({
      config: {
        pageLoadTime: new Date('2020-01-01T00:00:00Z'),
        initialDate: new Date('2020-01-01T00:00:00Z'),
        features: { tour: true },
        storyOrder: ['story1'],
        parameters: {},
      },
    });
    const result = mapLocationToState(state, { search: '' });
    assert.equal(result.tour.active, false);
  });

  it('does not set tour.active when storyOrder is missing', () => {
    checkTourBuildTimestamp.mock.mockImplementation(() => true);
    const state = makeState({
      config: {
        pageLoadTime: new Date('2020-01-01T00:00:00Z'),
        initialDate: new Date('2020-01-01T00:00:00Z'),
        features: { tour: true },
        stories: [{ id: 'story1' }],
        parameters: {},
      },
    });
    const result = mapLocationToState(state, { search: '' });
    assert.equal(result.tour.active, false);
  });

  it('returns original state when no search and tour conditions not met', () => {
    checkTourBuildTimestamp.mock.mockImplementation(() => false);
    const state = makeState();
    const result = mapLocationToState(state, { search: '' });
    assert.equal(result, state);
  });
});

describe('getParamObject', () => {
  const config = {
    pageLoadTime: new Date('2020-01-01T00:00:00Z'),
    initialDate: new Date('2020-01-01T00:00:00Z'),
    features: {},
    parameters: {},
    initialIsMobile: false,
  };
  const parameters = {};
  const models = {};
  const legacyState = {};
  const errors = [];

  beforeEach(() => {
    clearAllMocks();
    getInitialEventsState.mock.mockImplementation(returns({
      active: false,
      showAll: true,
      showAllTracks: false,
      selectedDates: {},
      selectedCategories: [],
    }));
    resetLayers.mock.mockImplementation(returns([]));
    util.dateAdd.mock.mockImplementation(returns(new Date('2019-12-25T00:00:00Z')));
  });

  it('returns an object with global and RLSCONFIG keys', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.ok('global' in result);
    assert.ok('RLSCONFIG' in result);
  });

  it('calls getMapParameterSetup with correct arguments', () => {
    getParamObject(parameters, config, models, legacyState, errors);
    assertCalledWith(getMapParameterSetup, parameters, config, models, legacyState, errors);
  });

  it('merges mapParamObject into global', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.equal(result.global.mapParam, 'mapValue');
  });

  it('RLSCONFIG has queryParser function', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.equal(typeof result.RLSCONFIG.queryParser, 'function');
  });

  it('queryParser parses key=value pairs', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const parsed = result.RLSCONFIG.queryParser('t=2020-01-01');
    assert.ok(parsed.includes('t'));
    assert.ok(parsed.includes('2020-01-01'));
  });

  it('global contains p parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.p, undefined);
    assert.equal(result.global.p.stateKey, 'proj.id');
  });

  it('global contains t parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.t, undefined);
    assert.equal(result.global.t.stateKey, 'date.selected');
  });

  it('global contains t1 parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.t1, undefined);
    assert.equal(result.global.t1.stateKey, 'date.selectedB');
  });

  it('global contains now parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.now, undefined);
    assert.equal(result.global.now.stateKey, 'date.testNow');
  });

  it('global contains z parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.z, undefined);
    assert.equal(result.global.z.stateKey, 'date.selectedZoom');
    assert.equal(result.global.z.initialState, 3);
  });

  it('global contains i parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.i, undefined);
    assert.equal(result.global.i.stateKey, 'date.interval');
  });

  it('global contains ics parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.ics, undefined);
    assert.equal(result.global.ics.stateKey, 'date.customSelected');
  });

  it('global contains ias parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.ias, undefined);
    assert.equal(result.global.ias.stateKey, 'date.autoSelected');
  });

  it('global contains ici parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.ici, undefined);
    assert.equal(result.global.ici.stateKey, 'date.customInterval');
  });

  it('global contains icd parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.icd, undefined);
    assert.equal(result.global.icd.stateKey, 'date.customDelta');
  });

  it('global contains as parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.as, undefined);
    assert.equal(result.global.as.stateKey, 'animation.startDate');
  });

  it('global contains ae parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.ae, undefined);
    assert.equal(result.global.ae.stateKey, 'animation.endDate');
  });

  it('global contains df parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.df, undefined);
    assert.equal(result.global.df.stateKey, 'ui.isDistractionFreeModeActive');
  });

  it('global contains kiosk parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.kiosk, undefined);
    assert.equal(result.global.kiosk.stateKey, 'ui.isKioskModeActive');
  });

  it('global contains eic parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.eic, undefined);
    assert.equal(result.global.eic.stateKey, 'ui.eic');
  });

  it('global contains e2e parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.e2e, undefined);
    assert.equal(result.global.e2e.stateKey, 'ui.isE2eModeActive');
  });

  it('global contains scenario parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.scenario, undefined);
    assert.equal(result.global.scenario.stateKey, 'ui.scenario');
  });

  it('global contains em parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.em, undefined);
    assert.equal(result.global.em.stateKey, 'embed.isEmbedModeActive');
  });

  it('global contains e parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.e, undefined);
    assert.equal(result.global.e.stateKey, 'events');
  });

  it('global contains efs parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.efs, undefined);
    assert.equal(result.global.efs.stateKey, 'events.showAll');
  });

  it('global contains efa parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.efa, undefined);
    assert.equal(result.global.efa.stateKey, 'events.showAllTracks');
  });

  it('global contains efd parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.efd, undefined);
    assert.equal(result.global.efd.stateKey, 'events.selectedDates');
  });

  it('global contains efc parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.efc, undefined);
    assert.equal(result.global.efc.stateKey, 'events.selectedCategories');
  });

  it('global contains l parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.l, undefined);
    assert.equal(result.global.l.stateKey, 'layers.active.layers');
  });

  it('global contains lg parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.lg, undefined);
    assert.equal(result.global.lg.stateKey, 'layers.active.groupOverlays');
  });

  it('global contains l1 parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.l1, undefined);
    assert.equal(result.global.l1.stateKey, 'layers.activeB.layers');
  });

  it('global contains lg1 parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.lg1, undefined);
    assert.equal(result.global.lg1.stateKey, 'layers.activeB.groupOverlays');
  });

  it('global contains ca parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.ca, undefined);
    assert.equal(result.global.ca.stateKey, 'compare.isCompareA');
  });

  it('global contains cm parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.cm, undefined);
    assert.equal(result.global.cm.stateKey, 'compare.mode');
    assert.equal(result.global.cm.initialState, 'swipe');
  });

  it('global contains cv parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.cv, undefined);
    assert.equal(result.global.cv.stateKey, 'compare.value');
    assert.equal(result.global.cv.initialState, 50);
  });

  it('global contains cha parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.cha, undefined);
    assert.equal(result.global.cha.stateKey, 'charting.active');
  });

  it('global contains chl parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.chl, undefined);
    assert.equal(result.global.chl.stateKey, 'charting.activeLayer');
  });

  it('global contains chc parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.chc, undefined);
    assert.equal(result.global.chc.stateKey, 'charting.aoiCoordinates');
  });

  it('global contains cht parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.cht, undefined);
    assert.equal(result.global.cht.stateKey, 'charting.timeSpanStartDate');
  });

  it('global contains cht2 parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.cht2, undefined);
    assert.equal(result.global.cht2.stateKey, 'charting.timeSpanEndDate');
  });

  it('global contains chch parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.chch, undefined);
    assert.equal(result.global.chch.stateKey, 'charting.isChartOpen');
  });

  it('global contains tr parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.tr, undefined);
    assert.equal(result.global.tr.stateKey, 'tour.selected');
  });

  it('global contains al parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.al, undefined);
    assert.equal(result.global.al.stateKey, 'animation.loop');
  });

  it('global contains av parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.av, undefined);
    assert.equal(result.global.av.stateKey, 'animation.speed');
    assert.equal(result.global.av.initialState, 3);
  });

  it('global contains ab parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.ab, undefined);
    assert.equal(result.global.ab.stateKey, 'animation.isActive');
  });

  it('global contains aa parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.aa, undefined);
    assert.equal(result.global.aa.stateKey, 'animation.autoplay');
  });

  it('global contains abt parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.abt, undefined);
    assert.equal(result.global.abt.stateKey, 'modalAbout.isOpen');
  });

  it('global contains sh parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.sh, undefined);
    assert.equal(result.global.sh.stateKey, 'smartHandoffs');
  });

  it('global contains s parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.s, undefined);
    assert.equal(result.global.s.stateKey, 'locationSearch.coordinates');
  });

  it('global contains travel parameter', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.notEqual(result.global.travel, undefined);
    assert.equal(result.global.travel.stateKey, 'ui.travelMode');
  });

  describe('parameter options', () => {
    it('p.options.parse calls parseProjection', () => {
      const { parseProjection } = require('./modules/projection/util');
      const result = getParamObject(parameters, config, models, legacyState, errors);
      result.global.p.options.parse('arctic');
      assertCalledWith(parseProjection, 'arctic', config);
    });

    it('now.options.parse calls tryCatchDate', () => {
      const { tryCatchDate } = require('./modules/date/util');
      const result = getParamObject(parameters, config, models, legacyState, errors);
      result.global.now.options.parse('2020-01-01');
      assert.ok(tryCatchDate.mock.callCount() > 0);
    });

    it('now.options.serialize returns undefined when currentItemState is falsy', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.now.options.serialize(null);
      assert.equal(serialized, undefined);
    });

    it('now.options.serialize calls toISOStringSeconds when currentItemState is set', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const date = new Date('2020-01-01T00:00:00Z');
      result.global.now.options.serialize(date);
      assertCalledWith(util.toISOStringSeconds, date);
    });

    it('z.options.parse returns 3 when str is falsy', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.z.options.parse(null), 3);
    });

    it('z.options.parse returns number when str is provided', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.z.options.parse('5'), 5);
    });

    it('z.options.serialize returns undefined when zoom is 3', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.z.options.serialize(3, {}), undefined);
    });

    it('z.options.serialize resets zoom to 3 when > 3 and no subdaily layers', () => {
      const { subdailyLayersActive } = require('./modules/layers/selectors');
      subdailyLayersActive.mock.mockImplementation(() => false);
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.z.options.serialize(5, {}), undefined);
    });

    it('z.options.serialize returns zoom string when > 3 and subdaily layers active', () => {
      const { subdailyLayersActive } = require('./modules/layers/selectors');
      subdailyLayersActive.mock.mockImplementation(() => true);
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.z.options.serialize(5, {}), '5');
    });

    it('i.options.parse returns 3 when str is falsy', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.i.options.parse(null), 3);
    });

    it('i.options.serialize returns undefined when interval is 3', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.i.options.serialize(3, {}), undefined);
    });

    it('ics.options.parse returns true when val is "true"', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.ics.options.parse('true'), true);
    });

    it('ics.options.parse returns false when val is not "true"', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.ics.options.parse('false'), false);
    });

    it('ias.options.parse returns true when val is "true"', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.ias.options.parse('true'), true);
    });

    it('ab.options.serialize returns "on" when boo is true', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.ab.options.serialize(true), 'on');
    });

    it('ab.options.serialize returns undefined when boo is false', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.ab.options.serialize(false), undefined);
    });

    it('ab.options.parse returns true when str is "on"', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.ab.options.parse('on'), true);
    });

    it('aa.options.serialize returns "true" when boo is true', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.aa.options.serialize(true), 'true');
    });

    it('aa.options.serialize returns undefined when boo is false', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.aa.options.serialize(false), undefined);
    });

    it('abt.options.serialize returns "on" when boo is true', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.abt.options.serialize(true), 'on');
    });

    it('em.options.parse returns true when str is "true"', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.em.options.parse('true'), true);
    });

    it('em.options.parse returns false when str is not "true"', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.em.options.parse('false'), false);
    });

    it('chc.options.parse splits and converts string to floats', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.deepEqual(result.global.chc.options.parse('10.5,20.3'), [10.5, 20.3]);
    });

    it('chc.options.serialize joins coordinates', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.chc.options.serialize([10.5, 20.3]), '10.5,20.3');
    });

    it('cm.options.parse returns "swipe" when initialIsMobile is true', () => {
      const mobileConfig = { ...config, initialIsMobile: true };
      const result = getParamObject(parameters, mobileConfig, models, legacyState, errors);
      assert.equal(result.global.cm.options.parse('opacity'), 'swipe');
    });

    it('cm.options.parse returns param when initialIsMobile is false', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.cm.options.parse('opacity'), 'opacity');
    });

    it('cv.options.parse returns 50 when initialIsMobile is true', () => {
      const mobileConfig = { ...config, initialIsMobile: true };
      const result = getParamObject(parameters, mobileConfig, models, legacyState, errors);
      assert.equal(result.global.cv.options.parse(75), 50);
    });

    it('cv.options.parse returns param when initialIsMobile is false', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      assert.equal(result.global.cv.options.parse(75), 75);
    });

    it('as.options.serialize returns undefined when animation not active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.as.options.serialize(new Date(), {
        animation: { isActive: false },
      });
      assert.equal(serialized, undefined);
    });

    it('ae.options.serialize returns undefined when animation not active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.ae.options.serialize(new Date(), {
        animation: { isActive: false },
      });
      assert.equal(serialized, undefined);
    });

    it('al.options.serialize returns undefined when animation not active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.al.options.serialize(true, {
        animation: { isActive: false },
      });
      assert.equal(serialized, undefined);
    });

    it('av.options.serialize returns undefined when animation not active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.av.options.serialize(3, { animation: { isActive: false } });
      assert.equal(serialized, undefined);
    });

    it('df.options.serialize returns undefined when distraction free mode not active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.df.options.serialize(true, {
        ui: { isDistractionFreeModeActive: false },
      });
      assert.equal(serialized, undefined);
    });

    it('kiosk.options.serialize returns undefined when kiosk mode not active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.kiosk.options.serialize(true, {
        ui: { isKioskModeActive: false },
      });
      assert.equal(serialized, undefined);
    });

    it('e2e.options.serialize returns undefined when e2e mode not active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.e2e.options.serialize(true, {
        ui: { isE2eModeActive: false },
      });
      assert.equal(serialized, undefined);
    });

    it('efs.options.serialize returns undefined when events not active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.efs.options.serialize(true, {
        events: { active: false },
      });
      assert.equal(serialized, undefined);
    });

    it('efs.options.serialize returns value when events active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.efs.options.serialize(true, { events: { active: true } });
      assert.equal(serialized, true);
    });

    it('efa.options.serialize returns undefined when events not active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.efa.options.serialize(true, { events: { active: false } });
      assert.equal(serialized, undefined);
    });

    it('ca.options.serialize returns undefined when compare not active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.ca.options.serialize(true, { compare: { active: false } });
      assert.equal(serialized, undefined);
    });

    it('ca.options.serialize returns value when compare active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.ca.options.serialize(true, { compare: { active: true } });
      assert.equal(serialized, true);
    });

    it('lg1.options.serialize returns undefined when compare not active', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.lg1.options.serialize(true, { compare: { active: false } });
      assert.equal(serialized, undefined);
    });

    it('l1.options.serialize returns undefined when compare not active', () => {
      const { serializeLayers } = require('./modules/layers/util');
      serializeLayers.mock.mockImplementation(() => 'serialized');
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.l1.options.serialize([], { compare: { active: false } });
      assert.equal(serialized, undefined);
    });

    it('ici.options.serialize returns undefined when not custom selected', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.ici.options.serialize(3, {
        date: { customSelected: false },
      });
      assert.equal(serialized, undefined);
    });

    it('icd.options.serialize returns undefined when not custom selected', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.icd.options.serialize(1, {
        date: { customSelected: false },
      });
      assert.equal(serialized, undefined);
    });

    it('ics.options.serialize returns undefined when customDelta is 1 and customInterval exists', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.ics.options.serialize(true, {
        date: { customDelta: 1, customInterval: 3 },
      });
      assert.equal(serialized, undefined);
    });

    it('cht2.options.serialize returns undefined when not charting range', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const serialized = result.global.cht2.options.serialize(new Date(), {
        charting: { timeSpanSelection: 'single', timeSpanEndDate: new Date() },
      });
      assert.equal(serialized, undefined);
    });

    it('s.options.parse returns coordinates as-is', () => {
      const result = getParamObject(parameters, config, models, legacyState, errors);
      const coords = [10, 20];
      assert.deepEqual(result.global.s.options.parse(coords), coords);
    });
  });
});

describe('additional parameter option coverage', () => {
  const config = {
    pageLoadTime: new Date('2020-01-01T00:00:00Z'),
    initialDate: new Date('2020-01-01T00:00:00Z'),
    features: {},
    parameters: {},
    initialIsMobile: false,
  };
  const parameters = {};
  const models = {};
  const legacyState = {};
  const errors = [];

  beforeEach(() => {
    clearAllMocks();
    getInitialEventsState.mock.mockImplementation(returns({
      active: false,
      showAll: true,
      showAllTracks: false,
      selectedDates: {},
      selectedCategories: [],
    }));
    resetLayers.mock.mockImplementation(returns([]));
    util.dateAdd.mock.mockImplementation(returns(new Date('2019-12-25T00:00:00Z')));
  });

  it('z.options.serialize returns zoom string when zoom != 3 and no subdaily reset needed', () => {
    const { subdailyLayersActive } = require('./modules/layers/selectors');
    subdailyLayersActive.mock.mockImplementation(() => false);
    const result = getParamObject(parameters, config, models, legacyState, errors);
    // zoom <= 3, not > 3, so no reset branch, zoom=2 !== 3 so returns string
    assert.equal(result.global.z.options.serialize(2, {}), '2');
  });

  it('i.options.serialize resets interval to 3 when > 3 and no subdaily layers', () => {
    const { subdailyLayersActive } = require('./modules/layers/selectors');
    subdailyLayersActive.mock.mockImplementation(() => false);
    const result = getParamObject(parameters, config, models, legacyState, errors);
    // interval > 3, subdaily not active => reset to 3 => returns undefined
    assert.equal(result.global.i.options.serialize(5, { date: {} }), undefined);
  });

  it('i.options.serialize returns interval string when > 3 and subdaily layers active', () => {
    const { subdailyLayersActive } = require('./modules/layers/selectors');
    subdailyLayersActive.mock.mockImplementation(() => true);
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.equal(result.global.i.options.serialize(5, { date: {} }), '5');
  });

  it('i.options.serialize returns interval string when interval != 3 and no subdaily reset', () => {
    const { subdailyLayersActive } = require('./modules/layers/selectors');
    subdailyLayersActive.mock.mockImplementation(() => false);
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.equal(result.global.i.options.serialize(2, { date: {} }), '2');
  });

  it('i.options.serialize uses customInterval when customSelected and customDelta=1', () => {
    const { subdailyLayersActive } = require('./modules/layers/selectors');
    subdailyLayersActive.mock.mockImplementation(() => false);
    const result = getParamObject(parameters, config, models, legacyState, errors);
    // customSelected=true, customDelta=1, customInterval=2 => interval=2, not >3, return '2'
    const state = { date: { customSelected: true, customDelta: 1, customInterval: 2 } };
    assert.equal(result.global.i.options.serialize(5, state), '2');
  });

  it('ics.options.serialize returns currentItemState when customDelta != 1', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const state = { date: { customDelta: 2, customInterval: 3 } };
    assert.equal(result.global.ics.options.serialize(true, state), true);
  });

  it('ics.options.serialize returns undefined when customDelta=1 and customInterval exists', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const state = { date: { customDelta: 1, customInterval: 3 } };
    assert.equal(result.global.ics.options.serialize(true, state), undefined);
  });

  it('ici.options.serialize returns string when customSelected is true and no subdaily reset', () => {
    const { subdailyLayersActive } = require('./modules/layers/selectors');
    subdailyLayersActive.mock.mockImplementation(() => false);
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const state = { date: { customSelected: true } };
    assert.equal(result.global.ici.options.serialize(2, state), '2');
  });

  it('ici.options.serialize resets customInterval to 3 when > 3 and no subdaily layers', () => {
    const { subdailyLayersActive } = require('./modules/layers/selectors');
    subdailyLayersActive.mock.mockImplementation(() => false);
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const state = { date: { customSelected: true } };
    // customInterval > 3, subdaily not active => reset to 3 => '3'
    assert.equal(result.global.ici.options.serialize(5, state), '3');
  });

  it('ici.options.serialize keeps customInterval when > 3 and subdaily layers active', () => {
    const { subdailyLayersActive } = require('./modules/layers/selectors');
    subdailyLayersActive.mock.mockImplementation(() => true);
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const state = { date: { customSelected: true } };
    assert.equal(result.global.ici.options.serialize(5, state), '5');
  });

  it('ici.options.parse converts string to number', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.equal(result.global.ici.options.parse('4'), 4);
  });

  it('icd.options.serialize returns string when customSelected is true', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const state = { date: { customSelected: true } };
    assert.equal(result.global.icd.options.serialize(5, state), '5');
  });

  it('icd.options.parse converts string to number', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.equal(result.global.icd.options.parse('3'), 3);
  });

  it('as.options.serialize calls serializeDate when animation active', () => {
    const { serializeDate } = require('./modules/date/util');
    serializeDate.mock.mockImplementation(() => '2020-01-01');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const date = new Date('2020-01-01T00:00:00Z');
    const serialized = result.global.as.options.serialize(date, { animation: { isActive: true } });
    assert.ok(serializeDate.mock.callCount() > 0);
    assert.equal(serialized, '2020-01-01');
  });

  it('as.options.serialize uses nowMinusSevenDays fallback when currentItemState is falsy', () => {
    const { serializeDate } = require('./modules/date/util');
    serializeDate.mock.mockImplementation(() => '2019-12-25');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const serialized = result.global.as.options.serialize(null, { animation: { isActive: true } });
    assertCalledWith(serializeDate, new Date('2019-12-25T00:00:00Z'));
    assert.equal(serialized, '2019-12-25');
  });

  it('as.options.parse calls tryCatchDate', () => {
    const { tryCatchDate } = require('./modules/date/util');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.as.options.parse('2020-01-01');
    assert.ok(tryCatchDate.mock.callCount() > 0);
  });

  it('ae.options.serialize calls serializeDate when animation active', () => {
    const { serializeDate } = require('./modules/date/util');
    serializeDate.mock.mockImplementation(() => '2020-01-01');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const date = new Date('2020-01-01T00:00:00Z');
    const serialized = result.global.ae.options.serialize(date, { animation: { isActive: true } });
    assert.ok(serializeDate.mock.callCount() > 0);
    assert.equal(serialized, '2020-01-01');
  });

  it('ae.options.serialize uses now fallback when currentItemState is falsy', () => {
    const { serializeDate } = require('./modules/date/util');
    serializeDate.mock.mockImplementation(() => '2020-01-01');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.ae.options.serialize(null, { animation: { isActive: true } });
    assertCalledWith(serializeDate, config.pageLoadTime);
  });

  it('ae.options.parse calls tryCatchDate', () => {
    const { tryCatchDate } = require('./modules/date/util');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.ae.options.parse('2020-01-01');
    assert.ok(tryCatchDate.mock.callCount() > 0);
  });

  it('df.options.serialize returns value when distraction free mode active', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const serialized = result.global.df.options.serialize(true, {
      ui: { isDistractionFreeModeActive: true },
    });
    assert.equal(serialized, true);
  });

  it('kiosk.options.serialize returns value when kiosk mode active', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const serialized = result.global.kiosk.options.serialize(true, {
      ui: { isKioskModeActive: true },
    });
    assert.equal(serialized, true);
  });

  it('e2e.options.serialize returns value when e2e mode active', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const serialized = result.global.e2e.options.serialize(true, { ui: { isE2eModeActive: true } });
    assert.equal(serialized, true);
  });

  it('al.options.serialize returns value when animation active', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const serialized = result.global.al.options.serialize(true, { animation: { isActive: true } });
    assert.equal(serialized, true);
  });

  it('av.options.serialize returns value when animation active', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const serialized = result.global.av.options.serialize(5, { animation: { isActive: true } });
    assert.equal(serialized, 5);
  });

  it('efa.options.serialize returns value when events active', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const serialized = result.global.efa.options.serialize(true, { events: { active: true } });
    assert.equal(serialized, true);
  });

  it('efd.options.parse calls parseEventFilterDates', () => {
    const { parseEventFilterDates } = require('./modules/natural-events/util');
    parseEventFilterDates.mock.mockImplementation(returns({ start: '2020-01-01' }));
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.efd.options.parse('2020-01-01,2020-01-07');
    assert.ok(parseEventFilterDates.mock.callCount() > 0);
  });

  it('efd.options.serialize calls serializeEventFilterDates', () => {
    const { serializeEventFilterDates } = require('./modules/natural-events/util');
    serializeEventFilterDates.mock.mockImplementation(() => '2020-01-01,2020-01-07');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.efd.options.serialize({ start: '2020-01-01' }, {});
    assert.ok(serializeEventFilterDates.mock.callCount() > 0);
  });

  it('efc.options.serialize calls serializeCategories', () => {
    const { serializeCategories } = require('./modules/natural-events/util');
    serializeCategories.mock.mockImplementation(() => 'dustHaze');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.efc.options.serialize(['dustHaze'], {});
    assert.ok(serializeCategories.mock.callCount() > 0);
  });

  it('l.options.parse calls layersParse12', () => {
    const { layersParse12 } = require('./modules/layers/util');
    layersParse12.mock.mockImplementation(returns([]));
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.l.options.parse('MODIS_Terra_CorrectedReflectance_TrueColor');
    assert.ok(layersParse12.mock.callCount() > 0);
  });

  it('l.options.serialize uses activeB layers when not compareA and compare not active', () => {
    const { serializeLayers } = require('./modules/layers/util');
    serializeLayers.mock.mockImplementation(() => 'serialized-b');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const state = {
      compare: { active: false, isCompareA: false },
      layers: { activeB: { layers: ['layerB'] } },
    };
    const serialized = result.global.l.options.serialize([], state);
    assertCalledWith(serializeLayers, ['layerB'], state, 'activeB');
    assert.equal(serialized, 'serialized-b');
  });

  it('l.options.serialize uses active layers when isCompareA is true', () => {
    const { serializeLayers } = require('./modules/layers/util');
    serializeLayers.mock.mockImplementation(() => 'serialized-active');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const currentLayers = ['layerA'];
    const state = { compare: { active: false, isCompareA: true } };
    const serialized = result.global.l.options.serialize(currentLayers, state);
    assertCalledWith(serializeLayers, currentLayers, state, 'active');
    assert.equal(serialized, 'serialized-active');
  });

  it('l.options.serialize uses active layers when compare is active', () => {
    const { serializeLayers } = require('./modules/layers/util');
    serializeLayers.mock.mockImplementation(() => 'serialized-compare');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const currentLayers = ['layerA'];
    const state = { compare: { active: true, isCompareA: false } };
    result.global.l.options.serialize(currentLayers, state);
    assertCalledWith(serializeLayers, currentLayers, state, 'active');
  });

  it('lg.options.serialize calls serializeGroupOverlays', () => {
    const { serializeGroupOverlays } = require('./modules/layers/util');
    serializeGroupOverlays.mock.mockImplementation(() => true);
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.lg.options.serialize(true, {});
    assertCalledWith(serializeGroupOverlays, true, {}, 'active');
  });

  it('lg1.options.serialize calls serializeGroupOverlays when compare active', () => {
    const { serializeGroupOverlays } = require('./modules/layers/util');
    serializeGroupOverlays.mock.mockImplementation(() => true);
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const serialized = result.global.lg1.options.serialize(true, { compare: { active: true } });
    assertCalledWith(serializeGroupOverlays, true, { compare: { active: true } }, 'activeB');
    assert.equal(serialized, true);
  });

  it('l1.options.parse calls layersParse12', () => {
    const { layersParse12 } = require('./modules/layers/util');
    layersParse12.mock.mockImplementation(returns([]));
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.l1.options.parse('MODIS_Terra_CorrectedReflectance_TrueColor');
    assert.ok(layersParse12.mock.callCount() > 0);
  });

  it('l1.options.serialize calls serializeLayers when compare active', () => {
    const { serializeLayers } = require('./modules/layers/util');
    serializeLayers.mock.mockImplementation(() => 'serialized-b');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const currentBLayers = ['layerB'];
    const state = { compare: { active: true } };
    const serialized = result.global.l1.options.serialize(currentBLayers, state);
    assertCalledWith(serializeLayers, currentBLayers, state, 'activeB');
    assert.equal(serialized, 'serialized-b');
  });

  it('sh.options.serialize calls serializeSmartHandoff', () => {
    const { serializeSmartHandoff } = require('./modules/smart-handoff/util');
    serializeSmartHandoff.mock.mockImplementation(() => 'sh-value');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.sh.options.serialize('sh-value', {});
    assert.ok(serializeSmartHandoff.mock.callCount() > 0);
  });

  it('sh.options.parse calls parseSmartHandoff', () => {
    const { parseSmartHandoff } = require('./modules/smart-handoff/util');
    parseSmartHandoff.mock.mockImplementation(returns({}));
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.sh.options.parse('sh-value');
    assert.ok(parseSmartHandoff.mock.callCount() > 0);
  });

  it('s.options.serialize calls serializeCoordinatesWrapper', () => {
    const { serializeCoordinatesWrapper } = require('./modules/location-search/util');
    serializeCoordinatesWrapper.mock.mockImplementation(() => '10,20');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.s.options.serialize([10, 20], {});
    assert.ok(serializeCoordinatesWrapper.mock.callCount() > 0);
  });

  it('t.options.serialize calls serializeDateWrapper', () => {
    const { serializeDateWrapper } = require('./modules/date/util');
    serializeDateWrapper.mock.mockImplementation(() => '2020-01-01');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.t.options.serialize(new Date('2020-01-01'), {});
    assert.ok(serializeDateWrapper.mock.callCount() > 0);
  });

  it('t.options.parse calls parsePermalinkDate', () => {
    const { parsePermalinkDate } = require('./modules/date/util');
    parsePermalinkDate.mock.mockImplementation(returns(new Date('2020-01-01')));
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.t.options.parse('2020-01-01');
    assert.ok(parsePermalinkDate.mock.callCount() > 0);
  });

  it('t1.options.serialize calls serializeDateBWrapper', () => {
    const { serializeDateBWrapper } = require('./modules/date/util');
    serializeDateBWrapper.mock.mockImplementation(() => '2019-12-25');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.t1.options.serialize(new Date('2019-12-25'), {});
    assert.ok(serializeDateBWrapper.mock.callCount() > 0);
  });

  it('t1.options.parse calls parsePermalinkDate', () => {
    const { parsePermalinkDate } = require('./modules/date/util');
    parsePermalinkDate.mock.mockImplementation(returns(new Date('2019-12-25')));
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.t1.options.parse('2019-12-25');
    assert.ok(parsePermalinkDate.mock.callCount() > 0);
  });

  it('cht.options.serialize calls serializeDateChartingWrapper', () => {
    const { serializeDateChartingWrapper } = require('./modules/date/util');
    serializeDateChartingWrapper.mock.mockImplementation(() => '2020-01-01');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.cht.options.serialize(new Date('2020-01-01'), {});
    assert.ok(serializeDateChartingWrapper.mock.callCount() > 0);
  });

  it('cht.options.parse calls parsePermalinkDate', () => {
    const { parsePermalinkDate } = require('./modules/date/util');
    parsePermalinkDate.mock.mockImplementation(returns(new Date('2020-01-01')));
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.cht.options.parse('2020-01-01');
    assert.ok(parsePermalinkDate.mock.callCount() > 0);
  });

  it('cht2.options.serialize calls serializeDateChartingWrapper when charting range and endDate exist', () => {
    const { serializeDateChartingWrapper } = require('./modules/date/util');
    serializeDateChartingWrapper.mock.mockImplementation(() => '2020-01-07');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    const state = {
      charting: {
        timeSpanSelection: 'range',
        timeSpanEndDate: new Date('2020-01-07'),
      },
    };
    const serialized = result.global.cht2.options.serialize(new Date('2020-01-07'), state);
    assert.ok(serializeDateChartingWrapper.mock.callCount() > 0);
    assert.equal(serialized, '2020-01-07');
  });

  it('cht2.options.parse calls parsePermalinkDate', () => {
    const { parsePermalinkDate } = require('./modules/date/util');
    parsePermalinkDate.mock.mockImplementation(returns(new Date('2020-01-07')));
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.cht2.options.parse('2020-01-07');
    assert.ok(parsePermalinkDate.mock.callCount() > 0);
  });

  it('e.options.parse calls parseEvent', () => {
    const { parseEvent } = require('./modules/natural-events/util');
    parseEvent.mock.mockImplementation(returns({}));
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.e.options.parse('EONET_1');
    assert.ok(parseEvent.mock.callCount() > 0);
  });

  it('e.options.serialize calls serializeEvent', () => {
    const { serializeEvent } = require('./modules/natural-events/util');
    serializeEvent.mock.mockImplementation(() => 'EONET_1');
    const result = getParamObject(parameters, config, models, legacyState, errors);
    result.global.e.options.serialize({}, {});
    assert.ok(serializeEvent.mock.callCount() > 0);
  });

  it('abt.options.parse returns true when str is "on"', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.equal(result.global.abt.options.parse('on'), true);
  });

  it('abt.options.parse returns false when str is not "on"', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.equal(result.global.abt.options.parse('off'), false);
  });

  it('RLSCONFIG.queryParser returns null for empty string', () => {
    const result = getParamObject(parameters, config, models, legacyState, errors);
    assert.equal(result.RLSCONFIG.queryParser(''), null);
  });
});
