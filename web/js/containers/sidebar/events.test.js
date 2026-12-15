/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import {
  assertDisabled,
  assertEnabled,
  assertHasAttribute,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

mock.module('react-device-detect', {
  cache: true,
  exports: {
    isMobileOnly: false,
    isTablet: false,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Button: ({
      children, onClick, id, className, disabled,
    }) => (
      <button
        type="button"
        data-testid={id || 'reactstrap-button'}
        className={className}
        onClick={onClick}
        disabled={disabled}
      >
        {children}
      </button>
    ),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon }) => <span data-testid={`fa-icon-${icon}`} />,
  },
});
mock.module('../../components/sidebar/event', {
  cache: true,
  exports: {
    default: function MockEvent(props) {
      return (
        <li
          data-testid={`event-${props.event.id}`}
          data-is-selected={String(props.isSelected)}
          data-is-highlighted={String(props.isHighlighted)}
        >
          <button
            type="button"
            data-testid={`select-${props.event.id}`}
            onClick={() => props.selectEvent(props.event.id, props.event.date)}
          >
            select
          </button>
          <button
            type="button"
            data-testid={`deselect-${props.event.id}`}
            onClick={props.deselectEvent}
          >
            deselect
          </button>
          <button
            type="button"
            data-testid={`highlight-${props.event.id}`}
            onClick={() => props.highlightEvent(props.event.id, props.event.date)}
          >
            highlight
          </button>
          <button
            type="button"
            data-testid={`unhighlight-${props.event.id}`}
            onClick={props.unHighlightEvent}
          >
            unhighlight
          </button>
        </li>
      );
    },
  },
});
mock.module('../../components/sidebar/event-icon', {
  cache: true,
  exports: {
    default: function MockEventIcon({ id, category, title }) {
      return <span data-testid={`event-icon-${category}`} title={title}>{id}</span>;
    },
  },
});
mock.module('../../components/sidebar/events-filter', {
  cache: true,
  exports: {
    default: function MockEventFilterModalBody() {
      return <div data-testid="events-filter-modal-body" />;
    },
  },
});
mock.module('../../components/util/scrollbar', {
  cache: true,
  exports: {
    default: function MockScrollbars({ children, style, className }) {
      return (
        <div
          data-testid="scrollbars"
          className={className}
          style={style}
        >
          {children}
        </div>
      );
    },
  },
});
mock.module('../../modules/natural-events/actions', {
  cache: true,
  exports: {
    selectEvent: mock.fn((id, date) => ({ type: 'SELECT_EVENT', id, date })),
    deselectEvent: mock.fn(() => ({ type: 'DESELECT_EVENT' })),
    highlightEvent: mock.fn((id, date) => ({ type: 'HIGHLIGHT_EVENT', id, date })),
    unHighlightEvent: mock.fn(() => ({ type: 'UNHIGHLIGHT_EVENT' })),
  },
});
mock.module('../../modules/sidebar/actions', {
  cache: true,
  exports: {
    collapseSidebar: mock.fn(() => ({ type: 'COLLAPSE_SIDEBAR' })),
  },
});
mock.module('../../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => new Date('2021-06-15')),
  },
});
mock.module('../../modules/modal/actions', {
  cache: true,
  exports: {
    toggleCustomContent: mock.fn((key, opts) => ({ type: 'TOGGLE_CUSTOM_CONTENT', key, opts })),
  },
});
mock.module('../../modules/layers/actions', {
  cache: true,
  exports: {
    addLayer: mock.fn((id) => ({ type: 'ADD_LAYER', id })),
    removeGroup: mock.fn((ids) => ({ type: 'REMOVE_GROUP', ids })),
    toggleVisibility: mock.fn((ids, vis) => ({ type: 'TOGGLE_VISIBILITY', ids, vis })),
    toggleGroupVisibility: mock.fn((ids, vis) => ({ type: 'TOGGLE_GROUP_VISIBILITY', ids, vis })),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: {
    toISOStringDate: mock.fn(() => '2021-06-15'),
  },
});
mock.module('../../modules/date/util', {
  cache: true,
  exports: {
    formatDisplayDate: mock.fn((d) => d || ''),
  },
});
mock.module('react-redux', {
  cache: true,
  exports: {
    default: (() => {
      const actual = require('react-redux');
      const capture = {};
      const mockConnect = (msp, mdp) => {
        capture.msp = msp;
        capture.mdp = mdp;
        return (Component) => Component;
      };
      mockConnect.connectCapture = capture;
      return { ...actual, connect: mockConnect };
    })(),
  },
});

const { default: Events } = require('./events');
const {
  selectEvent: selectEventActionCreator,
  deselectEvent: deselectEventActionCreator,
  highlightEvent: highlightEventActionCreator,
  unHighlightEvent: unHighlightEventActionCreator,
} = require('../../modules/natural-events/actions');
const { collapseSidebar } = require('../../modules/sidebar/actions');
const { toggleCustomContent } = require('../../modules/modal/actions');
const {
  addLayer: addLayerAction,
  removeGroup: removeGroupAction,
  toggleVisibility: toggleVisibilityAction,
  toggleGroupVisibility: toggleGroupVisibilityAction,
} = require('../../modules/layers/actions');
const { getSelectedDate } = require('../../modules/date/selectors');
const { formatDisplayDate } = require('../../modules/date/util');
const util = require('../../util/util');

let capturedMapStateToProps;

let capturedMapDispatchToProps;

before(() => {
  const { connect } = require('react-redux');
  capturedMapStateToProps = connect.connectCapture.msp;
  capturedMapDispatchToProps = connect.connectCapture.mdp;
});

beforeEach(() => {
  clearAllMocks();
  formatDisplayDate.mock.mockImplementation((d) => d || '');
  util.toISOStringDate.mock.mockImplementation(() => '2021-06-15');
  getSelectedDate.mock.mockImplementation(returns(new Date('2021-06-15')));
  const rdd = require('react-device-detect');
  rdd.isMobileOnly = false;
  rdd.isTablet = false;
});

const defaultEvent = { id: 'EVT001', date: '2021-06-10' };

const defaultProps = {
  defaultEventLayer: 'HLS_Shortwave_Infrared_Combination',
  deselectEvent: mock.fn(),
  eventLayers: [],
  eventsData: [],
  hasRequestError: false,
  height: 600,
  highlighted: { id: null },
  highlightEvent: mock.fn(),
  isLoading: false,
  isMobile: false,
  isEmbedModeActive: false,
  layers: [],
  openFilterModal: mock.fn(),
  removeGroup: mock.fn(),
  selectedDate: '2021-06-15',
  selected: { id: null },
  selectEvent: mock.fn(),
  selectedStartDate: '2021-01-01',
  selectedEndDate: '2021-12-31',
  selectedCategories: [],
  showAlert: false,
  showDates: false,
  sources: [{ id: 'src1', title: 'Source 1' }],
  toggleVisibility: mock.fn(),
  toggleGroupVisibility: mock.fn(),
  unHighlightEvent: mock.fn(),
};

const renderComponent = (propOverrides = {}) => render(
  <Events {...defaultProps} {...propOverrides} />,
);

// ─── Rendering ────────────────────────────────────────────────────────────────

describe('Events rendering', () => {
  it('renders the event container', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.event-container'));
  });

  it('renders the filter controls section', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('.filter-controls'));
  });

  it('renders the filter button', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('event-filter-button'));
  });

  it('renders the scrollbars component', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('scrollbars'));
  });

  it('shows "no events" message when eventsData is empty and not loading', () => {
    const { container } = renderComponent({ eventsData: [], isLoading: false });
    assertInDocument(container.querySelector('.no-events'));
  });

  it('does not show "no events" message when loading', () => {
    const { container } = renderComponent({ eventsData: [], isLoading: true });
    assertNotInDocument(container.querySelector('.no-events'));
  });

  it('shows loading text when isLoading is true', () => {
    const { container } = renderComponent({ isLoading: true });
    assertInDocument(container.querySelector('.events-loading-text'));
    assert.ok(container.querySelector('.events-loading-text').textContent.includes('Loading ...'));
  });

  it('shows error text when hasRequestError is true', () => {
    const { container } = renderComponent({ hasRequestError: true, isLoading: false });
    const el = container.querySelector('.events-loading-text');
    assertInDocument(el);
    assert.ok(el.textContent.includes('ERROR'));
  });

  it('shows error icon when hasRequestError is true', () => {
    const { getByTestId } = renderComponent({ hasRequestError: true, isLoading: false });
    assertInDocument(getByTestId('fa-icon-exclamation-triangle'));
  });

  it('does not show error icon when hasRequestError is false', () => {
    const { queryByTestId } = renderComponent({ isLoading: true, hasRequestError: false });
    assertNotInDocument(queryByTestId('fa-icon-exclamation-triangle'));
  });

  it('renders event list when eventsData has items', () => {
    const { getByTestId } = renderComponent({ eventsData: [defaultEvent] });
    assertInDocument(getByTestId(`event-${defaultEvent.id}`));
  });

  it('renders one Event component per event', () => {
    const events = [{ id: 'E1', date: 'd1' }, { id: 'E2', date: 'd2' }, { id: 'E3', date: 'd3' }];
    const { getAllByTestId } = renderComponent({ eventsData: events });
    // each event renders 4 buttons plus the li
    assert.equal(getAllByTestId(/^event-E/).length, 3);
  });

  it('marks event as selected when selected.id matches', () => {
    const { getByTestId } = renderComponent({
      eventsData: [defaultEvent],
      selected: { id: defaultEvent.id },
    });
    assertHasAttribute(getByTestId(`event-${defaultEvent.id}`), 'data-is-selected', 'true');
  });

  it('marks event as not selected when selected.id does not match', () => {
    const { getByTestId } = renderComponent({
      eventsData: [defaultEvent],
      selected: { id: 'other' },
    });
    assertHasAttribute(getByTestId(`event-${defaultEvent.id}`), 'data-is-selected', 'false');
  });

  it('marks event as highlighted when highlighted.id matches', () => {
    const { getByTestId } = renderComponent({
      eventsData: [defaultEvent],
      highlighted: { id: defaultEvent.id },
    });
    assertHasAttribute(getByTestId(`event-${defaultEvent.id}`), 'data-is-highlighted', 'true');
  });

  it('shows date range when showDates is true', () => {
    formatDisplayDate.mock.mockImplementation((d) => d);
    const { container } = renderComponent({
      showDates: true,
      selectedStartDate: '2021-01-01',
      selectedEndDate: '2021-12-31',
    });
    assert.ok(container.querySelector('.filter-dates').textContent.includes('2021-01-01'));
    assert.ok(container.querySelector('.filter-dates').textContent.includes('2021-12-31'));
  });

  it('does not show date range when showDates is false', () => {
    const { container } = renderComponent({ showDates: false });
    assert.equal(container.querySelector('.filter-dates').textContent, '');
  });

  it('renders EventIcon for each selected category', () => {
    const cats = [{ id: 'volcanoes', title: 'Volcanoes' }, { id: 'floods', title: 'Floods' }];
    const { getByTestId } = renderComponent({ selectedCategories: cats });
    assertInDocument(getByTestId('event-icon-volcanoes'));
    assertInDocument(getByTestId('event-icon-floods'));
  });
});

