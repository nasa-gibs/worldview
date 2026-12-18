import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../../modules/compare/actions', {
  cache: true,
  exports: {
    toggleActiveCompareState: mock.fn(() => ({ type: 'TOGGLE_ACTIVE_COMPARE_STATE' })),
  },
});

const { default: MobileComparisonToggle } = require('./mobile-toggle');

const mockStore = configureStore([]);

describe('MobileComparisonToggle', () => {
  it('returns null when active is false', () => {
    const store = mockStore({
      compare: { active: false, isCompareA: true },
    });
    const { container } = render(
      <Provider store={store}>
        <MobileComparisonToggle />
      </Provider>,
    );
    assert.equal(container.firstChild, null);
  });

  it('renders A and B buttons when active is true', () => {
    const store = mockStore({
      compare: { active: true, isCompareA: true },
    });
    render(
      <Provider store={store}>
        <MobileComparisonToggle />
      </Provider>,
    );
    assert.notEqual(screen.getByText('A'), undefined);
    assert.notEqual(screen.getByText('B'), undefined);
  });

  it('applies selected class to button A when isCompareA is true', () => {
    const store = mockStore({
      compare: { active: true, isCompareA: true },
    });
    render(
      <Provider store={store}>
        <MobileComparisonToggle />
      </Provider>,
    );
    assert.ok(screen.getByText('A').className.includes('compare-btn-selected'));
    assert.ok(!screen.getByText('B').className.includes('compare-btn-selected'));
  });

  it('applies selected class to button B when isCompareA is false', () => {
    const store = mockStore({
      compare: { active: true, isCompareA: false },
    });
    render(
      <Provider store={store}>
        <MobileComparisonToggle />
      </Provider>,
    );
    assert.ok(!screen.getByText('A').className.includes('compare-btn-selected'));
    assert.ok(screen.getByText('B').className.includes('compare-btn-selected'));
  });

  it('dispatches toggleActiveCompareState action when clicking B', () => {
    const store = mockStore({
      compare: { active: true, isCompareA: true },
    });
    store.dispatch = mock.fn();
    render(
      <Provider store={store}>
        <MobileComparisonToggle />
      </Provider>,
    );

    fireEvent.click(screen.getByText('B'));

    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('dispatches toggleActiveCompareState action when clicking A', () => {
    const store = mockStore({
      compare: { active: true, isCompareA: false },
    });
    store.dispatch = mock.fn();
    render(
      <Provider store={store}>
        <MobileComparisonToggle />
      </Provider>,
    );

    fireEvent.click(screen.getByText('A'));

    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('updates selection when isCompareA prop changes', () => {
    const store1 = mockStore({
      compare: { active: true, isCompareA: true },
    });
    const store2 = mockStore({
      compare: { active: true, isCompareA: false },
    });

    const { rerender } = render(
      <Provider store={store1}>
        <MobileComparisonToggle />
      </Provider>,
    );

    assert.ok(screen.getByText('A').className.includes('compare-btn-selected'));

    rerender(
      <Provider store={store2}>
        <MobileComparisonToggle />
      </Provider>,
    );

    assert.ok(screen.getByText('B').className.includes('compare-btn-selected'));
  });
});
