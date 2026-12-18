/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertHasClass } from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render, waitFor } from '@testing-library/react';

mock.module('./coverage-line', {
  cache: true,
  exports: {
    default: function MockCoverageLine({
      lineType, id, startDate, endDate, color, options, axisWidth,
      positionTransformX, layerPeriod, index,
    }) {
      return (
        <div
          data-testid={`coverage-line-${index}`}
          data-line-type={lineType}
          data-id={id}
          data-start={startDate}
          data-end={String(endDate)}
          data-color={color}
          data-axis-width={String(axisWidth)}
          data-position-transform={String(positionTransformX)}
          data-layer-period={layerPeriod}
          data-options-count={String(options.length)}
        />
      );
    },
  },
});

const { default: CoverageItemContainer } = require('./coverage-item-container');

const defaultLayer = {
  id: 'layer-abc',
  startDate: '2020-01-01',
  endDate: '2020-12-31',
  visible: true,
  dateRanges: [],
};

const defaultProps = {
  axisWidth: 800,
  backDate: '2020-12-31',
  frontDate: '2020-01-01',
  layer: defaultLayer,
  layerPeriod: 'day',
  positionTransformX: 50,
  needDateRangeBuilt: false,
  getLayerItemStyles: mock.fn(() => ({ lineBackgroundColor: '#ff0000' })),
  getMatchingCoverageLineDimensions: mock.fn(() => [{ visible: true }]),
  getMaxEndDate: mock.fn(() => new Date('2020-12-31')),
  getDatesInDateRange: mock.fn(() => []),
  getRangeDateEndWithAddedInterval: mock.fn(() => new Date('2020-02-01')),
};

const renderComponent = (props = {}) => render(
  <CoverageItemContainer {...defaultProps} {...props} />,
);