// ─── Scrollbar height ─────────────────────────────────────────────────────────

describe('Events scrollbar height', () => {
  it('uses pixel maxHeight when not in embed mode', () => {
    const { getByTestId } = renderComponent({ height: 600, isEmbedModeActive: false });
    const scrollbars = getByTestId('scrollbars');
    assert.equal(scrollbars.style.maxHeight, '485px');
  });

  it('uses 50vh maxHeight in embed mode', () => {
    const { getByTestId } = renderComponent({ isEmbedModeActive: true });
    const scrollbars = getByTestId('scrollbars');
    assert.equal(scrollbars.style.maxHeight, '50vh');
  });

  it('clamps maxHeight to at least 166px for small heights', () => {
    const { getByTestId } = renderComponent({ height: 100, isEmbedModeActive: false });
    const scrollbars = getByTestId('scrollbars');
    assert.equal(scrollbars.style.maxHeight, '166px');
  });
});

// ─── Filter button ────────────────────────────────────────────────────────────

describe('Events filter button', () => {
  it('has filter-button class when not in embed mode', () => {
    const { getByTestId } = renderComponent({ isEmbedModeActive: false });
    assert.equal(getByTestId('event-filter-button').className, 'filter-button');
  });

  it('has filter-button-hidden class in embed mode', () => {
    const { getByTestId } = renderComponent({ isEmbedModeActive: true });
    assert.equal(getByTestId('event-filter-button').className, 'filter-button-hidden');
  });

  it('is disabled when isLoading is true', () => {
    const { getByTestId } = renderComponent({ isLoading: true });
    assertDisabled(getByTestId('event-filter-button'));
  });

  it('is enabled when isLoading is false', () => {
    const { getByTestId } = renderComponent({ isLoading: false });
    assertEnabled(getByTestId('event-filter-button'));
  });

  it('calls openFilterModal when filter button is clicked', () => {
    const openFilterModal = mock.fn();
    const { getByTestId } = renderComponent({ openFilterModal });
    fireEvent.click(getByTestId('event-filter-button'));
    assert.equal(openFilterModal.mock.callCount(), 1);
  });
});

