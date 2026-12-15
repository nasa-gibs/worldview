import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, esModule } from '#test/mock';

const mockProj4Defs = mock.fn();

const mockRegister = mock.fn();

const mockSetExtent = mock.fn();

const mockOlProjGet = mock.fn(() => ({ setExtent: mockSetExtent }));

const mockIntersects = mock.fn();

mock.module('proj4', {
  cache: true,
  exports: esModule({
    default: {
      defs: (...args) => mockProj4Defs(...args),
    },
  }),
});
mock.module('ol/proj/proj4', {
  cache: true,
  exports: {
    register: (...args) => mockRegister(...args),
  },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    get: (...args) => mockOlProjGet(...args),
  },
});
mock.module('ol/extent', {
  cache: true,
  exports: {
    intersects: (...args) => mockIntersects(...args),
  },
});

const { default: mapModel } = require('./model');

const geographicDef = {
  id: 'geographic',
  crs: 'EPSG:4326',
  proj4: '+proj=longlat +ellps=WGS84 +datum=WGS84 +no_defs',
  maxExtent: [-180, -90, 180, 90],
};

const arcticDef = {
  id: 'arctic',
  crs: 'EPSG:3413',
  proj4: '+proj=stere +lat_0=90 +lat_ts=70',
  maxExtent: [-4194304, -4194304, 4194304, 4194304],
};

const buildConfig = (projections) => ({ projections });

const buildModels = (selectedId = 'geographic') => ({
  proj: { selected: { id: selectedId } },
});

beforeEach(() => {
  clearAllMocks();
  mockIntersects.mock.mockImplementation(() => true);
});

describe('mapModel construction (init)', () => {
  test('exposes default state', () => {
    const self = mapModel(buildModels(), buildConfig({}));
    assert.equal(self.extent, null);
    assert.equal(self.selectedMap, null);
    assert.equal(self.ui, null);
    assert.equal(self.rotation, 0);
  });

  test('does nothing when config has no projections', () => {
    mapModel(buildModels(), {});
    assert.equal(mockProj4Defs.mock.callCount(), 0);
    assert.equal(mockRegister.mock.callCount(), 0);
  });

  test('registers projections that have both crs and proj4', () => {
    mapModel(buildModels(), buildConfig({ geographic: geographicDef, arctic: arcticDef }));
    assert.equal(mockProj4Defs.mock.callCount(), 2);
    assertCalledWith(mockProj4Defs, geographicDef.crs, geographicDef.proj4);
    assertCalledWith(mockProj4Defs, arcticDef.crs, arcticDef.proj4);
  });

  test('skips projections missing crs or proj4', () => {
    const partial = { crs: 'EPSG:4326' };
    mapModel(buildModels(), buildConfig({ partial }));
    assert.equal(mockProj4Defs.mock.callCount(), 0);
  });
});

describe('self.register', () => {
  test('registers a valid definition and sets the extent', () => {
    const self = mapModel(buildModels(), buildConfig({}));
    self.register(geographicDef);
    assertCalledWith(mockProj4Defs, geographicDef.crs, geographicDef.proj4);
    assert.ok(mockRegister.mock.callCount() > 0);
    assertCalledWith(mockOlProjGet, geographicDef.crs);
    assertCalledWith(mockSetExtent, geographicDef.maxExtent);
  });

  test('does nothing for a definition without proj4', () => {
    const self = mapModel(buildModels(), buildConfig({}));
    self.register({ crs: 'EPSG:4326' });
    assert.equal(mockProj4Defs.mock.callCount(), 0);
  });

  test('does nothing for an undefined definition', () => {
    const self = mapModel(buildModels(), buildConfig({}));
    self.register(undefined);
    assert.equal(mockProj4Defs.mock.callCount(), 0);
  });
});

describe('self.update', () => {
  test('stores the extent', () => {
    const self = mapModel(buildModels(), buildConfig({}));
    const extent = [-10, -10, 10, 10];
    self.update(extent);
    assert.equal(self.extent, extent);
  });
});

describe('self.updateMap', () => {
  test('stores the map and ui references', () => {
    const self = mapModel(buildModels(), buildConfig({}));
    const map = {};
    const ui = {};
    self.updateMap(map, ui);
    assert.equal(self.selectedMap, map);
    assert.equal(self.ui, ui);
  });
});

describe('self.getZoom', () => {
  test('returns null when no map is selected', () => {
    const self = mapModel(buildModels(), buildConfig({}));
    assert.equal(self.getZoom(), null);
  });

  test('returns the zoom from the selected map view', () => {
    const self = mapModel(buildModels(), buildConfig({}));
    const map = { getView: () => ({ getZoom: () => 5 }) };
    self.updateMap(map, {});
    assert.equal(self.getZoom(), 5);
  });
});

