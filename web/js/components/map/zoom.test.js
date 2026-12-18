import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertDisabled, assertEnabled, assertHasClass, assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

mock.module('../../map/util', {
  cache: true,
  exports: {
    mapUtilZoomAction: mock.fn(),
  },
});
mock.module('../util/hover-tooltip', { cache: true, exports: { default: () => null } });
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => null,
  },
});
mock.module('react-redux', {
  cache: true,
  exports: {
    connect: (mapStateToProps) => {
      globalThis.zoomMapStateToProps = mapStateToProps;
      return (Component) => Component;
    },
  },
});

const { default: Zoom } = require('./zoom');
const { mapUtilZoomAction } = require('../../map/util');

const makeMap = (zoom = 5) => ({
  getView: () => ({
    getZoom: () => zoom,
    animate: mock.fn(),
  }),
});

const renderZoom = ({
  map = makeMap(5),
  zoomLevel = 5,
  numZoomLevels = 10,
  isDistractionFreeModeActive = false,
  isMobile = false,
  isChartingActive = false,
} = {}) => render(
  <Zoom
    map={map}
    zoomLevel={zoomLevel}
    numZoomLevels={numZoomLevels}
    isDistractionFreeModeActive={isDistractionFreeModeActive}
    isMobile={isMobile}
    isChartingActive={isChartingActive}
  />,
);

describe('Zoom component', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  describe('rendering', () => {
    it('renders zoom in and zoom out buttons', () => {
      const { getByLabelText } = renderZoom();
      assertInDocument(getByLabelText('Zoom in view'));
      assertInDocument(getByLabelText('Zoom out view'));
    });

    it('returns null when map is not provided', () => {
      const { container } = renderZoom({ map: null });
      assert.equal(container.firstChild, null);
    });

    it('returns null when distraction free mode is active', () => {
      const { container } = renderZoom({ isDistractionFreeModeActive: true });
      assert.equal(container.firstChild, null);
    });

    it('returns null when charting mode is active', () => {
      const { container } = renderZoom({ isChartingActive: true });
      assert.equal(container.firstChild, null);
    });

    it('uses mobile class when isMobile is true', () => {
      const { container } = renderZoom({ isMobile: true });
      assertHasClass(container.firstChild, 'wv-zoom-buttons-mobile');
    });

    it('uses desktop class when isMobile is false', () => {
      const { container } = renderZoom({ isMobile: false });
      assertHasClass(container.firstChild, 'wv-zoom-buttons');
    });
  });

  describe('disabled states', () => {
    it('disables zoom in button when at max zoom level', () => {
      const { getByLabelText } = renderZoom({ zoomLevel: 10, numZoomLevels: 10 });
      assertDisabled(getByLabelText('Zoom in view'));
    });

    it('disables zoom out button when at zoom level 0', () => {
      const { getByLabelText } = renderZoom({ zoomLevel: 0 });
      assertDisabled(getByLabelText('Zoom out view'));
    });

    it('does not disable zoom in button below max zoom', () => {
      const { getByLabelText } = renderZoom({ zoomLevel: 5, numZoomLevels: 10 });
      assertEnabled(getByLabelText('Zoom in view'));
    });

    it('does not disable zoom out button above zoom 0', () => {
      const { getByLabelText } = renderZoom({ zoomLevel: 1 });
      assertEnabled(getByLabelText('Zoom out view'));
    });
  });

  describe('click handlers', () => {
    it('calls mapUtilZoomAction with +1 when zoom in is clicked', () => {
      const map = makeMap(5);
      const { getByLabelText } = renderZoom({ map });
      fireEvent.click(getByLabelText('Zoom in view'));
      assertCalledWith(mapUtilZoomAction, map, 1);
    });

    it('calls mapUtilZoomAction with -1 when zoom out is clicked', () => {
      const map = makeMap(5);
      const { getByLabelText } = renderZoom({ map });
      fireEvent.click(getByLabelText('Zoom out view'));
      assertCalledWith(mapUtilZoomAction, map, -1);
    });

    it('does not call mapUtilZoomAction when zoom in is disabled', () => {
      const map = makeMap(10);
      const { getByLabelText } = renderZoom({ map, zoomLevel: 10, numZoomLevels: 10 });
      fireEvent.click(getByLabelText('Zoom in view'));
      assert.equal(mapUtilZoomAction.mock.callCount(), 0);
    });

    it('does not call mapUtilZoomAction when zoom out is disabled', () => {
      const map = makeMap(0);
      const { getByLabelText } = renderZoom({ map, zoomLevel: 0 });
      fireEvent.click(getByLabelText('Zoom out view'));
      assert.equal(mapUtilZoomAction.mock.callCount(), 0);
    });
  });

  describe('mouse move event', () => {
    it('stops propagation on mouse move over zoom in button', () => {
      const { getByLabelText } = renderZoom();
      const event = new MouseEvent('mousemove', { bubbles: true });
      const stopPropagation = mock.method(event, 'stopPropagation');
      getByLabelText('Zoom in view').dispatchEvent(event);
      assert.ok(stopPropagation.mock.callCount() > 0);
    });

    it('stops propagation on mouse move over zoom out button', () => {
      const { getByLabelText } = renderZoom();
      const event = new MouseEvent('mousemove', { bubbles: true });
      const stopPropagation = mock.method(event, 'stopPropagation');
      getByLabelText('Zoom out view').dispatchEvent(event);
      assert.ok(stopPropagation.mock.callCount() > 0);
    });
  });

  describe('mapStateToProps', () => {
    const makeState = (overrides = {}) => ({
      screenSize: { isMobileDevice: true },
      map: { ui: { selected: makeMap(7) } },
      proj: { selected: { numZoomLevels: 12 } },
      ui: { isDistractionFreeModeActive: true },
      charting: { active: false },
      ...overrides,
    });

    it('maps the selected map and derived zoom state', () => {
      const state = makeState();
      const props = globalThis.zoomMapStateToProps(state);
      assert.equal(props.map, state.map.ui.selected);
      assert.equal(props.zoomLevel, 7);
      assert.equal(props.numZoomLevels, 12);
      assert.equal(props.isDistractionFreeModeActive, true);
      assert.equal(props.isMobile, true);
      assert.equal(props.isChartingActive, false);
    });

    it('returns a null zoom level when no map is selected', () => {
      const state = makeState({ map: { ui: { selected: null } } });
      const props = globalThis.zoomMapStateToProps(state);
      assert.equal(props.map, null);
      assert.equal(props.zoomLevel, null);
    });
  });
});
