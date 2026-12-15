import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { imageDownloadReducer, defaultState } from './reducers';
import { assign as lodashAssign } from 'lodash';
import {
  UPDATE_BOUNDARIES,
  UPDATE_FILE_TYPE,
  UPDATE_WORLDFILE,
  UPDATE_RESOLUTION,
} from './constants';
import { CHANGE_PROJECTION } from '../projection/constants';

describe('imageDownloadReducer', () => {
  it('should return the default state', () => {
    assert.deepEqual(imageDownloadReducer(undefined, {}), defaultState);
  });
  it('should update boundaries', () => {
    const boundaries = [1, 2, 3, 4];
    assert.deepEqual(imageDownloadReducer(undefined, {
      type: UPDATE_BOUNDARIES,
      boundaries,
    }), lodashAssign({}, defaultState, { boundaries }));
  });

  it('should update file type', () => {
    const fileType = 'image/png';
    assert.deepEqual(imageDownloadReducer(undefined, {
      type: UPDATE_FILE_TYPE,
      value: fileType,
    }), lodashAssign({}, defaultState, { fileType }));
  });

  it('should update worldfile', () => {
    const isWorldfile = true;
    assert.deepEqual(imageDownloadReducer(undefined, {
      type: UPDATE_WORLDFILE,
      value: isWorldfile,
    }), lodashAssign({}, defaultState, { isWorldfile }));
  });

  it('should update resolution', () => {
    const resolution = '10';
    assert.deepEqual(imageDownloadReducer(undefined, {
      type: UPDATE_RESOLUTION,
      value: resolution,
    }), lodashAssign({}, defaultState, { resolution }));
  });

  it('should change projection and reset to default state', () => {
    const selected = 'geographic';
    assert.deepEqual(imageDownloadReducer(undefined, {
      type: CHANGE_PROJECTION,
      selected,
    }), defaultState);
  });

  it('should change projection and reset to default state with file type image/jpeg', () => {
    const selected = 'polar';
    const fileType = 'image/png';
    assert.deepEqual(imageDownloadReducer(lodashAssign({}, defaultState, { fileType }), {
      type: CHANGE_PROJECTION,
      selected,
    }), lodashAssign({}, defaultState, { fileType: 'image/png' }));
  });
});
