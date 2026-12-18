import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';

mock.module('lodash', {
  cache: true,
  exports: {
    each: mock.fn((arr, fn) => arr.forEach(fn)),
  },
});
mock.module('./map/map', {
  cache: true,
  exports: {
    mapParser: mock.fn(),
  },
});

const { default: parse } = require('./parse');
const { mapParser } = require('./map/map');

describe('parse', () => {
  const parameters = { t: '2020-01-01' };
  const config = { layers: {} };
  const errors = [];

  beforeEach(() => {
    clearAllMocks();
  });

  it('returns the parameters state object', () => {
    const result = parse(parameters, config, errors);
    assert.equal(result, parameters);
  });

  it('calls mapParser with state, errors, and config', () => {
    parse(parameters, config, errors);
    assertCalledWith(mapParser, parameters, errors, config);
  });

  it('calls mapParser exactly once', () => {
    parse(parameters, config, errors);
    assert.equal(mapParser.mock.callCount(), 1);
  });

  it('passes errors array to mapParser', () => {
    const customErrors = [{ message: 'test error' }];
    parse(parameters, config, customErrors);
    assertCalledWith(mapParser, parameters, customErrors, config);
  });

  it('passes config to mapParser', () => {
    const customConfig = { layers: { 'terra-aod': {} } };
    parse(parameters, customConfig, errors);
    assertCalledWith(mapParser, parameters, errors, customConfig);
  });

  it('returns state even when parameters is empty object', () => {
    const emptyParams = {};
    const result = parse(emptyParams, config, errors);
    assert.equal(result, emptyParams);
  });
});
