import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  locationSearchReducer,
  locationSearchState,
} from './reducers';
import {
  CLEAR_SUGGESTIONS,
  REMOVE_MARKER,
  REQUEST_SUGGEST_PLACE_FAILURE,
  REQUEST_SUGGEST_PLACE_SUCCESS,
  SET_MARKER,
  SET_REVERSE_GEOCODE_RESULTS,
  SET_SUGGESTION,
  TOGGLE_REVERSE_GEOCODE,
  TOGGLE_MARKER_HIDDEN,
  TOGGLE_SHOW_LOCATION_SEARCH,
} from './constants';

const reverseGeocodeResults = {
  address: {},
  location: {},
};
const suggestion = [{
  isCollection: false,
  magicKey: 'test1234=',
  text: 'New York, NY, USA',
}];
const coordinatesObject = { id: 1234, latitude: 72, longitude: 40, isHidden: false };
const coordinatesObject2 = { id: 5678, latitude: 34, longitude: -118, isHidden: true };

describe('locationSearch', () => {
  test('locationSearch should return the initial state [locationstate-reducer-initial-state]', () => {
    assert.deepEqual(locationSearchReducer(undefined, {}), locationSearchState);
  });

  test(
    `${TOGGLE_SHOW_LOCATION_SEARCH} shows Location Search isExpanded and ` +
      'should return new state [locationsearch-reducer-toggle]',
    () => {
      assert.deepEqual(locationSearchReducer(locationSearchState, {
        type: TOGGLE_SHOW_LOCATION_SEARCH,
        value: true,
      }), {
        ...locationSearchState,
        isExpanded: true,
      });
    },
  );

  test(
    `${TOGGLE_SHOW_LOCATION_SEARCH} sets isExpanded to false and ` +
      'should return new state [locationsearch-reducer-toggle-false]',
    () => {
      assert.deepEqual(locationSearchReducer(locationSearchState, {
        type: TOGGLE_SHOW_LOCATION_SEARCH,
        value: false,
      }), {
        ...locationSearchState,
        isExpanded: false,
      });
    },
  );

  test(
    `${TOGGLE_REVERSE_GEOCODE} toggles isCoordinateSearchActive to true and ` +
      'should return new state [locationsearch-reducer-reverse-geocode]',
    () => {
      assert.deepEqual(locationSearchReducer(locationSearchState, {
        type: TOGGLE_REVERSE_GEOCODE,
        value: true,
      }), {
        ...locationSearchState,
        isCoordinateSearchActive: true,
      });
    },
  );

  test(
    `${TOGGLE_REVERSE_GEOCODE} toggles isCoordinateSearchActive to false and ` +
      'should return new state [locationsearch-reducer-reverse-geocode-false]',
    () => {
      assert.deepEqual(locationSearchReducer(locationSearchState, {
        type: TOGGLE_REVERSE_GEOCODE,
        value: false,
      }), {
        ...locationSearchState,
        isCoordinateSearchActive: false,
      });
    },
  );

  test(
    `${TOGGLE_MARKER_HIDDEN} toggles coordinate.isHidden to true and ` +
      'should return new state [locationsearch-reducer-marker-hidden]',
    () => {
      const stateWithExistingCoord = {
        ...locationSearchState,
        coordinates: [coordinatesObject],
      };
      assert.deepEqual(locationSearchReducer(stateWithExistingCoord, {
        type: TOGGLE_MARKER_HIDDEN,
        coordinates: coordinatesObject,
      }), {
        ...locationSearchState,
        coordinates: [{
          ...coordinatesObject,
          isHidden: true,
        }],
      });
    },
  );

  test(
    `${TOGGLE_MARKER_HIDDEN} toggles coordinate.isHidden to false and ` +
      'should return new state [locationsearch-reducer-reverse-marker-hidden]',
    () => {
      const stateWithExistingCoord = {
        ...locationSearchState,
        coordinates: [coordinatesObject2],
      };
      assert.deepEqual(locationSearchReducer(stateWithExistingCoord, {
        type: TOGGLE_MARKER_HIDDEN,
        coordinates: coordinatesObject2,
      }), {
        ...locationSearchState,
        coordinates: [{
          ...coordinatesObject2,
          isHidden: false,
        }],
      });
    },
  );

  test(
    `${SET_REVERSE_GEOCODE_RESULTS} updates reverseGeocodeResults and ` +
      'should return new state [locationsearch-reducer-set-reverse-geocode-results]',
    () => {
      assert.deepEqual(locationSearchReducer(locationSearchState, {
        type: SET_REVERSE_GEOCODE_RESULTS,
        value: reverseGeocodeResults,
      }), {
        ...locationSearchState,
        reverseGeocodeResults,
      });
    },
  );

  test(
    `${SET_REVERSE_GEOCODE_RESULTS} sets reverseGeocodeResults to null and ` +
      'should return new state [locationsearch-reducer-set-reverse-geocode-results-null]',
    () => {
      assert.deepEqual(locationSearchReducer(locationSearchState, {
        type: SET_REVERSE_GEOCODE_RESULTS,
        value: null,
      }), {
        ...locationSearchState,
        reverseGeocodeResults: null,
      });
    },
  );

  test(
    `${SET_MARKER} updates coordinates, reverseGeocodeResults ` +
      'and sets isCoordinateSearchActive to false and should return new state [locationsearch-reducer-set-marker]',
    () => {
      assert.deepEqual(locationSearchReducer(locationSearchState, {
        type: SET_MARKER,
        coordinates: coordinatesObject,
        reverseGeocodeResults,
      }), {
        ...locationSearchState,
        isCoordinateSearchActive: false,
        coordinates: [coordinatesObject],
        reverseGeocodeResults,
      });
    },
  );

  test(
    `${SET_MARKER} appends to existing coordinates array and ` +
      'should return new state [locationsearch-reducer-set-marker-append]',
    () => {
      const stateWithExistingCoord = {
        ...locationSearchState,
        coordinates: [coordinatesObject],
      };
      assert.deepEqual(locationSearchReducer(stateWithExistingCoord, {
        type: SET_MARKER,
        coordinates: coordinatesObject2,
        reverseGeocodeResults,
      }), {
        ...stateWithExistingCoord,
        isCoordinateSearchActive: false,
        coordinates: [coordinatesObject, coordinatesObject2],
        reverseGeocodeResults,
      });
    },
  );

  test(
    `${REMOVE_MARKER} removes matching coordinate by id and ` +
      'should return new state [locationsearch-reducer-remove-marker]',
    () => {
      const stateWithCoords = {
        ...locationSearchState,
        coordinates: [coordinatesObject, coordinatesObject2],
      };
      assert.deepEqual(locationSearchReducer(stateWithCoords, {
        type: REMOVE_MARKER,
        coordinates: { id: coordinatesObject.id },
      }), {
        ...stateWithCoords,
        coordinates: [coordinatesObject2],
      });
    },
  );

  test(
    `${REMOVE_MARKER} returns unchanged coordinates when id does not match and ` +
      'should return new state [locationsearch-reducer-remove-marker-no-match]',
    () => {
      const stateWithCoords = {
        ...locationSearchState,
        coordinates: [coordinatesObject],
      };
      assert.deepEqual(locationSearchReducer(stateWithCoords, {
        type: REMOVE_MARKER,
        coordinates: { id: 9999 },
      }), {
        ...stateWithCoords,
        coordinates: [coordinatesObject],
      });
    },
  );

  test(
    `${SET_SUGGESTION} updates suggestions with value and ` +
      'should return new state [locationsearch-reducer-set-suggestion]',
    () => {
      assert.deepEqual(locationSearchReducer(locationSearchState, {
        type: SET_SUGGESTION,
        value: suggestion,
      }), {
        ...locationSearchState,
        suggestedPlace: suggestion,
      });
    },
  );

  test(
    `${REQUEST_SUGGEST_PLACE_SUCCESS} updates suggestions from parsed response and ` +
      'should return new state [locationsearch-reducer-request-suggest-place-success]',
    () => {
      const suggestions = [
        { text: 'New York, NY, USA', magicKey: 'abc123', isCollection: false },
        { text: 'New Orleans, LA, USA', magicKey: 'def456', isCollection: false },
      ];
      const response = JSON.stringify({ suggestions });
      assert.deepEqual(locationSearchReducer(locationSearchState, {
        type: REQUEST_SUGGEST_PLACE_SUCCESS,
        response,
      }), {
        ...locationSearchState,
        suggestions,
      });
    },
  );

  test(
    `${REQUEST_SUGGEST_PLACE_FAILURE} resets suggestions to empty array and ` +
      'should return new state [locationsearch-reducer-request-suggest-place-failure]',
    () => {
      const stateWithSuggestions = {
        ...locationSearchState,
        suggestions: [{ text: 'Some Place', magicKey: 'xyz', isCollection: false }],
      };
      assert.deepEqual(locationSearchReducer(stateWithSuggestions, {
        type: REQUEST_SUGGEST_PLACE_FAILURE,
      }), {
        ...stateWithSuggestions,
        suggestions: [],
      });
    },
  );

  test(
    `${CLEAR_SUGGESTIONS} updates suggestions and suggestedPlace with clear value and ` +
      'should return new state [locationsearch-reducer-clear-suggestion]',
    () => {
      assert.deepEqual(locationSearchReducer(locationSearchState, {
        type: CLEAR_SUGGESTIONS,
        value: [],
      }), {
        ...locationSearchState,
        suggestions: [],
        suggestedPlace: [],
      });
    },
  );

  test(
    'unknown action type should return current state [locationsearch-reducer-default]',
    () => {
      const currentState = {
        ...locationSearchState,
        suggestions: suggestion,
        coordinates: [coordinatesObject],
      };
      assert.deepEqual(locationSearchReducer(currentState, { type: 'UNKNOWN_ACTION' }), currentState);
    },
  );
});
