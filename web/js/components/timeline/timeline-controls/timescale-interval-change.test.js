/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import {
  assertHasClass,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

mock.module('react-redux', {
  cache: true,
  exports: {
    connect: (mapState, mapDispatch) => {
      capturedMapState = mapState;
      capturedMapDispatch = mapDispatch;
      return (Component) => Component;
    },
  },
});
mock.module('../../../modules/date/actions', {
  cache: true,
  exports: {
    toggleCustomModal: mock.fn((isOpen, modalType) => ({ type: 'TOGGLE_CUSTOM_MODAL', isOpen, modalType })),
    selectInterval: mock.fn((delta, timeScale, customSelected, autoSelected) => ({
      type: 'SELECT_INTERVAL', delta, timeScale, customSelected, autoSelected,
    })),
  },
});

// Capture mapState/mapDispatch from connect; load component via require() in
// beforeAll so the module initializes after these let declarations are in scope.
let capturedMapState;

let capturedMapDispatch;

let TimeScaleIntervalChange;

before(() => {
  TimeScaleIntervalChange = require('./timescale-interval-change').default;
});

const defaultProps = {
  interval: 3,
  customInterval: null,
  customDelta: 1,
  customSelected: false,
  autoSelected: false,
  hasSubdailyLayers: false,
  hasTempoProduct: false,
  isDisabled: false,
  timeScaleChangeUnit: null,
  modalType: 'TIMELINE_CUSTOM',
  selectInterval: mock.fn(),
  toggleCustomModal: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <TimeScaleIntervalChange {...defaultProps} {...props} />,
);

describe('TimeScaleIntervalChange', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  describe('rendering', () => {
    it('renders container with id timeline-interval-btn-container', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('#timeline-interval-btn-container'));
    });

    it('renders container with interval-btn-container class', () => {
      const { container } = renderComponent();
      assertHasClass(container.firstChild, 'interval-btn-container');
    });

    it('renders current-interval span', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('#current-interval'));
    });

    it('displays "1 day" when interval=3', () => {
      const { getByText } = renderComponent({ interval: 3 });
      assertInDocument(getByText('1 day'));
    });

    it('displays "1 year" when interval=1', () => {
      const { getByText } = renderComponent({ interval: 1 });
      assertInDocument(getByText('1 year'));
    });

    it('displays "1 month" when interval=2', () => {
      const { getByText } = renderComponent({ interval: 2 });
      assertInDocument(getByText('1 month'));
    });

    it('displays "AUTO" when autoSelected is true', () => {
      const { getByText } = renderComponent({ autoSelected: true });
      assertInDocument(getByText('AUTO'));
    });

    it('displays customIntervalText in span when customSelected is true', () => {
      const { container } = renderComponent({
        customSelected: true,
        customDelta: 3,
        customInterval: 1,
      });
      assert.equal(container.querySelector('#current-interval').textContent, '3 year');
    });

    it('adds custom-interval-text class when customSelected', () => {
      const { container } = renderComponent({ customSelected: true });
      assertHasClass(container.querySelector('#current-interval'), 'custom-interval-text');
    });

    it('does not add custom-interval-text class when not customSelected', () => {
      const { container } = renderComponent({ customSelected: false });
      assertNotHasClass(container.querySelector('#current-interval'), 'custom-interval-text');
    });

    it('adds disabled class when isDisabled', () => {
      const { container } = renderComponent({ isDisabled: true });
      assertHasClass(container.querySelector('#current-interval'), 'disabled');
    });

    it('does not render tooltip when isDisabled', () => {
      const { container } = renderComponent({ isDisabled: true });
      assertNotInDocument(container.querySelector('.wv-tooltip'));
    });

    it('renders tooltip when not isDisabled', () => {
      const { container } = renderComponent({ isDisabled: false });
      assertInDocument(container.querySelector('.wv-tooltip'));
    });
  });

  describe('tooltip visibility', () => {
    it('tooltip is hidden by default', () => {
      const { container } = renderComponent();
      assert.equal(container.querySelector('.wv-tooltip').style.display, 'none');
    });

    it('tooltip shows on mouseenter', () => {
      const { container } = renderComponent();
      fireEvent.mouseEnter(container.firstChild);
      assert.equal(container.querySelector('.wv-tooltip').style.display, 'block');
    });

    it('tooltip hides on mouseleave', () => {
      const { container } = renderComponent();
      fireEvent.mouseEnter(container.firstChild);
      fireEvent.mouseLeave(container.firstChild);
      assert.equal(container.querySelector('.wv-tooltip').style.display, 'none');
    });

    it('mouseenter does not update state when isDisabled', () => {
      const { container } = renderComponent({ isDisabled: true });
      fireEvent.mouseEnter(container.firstChild);
      assertNotInDocument(container.querySelector('.wv-tooltip'));
    });

    it('toggles tooltip visible on first container click', () => {
      const { container } = renderComponent();
      fireEvent.click(container.firstChild);
      assert.equal(container.querySelector('.wv-tooltip').style.display, 'block');
    });

    it('toggles tooltip back to hidden on second container click', () => {
      const { container } = renderComponent();
      fireEvent.click(container.firstChild);
      fireEvent.click(container.firstChild);
      assert.equal(container.querySelector('.wv-tooltip').style.display, 'none');
    });
  });

  describe('tooltip content', () => {
    it('renders Year, Month, Day always', () => {
      const { getByText } = renderComponent();
      assertInDocument(getByText('Year'));
      assertInDocument(getByText('Month'));
      assertInDocument(getByText('Day'));
    });

    it('does not render Hour or Minute when hasSubdailyLayers is false', () => {
      const { queryByText } = renderComponent({ hasSubdailyLayers: false });
      assertNotInDocument(queryByText('Hour'));
      assertNotInDocument(queryByText('Minute'));
    });

    it('renders Hour and Minute when hasSubdailyLayers is true', () => {
      const { getByText } = renderComponent({ hasSubdailyLayers: true });
      assertInDocument(getByText('Hour'));
      assertInDocument(getByText('Minute'));
    });

    it('does not render Auto when hasTempoProduct is false', () => {
      const { queryByText } = renderComponent({ hasTempoProduct: false });
      assertNotInDocument(queryByText('Auto'));
    });

    it('renders Auto when hasTempoProduct is true', () => {
      const { getByText } = renderComponent({ hasTempoProduct: true });
      assertInDocument(getByText('Auto'));
    });

    it('always renders the static Custom button', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('#interval-custom-static'));
    });

    it('dynamic custom span is hidden when customIntervalText is "Custom"', () => {
      const { container } = renderComponent();
      assert.equal(container.querySelector('#interval-custom').style.display, 'none');
    });
  });

  describe('handleClickInterval — selectInterval calls', () => {
    it('clicking Year calls selectInterval(1, 1, false, false)', () => {
      const selectInterval = mock.fn();
      const { getByText } = renderComponent({ selectInterval });
      fireEvent.click(getByText('Year'));
      assertCalledWith(selectInterval, 1, 1, false, false);
    });

    it('clicking Month calls selectInterval(1, 2, false, false)', () => {
      const selectInterval = mock.fn();
      const { getByText } = renderComponent({ selectInterval });
      fireEvent.click(getByText('Month'));
      assertCalledWith(selectInterval, 1, 2, false, false);
    });

    it('clicking Day calls selectInterval(1, 3, false, false)', () => {
      const selectInterval = mock.fn();
      const { getByText } = renderComponent({ selectInterval });
      fireEvent.click(getByText('Day'));
      assertCalledWith(selectInterval, 1, 3, false, false);
    });

    it('clicking Hour calls selectInterval(1, 4, false, false)', () => {
      const selectInterval = mock.fn();
      const { getByText } = renderComponent({ hasSubdailyLayers: true, selectInterval });
      fireEvent.click(getByText('Hour'));
      assertCalledWith(selectInterval, 1, 4, false, false);
    });

    it('clicking Minute calls selectInterval(1, 5, false, false)', () => {
      const selectInterval = mock.fn();
      const { getByText } = renderComponent({ hasSubdailyLayers: true, selectInterval });
      fireEvent.click(getByText('Minute'));
      assertCalledWith(selectInterval, 1, 5, false, false);
    });

    it('clicking Auto calls selectInterval(1, 5, false, true)', () => {
      const selectInterval = mock.fn();
      const { getByText } = renderComponent({ hasTempoProduct: true, selectInterval });
      fireEvent.click(getByText('Auto'));
      assertCalledWith(selectInterval, 1, 5, false, true);
    });

    it('clicking static Custom calls toggleCustomModal with openModal=true', () => {
      const toggleCustomModal = mock.fn();
      const { container } = renderComponent({ toggleCustomModal, modalType: 'TIMELINE_CUSTOM' });
      fireEvent.click(container.querySelector('#interval-custom-static'));
      assertCalledWith(toggleCustomModal, true, 'TIMELINE_CUSTOM');
    });

    it('clicking static Custom does not call selectInterval', () => {
      const selectInterval = mock.fn();
      const toggleCustomModal = mock.fn();
      const { container } = renderComponent({ selectInterval, toggleCustomModal });
      fireEvent.click(container.querySelector('#interval-custom-static'));
      assert.equal(selectInterval.mock.callCount(), 0);
    });

    it('clicking dynamic custom span calls selectInterval with customDelta and customInterval', () => {
      const selectInterval = mock.fn();
      const { container } = renderComponent({ selectInterval, customInterval: 3, customDelta: 2 });
      fireEvent.click(container.querySelector('#interval-custom'));
      assertCalledWith(selectInterval, 2, 3, true, false);
    });

    it('clicking an interval closes the tooltip', () => {
      const { container, getByText } = renderComponent();
      fireEvent.mouseEnter(container.firstChild);
      assert.equal(container.querySelector('.wv-tooltip').style.display, 'block');
      fireEvent.click(getByText('Year'));
      assert.equal(container.querySelector('.wv-tooltip').style.display, 'none');
    });
  });

  describe('componentDidMount — setCustomIntervalText', () => {
    it('sets customIntervalText when customDelta !== 1 and customInterval is set', () => {
      // timeScaleChangeUnit must be truthy so componentDidUpdate's reset branch
      // (condition: defaultDelta || !timeScaleChangeUnit) does not fire after mount.
      const { container } = renderComponent({ customDelta: 2, customInterval: 3, timeScaleChangeUnit: 'day' });
      assert.equal(container.querySelector('#interval-custom').style.display, 'block');
      assert.equal(container.querySelector('#interval-custom').textContent, '2 day');
    });

    it('does not set customIntervalText when customDelta === 1', () => {
      const { container } = renderComponent({ customDelta: 1, customInterval: 3 });
      assert.equal(container.querySelector('#interval-custom').style.display, 'none');
    });

    it('does not set customIntervalText when customInterval is null', () => {
      const { container } = renderComponent({ customDelta: 2, customInterval: null });
      assert.equal(container.querySelector('#interval-custom').style.display, 'none');
    });
  });

  describe('componentDidUpdate — resetCustomIntervalText', () => {
    it('resets customIntervalText when customSelected becomes false and defaultDelta is true', () => {
      const { container, rerender } = render(
        <TimeScaleIntervalChange
          {...defaultProps}
          customDelta={2}
          customInterval={3}
          customSelected
          timeScaleChangeUnit="day"
        />,
      );
      assert.equal(container.querySelector('#interval-custom').style.display, 'block');

      rerender(
        <TimeScaleIntervalChange
          {...defaultProps}
          customDelta={1}
          customInterval={3}
          customSelected={false}
          timeScaleChangeUnit="day"
        />,
      );
      assert.equal(container.querySelector('#interval-custom').style.display, 'none');
    });
  });

  describe('componentDidUpdate — setCustomIntervalText', () => {
    it('updates customIntervalText when customDelta changes while customSelected', () => {
      const { container, rerender } = render(
        <TimeScaleIntervalChange
          {...defaultProps}
          customDelta={2}
          customInterval={3}
          customSelected
          timeScaleChangeUnit="day"
        />,
      );
      assert.equal(container.querySelector('#interval-custom').textContent, '2 day');

      rerender(
        <TimeScaleIntervalChange
          {...defaultProps}
          customDelta={5}
          customInterval={3}
          customSelected
          timeScaleChangeUnit="day"
        />,
      );
      assert.equal(container.querySelector('#interval-custom').textContent, '5 day');
    });

    it('updates customIntervalText when timeScaleChangeUnit changes while customSelected', () => {
      const { container, rerender } = render(
        <TimeScaleIntervalChange
          {...defaultProps}
          customDelta={2}
          customInterval={3}
          customSelected
          timeScaleChangeUnit="day"
        />,
      );
      rerender(
        <TimeScaleIntervalChange
          {...defaultProps}
          customDelta={2}
          customInterval={2}
          customSelected
          timeScaleChangeUnit="month"
        />,
      );
      assert.equal(container.querySelector('#interval-custom').textContent, '2 month');
    });

    it('does not update customIntervalText when neither customDelta nor timeScaleChangeUnit changes', () => {
      const { container, rerender } = render(
        <TimeScaleIntervalChange
          {...defaultProps}
          customDelta={2}
          customInterval={3}
          customSelected
          timeScaleChangeUnit="day"
        />,
      );
      assert.equal(container.querySelector('#interval-custom').textContent, '2 day');

      rerender(
        <TimeScaleIntervalChange
          {...defaultProps}
          customDelta={2}
          customInterval={3}
          customSelected
          timeScaleChangeUnit="day"
          hasSubdailyLayers
        />,
      );
      assert.equal(container.querySelector('#interval-custom').textContent, '2 day');
    });
  });

  describe('mapStateToProps', () => {
    const makeState = (overrides = {}) => ({
      date: {
        interval: 3,
        customInterval: null,
        customDelta: 1,
        customSelected: false,
        autoSelected: false,
        ...overrides,
      },
    });

    it('maps interval from date.interval', () => {
      assert.equal(capturedMapState(makeState({ interval: 2 })).interval, 2);
    });

    it('maps customInterval from date.customInterval', () => {
      assert.equal(capturedMapState(makeState({ customInterval: 4 })).customInterval, 4);
    });

    it('maps customDelta from date.customDelta', () => {
      assert.equal(capturedMapState(makeState({ customDelta: 7 })).customDelta, 7);
    });

    it('maps customSelected from date.customSelected', () => {
      assert.equal(capturedMapState(makeState({ customSelected: true })).customSelected, true);
    });

    it('maps autoSelected from date.autoSelected', () => {
      assert.equal(capturedMapState(makeState({ autoSelected: true })).autoSelected, true);
    });
  });

  describe('mapDispatchToProps', () => {
    it('toggleCustomModal dispatches toggleCustomModalAction', () => {
      const dispatch = mock.fn();
      const { toggleCustomModal } = capturedMapDispatch(dispatch);
      toggleCustomModal(true, 'TIMELINE_CUSTOM');
      assertCalledWith(dispatch, match.objectContaining({ type: 'TOGGLE_CUSTOM_MODAL' }));
    });

    it('selectInterval dispatches selectIntervalAction', () => {
      const dispatch = mock.fn();
      const { selectInterval } = capturedMapDispatch(dispatch);
      selectInterval(1, 3, false, false);
      assertCalledWith(dispatch, match.objectContaining({ type: 'SELECT_INTERVAL' }));
    });
  });
});
