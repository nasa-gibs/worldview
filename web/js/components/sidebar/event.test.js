/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

mock.module('googleTagManager', {
  cache: true,
  exports: {
    pushEvent: mock.fn(),
  },
});
mock.module('./event-icon', {
  cache: true,
  exports: {
    default: (props) => (
      <span data-testid="event-icon" data-category={props.category} />
    ),
  },
});
mock.module('../util/monospace-date', {
  cache: true,
  exports: {
    default: (props) => (
      <span data-testid="monospace-date">{props.date}</span>
    ),
  },
});

const { default: Event } = require('./event');
const { default: util } = require('../../util/util');

const googleTagManager = require('googleTagManager');

const date1 = '2023-05-01T00:00:00Z';

const date2 = '2023-05-02T00:00:00Z';

function buildEvent(overrides = {}) {
  return {
    id: 'EONET_1000',
    title: 'Test Wildfire',
    categories: [{ id: 'wildfires', title: 'Wildfires' }],
    sources: [{ id: 'src1', url: 'http://example.com/event' }],
    geometry: [{ date: date1 }],
    ...overrides,
  };
}

function buildProps(overrides = {}) {
  const { event: eventOverride, ...rest } = overrides;
  return {
    defaultEventLayer: 'default-layer',
    deselectEvent: mock.fn(),
    eventLayers: ['eventLayerA'],
    highlightEvent: mock.fn(),
    isSelected: false,
    isHighlighted: false,
    layers: [
      { id: 'L1', group: 'overlays', layergroup: 'Other' },
      { id: 'L2', group: 'overlays', layergroup: 'Reference' },
      { id: 'L3', group: 'baselayers', layergroup: 'Other' },
    ],
    removeGroup: mock.fn(),
    selectedDate: util.toISOStringDate(date1),
    selectEvent: mock.fn(),
    sources: [{ id: 'src1', title: 'Source One' }],
    toggleGroupVisibility: mock.fn(),
    toggleVisibility: mock.fn(),
    unHighlightEvent: mock.fn(),
    ...rest,
    event: buildEvent(eventOverride),
  };
}

function renderEvent(overrides = {}) {
  const props = buildProps(overrides);
  const utils = render(<ul><Event {...props} /></ul>);
  return { props, ...utils };
}

before(() => {
  window.HTMLElement.prototype.scrollIntoView = mock.fn();
});

beforeEach(() => {
  clearAllMocks();
});

describe('Event rendering', () => {
  it('renders the event title and icon', () => {
    const { getByText, getByTestId } = renderEvent();
    assert.ok(getByText('Test Wildfire'));
    assert.equal(getByTestId('event-icon').getAttribute('data-category'), 'wildfires');
  });

  it('renders the MonospaceDate when not selected', () => {
    const { getByTestId } = renderEvent({ isSelected: false });
    assert.ok(getByTestId('monospace-date'));
  });

  it('applies the selected class and shows the reference list when selected', () => {
    const { container } = renderEvent({ isSelected: true });
    assert.ok(container.querySelector('.item-selected'));
    assert.ok(container.querySelector('.natural-event-link'));
  });

  it('applies the selected class when highlighted', () => {
    const { container } = renderEvent({ isHighlighted: true });
    assert.ok(container.querySelector('.item-selected'));
  });
});

describe('Event selection', () => {
  it('selects the event and pushes analytics when an unselected event is clicked', () => {
    const { container, props } = renderEvent({ isSelected: false });
    fireEvent.click(container.querySelector('li.event'));
    assertCalledWith(props.toggleVisibility, 'default-layer', false);
    assertCalledWith(props.selectEvent, 'EONET_1000', match.any(String));
    assert.ok(googleTagManager.pushEvent.mock.callCount() > 0);
  });

  it('deselects the event and hides overlay layers when a selected event is clicked', () => {
    const { container, props } = renderEvent({ isSelected: true });
    fireEvent.click(container.querySelector('li.event'));
    assertCalledWith(props.toggleGroupVisibility, ['L1'], false);
    assertCalledWith(props.removeGroup, ['eventLayerA']);
    assertCalledWith(props.toggleVisibility, 'default-layer', true);
    assert.ok(props.deselectEvent.mock.callCount() > 0);
  });
});

