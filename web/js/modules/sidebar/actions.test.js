import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { returns } from '#test/mock';
import {
  changeTab,
  toggleSidebarCollapse,
  collapseSidebar,
  expandSidebar,
} from './actions';
import {
  CHANGE_TAB,
  TOGGLE_COLLAPSE,
  COLLAPSE_SIDEBAR,
  EXPAND_SIDEBAR,
  TOGGLE_MOBILE_COLLAPSE,
  MOBILE_COLLAPSE_SIDEBAR,
  MOBILE_EXPAND_SIDEBAR,
} from './constants';

describe('changeTab', () => {
  it('dispatches CHANGE_TAB when activeTab differs from str', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ sidebar: { activeTab: 'home' } }));

    changeTab('settings')(dispatch, getState);

    assertCalledWith(dispatch, { type: CHANGE_TAB, activeTab: 'settings' });
  });

  it('does not dispatch when activeTab equals str', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ sidebar: { activeTab: 'settings' } }));

    changeTab('settings')(dispatch, getState);

    assert.equal(dispatch.mock.callCount(), 0);
  });
});

describe('toggleSidebarCollapse', () => {
  it('dispatches TOGGLE_MOBILE_COLLAPSE on mobile', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ screenSize: { isMobileDevice: true } }));

    toggleSidebarCollapse()(dispatch, getState);

    assertCalledWith(dispatch, { type: TOGGLE_MOBILE_COLLAPSE });
  });

  it('dispatches TOGGLE_COLLAPSE on desktop', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ screenSize: { isMobileDevice: false } }));

    toggleSidebarCollapse()(dispatch, getState);

    assertCalledWith(dispatch, { type: TOGGLE_COLLAPSE });
  });
});

describe('collapseSidebar', () => {
  it('dispatches MOBILE_COLLAPSE_SIDEBAR on mobile', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ screenSize: { isMobileDevice: true } }));

    collapseSidebar()(dispatch, getState);

    assertCalledWith(dispatch, { type: MOBILE_COLLAPSE_SIDEBAR });
  });

  it('dispatches COLLAPSE_SIDEBAR on desktop', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ screenSize: { isMobileDevice: false } }));

    collapseSidebar()(dispatch, getState);

    assertCalledWith(dispatch, { type: COLLAPSE_SIDEBAR });
  });
});

describe('expandSidebar', () => {
  it('dispatches MOBILE_EXPAND_SIDEBAR on mobile', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ screenSize: { isMobileDevice: true } }));

    expandSidebar()(dispatch, getState);

    assertCalledWith(dispatch, { type: MOBILE_EXPAND_SIDEBAR });
  });

  it('dispatches EXPAND_SIDEBAR on desktop', () => {
    const dispatch = mock.fn();
    const getState = mock.fn(returns({ screenSize: { isMobileDevice: false } }));

    expandSidebar()(dispatch, getState);

    assertCalledWith(dispatch, { type: EXPAND_SIDEBAR });
  });
});