describe('self.load', () => {
  test('sets extent when within range', () => {
    const config = buildConfig({ geographic: geographicDef });
    const self = mapModel(buildModels(), config);
    const errors = [];
    const state = { v: [-10, -10, 10, 10], p: 'geographic' };
    mockIntersects.mock.mockImplementation(() => true);
    self.load(state, errors);
    assert.deepEqual(self.extent, state.v);
    assert.equal(errors.length, 0);
    assert.equal(self.loaded, true);
  });

  test('defaults the projection to geographic when state.p is absent', () => {
    const config = buildConfig({ geographic: geographicDef });
    const self = mapModel(buildModels(), config);
    const state = { v: [-10, -10, 10, 10] };
    self.load(state, []);
    assert.deepEqual(self.extent, state.v);
  });

  test('overrides geographic maxExtent and sets wrapExtent', () => {
    const geoDef = { ...geographicDef };
    const config = buildConfig({ geographic: geoDef });
    const self = mapModel(buildModels(), config);
    self.load({ v: [-10, -10, 10, 10], p: 'geographic' }, []);
    assert.deepEqual(geoDef.wrapExtent, [-250, -90, 250, 90]);
  });

  test('falls back to maxExtent and pushes an error when out of range', () => {
    const config = buildConfig({ arctic: arcticDef });
    const self = mapModel(buildModels(), config);
    const errors = [];
    mockIntersects.mock.mockImplementation(() => false);
    self.load({ v: [9e9, 9e9, 1e10, 1e10], p: 'arctic' }, errors);
    assert.deepEqual(self.extent, arcticDef.maxExtent);
    assert.notEqual(self.extent, arcticDef.maxExtent);
    assert.deepEqual(errors, [{ message: 'Extent outside of range' }]);
  });

  test('pushes an error when the projection does not exist', () => {
    const config = buildConfig({ geographic: geographicDef });
    const self = mapModel(buildModels(), config);
    const errors = [];
    self.load({ v: [-10, -10, 10, 10], p: 'does-not-exist' }, errors);
    assert.deepEqual(errors, [{ message: 'Projection does not exist' }]);
  });

  test('ignores extent logic when state.v is absent', () => {
    const config = buildConfig({ geographic: geographicDef });
    const self = mapModel(buildModels(), config);
    const errors = [];
    self.load({ p: 'geographic' }, errors);
    assert.equal(self.extent, null);
    assert.equal(errors.length, 0);
  });

  test('converts rotation to radians for polar projections', () => {
    const config = buildConfig({ arctic: arcticDef });
    const self = mapModel(buildModels(), config);
    self.load({ p: 'arctic', r: 90 }, []);
    assert.ok(Math.abs(self.rotation - (Math.PI / 2)) < 0.005);
  });

  test('handles antarctic rotation', () => {
    const config = buildConfig({ arctic: arcticDef });
    const self = mapModel(buildModels(), config);
    self.load({ p: 'antarctic', r: 180 }, []);
    assert.ok(Math.abs(self.rotation - Math.PI) < 0.005);
  });

  test('leaves rotation untouched when r is NaN', () => {
    const config = buildConfig({ arctic: arcticDef });
    const self = mapModel(buildModels(), config);
    self.load({ p: 'arctic', r: NaN }, []);
    assert.equal(self.rotation, 0);
  });

  test('returns self', () => {
    const config = buildConfig({ geographic: geographicDef });
    const self = mapModel(buildModels(), config);
    assert.equal(self.load({}, []), self);
  });
});

describe('self.save', () => {
  test('saves a clone of the extent', () => {
    const self = mapModel(buildModels(), buildConfig({}));
    self.extent = [-10, -10, 10, 10];
    const stateObj = {};
    self.save(stateObj);
    assert.deepEqual(stateObj.v, self.extent);
    assert.notEqual(stateObj.v, self.extent);
  });

  test('saves rotation in degrees for non-geographic projections', () => {
    const self = mapModel(buildModels('arctic'), buildConfig({}));
    self.rotation = Math.PI / 2;
    const stateObj = {};
    self.save(stateObj);
    assert.ok(Math.abs(Number(stateObj.r) - (90)) < 0.005);
  });

  test('does not save rotation when it is zero', () => {
    const self = mapModel(buildModels('arctic'), buildConfig({}));
    self.rotation = 0;
    const stateObj = {};
    self.save(stateObj);
    assert.equal(stateObj.r, undefined);
  });

  test('does not save rotation for the geographic projection', () => {
    const self = mapModel(buildModels('geographic'), buildConfig({}));
    self.rotation = Math.PI / 2;
    const stateObj = {};
    self.save(stateObj);
    assert.equal(stateObj.r, undefined);
  });
});
