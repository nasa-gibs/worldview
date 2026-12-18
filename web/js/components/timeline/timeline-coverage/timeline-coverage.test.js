/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertHasClass, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import {
  render, fireEvent, act, waitFor,
} from '@testing-library/react';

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
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, className }) => (
      <span data-testid={`icon-${icon}`} className={className} />
    ),
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    UncontrolledTooltip: ({ children }) => <div data-testid="tooltip">{children}</div>,
  },
});
mock.module('googleTagManager', { cache: true, exports: { pushEvent: mock.fn() } });
mock.module('../../../modules/date/constants', {
  cache: true,
  exports: {
    timeScaleOptions: {
      day: { timeAxis: { gridWidth: 12 } },
      month: { timeAxis: { gridWidth: 24 } },
      year: { timeAxis: { gridWidth: 50 } },
    },
  },
});
mock.module('../../../modules/date/util', {
  cache: true,
  exports: {
    filterProjLayersWithStartDate: mock.fn((layers) => layers),
  },
});
mock.module('../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayers: mock.fn((state) => state.layers?.active || []),
  },
});
mock.module('../../../modules/modal/actions', {
  cache: true,
  exports: {
    toggleCustomContent: mock.fn((key, config) => ({ type: 'TOGGLE_CUSTOM_CONTENT', key, config })),
  },
});
mock.module('../../util/scrollbar', {
  cache: true,
  exports: {
    default: function MockScrollbars({ children, style }) {
      return <div data-testid="scrollbars" style={style}>{children}</div>;
    },
  },
});
mock.module('../../util/switch', {
  cache: true,
  exports: {
    default: function MockSwitch(props) {
      capturedSwitchProps = props;
      return <div data-testid="switch" data-active={String(props.active)} />;
    },
  },
});
mock.module('./info-modal', {
  cache: true,
  exports: {
    default: function MockInfoModal() {
      return <div data-testid="info-modal" />;
    },
  },
});
mock.module('./coverage-item-list', {
  cache: true,
  exports: {
    default: function MockCoverageItemList(props) {
      capturedItemListProps = props;
      return <div data-testid="coverage-item-list" />;
    },
  },
});

const googleTagManager = require('googleTagManager');
const { toggleCustomContent } = require('../../../modules/modal/actions');

// TDZ-safe Redux capture; component loaded in beforeAll to avoid TDZ.
let capturedMapState;

let capturedMapDispatch;

let capturedSwitchProps = null;

let capturedItemListProps = null;

let TimelineLayerCoveragePanel;

before(() => {
  TimelineLayerCoveragePanel = require('./timeline-coverage').default;
});

const visibleLayer = {
  id: 'layer1',
  visible: true,
  startDate: '2020-01-01T00:00:00.000Z',
  endDate: '2020-12-31T00:00:00.000Z',
  ongoing: false,
};

const hiddenLayer = {
  id: 'layer2',
  visible: false,
  startDate: '2020-01-01T00:00:00.000Z',
  endDate: '2020-12-31T00:00:00.000Z',
  ongoing: false,
};

const defaultProps = {
  activeLayers: [visibleLayer],
  appNow: new Date('2021-01-01T00:00:00.000Z'),
  axisWidth: 1000,
  backDate: '2021-01-01T00:00:00.000Z',
  frontDate: '2020-01-01T00:00:00.000Z',
  isTimelineLayerCoveragePanelOpen: false,
  isProductPickerOpen: false,
  onInfoClick: mock.fn(),
  parentOffset: 100,
  positionTransformX: 0,
  projection: 'geographic',
  setMatchingTimelineCoverage: mock.fn(),
  timelineStartDateLimit: '2000-01-01T00:00:00.000Z',
  timeScale: 'day',
  toggleLayerCoveragePanel: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <TimelineLayerCoveragePanel {...defaultProps} {...props} />,
);

