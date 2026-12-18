/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('googleTagManager', {
  cache: true,
  exports: {
    pushEvent: mock.fn(),
  },
});
mock.module('../util/switch', {
  cache: true,
  exports: {
    default: (props) => (
      <button
        type="button"
        data-testid={`switch-${props.id}`}
        data-active={`${props.active}`}
        onClick={props.toggle}
      >
        {props.label}
      </button>
    ),
  },
});
mock.module('../util/checkbox', {
  cache: true,
  exports: {
    default: (props) => (
      <button
        type="button"
        data-testid={`checkbox-${props.id}`}
        data-checked={`${props.checked}`}
        onClick={props.onCheck}
      >
        {props.label}
      </button>
    ),
  },
});
mock.module('../date-selector/date-range-selector', {
  cache: true,
  exports: {
    default: (props) => (
      <button
        type="button"
        data-testid="date-range-selector"
        onClick={() => props.setDateRange([new Date('2023-01-01'), new Date('2023-02-01')])}
      >
        date-range
      </button>
    ),
  },
});
mock.module('../../modules/natural-events/actions', {
  cache: true,
  exports: {
    setEventsFilter: mock.fn((...args) => ({ type: 'SET_EVENTS_FILTER', args })),
  },
});
// UncontrolledTooltip throws in jsdom because it can't locate its target on mount
mock.module('reactstrap', {
  cache: true,
  exports: {
    default: {
      ...require('reactstrap'),
      UncontrolledTooltip: ({ children }) => <span>{children}</span>,
    },
  },
});

const { default: EventsFilter } = require('./events-filter');
const { default: util } = require('../../util/util');

const { setEventsFilter } = require('../../modules/natural-events/actions');

const googleTagManager = require('googleTagManager');

const eventCategories = [
  { id: 'wildfires', title: 'Wildfires', description: 'Fire events' },
  { id: 'storms', title: 'Severe Storms', description: 'Storm events' },
];

const PARENT_ID = 'event-filter-modal';

function buildState(overrides = {}) {
  return {
    events: {
      selectedCategories: overrides.selectedCategories || [eventCategories[0]],
      selectedDates: overrides.selectedDates || { start: null, end: null },
      showAll: overrides.showAll ?? true,
      showAllTracks: overrides.showAllTracks ?? false,
    },
    proj: { selected: { crs: overrides.crs || 'EPSG:4326' } },
    config: { naturalEvents: { categories: eventCategories } },
    screenSize: {
      isMobileDevice: overrides.isMobile || false,
      screenHeight: 800,
    },
  };
}

const mockStore = configureStore([]);

function renderFilter(stateOverrides = {}, ownProps = {}) {
  // provide a modal-footer node for the portal
  const parent = document.createElement('div');
  parent.id = PARENT_ID;
  const footer = document.createElement('div');
  footer.className = 'modal-footer';
  parent.appendChild(footer);
  document.body.appendChild(parent);

  const store = mockStore(buildState(stateOverrides));
  store.dispatch = mock.fn();
  const utils = render(
    <Provider store={store}>
      <EventsFilter
        parentId={PARENT_ID}
        closeModal={ownProps.closeModal || mock.fn()}
        {...ownProps}
      />
    </Provider>,
  );
  return {
    store, footer, ...utils,
  };
}

afterEach(() => {
  document.body.innerHTML = '';
  clearAllMocks();
});

describe('EventsFilter rendering', () => {
  it('renders the date range selector and category switches', () => {
    const { getByTestId } = renderFilter();
    assert.ok(getByTestId('date-range-selector'));
    assert.ok(getByTestId('switch-wildfires-switch'));
    assert.ok(getByTestId('switch-storms-switch'));
  });

  it('renders the map-extent checkbox for non-polar projections', () => {
    const { getByTestId } = renderFilter();
    assert.ok(getByTestId('checkbox-map-extent-filter'));
  });

  it('hides the map-extent checkbox for polar projections', () => {
    const { queryByTestId } = renderFilter({ crs: 'EPSG:3413' });
    assert.equal(queryByTestId('checkbox-map-extent-filter'), null);
  });

  it('renders the show-all-tracks checkbox', () => {
    const { getByTestId } = renderFilter();
    assert.ok(getByTestId('checkbox-show-all-tracks-filter'));
  });

  it('renders the Apply and Cancel buttons in the modal footer portal', () => {
    const { footer } = renderFilter();
    assert.ok(footer.querySelector('#filter-apply-btn'));
    assert.ok(footer.querySelector('#filter-cancel-btn'));
  });

  it('applies mobile font styling when on a mobile device', () => {
    const { container } = renderFilter({ isMobile: true });
    assert.equal(container.querySelector('.wv-header').style.fontSize, '14px');
  });
});