describe('Event highlight', () => {
  it('highlights on mouse enter and un-highlights on mouse leave', () => {
    const { container, props } = renderEvent();
    const li = container.querySelector('li.event');
    fireEvent.mouseEnter(li);
    assertCalledWith(props.highlightEvent, 'EONET_1000', match.any(String));
    fireEvent.mouseLeave(li);
    assert.ok(props.unHighlightEvent.mock.callCount() > 0);
  });
});

describe('Event date list (multi-geometry)', () => {
  const multiGeometry = {
    event: { geometry: [{ date: date1 }, { date: date2 }] },
  };

  it('renders a list of dates when the event has multiple geometries', () => {
    const { container } = renderEvent({ ...multiGeometry, isSelected: true });
    assert.equal(container.querySelectorAll('ul.dates li.date').length, 2);
  });

  it('marks the currently selected date as active and stops propagation on click', () => {
    const { container, props } = renderEvent({
      ...multiGeometry,
      isSelected: true,
      selectedDate: util.toISOStringDate(date1),
    });
    const active = container.querySelector('.active');
    assert.ok(active);
    fireEvent.click(active);
    // clicking the active date must not trigger another selection
    assert.equal(props.selectEvent.mock.callCount(), 0);
  });

  it('selects a different date when a non-active date link is clicked', () => {
    const { container, props } = renderEvent({
      ...multiGeometry,
      isSelected: true,
      selectedDate: util.toISOStringDate(date1),
    });
    const link = container.querySelector('a[role="link"]');
    fireEvent.click(link);
    assertCalledWith(props.selectEvent, 'EONET_1000', util.toISOStringDate(date2));
  });

  it('hides the date list when not selected', () => {
    const { container } = renderEvent({ ...multiGeometry, isSelected: false });
    assert.equal(container.querySelector('ul.dates').style.display, 'none');
  });
});

describe('Event magnitude output', () => {
  it('renders wind speed for kts magnitude', () => {
    const { getByText } = renderEvent({
      isSelected: true,
      event: {
        geometry: [
          { date: date1 },
          { date: date2, magnitudeUnit: 'kts', magnitudeValue: 50 },
        ],
      },
    });
    assert.ok(getByText(/Wind Speed:/));
  });

  it('renders surface area for non-kts magnitude', () => {
    const { getByText } = renderEvent({
      isSelected: true,
      event: {
        geometry: [
          { date: date1 },
          { date: date2, magnitudeUnit: 'NM2', magnitudeValue: 1200 },
        ],
      },
    });
    assert.ok(getByText(/Surface Area:/));
  });
});

describe('Event reference list', () => {
  it('renders a plain source title when a reference has no url', () => {
    const { getByText } = renderEvent({
      isSelected: true,
      event: { sources: [{ id: 'src1' }] },
    });
    assert.ok(getByText(/Source One/));
  });

  it('handles sources provided as a single object rather than an array', () => {
    const { container } = renderEvent({
      isSelected: true,
      event: { sources: { id: 'src1', url: 'http://example.com' } },
    });
    assert.ok(container.querySelector('.natural-event-link'));
  });

  it('renders no reference links when the sources array is empty', () => {
    const { container } = renderEvent({
      isSelected: true,
      event: { sources: [] },
    });
    assert.equal(container.querySelector('.natural-event-link'), null);
  });

  it('stops propagation when a reference link is clicked', () => {
    const { container, props } = renderEvent({ isSelected: true });
    fireEvent.click(container.querySelector('.natural-event-link'));
    // clicking the link should not bubble up to select/deselect the event
    assert.equal(props.deselectEvent.mock.callCount(), 0);
  });
});

describe('Event scroll into view', () => {
  it('scrolls the selected event into view', () => {
    useFakeTimers();
    renderEvent({ isSelected: true });
    mock.timers.runAll();
    assert.ok(window.HTMLElement.prototype.scrollIntoView.mock.callCount() > 0);
    mock.timers.reset();
  });

  it('does not scroll when the event is not selected', () => {
    useFakeTimers();
    renderEvent({ isSelected: false });
    mock.timers.runAll();
    assert.equal(window.HTMLElement.prototype.scrollIntoView.mock.callCount(), 0);
    mock.timers.reset();
  });
});
