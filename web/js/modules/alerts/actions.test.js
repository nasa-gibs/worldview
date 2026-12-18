import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

mock.module('./constants', {
  cache: true,
  exports: {
    ACTIVATE_DDV_ZOOM_ALERT: 'ACTIVATE_DDV_ZOOM_ALERT',
    ACTIVATE_DDV_LOCATION_ALERT: 'ACTIVATE_DDV_LOCATION_ALERT',
    DEACTIVATE_DDV_ZOOM_ALERT: 'DEACTIVATE_DDV_ZOOM_ALERT',
    DEACTIVATE_DDV_LOCATION_ALERT: 'DEACTIVATE_DDV_LOCATION_ALERT',
  },
});

const {
  enableDDVZoomAlert,
  enableDDVLocationAlert,
  disableDDVZoomAlert,
  disableDDVLocationAlert,
} = require('./actions');

describe('enableDDVZoomAlert', () => {
  it('returns an action with type ACTIVATE_DDV_ZOOM_ALERT', () => {
    const result = enableDDVZoomAlert('Zoom Alert');
    assert.equal(result.type, 'ACTIVATE_DDV_ZOOM_ALERT');
  });

  it('returns an action with the provided title', () => {
    const result = enableDDVZoomAlert('Zoom Alert');
    assert.equal(result.title, 'Zoom Alert');
  });

  it('returns an action with an undefined title when none is provided', () => {
    const result = enableDDVZoomAlert();
    assert.equal(result.title, undefined);
  });

  it('returns a plain object', () => {
    const result = enableDDVZoomAlert('Zoom Alert');
    assert.equal(typeof result, 'object');
    assert.equal(typeof result.then, 'undefined');
  });
});

describe('enableDDVLocationAlert', () => {
  it('returns an action with type ACTIVATE_DDV_LOCATION_ALERT', () => {
    const result = enableDDVLocationAlert('Location Alert');
    assert.equal(result.type, 'ACTIVATE_DDV_LOCATION_ALERT');
  });

  it('returns an action with the provided title', () => {
    const result = enableDDVLocationAlert('Location Alert');
    assert.equal(result.title, 'Location Alert');
  });

  it('returns an action with an undefined title when none is provided', () => {
    const result = enableDDVLocationAlert();
    assert.equal(result.title, undefined);
  });

  it('returns a plain object', () => {
    const result = enableDDVLocationAlert('Location Alert');
    assert.equal(typeof result, 'object');
    assert.equal(typeof result.then, 'undefined');
  });
});

describe('disableDDVZoomAlert', () => {
  it('returns an action with type DEACTIVATE_DDV_ZOOM_ALERT', () => {
    const result = disableDDVZoomAlert('Zoom Alert');
    assert.equal(result.type, 'DEACTIVATE_DDV_ZOOM_ALERT');
  });

  it('returns an action with the provided title', () => {
    const result = disableDDVZoomAlert('Zoom Alert');
    assert.equal(result.title, 'Zoom Alert');
  });

  it('returns an action with an undefined title when none is provided', () => {
    const result = disableDDVZoomAlert();
    assert.equal(result.title, undefined);
  });

  it('returns a plain object', () => {
    const result = disableDDVZoomAlert('Zoom Alert');
    assert.equal(typeof result, 'object');
    assert.equal(typeof result.then, 'undefined');
  });
});

describe('disableDDVLocationAlert', () => {
  it('returns an action with type DEACTIVATE_DDV_LOCATION_ALERT', () => {
    const result = disableDDVLocationAlert('Location Alert');
    assert.equal(result.type, 'DEACTIVATE_DDV_LOCATION_ALERT');
  });

  it('returns an action with the provided title', () => {
    const result = disableDDVLocationAlert('Location Alert');
    assert.equal(result.title, 'Location Alert');
  });

  it('returns an action with an undefined title when none is provided', () => {
    const result = disableDDVLocationAlert();
    assert.equal(result.title, undefined);
  });

  it('returns a plain object', () => {
    const result = disableDDVLocationAlert('Location Alert');
    assert.equal(typeof result, 'object');
    assert.equal(typeof result.then, 'undefined');
  });
});
