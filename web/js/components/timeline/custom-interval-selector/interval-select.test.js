/* eslint-disable react/prop-types */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { render, fireEvent } from '@testing-library/react';

// Mock reactstrap dropdown so the menu items always render and toggle is reachable
mock.module('reactstrap', {
  cache: true,
  exports: {
    Dropdown: ({ children, toggle }) => (
      <div>
        <button type="button" data-testid="dropdown-toggle-trigger" onClick={toggle}>toggle</button>
        {children}
      </div>
    ),
    DropdownToggle: ({ children }) => <div className="dd-toggle">{children}</div>,
    DropdownMenu: ({ children }) => <div className="dd-menu">{children}</div>,
    DropdownItem: ({ children }) => <div className="dd-item">{children}</div>,
  },
});

const { default: IntervalSelect } = require('./interval-select');

describe('IntervalSelect (desktop)', () => {
  it('renders the base timescale options', () => {
    const { container } = render(
      <IntervalSelect zoomLevel="day" hasSubdailyLayers={false} changeZoomLevel={mock.fn()} />,
    );
    const options = container.querySelectorAll('option');
    assert.equal(options.length, 3);
    assert.deepEqual([...options].map((o) => o.value), ['year', 'month', 'day']);
  });

  it('includes hour and minute options when subdaily layers are present', () => {
    const { container } = render(
      <IntervalSelect zoomLevel="day" hasSubdailyLayers changeZoomLevel={mock.fn()} />,
    );
    assert.equal(container.querySelectorAll('option').length, 5);
  });

  it('calls changeZoomLevel when a new option is selected', () => {
    const changeZoomLevel = mock.fn();
    const { container } = render(
      <IntervalSelect zoomLevel="day" hasSubdailyLayers changeZoomLevel={changeZoomLevel} />,
    );
    fireEvent.change(container.querySelector('select'), { target: { value: 'month' } });
    assertCalledWith(changeZoomLevel, 'month');
  });

  it('prevents default form submission', () => {
    const { container } = render(
      <IntervalSelect zoomLevel="day" hasSubdailyLayers={false} changeZoomLevel={mock.fn()} />,
    );
    const form = container.querySelector('form');
    const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
    const prevented = !form.dispatchEvent(submitEvent);
    assert.equal(prevented, true);
  });
});

describe('IntervalSelect (mobile)', () => {
  const renderMobile = (props = {}) => render(
    <IntervalSelect
      isMobile
      interval={3}
      zoomLevel="day"
      hasSubdailyLayers={props.hasSubdailyLayers || false}
      changeZoomLevel={props.changeZoomLevel || mock.fn()}
    />,
  );

  it('renders the mobile dropdown with the current interval label', () => {
    const { container } = renderMobile();
    assert.ok(container.querySelector('.mobile-timescale-dropdown'));
    assert.equal(container.querySelector('.dd-toggle').textContent, 'DAY');
  });

  it('renders only year/month/day items without subdaily layers', () => {
    const { getByText, queryByText } = renderMobile();
    assert.ok(getByText('Year'));
    assert.ok(getByText('Month'));
    assert.ok(getByText('Day'));
    assert.equal(queryByText('Hour'), null);
    assert.equal(queryByText('Minute'), null);
  });

  it('renders hour/minute items with subdaily layers', () => {
    const { getByText } = renderMobile({ hasSubdailyLayers: true });
    assert.ok(getByText('Hour'));
    assert.ok(getByText('Minute'));
  });

  it('calls changeZoomLevel with the chosen increment on mobile', () => {
    const changeZoomLevel = mock.fn();
    const { getByText } = renderMobile({ hasSubdailyLayers: true, changeZoomLevel });
    fireEvent.click(getByText('Year'));
    assertCalledWith(changeZoomLevel, 'year');
    fireEvent.click(getByText('Month'));
    assertCalledWith(changeZoomLevel, 'month');
    fireEvent.click(getByText('Day'));
    assertCalledWith(changeZoomLevel, 'day');
    fireEvent.click(getByText('Hour'));
    assertCalledWith(changeZoomLevel, 'hour');
    fireEvent.click(getByText('Minute'));
    assertCalledWith(changeZoomLevel, 'minute');
  });

  it('toggles the dropdown open state', () => {
    const { getByTestId } = renderMobile();
    // exercising the toggle handler should not throw
    assert.doesNotThrow(() => fireEvent.click(getByTestId('dropdown-toggle-trigger')));
  });
});
