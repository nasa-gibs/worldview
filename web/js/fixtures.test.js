import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertContainsEqual, match } from '#test/assert';
import { clearAllMocks } from '#test/mock';

mock.module('proj4', {
  cache: true,
  exports: {
    default: (() => {
      const defs = mock.fn();
      return { defs, default: { defs } };
    })(),
  },
});
mock.module('ol/proj/proj4', {
  cache: true,
  exports: {
    register: mock.fn(),
  },
});
mock.module('cachai', { cache: true, exports: { default: mock.fn(() => ({})) } });
mock.module('./modules/layers/reducers', {
  cache: true,
  exports: {
    initialState: { active: [] },
  },
});
mock.module('./modules/compare/reducers', {
  cache: true,
  exports: {
    initialCompareState: { active: false },
  },
});
mock.module('./modules/charting/reducers', {
  cache: true,
  exports: {
    initialChartingState: { active: false },
  },
});
mock.module('./modules/date/reducers', {
  cache: true,
  exports: {
    getInitialState: mock.fn(() => ({ selected: new Date() })),
  },
});
mock.module('./modules/animation/reducers', {
  cache: true,
  exports: {
    defaultState: { isActive: false },
  },
});
mock.module('./modules/alerts/reducer', {
  cache: true,
  exports: {
    defaultAlertState: { alerts: [] },
  },
});
mock.module('./modules/natural-events/reducers', {
  cache: true,
  exports: {
    getInitialEventsState: mock.fn(() => ({ events: [] })),
  },
});
mock.module('./modules/sidebar/reducers', {
  cache: true,
  exports: {
    sidebarState: { activeTab: 'layers' },
  },
});
mock.module('./modules/ui/reducers', {
  cache: true,
  exports: {
    uiState: { isLoading: false },
  },
});
mock.module('./util/util', {
  cache: true,
  exports: {
    now: mock.fn(() => new Date('2020-01-01T00:00:00Z')),
  },
});

const { default: fixtures, registerProjections } = require('./fixtures');
const proj4 = require('proj4');
const { register } = require('ol/proj/proj4');

