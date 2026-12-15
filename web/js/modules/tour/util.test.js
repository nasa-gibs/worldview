import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks } from '#test/mock';

mock.module('googleTagManager', {
  cache: true,
  exports: {
    pushEvent: mock.fn(),
  },
});
mock.module('../../util/local-storage', {
  cache: true,
  exports: {
    keys: { HIDE_TOUR: 'hideTour' },
    enabled: true,
    getItem: mock.fn(),
    removeItem: mock.fn(),
  },
});

const { checkTourBuildTimestamp, mapLocationToTourState } = require('./util');
const googleTagManager = require('googleTagManager');
const safeLocalStorage = require('../../util/local-storage');

describe('checkTourBuildTimestamp', () => {
  const baseConfig = {
    parameters: {},
    buildDate: null,
  };

  beforeEach(() => {
    clearAllMocks();
    delete window.location;
    window.location = { search: '' };
  });

  it('returns false when safeLocalStorage is not enabled', () => {
    safeLocalStorage.enabled = false;
    const result = checkTourBuildTimestamp(baseConfig);
    assert.equal(result, false);
    safeLocalStorage.enabled = true;
  });

  it('does not return false for permalink when config.parameters.tour is set', () => {
    window.location = { search: '?tour=true' };
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const result = checkTourBuildTimestamp({ parameters: { tour: true }, buildDate: null });
    assert.equal(result, true);
    assertCalledWith(googleTagManager.pushEvent, { event: 'tour_start' });
  });

  it('returns false when hideTour is set but no buildDate in config', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2023-01-01');
    const result = checkTourBuildTimestamp({ parameters: {}, buildDate: null });
    assert.equal(result, false);
  });

  it('returns true and removes HIDE_TOUR when buildDate is newer than tourDate', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2023-01-01');
    const result = checkTourBuildTimestamp({ parameters: {}, buildDate: '2024-01-01' });
    assert.equal(result, true);
    assertCalledWith(safeLocalStorage.removeItem, 'hideTour');
    assertCalledWith(googleTagManager.pushEvent, match.objectContaining({ event: 'tour_start_hidden' }));
  });

  it('returns false when buildDate is older than tourDate', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2025-01-01');
    const result = checkTourBuildTimestamp({ parameters: {}, buildDate: '2024-01-01' });
    assert.equal(result, false);
    assert.equal(safeLocalStorage.removeItem.mock.callCount(), 0);
    assertCalledWith(googleTagManager.pushEvent, match.objectContaining({ event: 'tour_start_hidden' }));
  });

  it('returns false when buildDate equals tourDate', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => '2024-06-01');
    const result = checkTourBuildTimestamp({ parameters: {}, buildDate: '2024-06-01' });
    assert.equal(result, false);
  });

  it('returns true and fires tour_start event when no hideTour is set', () => {
    safeLocalStorage.getItem.mock.mockImplementation(() => null);
    const result = checkTourBuildTimestamp({ parameters: {}, buildDate: null });
    assert.equal(result, true);
    assertCalledWith(googleTagManager.pushEvent, { event: 'tour_start' });
  });
});

describe('mapLocationToTourState', () => {
  const baseState = {};
  const baseConfig = {};
  const baseStateFromLocation = {
    tour: { active: false },
    embed: { isEmbedModeActive: false },
  };

  it('sets tour.active to true and embed.isEmbedModeActive to true when tr and em are set', () => {
    const parameters = { tr: 'true', em: 'true' };
    const result = mapLocationToTourState(parameters, baseStateFromLocation, baseState, baseConfig);
    assert.equal(result.tour.active, true);
    assert.equal(result.embed.isEmbedModeActive, true);
  });

  it('sets tour.active to true but does not change embed when tr is set and em is not true', () => {
    const parameters = { tr: 'true', em: 'false' };
    const result = mapLocationToTourState(parameters, baseStateFromLocation, baseState, baseConfig);
    assert.equal(result.tour.active, true);
    assert.equal(result.embed.isEmbedModeActive, false);
  });

  it('sets tour.active to true but does not change embed when tr is set and em is absent', () => {
    const parameters = { tr: 'true' };
    const result = mapLocationToTourState(parameters, baseStateFromLocation, baseState, baseConfig);
    assert.equal(result.tour.active, true);
    assert.equal(result.embed.isEmbedModeActive, false);
  });

  it('sets tour.active to false when tr is not set', () => {
    const parameters = {};
    const result = mapLocationToTourState(parameters, baseStateFromLocation, baseState, baseConfig);
    assert.equal(result.tour.active, false);
  });

  it('sets tour.active to false when tr is not set even if em is true', () => {
    const parameters = { em: 'true' };
    const result = mapLocationToTourState(parameters, baseStateFromLocation, baseState, baseConfig);
    assert.equal(result.tour.active, false);
  });

  it('does not mutate the original stateFromLocation object', () => {
    const parameters = { tr: 'true', em: 'true' };
    const original = { tour: { active: false }, embed: { isEmbedModeActive: false } };
    mapLocationToTourState(parameters, original, baseState, baseConfig);
    assert.equal(original.tour.active, false);
    assert.equal(original.embed.isEmbedModeActive, false);
  });
});
