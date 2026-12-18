import { test } from 'node:test';
import assert from 'node:assert/strict';
import update from 'immutability-helper';
import { defaultState, animationReducer, getInitialState } from './reducers';
import * as CONSTANTS from './constants';
import util from '../../util/util';

const now = util.now();
const then = util.dateAdd(now, 'day', -7);

test('OPEN_ANIMATION action updates active state [animation-reducer-open]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.OPEN_ANIMATION,
  });

  assert.deepEqual(response.isActive, true);
});

test('EXIT_ANIMATION action toggles isPlaying and isActive values [animation-reducer-exit]', () => {
  let updatedState = update(defaultState, { isActive: { $set: true } });
  updatedState = update(updatedState, { isPlaying: { $set: true } });
  const response = animationReducer(updatedState, {
    type: CONSTANTS.EXIT_ANIMATION,
  });
  assert.deepEqual(updatedState.isActive, true);
  assert.deepEqual(updatedState.isPlaying, true);
  assert.deepEqual(response.isActive, false);
  assert.deepEqual(response.isPlaying, false);
});

test('PLAY_ANIMATION action makes isPlaying truthy [animation-reducer-play]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.PLAY_ANIMATION,
  });
  assert.deepEqual(defaultState.isPlaying, false);
  assert.deepEqual(response.isPlaying, true);
});

test('UPDATE_FRAME_RATE action changes speed value [animation-reducer-speed]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.UPDATE_FRAME_RATE,
    value: 5,
  });
  assert.deepEqual(defaultState.speed, 3);
  assert.deepEqual(response.speed, 5);
});

test('UPDATE_START_AND_END_DATE action updates dates [animation-reducer-start-and-end-date]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.UPDATE_START_AND_END_DATE,
    startDate: then,
    endDate: now,
  });
  assert.equal(defaultState.startDate, undefined);
  assert.equal(defaultState.endDate, undefined);
  assert.deepEqual(response.startDate, then);
  assert.deepEqual(response.endDate, now);
});

test('UPDATE_START_DATE action changes startDate value [animation-reducer-start-date]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.UPDATE_START_DATE,
    value: then,
  });
  assert.equal(defaultState.startDate, undefined);
  assert.deepEqual(response.startDate, then);
});

test('UPDATE_END_DATE action changes endDate value [animation-reducer-end-date]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.UPDATE_END_DATE,
    value: now,
  });
  assert.equal(defaultState.startDate, undefined);
  assert.deepEqual(response.endDate, now);
});

test('TOGGLE_LOOPING action toggles loop value [animation-reducer-loop]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.TOGGLE_LOOPING,
  });
  assert.ok(!defaultState.loop);
  assert.ok(response.loop);
});

test('TOGGLE_GIF action toggles gifActive bool value [animation-reducer-gif]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.TOGGLE_GIF,
  });
  assert.ok(!defaultState.gifActive);
  assert.ok(response.gifActive);
});

test('KEY_PRESS_ACTION action toggles isPlaying bool when animation is active [animation-reducer-key-press-active]', () => {
  const updatedState = update(defaultState, { isActive: { $set: true } });
  const response = animationReducer(updatedState, {
    type: CONSTANTS.KEY_PRESS_ACTION,
    keyCode: 32,
  });
  assert.ok(!updatedState.isPlaying);
  assert.ok(response.isPlaying);
});

test('KEY_PRESS_ACTION action does not toggle isPlaying bool when animation is inActive [animation-reducer-key-press-disabled]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.KEY_PRESS_ACTION,
    keyCode: 32,
  });
  assert.ok(!defaultState.isPlaying);
  assert.ok(!response.isPlaying);
});

test('STOP_ANIMATION action sets isPlaying to false [animation-reducer-stop]', () => {
  const updatedState = update(defaultState, { isPlaying: { $set: true } });
  const response = animationReducer(updatedState, {
    type: CONSTANTS.STOP_ANIMATION,
  });
  assert.deepEqual(updatedState.isPlaying, true);
  assert.deepEqual(response.isPlaying, false);
});

test('UPDATE_CROP_BOUNDS action sets boundaries value [animation-reducer-crop-bounds]', () => {
  const bounds = { x: 0, y: 0, width: 100, height: 100 };
  const response = animationReducer(defaultState, {
    type: CONSTANTS.UPDATE_CROP_BOUNDS,
    value: bounds,
  });
  assert.equal(defaultState.boundaries, undefined);
  assert.deepEqual(response.boundaries, bounds);
});

