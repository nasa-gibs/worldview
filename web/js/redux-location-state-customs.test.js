import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';

mock.module('lodash', {
  cache: true,
  exports: {
    each: mock.fn((arr, fn) => arr.forEach(fn)),
    get: mock.fn((obj, path) => {
      const parts = path.split('.');
      return parts.reduce((acc, part) => (acc ? acc[part] : undefined), obj);
    }),
    isEqual: mock.fn((a, b) => {
      try {
        return JSON.stringify(a) === JSON.stringify(b);
      } catch {
        return false;
      }
    }),
  },
});
mock.module('./modules/link/constants', {
  cache: true,
  exports: {
    ENCODING_EXCEPTIONS: [
      { match: /%2C/g, replace: ',' },
      { match: /%2F/g, replace: '/' },
    ],
  },
});

const {
  stateToParams,
  encode,
  createParamsString,
  LOCATION_POP_ACTION,
} = require('./redux-location-state-customs');

describe('LOCATION_POP_ACTION', () => {
  it('is defined', () => {
    assert.equal(LOCATION_POP_ACTION, 'REDUX-LOCATION-POP-ACTION');
  });
});

describe('encode', () => {
  it('encodes a basic string', () => {
    const result = encode('hello world');
    assert.equal(result, 'hello%20world');
  });

  it('applies encoding exceptions to replace %2C with comma', () => {
    const result = encode('a,b');
    assert.equal(result, 'a,b');
  });

  it('applies encoding exceptions to replace %2F with slash', () => {
    const result = encode('a/b');
    assert.equal(result, 'a/b');
  });

  it('encodes special characters', () => {
    const result = encode('foo=bar');
    assert.ok(result.includes('foo'));
    assert.ok(result.includes('bar'));
  });
});

describe('createParamsString', () => {
  it('returns empty string for empty object', () => {
    assert.equal(createParamsString({}), '');
  });

  it('returns query string with single param', () => {
    const result = createParamsString({ foo: 'bar' });
    assert.equal(result, '?foo=bar');
  });

  it('returns query string with multiple params', () => {
    const result = createParamsString({ foo: 'bar', baz: 'qux' });
    assert.ok(result.includes('foo=bar'));
    assert.ok(result.includes('baz=qux'));
    assert.equal(result.startsWith('?'), true);
  });

  it('encodes keys and values', () => {
    const result = createParamsString({ 'my key': 'my value' });
    assert.ok(result.includes('my%20key'));
  });
});

