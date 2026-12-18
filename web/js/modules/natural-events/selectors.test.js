import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, mockImplementationOnce } from '#test/mock';

mock.module('./util', {
  cache: true,
  exports: {
    validateGeometryCoords: mock.fn(),
  },
});

const { getFilteredEvents } = require('./selectors');
const { validateGeometryCoords } = require('./util');

const buildState = ({ selectedCategories, response, proj } = {}) => ({
  events: {
    selectedCategories: selectedCategories || [],
  },
  requestedEvents: {
    response: response !== undefined ? response : [],
  },
  proj: {
    selected: proj || 'geographic',
  },
});

describe('getFilteredEvents', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  it('returns an empty array when response is null', () => {
    const state = buildState({ response: null });
    const result = getFilteredEvents(state);
    assert.deepEqual(result, []);
  });

  it('returns an empty array when response is undefined', () => {
    const state = buildState({ response: undefined });
    const result = getFilteredEvents(state);
    assert.deepEqual(result, []);
  });

  it('returns an empty array when response is an empty array', () => {
    validateGeometryCoords.mock.mockImplementation(() => true);
    const state = buildState({ response: [] });
    const result = getFilteredEvents(state);
    assert.deepEqual(result, []);
  });

  it('filters out events where all geometries fail validation', () => {
    validateGeometryCoords.mock.mockImplementation(() => false);
    const state = buildState({
      selectedCategories: [{ id: 'wildfires' }],
      response: [
        {
          id: 'e1',
          categories: [{ id: 'wildfires' }],
          geometry: [{ coordinates: [0, 0] }],
        },
      ],
    });
    const result = getFilteredEvents(state);
    assert.deepEqual(result, []);
  });

  it('includes events where at least one geometry passes validation', () => {
    mockImplementationOnce(validateGeometryCoords, () => false);
    mockImplementationOnce(validateGeometryCoords, () => true);
    const state = buildState({
      selectedCategories: [{ id: 'wildfires' }],
      response: [
        {
          id: 'e1',
          categories: [{ id: 'wildfires' }],
          geometry: [{ coordinates: [0, 0] }, { coordinates: [10, 10] }],
        },
      ],
    });
    const result = getFilteredEvents(state);
    assert.equal(result.length, 1);
    assert.equal(result[0].geometry.length, 1);
  });

  it('only keeps geometries that pass validation', () => {
    mockImplementationOnce(validateGeometryCoords, () => true);
    mockImplementationOnce(validateGeometryCoords, () => false);
    mockImplementationOnce(validateGeometryCoords, () => true);
    const state = buildState({
      selectedCategories: [{ id: 'wildfires' }],
      response: [
        {
          id: 'e1',
          categories: [{ id: 'wildfires' }],
          geometry: [
            { coordinates: [0, 0] },
            { coordinates: [10, 10] },
            { coordinates: [20, 20] },
          ],
        },
      ],
    });
    const result = getFilteredEvents(state);
    assert.equal(result[0].geometry.length, 2);
  });

  it('filters out categories not present in activeCategories', () => {
    validateGeometryCoords.mock.mockImplementation(() => true);
    const state = buildState({
      selectedCategories: [{ id: 'wildfires' }],
      response: [
        {
          id: 'e1',
          categories: [{ id: 'wildfires' }, { id: 'floods' }],
          geometry: [{ coordinates: [0, 0] }],
        },
      ],
    });
    const result = getFilteredEvents(state);
    assert.deepEqual(result[0].categories, [{ id: 'wildfires' }]);
  });

  it('keeps all categories that match activeCategories', () => {
    validateGeometryCoords.mock.mockImplementation(() => true);
    const state = buildState({
      selectedCategories: [{ id: 'wildfires' }, { id: 'floods' }],
      response: [
        {
          id: 'e1',
          categories: [{ id: 'wildfires' }, { id: 'floods' }],
          geometry: [{ coordinates: [0, 0] }],
        },
      ],
    });
    const result = getFilteredEvents(state);
    assert.equal(result[0].categories.length, 2);
  });

  it('returns an empty categories array when no categories match', () => {
    validateGeometryCoords.mock.mockImplementation(() => true);
    const state = buildState({
      selectedCategories: [{ id: 'volcanoes' }],
      response: [
        {
          id: 'e1',
          categories: [{ id: 'wildfires' }, { id: 'floods' }],
          geometry: [{ coordinates: [0, 0] }],
        },
      ],
    });
    const result = getFilteredEvents(state);
    assert.deepEqual(result[0].categories, []);
  });

  it('processes multiple events correctly', () => {
    mockImplementationOnce(validateGeometryCoords, () => true);
    mockImplementationOnce(validateGeometryCoords, () => false);
    mockImplementationOnce(validateGeometryCoords, () => true);
    const state = buildState({
      selectedCategories: [{ id: 'wildfires' }],
      response: [
        {
          id: 'e1',
          categories: [{ id: 'wildfires' }],
          geometry: [{ coordinates: [0, 0] }],
        },
        {
          id: 'e2',
          categories: [{ id: 'wildfires' }],
          geometry: [{ coordinates: [10, 10] }],
        },
        {
          id: 'e3',
          categories: [{ id: 'wildfires' }],
          geometry: [{ coordinates: [20, 20] }],
        },
      ],
    });
    const result = getFilteredEvents(state);
    assert.equal(result.length, 2);
    assert.deepEqual(result.map((e) => e.id), ['e1', 'e3']);
  });

  it('does not mutate the original event objects', () => {
    validateGeometryCoords.mock.mockImplementation(() => true);
    const originalEvent = {
      id: 'e1',
      categories: [{ id: 'wildfires' }],
      geometry: [{ coordinates: [0, 0] }],
    };
    const state = buildState({
      selectedCategories: [{ id: 'wildfires' }],
      response: [originalEvent],
    });
    getFilteredEvents(state);
    assert.equal(originalEvent.categories.length, 1);
    assert.equal(originalEvent.geometry.length, 1);
  });

  it('passes the correct projection to validateGeometryCoords', () => {
    validateGeometryCoords.mock.mockImplementation(() => true);
    const state = buildState({
      selectedCategories: [{ id: 'wildfires' }],
      response: [
        {
          id: 'e1',
          categories: [{ id: 'wildfires' }],
          geometry: [{ coordinates: [0, 0] }],
        },
      ],
      proj: 'arctic',
    });
    getFilteredEvents(state);
    assertCalledWith(validateGeometryCoords, { coordinates: [0, 0] }, 'arctic');
  });

  it('returns a memoized result when called with the same state', () => {
    validateGeometryCoords.mock.mockImplementation(() => true);
    const state = buildState({
      selectedCategories: [{ id: 'wildfires' }],
      response: [
        {
          id: 'e1',
          categories: [{ id: 'wildfires' }],
          geometry: [{ coordinates: [0, 0] }],
        },
      ],
    });
    const result1 = getFilteredEvents(state);
    const result2 = getFilteredEvents(state);
    assert.equal(result1, result2);
  });
});