// ─── Event interactions ───────────────────────────────────────────────────────

describe('Events event interactions', () => {
  it('calls selectEvent with event id and date when event is selected', () => {
    const selectEvent = mock.fn();
    const { getByTestId } = renderComponent({
      eventsData: [defaultEvent],
      selectEvent,
    });
    fireEvent.click(getByTestId(`select-${defaultEvent.id}`));
    assertCalledWith(selectEvent, defaultEvent.id, defaultEvent.date, false);
  });

  it('passes isMobile to selectEvent', () => {
    const selectEvent = mock.fn();
    const { getByTestId } = renderComponent({
      eventsData: [defaultEvent],
      selectEvent,
      isMobile: true,
    });
    fireEvent.click(getByTestId(`select-${defaultEvent.id}`));
    assertCalledWith(selectEvent, defaultEvent.id, defaultEvent.date, true);
  });

  it('calls deselectEvent when deselect is triggered', () => {
    const deselectEvent = mock.fn();
    const { getByTestId } = renderComponent({
      eventsData: [defaultEvent],
      deselectEvent,
    });
    fireEvent.click(getByTestId(`deselect-${defaultEvent.id}`));
    assert.equal(deselectEvent.mock.callCount(), 1);
  });

  it('calls highlightEvent with id and date', () => {
    const highlightEvent = mock.fn();
    const { getByTestId } = renderComponent({
      eventsData: [defaultEvent],
      highlightEvent,
    });
    fireEvent.click(getByTestId(`highlight-${defaultEvent.id}`));
    assertCalledWith(highlightEvent, defaultEvent.id, defaultEvent.date);
  });

  it('calls unHighlightEvent when triggered', () => {
    const unHighlightEvent = mock.fn();
    const { getByTestId } = renderComponent({
      eventsData: [defaultEvent],
      unHighlightEvent,
    });
    fireEvent.click(getByTestId(`unhighlight-${defaultEvent.id}`));
    assert.equal(unHighlightEvent.mock.callCount(), 1);
  });
});