describe('fixtures', () => {
  describe('color fixtures', () => {
    it('has red color', () => {
      assert.equal(fixtures.red, 'ff0000ff');
    });

    it('has green color', () => {
      assert.equal(fixtures.green, '00ff00ff');
    });

    it('has blue color', () => {
      assert.equal(fixtures.blue, '0000ffff');
    });

    it('has yellow color', () => {
      assert.equal(fixtures.yellow, 'ffff00ff');
    });

    it('has light_red color', () => {
      assert.equal(fixtures.light_red, 'fff0f0ff');
    });

    it('has dark_red color', () => {
      assert.equal(fixtures.dark_red, '400000ff');
    });

    it('has light_blue color', () => {
      assert.equal(fixtures.light_blue, 'f0f0ffff');
    });

    it('has dark_blue color', () => {
      assert.equal(fixtures.dark_blue, '000040');
    });
  });

  describe('fixtures.config', () => {
    let config;

    beforeEach(() => {
      config = fixtures.config();
    });

    it('returns a config object', () => {
      assert.notEqual(config, undefined);
    });

    it('has pageLoadTime', () => {
      assert.notEqual(config.pageLoadTime, undefined);
    });

    it('has initialDate', () => {
      assert.notEqual(config.initialDate, undefined);
    });

    it('has now', () => {
      assert.notEqual(config.now, undefined);
    });

    it('has defaults with projection', () => {
      assert.equal(config.defaults.projection, 'geographic');
    });

    it('has defaults.startingLayers', () => {
      assert.equal(config.defaults.startingLayers.length, 3);
    });

    it('includes terra-aod in startingLayers', () => {
      assertContainsEqual(config.defaults.startingLayers, { id: 'terra-aod' });
    });

    it('includes terra-cr in startingLayers', () => {
      assertContainsEqual(config.defaults.startingLayers, { id: 'terra-cr' });
    });

    it('includes aqua-cr in startingLayers', () => {
      assertContainsEqual(config.defaults.startingLayers, { id: 'aqua-cr', hidden: 'true' });
    });

    it('has geographic projection', () => {
      assert.notEqual(config.projections.geographic, undefined);
      assert.equal(config.projections.geographic.crs, 'EPSG:4326');
    });

    it('has arctic projection', () => {
      assert.notEqual(config.projections.arctic, undefined);
      assert.equal(config.projections.arctic.crs, 'EPSG:3413');
    });

    it('has antarctic projection', () => {
      assert.notEqual(config.projections.antarctic, undefined);
      assert.equal(config.projections.antarctic.crs, 'EPSG:3031');
    });

    it('has layers defined', () => {
      assert.notEqual(config.layers, undefined);
    });

    it('has terra-cr layer', () => {
      assert.notEqual(config.layers['terra-cr'], undefined);
      assert.equal(config.layers['terra-cr'].group, 'baselayers');
    });

    it('has aqua-cr layer', () => {
      assert.notEqual(config.layers['aqua-cr'], undefined);
    });

    it('has terra-aod layer', () => {
      assert.notEqual(config.layers['terra-aod'], undefined);
      assert.equal(config.layers['terra-aod'].group, 'overlays');
    });

    it('has aqua-aod layer', () => {
      assert.notEqual(config.layers['aqua-aod'], undefined);
    });

    it('has combo-aod layer', () => {
      assert.notEqual(config.layers['combo-aod'], undefined);
    });

    it('has mask layer', () => {
      assert.notEqual(config.layers.mask, undefined);
    });

    it('has granule-cr layer', () => {
      assert.notEqual(config.layers['granule-cr'], undefined);
    });

    it('has OrbitTracks_Aqua_Ascending layer', () => {
      assert.notEqual(config.layers.OrbitTracks_Aqua_Ascending, undefined);
      assert.equal(config.layers.OrbitTracks_Aqua_Ascending.type, 'vector');
    });

    it('has AMSRE layer', () => {
      assert.notEqual(config.layers.AMSRE_Brightness_Temp_89H_Night, undefined);
    });

    it('has MODIS_Combined_L4_LAI_4Day layer', () => {
      assert.notEqual(config.layers.MODIS_Combined_L4_LAI_4Day, undefined);
    });

    it('has sources defined', () => {
      assert.notEqual(config.sources, undefined);
    });

    it('has GIBS geographic nrt source', () => {
      assert.notEqual(config.sources['GIBS:geographic:nrt'], undefined);
    });

    it('has naturalEvents with categories', () => {
      assert.equal(config.naturalEvents.categories.length, 3);
    });

    it('has features.compare enabled', () => {
      assert.equal(config.features.compare, true);
    });

    it('has features.naturalEvents.host', () => {
      assert.equal(config.features.naturalEvents.host, 'fake.eonet.url/api');
    });

    it('has features.cmr.url', () => {
      assert.equal(config.features.cmr.url, 'mock.cmr.api/');
    });

    it('has palettes.rendered with terra-aod', () => {
      assert.notEqual(config.palettes.rendered['terra-aod'], undefined);
    });

    it('has palettes.rendered with aqua-aod', () => {
      assert.notEqual(config.palettes.rendered['aqua-aod'], undefined);
    });

    it('has palettes.custom with blue-1', () => {
      assert.notEqual(config.palettes.custom['blue-1'], undefined);
    });

    it('has palettes.custom with red-1', () => {
      assert.notEqual(config.palettes.custom['red-1'], undefined);
    });

    it('has palettes.lookups for terra-aod', () => {
      assert.notEqual(config.palettes.lookups['terra-aod'], undefined);
    });

    it('has vectorData.OrbitTracks', () => {
      assert.notEqual(config.vectorData.OrbitTracks, undefined);
    });

    it('has vectorStyles.OrbitTracks_Aura_Ascending', () => {
      assert.notEqual(config.vectorStyles.OrbitTracks_Aura_Ascending, undefined);
    });

    it('terra-aod palette references correct colors', () => {
      const maps = config.palettes.rendered['terra-aod'].maps[0];
      assert.ok(maps.entries.colors.includes(fixtures.green));
      assert.ok(maps.entries.colors.includes(fixtures.yellow));
      assert.ok(maps.entries.colors.includes(fixtures.red));
    });
  });

  describe('fixtures.getState', () => {
    let state;

    beforeEach(() => {
      state = fixtures.getState();
    });

    it('returns a state object', () => {
      assert.notEqual(state, undefined);
    });

    it('has compare state', () => {
      assert.notEqual(state.compare, undefined);
    });

    it('has charting state', () => {
      assert.notEqual(state.charting, undefined);
    });

    it('has config in state', () => {
      assert.notEqual(state.config, undefined);
    });

    it('has layers state', () => {
      assert.notEqual(state.layers, undefined);
    });

    it('has alerts state', () => {
      assert.notEqual(state.alerts, undefined);
    });

    it('has date state', () => {
      assert.notEqual(state.date, undefined);
    });

    it('has events state', () => {
      assert.notEqual(state.events, undefined);
    });

    it('has map state', () => {
      assert.notEqual(state.map, undefined);
    });

    it('has animation state', () => {
      assert.notEqual(state.animation, undefined);
    });

    it('has sidebar state', () => {
      assert.notEqual(state.sidebar, undefined);
    });

    it('has ui state', () => {
      assert.notEqual(state.ui, undefined);
    });

    it('has proj state with geographic selected', () => {
      assert.equal(state.proj.selected.id, 'geographic');
      assert.equal(state.proj.selected.crs, 'EPSG:4326');
    });

    it('has proj.selected.maxExtent', () => {
      assert.deepEqual(state.proj.selected.maxExtent, [-180, -90, 180, 90]);
    });

    it('has palettes.active', () => {
      assert.notEqual(state.palettes.active, undefined);
    });

    it('has palettes.activeB', () => {
      assert.notEqual(state.palettes.activeB, undefined);
    });

    it('has palettes.rendered with terra-aod', () => {
      assert.notEqual(state.palettes.rendered['terra-aod'], undefined);
    });

    it('has palettes.rendered with aqua-aod', () => {
      assert.notEqual(state.palettes.rendered['aqua-aod'], undefined);
    });

    it('has palettes.custom with blue-1', () => {
      assert.notEqual(state.palettes.custom['blue-1'], undefined);
    });

    it('has palettes.custom with red-1', () => {
      assert.notEqual(state.palettes.custom['red-1'], undefined);
    });

    it('has vectorStyles.custom', () => {
      assert.notEqual(state.vectorStyles.custom, undefined);
    });

    it('has vectorStyles.custom.OrbitTracks_Aura_Ascending', () => {
      assert.notEqual(state.vectorStyles.custom.OrbitTracks_Aura_Ascending, undefined);
    });
  });

  describe('fixtures.map', () => {
    it('returns a map object', () => {
      assert.notEqual(fixtures.map(), undefined);
    });

    it('has ui.selected', () => {
      assert.notEqual(fixtures.map().ui.selected, undefined);
    });

    it('getView returns an object with calculateExtent', () => {
      const view = fixtures.map().ui.selected.getView();
      assert.equal(typeof view.calculateExtent, 'function');
    });

    it('calculateExtent returns expected extent', () => {
      const view = fixtures.map().ui.selected.getView();
      assert.deepEqual(view.calculateExtent(), [-15.06, 27.16, 13.32, 56.06]);
    });
  });

  describe('fixtures.cache', () => {
    it('is defined', () => {
      assert.notEqual(fixtures.cache, undefined);
    });
  });
});

describe('registerProjections', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  it('registers EPSG:3413', () => {
    registerProjections();
    assertCalledWith(proj4.defs, 'EPSG:3413', match.stringContaining('+proj=stere'));
  });

  it('registers EPSG:3031', () => {
    registerProjections();
    assertCalledWith(proj4.defs, 'EPSG:3031', match.stringContaining('+proj=stere'));
  });

  it('calls register with proj4', () => {
    registerProjections();
    assertCalledWith(register, proj4);
  });

  it('registers EPSG:3413 with correct lat_0', () => {
    registerProjections();
    assertCalledWith(proj4.defs, 'EPSG:3413', match.stringContaining('+lat_0=90'));
  });

  it('registers EPSG:3031 with correct lat_0', () => {
    registerProjections();
    assertCalledWith(proj4.defs, 'EPSG:3031', match.stringContaining('+lat_0=-90'));
  });

  it('calls proj4.defs twice', () => {
    registerProjections();
    assert.equal(proj4.defs.mock.callCount(), 2);
  });
});
