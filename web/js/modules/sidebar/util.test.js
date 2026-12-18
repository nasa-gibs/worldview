import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mapLocationToSidebarState from './util';

const defaultState = {
  sidebar: {
    isCollapsed: false,
    activeTab: 'layers',
    previousTab: null,
    mobileCollapsed: true,
  },
};

const defaultStateFromLocation = {
  sidebar: {},
};

describe('mapLocationToSidebarState', () => {
  it('sets activeTab to "events" when parameters.e is truthy', () => {
    const result = mapLocationToSidebarState(
      { e: true },
      defaultStateFromLocation,
      defaultState,
      {},
    );
    assert.equal(result.sidebar.activeTab, 'events');
  });

  it('sets activeTab to "download" when parameters.sh is truthy', () => {
    const result = mapLocationToSidebarState(
      { sh: true },
      defaultStateFromLocation,
      defaultState,
      {},
    );
    assert.equal(result.sidebar.activeTab, 'download');
  });

  it('sets activeTab to "layers" when neither parameters.e nor parameters.sh are set', () => {
    const result = mapLocationToSidebarState(
      {},
      defaultStateFromLocation,
      defaultState,
      {},
    );
    assert.equal(result.sidebar.activeTab, 'layers');
  });

  it('prioritizes "events" over "download" when both parameters.e and parameters.sh are truthy', () => {
    const result = mapLocationToSidebarState(
      { e: true, sh: true },
      defaultStateFromLocation,
      defaultState,
      {},
    );
    assert.equal(result.sidebar.activeTab, 'events');
  });

  it('preserves existing sidebar state properties from state.sidebar', () => {
    const stateWithExtras = {
      sidebar: {
        isCollapsed: true,
        activeTab: 'layers',
        previousTab: 'events',
        mobileCollapsed: false,
      },
    };
    const result = mapLocationToSidebarState(
      {},
      defaultStateFromLocation,
      stateWithExtras,
      {},
    );
    assert.equal(result.sidebar.isCollapsed, true);
    assert.equal(result.sidebar.previousTab, 'events');
    assert.equal(result.sidebar.mobileCollapsed, false);
  });

  it('returns an updated stateFromLocation object with the sidebar property set', () => {
    const stateFromLocation = { sidebar: {}, someOtherProp: 'value' };
    const result = mapLocationToSidebarState(
      { sh: true },
      stateFromLocation,
      defaultState,
      {},
    );
    assert.equal(result.someOtherProp, 'value');
    assert.notEqual(result.sidebar, undefined);
  });

  it('does not mutate the original stateFromLocation object', () => {
    const stateFromLocation = Object.freeze({ sidebar: {} });
    assert.doesNotThrow(() =>
      mapLocationToSidebarState({}, stateFromLocation, defaultState, {}));
  });

  it('does not mutate the original state object', () => {
    const frozenState = Object.freeze({
      sidebar: Object.freeze({ ...defaultState.sidebar }),
    });
    assert.doesNotThrow(() =>
      mapLocationToSidebarState({}, defaultStateFromLocation, frozenState, {}));
  });

  it('sets activeTab to "layers" when parameters.e is falsy and parameters.sh is falsy', () => {
    const result = mapLocationToSidebarState(
      { e: null, sh: 0 },
      defaultStateFromLocation,
      defaultState,
      {},
    );
    assert.equal(result.sidebar.activeTab, 'layers');
  });
});