describe('stateToParams', () => {
  const location = { pathname: '/', search: '' };

  describe('when config is invalid', () => {
    it('returns location as-is when initialState is null', () => {
      const result = stateToParams(null, {}, location);
      assert.deepEqual(result, { location: { ...location } });
    });

    it('returns location as-is when initialState is not an object', () => {
      const result = stateToParams('string', {}, location);
      assert.deepEqual(result, { location: { ...location } });
    });

    it('returns location as-is when initialState has no global key', () => {
      const result = stateToParams({ notGlobal: {} }, {}, location);
      assert.deepEqual(result, { location: { ...location } });
    });

    it('returns location as-is when global is not an object', () => {
      const result = stateToParams({ global: 'string' }, {}, location);
      assert.deepEqual(result, { location: { ...location } });
    });
  });

  describe('when config is valid', () => {
    it('returns location with search and shouldPush=false', () => {
      const initialState = { global: {} };
      const result = stateToParams(initialState, {}, location);
      assert.ok('location' in result);
      assert.equal(result.shouldPush, false);
    });

    it('excludes params where currentItemState equals initialValue', () => {
      const initialState = {
        global: {
          p: {
            stateKey: 'proj.id',
            initialState: 'geographic',
          },
        },
      };
      const currentState = { proj: { id: 'geographic' } };
      const result = stateToParams(initialState, currentState, location);
      assert.equal(result.location.search, '');
    });

    it('includes params where currentItemState differs from initialValue', () => {
      const initialState = {
        global: {
          p: {
            stateKey: 'proj.id',
            initialState: 'geographic',
          },
        },
      };
      const currentState = { proj: { id: 'arctic' } };
      const result = stateToParams(initialState, currentState, location);
      assert.ok(result.location.search.includes('p=arctic'));
    });

    it('excludes params where currentItemState is undefined', () => {
      const initialState = {
        global: {
          p: {
            stateKey: 'proj.id',
            initialState: 'geographic',
          },
        },
      };
      const currentState = {};
      const result = stateToParams(initialState, currentState, location);
      assert.equal(result.location.search, '');
    });

    it('uses serialize function when provided', () => {
      const serialize = mock.fn(() => 'serialized');
      const initialState = {
        global: {
          ab: {
            stateKey: 'animation.isActive',
            initialState: false,
            options: { serialize },
          },
        },
      };
      const currentState = { animation: { isActive: true } };
      const result = stateToParams(initialState, currentState, location);
      assert.ok(serialize.mock.callCount() > 0);
      assert.ok(result.location.search.includes('ab=serialized'));
    });

    it('short circuits when serialize returns undefined', () => {
      const serialize = mock.fn(() => undefined);
      const initialState = {
        global: {
          ab: {
            stateKey: 'animation.isActive',
            initialState: false,
            options: { serialize },
          },
        },
      };
      const currentState = { animation: { isActive: true } };
      const result = stateToParams(initialState, currentState, location);
      assert.equal(result.location.search, '');
    });

    it('passes globalState to serialize when serializeNeedsGlobalState is true', () => {
      const serialize = mock.fn(() => 'value');
      const initialState = {
        global: {
          ab: {
            stateKey: 'animation.isActive',
            initialState: false,
            options: { serialize, serializeNeedsGlobalState: true },
          },
        },
      };
      const currentState = { animation: { isActive: true } };
      stateToParams(initialState, currentState, location);
      assertCalledWith(serialize, true, currentState, undefined);
    });

    it('passes prev to serialize when serializeNeedsPrev is true', () => {
      const serialize = mock.fn(() => 'value');
      const initialState = {
        global: {
          ab: {
            stateKey: 'animation.isActive',
            initialState: false,
            options: { serialize, serializeNeedsPrev: true },
          },
        },
      };
      const currentState = { animation: { isActive: true } };
      stateToParams(initialState, currentState, location);
      assertCalledWith(serialize, true, undefined, match.any(Object));
    });

    it('uses bool type serializer', () => {
      const initialState = {
        global: {
          ab: {
            stateKey: 'animation.isActive',
            initialState: false,
            type: 'bool',
          },
        },
      };
      const currentState = { animation: { isActive: true } };
      const result = stateToParams(initialState, currentState, location);
      assert.ok(result.location.search.includes('ab=true'));
    });

    it('uses number type serializer', () => {
      const initialState = {
        global: {
          av: {
            stateKey: 'animation.speed',
            initialState: 3,
            type: 'number',
          },
        },
      };
      const currentState = { animation: { speed: 5 } };
      const result = stateToParams(initialState, currentState, location);
      assert.ok(result.location.search.includes('av=5'));
    });

    it('uses date type serializer', () => {
      const date = new Date('2020-01-01T00:00:00Z');
      const differentDate = new Date('2020-06-01T00:00:00Z');
      const initialState = {
        global: {
          t: {
            stateKey: 'date.selected',
            initialState: date,
            type: 'date',
          },
        },
      };
      const currentState = { date: { selected: differentDate } };
      const result = stateToParams(initialState, currentState, location);
      assert.ok(result.location.search.includes('t='));
    });

    it('uses array type serializer', () => {
      const initialState = {
        global: {
          s: {
            stateKey: 'locationSearch.coordinates',
            initialState: [],
            type: 'array',
          },
        },
      };
      const currentState = { locationSearch: { coordinates: [10, 20] } };
      const result = stateToParams(initialState, currentState, location);
      assert.ok(result.location.search.includes('s=10'));
    });

    it('uses object type serializer', () => {
      const initialState = {
        global: {
          e: {
            stateKey: 'events',
            initialState: {},
            type: 'object',
          },
        },
      };
      const currentState = { events: { active: true } };
      const result = stateToParams(initialState, currentState, location);
      assert.ok(result.location.search.includes('e='));
    });

    it('includes param when setAsEmptyItem is true even if default', () => {
      const initialState = {
        global: {
          lg: {
            stateKey: 'layers.active.groupOverlays',
            initialState: true,
            type: 'bool',
            options: { setAsEmptyItem: true },
          },
        },
      };
      const currentState = { layers: { active: { groupOverlays: true } } };
      const result = stateToParams(initialState, currentState, location);
      assert.ok(result.location.search.includes('lg=true'));
    });

    it('treats empty object currentItemState as undefined', () => {
      const initialState = {
        global: {
          p: {
            stateKey: 'proj',
            initialState: 'geographic',
          },
        },
      };
      const currentState = { proj: {} };
      const result = stateToParams(initialState, currentState, location);
      assert.equal(result.location.search, '');
    });

    it('uses lodashIsEqual for object comparison', () => {
      const { isEqual } = require('lodash');
      const initialState = {
        global: {
          compare: {
            stateKey: 'compare',
            initialState: { active: false },
          },
        },
      };
      const currentState = { compare: { active: false } };
      stateToParams(initialState, currentState, location);
      assert.ok(isEqual.mock.callCount() > 0);
    });

    it('handles date type where both initial and current are same date', () => {
      const date = new Date('2020-01-01T00:00:00Z');
      const initialState = {
        global: {
          t: {
            stateKey: 'date.selected',
            initialState: date,
            type: 'date',
          },
        },
      };
      const currentState = { date: { selected: new Date('2020-01-01T00:00:00Z') } };
      const result = stateToParams(initialState, currentState, location);
      assert.equal(result.location.search, '');
    });

    it('handles date type when prev already has params', () => {
      const date = new Date('2020-01-01T00:00:00Z');
      const sameDate = new Date('2020-01-01T00:00:00Z');
      const initialState = {
        global: {
          p: {
            stateKey: 'proj.id',
            initialState: 'geographic',
          },
          t: {
            stateKey: 'date.selected',
            initialState: date,
            type: 'date',
          },
        },
      };
      const currentState = { proj: { id: 'arctic' }, date: { selected: sameDate } };
      const result = stateToParams(initialState, currentState, location);
      assert.ok(result.location.search.includes('p=arctic'));
    });

    it('handles missing initialValue for date type gracefully', () => {
      const initialState = {
        global: {
          t: {
            stateKey: 'date.selected',
            initialState: null,
            type: 'date',
          },
        },
      };
      const currentState = { date: { selected: new Date('2020-01-01T00:00:00Z') } };
      const result = stateToParams(initialState, currentState, location);
      assert.ok(result.location.search.includes('t='));
    });
  });

  describe('typeHandles', () => {
    it('number serialize handles non-number value', () => {
      const initialState = {
        global: {
          av: { stateKey: 'animation.speed', initialState: 1, type: 'number' },
        },
      };
      const currentState = { animation: { speed: '5' } };
      const result = stateToParams(initialState, currentState, location);
      assert.ok(result.location.search.includes('av=5'));
    });

    it('object serialize returns undefined for null value', () => {
      const initialState = {
        global: {
          e: { stateKey: 'events', initialState: null, type: 'object' },
        },
      };
      const currentState = { events: null };
      const result = stateToParams(initialState, currentState, location);
      assert.equal(result.location.search, '');
    });

    it('object serialize handles JSON.stringify error gracefully', () => {
      const circular = {};
      circular.self = circular;
      const serialize = mock.fn((val) => {
        if (!val || typeof val !== 'object') return undefined;
        try {
          return JSON.stringify(val);
        } catch {
          return undefined;
        }
      });
      const initialState = {
        global: {
          e: {
            stateKey: 'events',
            initialState: null,
            options: { serialize },
          },
        },
      };
      const currentState = { events: circular };
      const result = stateToParams(initialState, currentState, location);
      assert.equal(result.location.search, '');
    });
  });
});