// ─── mapStateToProps ──────────────────────────────────────────────────────────

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    animation: { isPlaying: false },
    config: { naturalEvents: { defaultLayer: 'default-layer' } },
    embed: { isEmbedModeActive: false },
    events: {
      selected: { id: 'EVT1' },
      highlighted: { id: null },
      showAll: true,
      selectedDates: { start: '2021-01-01', end: '2021-12-31' },
      selectedCategories: [{ id: 'volcanoes', title: 'Volcanoes' }],
      isAnimatingToEvent: false,
    },
    screenSize: { isMobileDevice: false },
    layers: {
      eventLayers: ['layer1'],
      active: { layers: [{ id: 'active-layer' }] },
    },
    ...overrides,
  });

  it('maps defaultEventLayer from config', () => {
    const result = capturedMapStateToProps(makeState());
    assert.equal(result.defaultEventLayer, 'default-layer');
  });

  it('maps eventLayers from layers.eventLayers', () => {
    const result = capturedMapStateToProps(makeState());
    assert.deepEqual(result.eventLayers, ['layer1']);
  });

  it('maps isPlaying from animation.isPlaying', () => {
    const state = makeState({ animation: { isPlaying: true } });
    assert.equal(capturedMapStateToProps(state).isPlaying, true);
  });

  it('maps isMobile from screenSize.isMobileDevice', () => {
    const state = makeState({ screenSize: { isMobileDevice: true } });
    assert.equal(capturedMapStateToProps(state).isMobile, true);
  });

  it('maps isEmbedModeActive from embed state', () => {
    const state = makeState({ embed: { isEmbedModeActive: true } });
    assert.equal(capturedMapStateToProps(state).isEmbedModeActive, true);
  });

  it('maps layers from layers.active.layers', () => {
    const result = capturedMapStateToProps(makeState());
    assert.deepEqual(result.layers, [{ id: 'active-layer' }]);
  });

  it('maps showAll from events.showAll', () => {
    const result = capturedMapStateToProps(makeState());
    assert.equal(result.showAll, true);
  });

  it('maps selected from events.selected', () => {
    const result = capturedMapStateToProps(makeState());
    assert.deepEqual(result.selected, { id: 'EVT1' });
  });

  it('maps highlighted from events.highlighted', () => {
    const result = capturedMapStateToProps(makeState());
    assert.deepEqual(result.highlighted, { id: null });
  });

  it('maps selectedCategories from events.selectedCategories', () => {
    const result = capturedMapStateToProps(makeState());
    assert.deepEqual(result.selectedCategories, [{ id: 'volcanoes', title: 'Volcanoes' }]);
  });

  it('maps selectedStartDate from selectedDates.start', () => {
    const result = capturedMapStateToProps(makeState());
    assert.equal(result.selectedStartDate, '2021-01-01');
  });

  it('maps selectedEndDate from selectedDates.end', () => {
    const result = capturedMapStateToProps(makeState());
    assert.equal(result.selectedEndDate, '2021-12-31');
  });

  it('sets showDates to true when both start and end are set', () => {
    const result = capturedMapStateToProps(makeState());
    assert.equal(result.showDates, true);
  });

  it('sets showDates to false when start is missing', () => {
    const state = makeState();
    state.events.selectedDates = { start: null, end: '2021-12-31' };
    assert.equal(capturedMapStateToProps(state).showDates, false);
  });

  it('sets showDates to false when end is missing', () => {
    const state = makeState();
    state.events.selectedDates = { start: '2021-01-01', end: null };
    assert.equal(capturedMapStateToProps(state).showDates, false);
  });

  it('maps selectedDate via util.toISOStringDate and getSelectedDate', () => {
    util.toISOStringDate.mock.mockImplementation(() => '2021-06-15');
    const state = makeState();
    const result = capturedMapStateToProps(state);
    assert.equal(result.selectedDate, '2021-06-15');
    assertCalledWith(getSelectedDate, state);
  });

  it('maps isAnimatingToEvent from events.isAnimatingToEvent', () => {
    const state = makeState();
    state.events.isAnimatingToEvent = true;
    assert.equal(capturedMapStateToProps(state).isAnimatingToEvent, true);
  });
});