test('COLLAPSE_ANIMATION action toggles isCollapsed value [animation-reducer-collapse]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.COLLAPSE_ANIMATION,
  });
  assert.ok(!defaultState.isCollapsed);
  assert.ok(response.isCollapsed);
});

test('TOGGLE_AUTOPLAY action toggles autoplay value [animation-reducer-autoplay]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.TOGGLE_AUTOPLAY,
  });
  assert.ok(!defaultState.autoplay);
  assert.ok(response.autoplay);
});

test('KEY_PRESS_ACTION with keyCode 27 exits animation [animation-reducer-key-press-escape]', () => {
  const updatedState = update(defaultState, {
    isActive: { $set: true },
    isPlaying: { $set: true },
    gifActive: { $set: true },
  });
  const response = animationReducer(updatedState, {
    type: CONSTANTS.KEY_PRESS_ACTION,
    keyCode: 27,
  });
  assert.deepEqual(response.isActive, false);
  assert.deepEqual(response.isPlaying, false);
  assert.deepEqual(response.gifActive, false);
});

test('KEY_PRESS_ACTION with unrelated keyCode returns unchanged state [animation-reducer-key-press-other]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.KEY_PRESS_ACTION,
    keyCode: 65,
  });
  assert.deepEqual(response, defaultState);
});

test('PLAY_KIOSK_ANIMATIONS action sets loop, speed, dates, and isPlaying [animation-reducer-kiosk]', () => {
  const response = animationReducer(defaultState, {
    type: CONSTANTS.PLAY_KIOSK_ANIMATIONS,
    startDate: then,
    endDate: now,
  });
  assert.deepEqual(response.loop, true);
  assert.deepEqual(response.speed, 6);
  assert.deepEqual(response.startDate, then);
  assert.deepEqual(response.endDate, now);
  assert.deepEqual(response.isPlaying, true);
});

test('OPEN_ANIMATION action sets gifActive to false [animation-reducer-open-gif-false]', () => {
  const updatedState = update(defaultState, { gifActive: { $set: true } });
  const response = animationReducer(updatedState, {
    type: CONSTANTS.OPEN_ANIMATION,
  });
  assert.deepEqual(response.gifActive, false);
});

test('PLAY_ANIMATION action sets gifActive to false [animation-reducer-play-gif-false]', () => {
  const updatedState = update(defaultState, { gifActive: { $set: true } });
  const response = animationReducer(updatedState, {
    type: CONSTANTS.PLAY_ANIMATION,
  });
  assert.deepEqual(response.gifActive, false);
});

test('UPDATE_START_AND_END_DATE action sets isPlaying to false [animation-reducer-start-end-date-stops-play]', () => {
  const updatedState = update(defaultState, { isPlaying: { $set: true } });
  const response = animationReducer(updatedState, {
    type: CONSTANTS.UPDATE_START_AND_END_DATE,
    startDate: then,
    endDate: now,
  });
  assert.deepEqual(response.isPlaying, false);
});

test('UPDATE_START_DATE action sets isPlaying to false [animation-reducer-start-date-stops-play]', () => {
  const updatedState = update(defaultState, { isPlaying: { $set: true } });
  const response = animationReducer(updatedState, {
    type: CONSTANTS.UPDATE_START_DATE,
    value: then,
  });
  assert.deepEqual(response.isPlaying, false);
});

test('UPDATE_END_DATE action sets isPlaying to false [animation-reducer-end-date-stops-play]', () => {
  const updatedState = update(defaultState, { isPlaying: { $set: true } });
  const response = animationReducer(updatedState, {
    type: CONSTANTS.UPDATE_END_DATE,
    value: now,
  });
  assert.deepEqual(response.isPlaying, false);
});

test('TOGGLE_GIF action sets isPlaying to false [animation-reducer-gif-stops-play]', () => {
  const updatedState = update(defaultState, { isPlaying: { $set: true } });
  const response = animationReducer(updatedState, {
    type: CONSTANTS.TOGGLE_GIF,
  });
  assert.deepEqual(response.isPlaying, false);
});

test('default action returns unchanged state [animation-reducer-default]', () => {
  const response = animationReducer(defaultState, { type: 'UNKNOWN_ACTION' });
  assert.deepEqual(response, defaultState);
});

test('getInitialState returns startDate 7 days before initialDate and endDate as initialDate [animation-reducer-get-initial-state]', () => {
  const config = { initialDate: now };
  const state = getInitialState(config);
  assert.deepEqual(state.endDate, now);
  assert.deepEqual(state.startDate, util.dateAdd(now, 'day', -7));
});
