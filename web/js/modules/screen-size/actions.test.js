import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

mock.module('react-device-detect', {
  cache: true,
  exports: {
    isMobileOnly: false,
    isTablet: false,
  },
});

const { default: setScreenInfo } = require('./actions');
const { SET_SCREEN_INFO } = require('./constants');

const reactDeviceDetect = require('react-device-detect');

describe('setScreenInfo', () => {
  beforeEach(() => {
    reactDeviceDetect.isMobileOnly = false;
    reactDeviceDetect.isTablet = false;
  });

  it('returns the correct action type', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });

    const result = setScreenInfo();
    assert.equal(result.type, SET_SCREEN_INFO);
  });

  it('returns correct screenWidth and screenHeight from window', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1280 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 800 });

    const result = setScreenInfo();
    assert.equal(result.screenWidth, 1280);
    assert.equal(result.screenHeight, 800);
  });

  it('sets isMobileDevice to true when screenWidth < 768', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 667 });

    const result = setScreenInfo();
    assert.equal(result.isMobileDevice, true);
  });

  it('sets isMobileDevice to false when screenWidth >= 768 and no mobile flags', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });

    const result = setScreenInfo();
    assert.equal(result.isMobileDevice, false);
  });

  it('sets isMobileDevice to true when isMobileOnly is true', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });
    reactDeviceDetect.isMobileOnly = true;

    const result = setScreenInfo();
    assert.equal(result.isMobileDevice, true);
  });

  it('sets isMobileDevice to true when isTablet is true', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });
    reactDeviceDetect.isTablet = true;

    const result = setScreenInfo();
    assert.equal(result.isMobileDevice, true);
  });

  it('sets orientation to portrait when screenHeight > screenWidth', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 667 });

    const result = setScreenInfo();
    assert.equal(result.orientation, 'portrait');
  });

  it('sets orientation to landscape when screenWidth >= screenHeight', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });

    const result = setScreenInfo();
    assert.equal(result.orientation, 'landscape');
  });

  it('sets orientation to landscape when screenWidth equals screenHeight', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 768 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });

    const result = setScreenInfo();
    assert.equal(result.orientation, 'landscape');
  });

  it('sets isMobilePhone from isMobileOnly', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });
    reactDeviceDetect.isMobileOnly = true;

    const result = setScreenInfo();
    assert.equal(result.isMobilePhone, true);
  });

  it('sets isMobilePhone to false when isMobileOnly is false', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });

    const result = setScreenInfo();
    assert.equal(result.isMobilePhone, false);
  });

  it('sets isMobileTablet from isTablet', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });
    reactDeviceDetect.isTablet = true;

    const result = setScreenInfo();
    assert.equal(result.isMobileTablet, true);
  });

  it('sets isMobileTablet to false when isTablet is false', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });

    const result = setScreenInfo();
    assert.equal(result.isMobileTablet, false);
  });

  it('returns the full action shape', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });

    const result = setScreenInfo();
    assert.deepEqual(result, {
      type: SET_SCREEN_INFO,
      screenHeight: 768,
      screenWidth: 1024,
      isMobileDevice: false,
      orientation: 'landscape',
      isMobilePhone: false,
      isMobileTablet: false,
    });
  });
});