// ─── mapDispatchToProps ───────────────────────────────────────────────────────

describe('mapDispatchToProps', () => {
  let dispatch;
  let mapped;

  beforeEach(() => {
    dispatch = mock.fn();
    mapped = capturedMapDispatchToProps(dispatch);
  });

  describe('selectEvent', () => {
    it('dispatches selectEventActionCreator with id and date', () => {
      mapped.selectEvent('EVT1', '2021-06-10', false);
      assertCalledWith(selectEventActionCreator, 'EVT1', '2021-06-10');
      assertCalledWith(dispatch, match.objectContaining({ type: 'SELECT_EVENT' }));
    });

    it('dispatches collapseSidebar when shouldCollapse is true', () => {
      mapped.selectEvent('EVT1', '2021-06-10', true);
      assert.equal(collapseSidebar.mock.callCount(), 1);
      assertCalledWith(dispatch, match.objectContaining({ type: 'COLLAPSE_SIDEBAR' }));
    });

    it('does not dispatch collapseSidebar when shouldCollapse is false', () => {
      mapped.selectEvent('EVT1', '2021-06-10', false);
      assert.equal(collapseSidebar.mock.callCount(), 0);
    });
  });

  it('deselectEvent dispatches deselectEventActionCreator', () => {
    mapped.deselectEvent();
    assert.equal(deselectEventActionCreator.mock.callCount(), 1);
    assertCalledWith(dispatch, { type: 'DESELECT_EVENT' });
  });

  it('highlightEvent dispatches highlightEventActionCreator with id and date', () => {
    mapped.highlightEvent('EVT1', '2021-06-10');
    assertCalledWith(highlightEventActionCreator, 'EVT1', '2021-06-10');
    assertCalledWith(dispatch, match.objectContaining({ type: 'HIGHLIGHT_EVENT' }));
  });

  it('unHighlightEvent dispatches unHighlightEventActionCreator', () => {
    mapped.unHighlightEvent();
    assert.equal(unHighlightEventActionCreator.mock.callCount(), 1);
    assertCalledWith(dispatch, { type: 'UNHIGHLIGHT_EVENT' });
  });

  describe('openFilterModal', () => {
    it('dispatches toggleCustomContent with events-filter key', () => {
      mapped.openFilterModal();
      assertCalledWith(toggleCustomContent, 'events-filter', match.objectContaining({ headerText: 'Filter Events' }));
    });

    it('uses desktop modal class when not mobile/tablet', () => {
      mapped.openFilterModal();
      const opts = toggleCustomContent.mock.calls[0].arguments[1];
      assert.equal(opts.modalClassName, 'sidebar-modal event-filter-modal');
    });

    it('uses mobile modal class when isMobileOnly is true', () => {
      const rdd = require('react-device-detect');
      rdd.isMobileOnly = true;
      mapped.openFilterModal();
      const opts = toggleCustomContent.mock.calls[0].arguments[1];
      assert.equal(opts.modalClassName, 'sidebar-modal-mobile event-filter-modal-mobile');
    });

    it('uses mobile modal class when isTablet is true', () => {
      const rdd = require('react-device-detect');
      rdd.isTablet = true;
      mapped.openFilterModal();
      const opts = toggleCustomContent.mock.calls[0].arguments[1];
      assert.equal(opts.modalClassName, 'sidebar-modal-mobile event-filter-modal-mobile');
    });

    it('sets footer to true and backdrop to false', () => {
      mapped.openFilterModal();
      const opts = toggleCustomContent.mock.calls[0].arguments[1];
      assert.equal(opts.footer, true);
      assert.equal(opts.backdrop, false);
    });

    it('sets timeout to 150', () => {
      mapped.openFilterModal();
      const opts = toggleCustomContent.mock.calls[0].arguments[1];
      assert.equal(opts.timeout, 150);
    });
  });

  it('addLayer dispatches addLayerAction with id', () => {
    mapped.addLayer('MODIS_Terra_CorrectedReflectance');
    assertCalledWith(addLayerAction, 'MODIS_Terra_CorrectedReflectance');
    assertCalledWith(dispatch, match.objectContaining({ type: 'ADD_LAYER' }));
  });

  it('toggleVisibility dispatches toggleVisibilityAction with ids and visible', () => {
    mapped.toggleVisibility(['layer1', 'layer2'], true);
    assertCalledWith(toggleVisibilityAction, ['layer1', 'layer2'], true);
    assertCalledWith(dispatch, match.objectContaining({ type: 'TOGGLE_VISIBILITY' }));
  });

  it('removeGroup dispatches removeGroupAction with ids', () => {
    mapped.removeGroup(['group1']);
    assertCalledWith(removeGroupAction, ['group1']);
    assertCalledWith(dispatch, match.objectContaining({ type: 'REMOVE_GROUP' }));
  });

  it('toggleGroupVisibility dispatches toggleGroupVisibilityAction', () => {
    mapped.toggleGroupVisibility(['layer1'], false);
    assertCalledWith(toggleGroupVisibilityAction, ['layer1'], false);
    assertCalledWith(dispatch, match.objectContaining({ type: 'TOGGLE_GROUP_VISIBILITY' }));
  });
});