describe('CoverageItemContainer', () => {
  beforeEach(() => {
    clearAllMocks();
    defaultProps.getLayerItemStyles.mock.mockImplementation(returns({ lineBackgroundColor: '#ff0000' }));
    defaultProps.getMatchingCoverageLineDimensions.mock.mockImplementation(
      returns([{ visible: true }]),
    );
    defaultProps.getMaxEndDate.mock.mockImplementation(returns(new Date('2020-12-31')));
    defaultProps.getDatesInDateRange.mock.mockImplementation(returns([]));
    defaultProps.getRangeDateEndWithAddedInterval.mock.mockImplementation(returns(new Date('2020-02-01')));
  });

  describe('rendering — single line (needDateRangeBuilt=false)', () => {
    it('renders outer div with layer-coverage-line class', () => {
      const { container } = renderComponent();
      assertHasClass(container.firstChild, 'layer-coverage-line');
    });

    it('applies axisWidth to container style', () => {
      const { container } = renderComponent({ axisWidth: 600 });
      assert.equal(container.firstChild.style.width, '600px');
    });

    it('renders svg with layer-coverage-line-svg class', () => {
      const { container } = renderComponent();
      assertHasClass(container.querySelector('svg'), 'layer-coverage-line-svg');
    });

    it('sets svg width from axisWidth', () => {
      const { container } = renderComponent({ axisWidth: 700 });
      assert.equal(container.querySelector('svg').getAttribute('width'), '700px');
    });

    it('renders a single CoverageLine with lineType SINGLE', () => {
      const { getByTestId } = renderComponent();
      assert.equal(getByTestId('coverage-line-layer-abc-0').dataset.lineType, 'SINGLE');
    });

    it('passes layer startDate and endDate to single CoverageLine', () => {
      const layer = { ...defaultLayer, startDate: '2019-01-01', endDate: '2021-12-31' };
      const { getByTestId } = renderComponent({ layer });
      const el = getByTestId('coverage-line-layer-abc-0');
      assert.equal(el.dataset.start, '2019-01-01');
      assert.equal(el.dataset.end, '2021-12-31');
    });

    it('passes lineBackgroundColor from getLayerItemStyles as color', () => {
      defaultProps.getLayerItemStyles.mock.mockImplementation(returns({ lineBackgroundColor: '#00ff00' }));
      const { getByTestId } = renderComponent();
      assert.equal(getByTestId('coverage-line-layer-abc-0').dataset.color, '#00ff00');
    });

    it('passes axisWidth to single CoverageLine', () => {
      const { getByTestId } = renderComponent({ axisWidth: 400 });
      assert.equal(getByTestId('coverage-line-layer-abc-0').dataset.axisWidth, '400');
    });

    it('passes positionTransformX to single CoverageLine', () => {
      const { getByTestId } = renderComponent({ positionTransformX: 123 });
      assert.equal(getByTestId('coverage-line-layer-abc-0').dataset.positionTransform, '123');
    });

    it('passes layerPeriod to single CoverageLine', () => {
      const { getByTestId } = renderComponent({ layerPeriod: 'month' });
      assert.equal(getByTestId('coverage-line-layer-abc-0').dataset.layerPeriod, 'month');
    });

    it('calls getLayerItemStyles with layer visible and id', () => {
      const getLayerItemStyles = mock.fn(() => ({ lineBackgroundColor: '#abc' }));
      renderComponent({ getLayerItemStyles });
      assertCalledWith(getLayerItemStyles, true, 'layer-abc');
    });

    it('calls getMatchingCoverageLineDimensions with layer for single mode', () => {
      const getMatchingCoverageLineDimensions = mock.fn(() => [{ visible: true }]);
      renderComponent({ getMatchingCoverageLineDimensions });
      assertCalledWith(getMatchingCoverageLineDimensions, defaultLayer);
    });

    it('filters out invisible dimensions for single line', () => {
      defaultProps.getMatchingCoverageLineDimensions.mock.mockImplementation(returns([
        { visible: true },
        { visible: false },
        { visible: true },
      ]));
      const { getByTestId } = renderComponent();
      assert.equal(getByTestId('coverage-line-layer-abc-0').dataset.optionsCount, '2');
    });
  });

  describe('componentDidMount — needDateRangeBuilt=false', () => {
    it('does not call getDatesInDateRange when needDateRangeBuilt is false', () => {
      const getDatesInDateRange = mock.fn();
      renderComponent({ needDateRangeBuilt: false, getDatesInDateRange });
      assert.equal(getDatesInDateRange.mock.callCount(), 0);
    });

    it('does not call getMaxEndDate when needDateRangeBuilt is false', () => {
      const getMaxEndDate = mock.fn();
      renderComponent({ needDateRangeBuilt: false, getMaxEndDate });
      assert.equal(getMaxEndDate.mock.callCount(), 0);
    });
  });

  describe('componentDidMount — needDateRangeBuilt=true', () => {
    const dateInRange = new Date('2020-06-15');
    const singleRange = [{
      startDate: '2020-01-01',
      endDate: '2020-12-31',
      dateInterval: '1',
    }];

    it('calls getDatesInDateRange on mount', () => {
      const getDatesInDateRange = mock.fn(() => []);
      const layer = { ...defaultLayer, dateRanges: singleRange };
      renderComponent({ needDateRangeBuilt: true, layer, getDatesInDateRange });
      assert.equal(getDatesInDateRange.mock.callCount(), 1);
    });

    it('calls getMaxEndDate with layer and isLastInRange=true for single range', () => {
      const getMaxEndDate = mock.fn(() => new Date('2020-12-31'));
      const layer = { ...defaultLayer, dateRanges: singleRange };
      renderComponent({ needDateRangeBuilt: true, layer, getMaxEndDate });
      assertCalledWith(getMaxEndDate, layer, true);
    });

    it('renders MULTI CoverageLines for dates within range', async () => {
      const getDatesInDateRange = mock.fn(() => [dateInRange]);
      const layer = { ...defaultLayer, dateRanges: singleRange };
      const { getByTestId } = renderComponent({
        needDateRangeBuilt: true, layer, getDatesInDateRange,
      });
      await waitFor(() => {
        assert.equal(getByTestId('coverage-line-layer-abc-0').dataset.lineType, 'MULTI');
      });
    });

    it('renders no MULTI CoverageLines when all dates fall outside range', () => {
      const outOfRange = new Date('2019-01-01');
      const getDatesInDateRange = mock.fn(() => [outOfRange]);
      const layer = { ...defaultLayer, dateRanges: singleRange };
      const { container } = renderComponent({
        needDateRangeBuilt: true, layer, getDatesInDateRange,
      });
      assert.equal(container.querySelectorAll('[data-line-type="MULTI"]').length, 0);
    });

    it('renders no CoverageLines when dateRanges is empty', () => {
      const layer = { ...defaultLayer, dateRanges: [] };
      const { container } = renderComponent({ needDateRangeBuilt: true, layer });
      assert.equal(container.querySelectorAll('[data-line-type="MULTI"]').length, 0);
    });

    it('passes isLastInRange=false for non-last and true for last in multi-range', () => {
      const twoRanges = [
        { startDate: '2019-01-01', endDate: '2019-12-31', dateInterval: '1' },
        { startDate: '2020-01-01', endDate: '2020-12-31', dateInterval: '1' },
      ];
      const getMaxEndDate = mock.fn(() => new Date('2020-12-31'));
      const layer = { ...defaultLayer, dateRanges: twoRanges };
      renderComponent({ needDateRangeBuilt: true, layer, getMaxEndDate });
      assertCalledWith(getMaxEndDate, layer, false);
      assertCalledWith(getMaxEndDate, layer, true);
    });

    it('passes MULTI start date from itemRange.date', async () => {
      const getDatesInDateRange = mock.fn(() => [dateInRange]);
      const layer = { ...defaultLayer, dateRanges: singleRange };
      const { getByTestId } = renderComponent({
        needDateRangeBuilt: true, layer, getDatesInDateRange,
      });
      await waitFor(() => {
        assert.equal(getByTestId('coverage-line-layer-abc-0').dataset.start, dateInRange.toISOString());
      });
    });

    it('calls getRangeDateEndWithAddedInterval for each range item', async () => {
      const getDatesInDateRange = mock.fn(() => [dateInRange]);
      const getRangeDateEndWithAddedInterval = mock.fn(() => new Date('2020-07-01'));
      const layer = { ...defaultLayer, dateRanges: singleRange };
      renderComponent({
        needDateRangeBuilt: true, layer, getDatesInDateRange, getRangeDateEndWithAddedInterval,
      });
      await waitFor(() => {
        assert.equal(getRangeDateEndWithAddedInterval.mock.callCount(), 1);
        assertCalledWith(getRangeDateEndWithAddedInterval, layer, new Date(dateInRange.toISOString()), 'day', 1, undefined);
      });
    });

    it('uses dateInterval as numeric interval in getRangeDateEndWithAddedInterval', async () => {
      const rangeWith5Interval = [{ startDate: '2020-01-01', endDate: '2020-12-31', dateInterval: '5' }];
      const getDatesInDateRange = mock.fn(() => [dateInRange]);
      const getRangeDateEndWithAddedInterval = mock.fn(() => new Date('2020-06-20'));
      const layer = { ...defaultLayer, dateRanges: rangeWith5Interval };
      renderComponent({
        needDateRangeBuilt: true, layer, getDatesInDateRange, getRangeDateEndWithAddedInterval,
      });
      await waitFor(() => {
        assertCalledWith(getRangeDateEndWithAddedInterval, layer, match.any(Date), 'day', 5, undefined);
      });
    });

    it('calls getMatchingCoverageLineDimensions per MULTI range item', async () => {
      const getDatesInDateRange = mock.fn(() => [dateInRange]);
      const getMatchingCoverageLineDimensions = mock.fn(() => [{ visible: true }]);
      const layer = { ...defaultLayer, dateRanges: singleRange };
      renderComponent({
        needDateRangeBuilt: true,
        layer,
        getDatesInDateRange,
        getMatchingCoverageLineDimensions,
      });
      // once for the single MULTI item
      await waitFor(() => {
        assertCalledWith(
          getMatchingCoverageLineDimensions,
          layer,
          match.any(Date),
          match.any(Date),
        );
      });
    });

    it('filters invisible dimensions for MULTI range items', async () => {
      const getDatesInDateRange = mock.fn(() => [dateInRange]);
      const getMatchingCoverageLineDimensions = mock.fn(() => [
        { visible: true },
        { visible: false },
      ]);
      const layer = { ...defaultLayer, dateRanges: singleRange };
      const { getByTestId } = renderComponent({
        needDateRangeBuilt: true, layer, getDatesInDateRange, getMatchingCoverageLineDimensions,
      });
      await waitFor(() => {
        assert.equal(getByTestId('coverage-line-layer-abc-0').dataset.optionsCount, '1');
      });
    });

    it('deduplicates dates from overlapping ranges via object key overwrite', async () => {
      const duplicateDate = new Date('2020-06-15');
      const twoRanges = [
        { startDate: '2020-01-01', endDate: '2020-12-31', dateInterval: '1' },
        { startDate: '2020-01-01', endDate: '2020-12-31', dateInterval: '2' },
      ];
      // both ranges return the same date → key overwritten → only 1 entry
      const getDatesInDateRange = mock.fn(() => [duplicateDate]);
      const layer = { ...defaultLayer, dateRanges: twoRanges };
      const { container } = renderComponent({
        needDateRangeBuilt: true, layer, getDatesInDateRange,
      });
      await waitFor(() => {
        assert.equal(container.querySelectorAll('[data-line-type="MULTI"]').length, 1);
      });
    });
  });

  describe('componentDidUpdate', () => {
    const dateInRange = new Date('2020-06-15');
    const singleRange = [{
      startDate: '2020-01-01',
      endDate: '2020-12-31',
      dateInterval: '1',
    }];

    it('rebuilds date ranges when frontDate changes', () => {
      const getDatesInDateRange = mock.fn(() => []);
      const layer = { ...defaultLayer, dateRanges: singleRange };
      const { rerender } = renderComponent({
        needDateRangeBuilt: true,
        layer,
        getDatesInDateRange,
      });
      const callsBefore = getDatesInDateRange.mock.callCount();

      rerender(
        <CoverageItemContainer
          {...defaultProps}
          needDateRangeBuilt
          layer={layer}
          getDatesInDateRange={getDatesInDateRange}
          frontDate="2020-03-01"
        />,
      );
      assert.ok(getDatesInDateRange.mock.callCount() > callsBefore);
    });

    it('rebuilds date ranges when backDate changes', () => {
      const getDatesInDateRange = mock.fn(() => []);
      const layer = { ...defaultLayer, dateRanges: singleRange };
      const { rerender } = renderComponent({
        needDateRangeBuilt: true,
        layer,
        getDatesInDateRange,
      });
      const callsBefore = getDatesInDateRange.mock.callCount();

      rerender(
        <CoverageItemContainer
          {...defaultProps}
          needDateRangeBuilt
          layer={layer}
          getDatesInDateRange={getDatesInDateRange}
          backDate="2020-09-01"
        />,
      );
      assert.ok(getDatesInDateRange.mock.callCount() > callsBefore);
    });

    it('does not rebuild when neither frontDate nor backDate changes', () => {
      const getDatesInDateRange = mock.fn(() => []);
      const layer = { ...defaultLayer, dateRanges: singleRange };
      const { rerender } = renderComponent({
        needDateRangeBuilt: true,
        layer,
        getDatesInDateRange,
      });
      const callsBefore = getDatesInDateRange.mock.callCount();

      rerender(
        <CoverageItemContainer
          {...defaultProps}
          needDateRangeBuilt
          layer={layer}
          getDatesInDateRange={getDatesInDateRange}
          layerPeriod="month"
        />,
      );
      assert.equal(getDatesInDateRange.mock.callCount(), callsBefore);
    });

    it('does not rebuild when date changes but needDateRangeBuilt is false', () => {
      const getDatesInDateRange = mock.fn(() => []);
      const layer = { ...defaultLayer, dateRanges: singleRange };
      const { rerender } = renderComponent({
        needDateRangeBuilt: false,
        layer,
        getDatesInDateRange,
      });

      rerender(
        <CoverageItemContainer
          {...defaultProps}
          needDateRangeBuilt={false}
          layer={layer}
          getDatesInDateRange={getDatesInDateRange}
          frontDate="2020-03-01"
        />,
      );
      assert.equal(getDatesInDateRange.mock.callCount(), 0);
    });

    it('reflects updated layerDateRanges in render after frontDate change', async () => {
      const getDatesInDateRange = mock.fn(() => []);
      const layer = { ...defaultLayer, dateRanges: singleRange };
      const { rerender, container } = renderComponent({
        needDateRangeBuilt: true, layer, getDatesInDateRange,
      });
      assert.equal(container.querySelectorAll('[data-line-type="MULTI"]').length, 0);

      getDatesInDateRange.mock.mockImplementation(returns([dateInRange]));
      rerender(
        <CoverageItemContainer
          {...defaultProps}
          needDateRangeBuilt
          layer={layer}
          getDatesInDateRange={getDatesInDateRange}
          frontDate="2020-03-01"
        />,
      );
      await waitFor(() => {
        assert.equal(container.querySelectorAll('[data-line-type="MULTI"]').length, 1);
      });
    });
  });
});