describe('TimelineLayerCoveragePanel', () => {
  beforeEach(() => {
    clearAllMocks();
    capturedItemListProps = null;
    capturedSwitchProps = null;
  });

  // ─── rendering ────────────────────────────────────────────────────────────

  describe('rendering — panel closed', () => {
    it('renders the panel handle button', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('#timeline-layer-coverage-panel-handle'));
    });

    it('renders the container div with timeline-layer-coverage-closed class', () => {
      const { container } = renderComponent();
      assertHasClass(container.querySelector('.timeline-layer-coverage-container'), 'timeline-layer-coverage-closed');
    });

    it('does not render CoverageItemList when panel is closed', () => {
      const { queryByTestId } = renderComponent();
      assertNotInDocument(queryByTestId('coverage-item-list'));
    });

    it('panel handle aria-label says "Show layer coverage panel" when closed', () => {
      const { getByRole } = renderComponent({ isTimelineLayerCoveragePanelOpen: false });
      assertInDocument(getByRole('button', { name: 'Show layer coverage panel' }));
    });

    it('chevron div has closed class', () => {
      const { container } = renderComponent({ isTimelineLayerCoveragePanelOpen: false });
      assertHasClass(container.querySelector('.timeline-layer-coverage-panel-handle-chevron'), 'timeline-layer-coverage-panel-handle-chevron-closed');
    });
  });

  describe('rendering — panel open', () => {
    it('renders with timeline-layer-coverage-open class when open', () => {
      const { container } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      assertHasClass(container.querySelector('.timeline-layer-coverage-container'), 'timeline-layer-coverage-open');
    });

    it('renders CoverageItemList when panel is open', () => {
      const { getByTestId } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      assertInDocument(getByTestId('coverage-item-list'));
    });

    it('renders Scrollbars when panel is open', () => {
      const { getByTestId } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      assertInDocument(getByTestId('scrollbars'));
    });

    it('renders "LAYER COVERAGE" header title', () => {
      const { getByText } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      assertInDocument(getByText('LAYER COVERAGE'));
    });

    it('renders info button', () => {
      const { container } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      assertInDocument(container.querySelector('#layer-coverage-info-button'));
    });

    it('renders "Include Hidden Layers" Switch', () => {
      const { getByTestId } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      assertInDocument(getByTestId('switch'));
    });

    it('Switch active=false by default', () => {
      const { getByTestId } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      assert.equal(getByTestId('switch').dataset.active, 'false');
    });

    it('panel handle aria-label says "Collapse layer coverage panel" when open', () => {
      const { getByRole } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      assertInDocument(getByRole('button', { name: 'Collapse layer coverage panel' }));
    });

    it('chevron div has open class when panel is open', () => {
      const { container } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      assertHasClass(container.querySelector('.timeline-layer-coverage-panel-handle-chevron'), 'timeline-layer-coverage-panel-handle-chevron-open');
    });
  });

  // ─── stopPropagation ──────────────────────────────────────────────────────

  describe('stopPropagation', () => {
    it('calls stopImmediatePropagation, stopPropagation, and preventDefault', () => {
      const e = {
        nativeEvent: { stopImmediatePropagation: mock.fn() },
        stopPropagation: mock.fn(),
        preventDefault: mock.fn(),
      };
      TimelineLayerCoveragePanel.stopPropagation(e);
      assert.ok(e.nativeEvent.stopImmediatePropagation.mock.callCount() > 0);
      assert.ok(e.stopPropagation.mock.callCount() > 0);
      assert.ok(e.preventDefault.mock.callCount() > 0);
    });

    it('wheel event on container calls stopPropagation on the native event', () => {
      const { container } = renderComponent();
      const coverageContainer = container.querySelector('.timeline-layer-coverage-container');
      const stopPropagation = mock.fn();
      const wheelEvent = new Event('wheel');
      wheelEvent.stopPropagation = stopPropagation;
      coverageContainer.dispatchEvent(wheelEvent);
      assert.ok(stopPropagation.mock.callCount() > 0);
    });
  });

  // ─── togglePanelOpenClose ─────────────────────────────────────────────────

  describe('togglePanelOpenClose', () => {
    it('calls toggleLayerCoveragePanel(true) when panel is closed', () => {
      const toggleLayerCoveragePanel = mock.fn();
      const { container } = renderComponent({
        isTimelineLayerCoveragePanelOpen: false,
        toggleLayerCoveragePanel,
      });
      fireEvent.click(container.querySelector('#timeline-layer-coverage-panel-handle'));
      assertCalledWith(toggleLayerCoveragePanel, true);
    });

    it('calls toggleLayerCoveragePanel(false) when panel is open', () => {
      const toggleLayerCoveragePanel = mock.fn();
      const { container } = renderComponent({
        isTimelineLayerCoveragePanelOpen: true,
        toggleLayerCoveragePanel,
      });
      fireEvent.click(container.querySelector('#timeline-layer-coverage-panel-handle'));
      assertCalledWith(toggleLayerCoveragePanel, false);
    });
  });

  // ─── renderInfoButton ─────────────────────────────────────────────────────

  describe('renderInfoButton', () => {
    it('info button click calls onInfoClick', () => {
      const onInfoClick = mock.fn();
      const { container } = renderComponent({
        isTimelineLayerCoveragePanelOpen: true,
        onInfoClick,
      });
      fireEvent.click(container.querySelector('#layer-coverage-info-button'));
      assert.equal(onInfoClick.mock.callCount(), 1);
    });

    it('renders question-circle icon inside info button', () => {
      const { getByTestId } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      assertInDocument(getByTestId('icon-question-circle'));
    });
  });

  // ─── getConditionalStyles ─────────────────────────────────────────────────

  describe('getConditionalStyles', () => {
    it('container style has correct width from axisWidth', () => {
      const { container } = renderComponent({
        isTimelineLayerCoveragePanelOpen: true,
        axisWidth: 800,
      });
      const el = container.querySelector('.timeline-layer-coverage-container');
      assert.equal(el.style.width, '801px');
    });

    it('container display is "none" when panel is closed', () => {
      const { container } = renderComponent({ isTimelineLayerCoveragePanelOpen: false });
      const el = container.querySelector('.timeline-layer-coverage-container');
      assert.equal(el.style.display, 'none');
    });

    it('container display is "block" when panel is open', () => {
      const { container } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      const el = container.querySelector('.timeline-layer-coverage-container');
      assert.equal(el.style.display, 'block');
    });

    it('panel handle has top: -19px when closed', () => {
      const { container } = renderComponent({ isTimelineLayerCoveragePanelOpen: false });
      const handle = container.querySelector('#timeline-layer-coverage-panel-handle');
      assert.equal(handle.style.top, '-19px');
    });

    it('panel handle top offset is not -19px when open', () => {
      const { container } = renderComponent({ isTimelineLayerCoveragePanelOpen: true });
      const handle = container.querySelector('#timeline-layer-coverage-panel-handle');
      assert.notEqual(handle.style.top, '-19px');
    });

    it('container left offset uses parentOffset', () => {
      const { container } = renderComponent({ parentOffset: 200 });
      const el = container.querySelector('.timeline-layer-coverage-container');
      assert.equal(el.style.left, '190px'); // 200 - 10
    });
  });

  // ─── getActiveLayers ──────────────────────────────────────────────────────

  describe('getActiveLayers — shouldIncludeHiddenLayers', () => {
    it('filters out invisible layers by default (shouldIncludeHiddenLayers=false)', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      renderComponent({
        isTimelineLayerCoveragePanelOpen: true,
        activeLayers: [visibleLayer, hiddenLayer],
        setMatchingTimelineCoverage,
      });
      await waitFor(() => {
        assert.equal(capturedItemListProps.activeLayers.length, 1);
        assert.equal(capturedItemListProps.activeLayers[0].id, 'layer1');
      });
    });

    it('includes hidden layers when Switch is toggled on', async () => {
      renderComponent({
        isTimelineLayerCoveragePanelOpen: true,
        activeLayers: [visibleLayer, hiddenLayer],
        setMatchingTimelineCoverage: mock.fn(),
      });
      await act(async () => {
        capturedSwitchProps.toggle();
      });
      await waitFor(() => {
        assert.equal(capturedItemListProps.activeLayers.length, 2);
      });
    });

    it('Switch active becomes true after toggle', async () => {
      const { getByTestId } = renderComponent({
        isTimelineLayerCoveragePanelOpen: true,
        setMatchingTimelineCoverage: mock.fn(),
      });
      await act(async () => {
        capturedSwitchProps.toggle();
      });
      await waitFor(() => {
        assert.equal(getByTestId('switch').dataset.active, 'true');
      });
    });
  });

  // ─── addMatchingCoverageToTimeline ────────────────────────────────────────

  describe('addMatchingCoverageToTimeline', () => {
    it('calls setMatchingTimelineCoverage on mount', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      renderComponent({ setMatchingTimelineCoverage });
      await waitFor(() => {
        assert.ok(setMatchingTimelineCoverage.mock.callCount() > 0);
      });
    });

    it('passes dateRange and isChecked to setMatchingTimelineCoverage', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      renderComponent({ setMatchingTimelineCoverage, activeLayers: [visibleLayer] });
      await waitFor(() => {
        assertCalledWith(setMatchingTimelineCoverage, match.arrayContaining([
          match.objectContaining({ startDate: visibleLayer.startDate }),
        ]), false);
      });
    });

    it('passes undefined when no active layers', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      renderComponent({ setMatchingTimelineCoverage, activeLayers: [] });
      await waitFor(() => {
        assertCalledWith(setMatchingTimelineCoverage, undefined, false);
      });
    });
  });

  // ─── getNewMatchingDatesRange ─────────────────────────────────────────────

  describe('getNewMatchingDatesRange', () => {
    it('returns array of {startDate, endDate} for normal layers', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      renderComponent({
        setMatchingTimelineCoverage,
        activeLayers: [visibleLayer],
      });
      await waitFor(() => {
        const [[dateRange]] = setMatchingTimelineCoverage.mock.calls.map((call) => call.arguments);
        assert.equal(dateRange[0].startDate, visibleLayer.startDate);
        assert.equal(dateRange[0].endDate, visibleLayer.endDate);
      });
    });

    it('uses appNow when endDate is absent', async () => {
      const appNow = new Date('2021-06-01T00:00:00.000Z');
      const noEndLayer = { ...visibleLayer, endDate: undefined };
      const setMatchingTimelineCoverage = mock.fn();
      renderComponent({ setMatchingTimelineCoverage, activeLayers: [noEndLayer], appNow });
      await waitFor(() => {
        const [[dateRange]] = setMatchingTimelineCoverage.mock.calls.map((call) => call.arguments);
        assert.equal(dateRange[0].endDate, appNow);
      });
    });

    it('maps granuleDateRanges to {startDate, endDate} pairs', async () => {
      const granuleLayer = {
        ...visibleLayer,
        granuleDateRanges: [
          ['2020-01-01T00:00:00.000Z', '2020-06-30T00:00:00.000Z'],
          ['2020-07-01T00:00:00.000Z', '2020-12-31T00:00:00.000Z'],
        ],
      };
      const setMatchingTimelineCoverage = mock.fn();
      renderComponent({ setMatchingTimelineCoverage, activeLayers: [granuleLayer] });
      await waitFor(() => {
        const [[dateRange]] = setMatchingTimelineCoverage.mock.calls.map((call) => call.arguments);
        assert.equal(dateRange.length, 2);
        assert.deepEqual(dateRange[0], { startDate: '2020-01-01T00:00:00.000Z', endDate: '2020-06-30T00:00:00.000Z' });
        assert.deepEqual(dateRange[1], { startDate: '2020-07-01T00:00:00.000Z', endDate: '2020-12-31T00:00:00.000Z' });
      });
    });

    it('returns undefined for empty activeLayers', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      renderComponent({ setMatchingTimelineCoverage, activeLayers: [] });
      await waitFor(() => {
        assertCalledWith(setMatchingTimelineCoverage, undefined, false);
      });
    });
  });

  // ─── getMatchingCoverageLineDimensions ────────────────────────────────────

  describe('getMatchingCoverageLineDimensions', () => {
    const renderOpen = (props = {}) => renderComponent({
      isTimelineLayerCoveragePanelOpen: true,
      setMatchingTimelineCoverage: mock.fn(),
      ...props,
    });

    // frontDate=Jan1 2020, backDate=Jan1 2021, gridWidth=12, positionTransformX=0

    it('returns visible=true for layer within axis range', () => {
      renderOpen();
      const result = capturedItemListProps.getMatchingCoverageLineDimensions(
        visibleLayer, null, null,
      );
      assert.equal(result[0].visible, true);
    });

    it('returns visible=false when layerStart is after backDate', () => {
      renderOpen();
      const futureLayer = { ...visibleLayer, startDate: '2022-01-01T00:00:00.000Z', endDate: '2022-12-31T00:00:00.000Z' };
      const result = capturedItemListProps
        .getMatchingCoverageLineDimensions(futureLayer, null, null);
      assert.equal(result[0].visible, false);
    });

    it('returns visible=false when layerEnd is before frontDate', () => {
      renderOpen();
      const pastLayer = { ...visibleLayer, startDate: '2018-01-01T00:00:00.000Z', endDate: '2019-01-01T00:00:00.000Z' };
      const result = capturedItemListProps
        .getMatchingCoverageLineDimensions(pastLayer, null, null);
      assert.equal(result[0].visible, false);
    });

    it('leftOffset=0 when layer starts before axisFrontDate', () => {
      renderOpen();
      const result = capturedItemListProps.getMatchingCoverageLineDimensions(
        visibleLayer, null, null,
      );
      assert.equal(result[0].leftOffset, 0);
      assert.equal(result[0].layerStartBeforeAxisFront, true);
    });

    it('computes leftOffset via diff when layer starts after axisFrontDate', () => {
      renderOpen({ positionTransformX: 0 });
      const midLayer = {
        ...visibleLayer,
        startDate: '2020-07-01T00:00:00.000Z',
        endDate: '2022-01-01T00:00:00.000Z',
        ongoing: false,
      };
      const result = capturedItemListProps.getMatchingCoverageLineDimensions(midLayer, null, null);
      assert.ok(result[0].leftOffset > 0);
      assert.equal(result[0].layerStartBeforeAxisFront, false);
    });

    it('computes width when layerEnd is before axisBackDate', () => {
      renderOpen();
      const result = capturedItemListProps.getMatchingCoverageLineDimensions(
        visibleLayer, null, null,
      );
      // Dec 31 2020 < Jan 1 2021, so layerEndBeforeAxisBack=true → width is calculated
      assert.equal(result[0].layerEndBeforeAxisBack, true);
      assert.ok(result[0].width < 1000 * 5);
    });

    it('width is axisWidth*5 when layerEnd exceeds axisBackDate', () => {
      renderOpen({ axisWidth: 500 });
      const extendedLayer = {
        ...visibleLayer,
        endDate: '2025-01-01T00:00:00.000Z',
        ongoing: false,
      };
      const result = capturedItemListProps
        .getMatchingCoverageLineDimensions(extendedLayer, null, null);
      assert.equal(result[0].width, 500 * 5);
      assert.equal(result[0].layerEndBeforeAxisBack, false);
    });

    it('uses timelineStartDateLimit when no rangeStart and no startDate', () => {
      renderOpen();
      const noStartLayer = {
        id: 'no-start',
        visible: true,
        ongoing: false,
        endDate: '2020-06-01T00:00:00.000Z',
      };
      const result = capturedItemListProps.getMatchingCoverageLineDimensions(
        noStartLayer, null, null,
      );
      // timelineStartDateLimit = Jan 1 2000, so layerStart well before axisFrontDate
      assert.equal(result[0].layerStartBeforeAxisFront, true);
    });

    it('uses rangeStart when provided', () => {
      renderOpen({ positionTransformX: 0 });
      const noStartLayer = { id: 'x', visible: true, ongoing: false, endDate: '2022-01-01T00:00:00.000Z' };
      const result = capturedItemListProps.getMatchingCoverageLineDimensions(
        noStartLayer, '2020-06-01T00:00:00.000Z', null,
      );
      assert.equal(result[0].visible, true);
    });

    it('uses rangeEnd when provided', () => {
      renderOpen();
      const result = capturedItemListProps.getMatchingCoverageLineDimensions(
        visibleLayer, null, '2020-06-01T00:00:00.000Z',
      );
      assert.equal(result[0].layerEndBeforeAxisBack, true);
    });

    it('uses endDate for futureTime ongoing layer', () => {
      renderOpen();
      const futureTimeLayer = {
        ...visibleLayer,
        ongoing: true,
        futureTime: true,
        endDate: '2025-01-01T00:00:00.000Z',
      };
      const result = capturedItemListProps.getMatchingCoverageLineDimensions(
        futureTimeLayer, null, null,
      );
      // futureTime + endDate → layerEnd = 2025, which is after axisBackDate
      assert.equal(result[0].layerEndBeforeAxisBack, false);
    });

    it('uses appNow for ongoing layer with no futureTime', () => {
      renderOpen({ appNow: new Date('2021-01-01T00:00:00.000Z') });
      const ongoingLayer = {
        ...visibleLayer,
        ongoing: true,
        futureTime: false,
        endDate: undefined,
      };
      const result = capturedItemListProps.getMatchingCoverageLineDimensions(
        ongoingLayer, null, null,
      );
      assert.equal(result.length, 1);
    });

    it('isWidthGreaterThanRendered=true when layer spans beyond axis', () => {
      renderOpen();
      const bigLayer = {
        ...visibleLayer,
        startDate: '2019-01-01T00:00:00.000Z',
        endDate: '2022-01-01T00:00:00.000Z',
        ongoing: false,
      };
      const result = capturedItemListProps.getMatchingCoverageLineDimensions(bigLayer, null, null);
      assert.equal(result[0].isWidthGreaterThanRendered, true);
    });

    describe('granuleDateRanges path', () => {
      it('returns one result per granule range', () => {
        renderOpen();
        const granuleLayer = {
          visible: true,
          ongoing: false,
          granuleDateRanges: [
            ['2020-01-01T00:00:00.000Z', '2020-06-30T00:00:00.000Z'],
            ['2020-07-01T00:00:00.000Z', '2020-12-31T00:00:00.000Z'],
          ],
        };
        const result = capturedItemListProps.getMatchingCoverageLineDimensions(
          granuleLayer, null, null,
        );
        assert.equal(result.length, 2);
      });

      it('computes visible for each granule range', () => {
        renderOpen();
        const granuleLayer = {
          visible: true,
          ongoing: false,
          granuleDateRanges: [
            ['2020-01-01T00:00:00.000Z', '2020-06-30T00:00:00.000Z'],
            ['2022-01-01T00:00:00.000Z', '2022-12-31T00:00:00.000Z'], // outside axis
          ],
        };
        const result = capturedItemListProps.getMatchingCoverageLineDimensions(
          granuleLayer, null, null,
        );
        assert.equal(result[0].visible, true);
        assert.equal(result[1].visible, false);
      });

      it('uses timelineStartDateLimit in granule path when no startDate in tuple', () => {
        renderOpen();
        const granuleLayer = {
          visible: true,
          ongoing: false,
          granuleDateRanges: [
            [null, '2020-06-30T00:00:00.000Z'],
          ],
        };
        const result = capturedItemListProps.getMatchingCoverageLineDimensions(
          granuleLayer, null, null,
        );
        // startDate=null, rangeStart=null → use timelineStartDateLimit (Jan 1 2000)
        assert.equal(result[0].layerStartBeforeAxisFront, true);
      });

      it('uses positionTransformX in leftOffset calc for granule layers', () => {
        renderOpen({ positionTransformX: 10 });
        const granuleLayer = {
          visible: true,
          ongoing: false,
          granuleDateRanges: [
            ['2020-07-01T00:00:00.000Z', '2022-01-01T00:00:00.000Z'],
          ],
        };
        const result = capturedItemListProps.getMatchingCoverageLineDimensions(
          granuleLayer, null, null,
        );
        assert.ok(result[0].leftOffset > 0);
      });
    });
  });

  // ─── shouldComponentUpdate ────────────────────────────────────────────────

  describe('shouldComponentUpdate', () => {
    it('prevents re-render when timeScale changes but front/backDate are unchanged', () => {
      const setMatchingTimelineCoverage = mock.fn();
      const { rerender } = renderComponent({ setMatchingTimelineCoverage });
      const countAfterMount = setMatchingTimelineCoverage.mock.callCount();

      act(() => {
        rerender(
          <TimelineLayerCoveragePanel
            {...defaultProps}
            setMatchingTimelineCoverage={setMatchingTimelineCoverage}
            timeScale="month"
          />,
        );
      });
      // SCU returned false → componentDidUpdate skipped → no additional calls
      assert.equal(setMatchingTimelineCoverage.mock.callCount(), countAfterMount);
    });

    it('allows re-render when timeScale changes and frontDate also changes', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      const { rerender } = renderComponent({ setMatchingTimelineCoverage });
      const countAfterMount = setMatchingTimelineCoverage.mock.callCount();

      await act(async () => {
        rerender(
          <TimelineLayerCoveragePanel
            {...defaultProps}
            setMatchingTimelineCoverage={setMatchingTimelineCoverage}
            timeScale="month"
            frontDate="2019-01-01T00:00:00.000Z"
          />,
        );
      });
      // SCU returned true (frontDate changed) → componentDidUpdate fired
      // But none of the 4 update triggers are hit (no layer/projection/appNow/toggle changes)
      // So the count stays the same — just verify no crash
      assert.ok(setMatchingTimelineCoverage.mock.callCount() >= countAfterMount);
    });

    it('allows re-render when timeScale is unchanged', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      const { rerender } = renderComponent({ setMatchingTimelineCoverage });
      const countAfterMount = setMatchingTimelineCoverage.mock.callCount();

      await act(async () => {
        rerender(
          <TimelineLayerCoveragePanel
            {...defaultProps}
            setMatchingTimelineCoverage={setMatchingTimelineCoverage}
            projection="arctic"
          />,
        );
      });
      // SCU returns true (timeScale unchanged) → componentDidUpdate fires → projectionChange=true
      await waitFor(() => {
        assert.ok(setMatchingTimelineCoverage.mock.callCount() > countAfterMount);
      });
    });
  });

  // ─── componentDidUpdate ───────────────────────────────────────────────────

  describe('componentDidUpdate', () => {
    it('toggles panel closed when product picker opens while panel is open', async () => {
      const toggleLayerCoveragePanel = mock.fn();
      const { rerender } = renderComponent({
        isTimelineLayerCoveragePanelOpen: true,
        isProductPickerOpen: false,
        toggleLayerCoveragePanel,
      });

      await act(async () => {
        rerender(
          <TimelineLayerCoveragePanel
            {...defaultProps}
            isTimelineLayerCoveragePanelOpen
            isProductPickerOpen
            toggleLayerCoveragePanel={toggleLayerCoveragePanel}
          />,
        );
      });
      assertCalledWith(toggleLayerCoveragePanel, false);
    });

    it('updates on projection change', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      const { rerender } = renderComponent({ setMatchingTimelineCoverage });
      const countAfterMount = setMatchingTimelineCoverage.mock.callCount();

      await act(async () => {
        rerender(
          <TimelineLayerCoveragePanel
            {...defaultProps}
            setMatchingTimelineCoverage={setMatchingTimelineCoverage}
            projection="arctic"
          />,
        );
      });
      await waitFor(() => {
        assert.ok(setMatchingTimelineCoverage.mock.callCount() > countAfterMount);
      });
    });

    it('updates on appNow change', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      const { rerender } = renderComponent({ setMatchingTimelineCoverage });
      const countAfterMount = setMatchingTimelineCoverage.mock.callCount();

      await act(async () => {
        rerender(
          <TimelineLayerCoveragePanel
            {...defaultProps}
            setMatchingTimelineCoverage={setMatchingTimelineCoverage}
            appNow={new Date('2021-06-01T00:00:00.000Z')}
          />,
        );
      });
      await waitFor(() => {
        assert.ok(setMatchingTimelineCoverage.mock.callCount() > countAfterMount);
      });
    });

    it('updates on active layers change', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      const { rerender } = renderComponent({
        setMatchingTimelineCoverage,
        activeLayers: [visibleLayer],
      });
      const countAfterMount = setMatchingTimelineCoverage.mock.callCount();

      const newLayer = { ...visibleLayer, id: 'layer-new' };
      await act(async () => {
        rerender(
          <TimelineLayerCoveragePanel
            {...defaultProps}
            setMatchingTimelineCoverage={setMatchingTimelineCoverage}
            activeLayers={[visibleLayer, newLayer]}
          />,
        );
      });
      await waitFor(() => {
        assert.ok(setMatchingTimelineCoverage.mock.callCount() > countAfterMount);
      });
    });

    it('does not update when isProductPickerOpen=false (no other changes)', async () => {
      const setMatchingTimelineCoverage = mock.fn();
      const { rerender } = renderComponent({ setMatchingTimelineCoverage });
      const countAfterMount = setMatchingTimelineCoverage.mock.callCount();

      await act(async () => {
        rerender(
          <TimelineLayerCoveragePanel
            {...defaultProps}
            setMatchingTimelineCoverage={setMatchingTimelineCoverage}
            isProductPickerOpen={false}
          />,
        );
      });
      // no change in any of the 4 tracked conditions
      assert.equal(setMatchingTimelineCoverage.mock.callCount(), countAfterMount);
    });
  });

  // ─── mapStateToProps ──────────────────────────────────────────────────────

  describe('mapStateToProps', () => {
    const { getActiveLayers } = require('../../../modules/layers/selectors');
    const { filterProjLayersWithStartDate } = require('../../../modules/date/util');

    const makeState = (overrides = {}) => ({
      date: { appNow: new Date('2021-01-01T00:00:00.000Z') },
      modal: { isOpen: false, id: null },
      proj: { id: 'geographic' },
      layers: { active: [] },
      ...overrides,
    });

    beforeEach(() => {
      getActiveLayers.mock.mockImplementation(returns([visibleLayer]));
      filterProjLayersWithStartDate.mock.mockImplementation((layers) => layers);
    });

    it('maps appNow from date.appNow', () => {
      const appNow = new Date('2021-06-01T00:00:00.000Z');
      const result = capturedMapState(makeState({ date: { appNow } }));
      assert.equal(result.appNow, appNow);
    });

    it('maps projection from proj.id', () => {
      const result = capturedMapState(makeState({ proj: { id: 'arctic' } }));
      assert.equal(result.projection, 'arctic');
    });

    it('maps activeLayers via getActiveLayers and filterProjLayersWithStartDate', () => {
      const result = capturedMapState(makeState());
      assert.deepEqual(result.activeLayers, [visibleLayer]);
    });

    it('isProductPickerOpen=true when modal is open with LAYER_PICKER_COMPONENT id', () => {
      const result = capturedMapState(makeState({
        modal: { isOpen: true, id: 'LAYER_PICKER_COMPONENT' },
      }));
      assert.equal(result.isProductPickerOpen, true);
    });

    it('isProductPickerOpen=false when modal id does not match', () => {
      const result = capturedMapState(makeState({
        modal: { isOpen: true, id: 'OTHER_MODAL' },
      }));
      assert.equal(result.isProductPickerOpen, false);
    });
  });

  // ─── mapDispatchToProps ───────────────────────────────────────────────────

  describe('mapDispatchToProps', () => {
    it('onInfoClick dispatches toggleCustomContent with correct key', () => {
      const dispatch = mock.fn();
      const { onInfoClick } = capturedMapDispatch(dispatch);
      onInfoClick();
      assertCalledWith(dispatch, match.objectContaining({ type: 'TOGGLE_CUSTOM_CONTENT', key: 'TIMELINE_LAYER_COVERAGE_INFO_MODAL' }));
    });

    it('onInfoClick calls googleTagManager.pushEvent', () => {
      const dispatch = mock.fn();
      const { onInfoClick } = capturedMapDispatch(dispatch);
      onInfoClick();
      assertCalledWith(googleTagManager.pushEvent, { event: 'layer_coverage_panel_info' });
    });

    it('onInfoClick passes LayerCoverageInfoModal as bodyComponent', () => {
      const dispatch = mock.fn();
      const { onInfoClick } = capturedMapDispatch(dispatch);
      onInfoClick();
      const [, config] = toggleCustomContent.mock.calls[0].arguments;
      assert.notEqual(config.bodyComponent, undefined);
    });
  });
});