describe('EventsFilter category toggles', () => {
  it('removes a category when an active switch is toggled off', () => {
    const { getByTestId, footer } = renderFilter();
    // wildfires is active by default; toggling removes it -> Apply becomes disabled
    fireEvent.click(getByTestId('switch-wildfires-switch'));
    assert.equal(footer.querySelector('#filter-apply-btn').disabled, true);
  });

  it('adds a category when an inactive switch is toggled on', () => {
    const { getByTestId, footer } = renderFilter();
    fireEvent.click(getByTestId('switch-storms-switch'));
    assert.equal(footer.querySelector('#filter-apply-btn').disabled, false);
  });

  it('selects all categories when the All switch is toggled on', () => {
    const { getByTestId, footer } = renderFilter({ selectedCategories: [] });
    // with no selected categories, allNone starts false -> toggling selects all
    fireEvent.click(getByTestId('switch-header-disable'));
    assert.equal(footer.querySelector('#filter-apply-btn').disabled, false);
  });

  it('clears all categories when the All switch is toggled off', () => {
    const { getByTestId, footer } = renderFilter();
    // with selected categories, allNone starts true -> toggling clears them
    fireEvent.click(getByTestId('switch-header-disable'));
    assert.equal(footer.querySelector('#filter-apply-btn').disabled, true);
  });
});

describe('EventsFilter checkboxes', () => {
  it('toggles the list-all (map extent) option', () => {
    const { getByTestId } = renderFilter();
    const checkbox = getByTestId('checkbox-map-extent-filter');
    assert.equal(checkbox.getAttribute('data-checked'), 'false');
    fireEvent.click(checkbox);
    assert.equal(getByTestId('checkbox-map-extent-filter').getAttribute('data-checked'), 'true');
  });

  it('toggles the show-all-tracks option', () => {
    const { getByTestId } = renderFilter();
    const checkbox = getByTestId('checkbox-show-all-tracks-filter');
    assert.equal(checkbox.getAttribute('data-checked'), 'false');
    fireEvent.click(checkbox);
    assert.equal(getByTestId('checkbox-show-all-tracks-filter').getAttribute('data-checked'), 'true');
  });
});

describe('EventsFilter apply', () => {
  it('closes the modal and dispatches the filter on apply', () => {
    const closeModal = mock.fn();
    const { footer, store } = renderFilter({}, { closeModal });
    fireEvent.click(footer.querySelector('#filter-apply-btn'));
    assert.ok(closeModal.mock.callCount() > 0);
    assert.ok(setEventsFilter.mock.callCount() > 0);
    assert.ok(store.dispatch.mock.callCount() > 0);
  });

  it('passes formatted dates to the filter when a date range is set', () => {
    const closeModal = mock.fn();
    const { getByTestId, footer } = renderFilter({}, { closeModal });
    fireEvent.click(getByTestId('date-range-selector'));
    fireEvent.click(footer.querySelector('#filter-apply-btn'));
    const callArgs = setEventsFilter.mock.calls[0].arguments;
    assert.equal(callArgs[1], util.toISOStringDate(new Date('2023-01-01')));
    assert.equal(callArgs[2], util.toISOStringDate(new Date('2023-02-01')));
  });

  it('pushes an analytics event when the show-all setting changes', () => {
    const { getByTestId, footer } = renderFilter({ showAll: true });
    // toggle list-all off so listAll !== showAll
    fireEvent.click(getByTestId('checkbox-map-extent-filter'));
    fireEvent.click(footer.querySelector('#filter-apply-btn'));
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'natural_events_current_view_only',
    });
  });

  it('pushes the show-all analytics event when enabling show all', () => {
    const { getByTestId, footer } = renderFilter({ showAll: false });
    fireEvent.click(getByTestId('checkbox-map-extent-filter'));
    fireEvent.click(footer.querySelector('#filter-apply-btn'));
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'natural_events_show_all',
    });
  });

  it('disables apply when only one of start/end date is set', () => {
    const { footer } = renderFilter({
      selectedDates: { start: '2023-01-01', end: null },
    });
    const applyBtn = footer.querySelector('#filter-apply-btn');
    assert.equal(applyBtn.disabled, true);
    assert.ok(applyBtn.title.includes('Must have both start and end date'));
  });

  it('initializes the date range from the selected start and end dates', () => {
    const { footer } = renderFilter({
      selectedDates: { start: '2023-03-01', end: '2023-03-15' },
    });
    // both dates present + a category selected -> apply enabled
    assert.equal(footer.querySelector('#filter-apply-btn').disabled, false);
  });

  it('cancels via the Cancel button', () => {
    const closeModal = mock.fn();
    const { footer } = renderFilter({}, { closeModal });
    fireEvent.click(footer.querySelector('#filter-cancel-btn'));
    assert.ok(closeModal.mock.callCount() > 0);
  });
});
