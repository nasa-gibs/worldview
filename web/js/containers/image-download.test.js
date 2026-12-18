/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, esModule, useFakeTimers } from '#test/mock';
import { render, act } from '@testing-library/react';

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
mock.module('../components/image-download/image-download-panel', {
  cache: true,
  exports: {
    default: (props) => {
      mockPanelProps = props;
      return <div data-testid="image-download-panel" />;
    },
  },
});
mock.module('../components/util/image-crop', {
  cache: true,
  exports: {
    default: (props) => {
      mockCropProps = props;
      return <div data-testid="crop" />;
    },
  },
});
mock.module('./error-boundary', {
  cache: true,
  exports: { default: ({ children }) => <div>{children}</div> },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    transform: mock.fn((coord) => coord),
  },
});
mock.module('../modules/image-download/util', {
  cache: true,
  exports: {
    getAlertMessageIfCrossesDateline: mock.fn(() => 'dateline-message'),
    imageUtilCalculateResolution: mock.fn(() => '500m'),
    imageUtilGetPixelValuesFromCoords: mock.fn(() => ({
      x: 10, y: 20, x2: 110, y2: 120,
    })),
  },
});
mock.module('../util/util', {
  cache: true,
  exports: esModule({
    default: {
      formatCoordinate: mock.fn((coord) => `fmt(${coord.join(',')})`),
    },
  }),
});
mock.module('../modules/layers/selectors', {
  cache: true,
  exports: {
    getLayers: mock.fn(() => ['layer1']),
    subdailyLayersActive: mock.fn(() => false),
  },
});
mock.module('../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => new Date('2021-01-01T00:00:00Z')),
  },
});
mock.module('../modules/modal/actions', {
  cache: true,
  exports: {
    onToggle: mock.fn(() => ({ type: 'MODAL_TOGGLE' })),
  },
});
mock.module('../modules/image-download/actions', {
  cache: true,
  exports: {
    onPanelChange: mock.fn((type, value) => ({ type: 'PANEL_CHANGE', panelType: type, value })),
    updateBoundaries: mock.fn((obj) => ({ type: 'UPDATE_BOUNDARIES', obj })),
  },
});
mock.module('../components/location-search/util', {
  cache: true,
  exports: {
    getNormalizedCoordinate: mock.fn((coord) => coord),
  },
});

let capturedMapState;

let capturedMapDispatch;

let mockPanelProps = null;

let mockCropProps = null;

const ImageDownloadContainer = require('./image-download').default;

const { getLayers: getLayersSelector } = require('../modules/layers/selectors');

const { onToggle } = require('../modules/modal/actions');

const {
  onPanelChange: onPanelChangeAction,
  updateBoundaries,
} = require('../modules/image-download/actions');

const makeMapUi = () => ({
  selected: {
    getCoordinateFromPixel: mock.fn(([x, y]) => [x / 10, y / 10]),
    getView: mock.fn(() => ({
      getZoom: mock.fn(() => 4),
      calculateExtent: mock.fn(() => [0, 0, 100, 100]),
      getCenter: mock.fn(() => [0, 0]),
    })),
    getSize: mock.fn(() => [1024, 768]),
  },
});

const defaultProps = {
  closeModal: mock.fn(),
  fileType: 'image/jpeg',
  map: { ui: makeMapUi() },
  onBoundaryChange: mock.fn(),
  onPanelChange: mock.fn(),
  proj: {
    id: 'geographic',
    selected: { crs: 'EPSG:4326', resolutions: [1, 2, 3] },
  },
  url: 'http://snapshot.test',
  date: new Date('2021-01-01T00:00:00Z'),
  getLayers: mock.fn(() => []),
  hasSubdailyLayers: false,
  isWorldfile: false,
  markerCoordinates: [],
  resolution: '250m',
  screenHeight: 800,
  screenWidth: 1200,
  boundaries: null,
};

const renderComponent = (props = {}) => render(
  <ImageDownloadContainer {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
  mockPanelProps = null;
  mockCropProps = null;
});

describe('ImageDownloadContainer render', () => {
  it('renders panel and crop with default boundaries centered on screen', () => {
    renderComponent();
    assert.notEqual(mockPanelProps, null);
    assert.notEqual(mockCropProps, null);
    // default boundaries: x=500, y=300, x2=700, y2=500
    assert.equal(mockCropProps.x, 500);
    assert.equal(mockCropProps.y, 300);
    assert.equal(mockCropProps.width, 200);
    assert.equal(mockCropProps.height, 200);
    assert.equal(mockPanelProps.resolution, '250m');
    assert.equal(mockPanelProps.datelineMessage, 'dateline-message');
  });

  it('uses provided boundaries when present', () => {
    renderComponent({
      boundaries: {
        x: 1, y: 2, x2: 11, y2: 22,
      },
    });
    assert.equal(mockCropProps.x, 1);
    assert.equal(mockCropProps.width, 10);
  });

  it('calculates resolution when none is set', () => {
    renderComponent({ resolution: null });
    assert.equal(mockPanelProps.resolution, '500m');
  });

  it('uses polar file types and resolutions for non-geographic projections', () => {
    renderComponent({
      proj: { id: 'arctic', selected: { crs: 'EPSG:3413', resolutions: [1] } },
    });
    assert.notEqual(mockPanelProps.fileTypes, undefined);
    assert.notEqual(mockPanelProps.resolutions, undefined);
  });

  it('onLatLongChange updates boundaries and calls debounced update', () => {
    useFakeTimers();
    renderComponent();
    act(() => {
      mockPanelProps.onLatLongChange([0, 0, 10, 10]);
    });
    assert.equal(mockCropProps.x, 10);
    assert.equal(mockCropProps.y, 20);
    act(() => { mock.timers.tick(250); });
    assertCalledWith(defaultProps.onBoundaryChange, {
      x: 10, y: 20, x2: 110, y2: 120,
    });
    mock.timers.reset();
  });

  it('onBoundaryChange (crop) converts width/height and updates lat/long state', () => {
    useFakeTimers();
    renderComponent();
    act(() => {
      mockCropProps.onChange({
        x: 100, y: 200, width: 50, height: 60,
      });
    });
    assert.equal(mockCropProps.x, 100);
    assert.equal(mockCropProps.width, 50);
    act(() => { mock.timers.tick(250); });
    assertCalledWith(defaultProps.onBoundaryChange, {
      x: 100, y: 200, x2: 150, y2: 260,
    });
    mock.timers.reset();
  });
});

describe('mapStateToProps', () => {
  const makeState = (configFeatures = {}) => ({
    config: { features: configFeatures },
    proj: { id: 'geographic', selected: { crs: 'EPSG:4326' } },
    screenSize: { screenWidth: 1440, screenHeight: 900 },
    locationSearch: { coordinates: [5, 6] },
    map: { ui: makeMapUi() },
    imageDownload: {
      isWorldfile: true,
      fileType: 'image/png',
      resolution: '1km',
      boundaries: { x: 0, y: 0, x2: 5, y2: 5 },
    },
  });

  it('maps image download state with the default snapshot URL', () => {
    const result = capturedMapState(makeState());
    assert.equal(result.url, 'http://localhost:3002/api/v1/snapshot');
    assert.equal(result.isWorldfile, true);
    assert.equal(result.fileType, 'image/png');
    assert.equal(result.resolution, '1km');
    assert.equal(result.screenWidth, 1440);
    assert.deepEqual(result.markerCoordinates, [5, 6]);
  });

  it('uses configured imageDownload URL when present', () => {
    const result = capturedMapState(makeState({ imageDownload: { url: 'https://wvs.earthdata.nasa.gov/api/v1/snapshot' } }));
    assert.equal(result.url, 'https://wvs.earthdata.nasa.gov/api/v1/snapshot');
  });

  it('getLayers invokes the layers selector with reverse and renderable', () => {
    const state = makeState();
    const result = capturedMapState(state);
    result.getLayers();
    assertCalledWith(getLayersSelector, state, { reverse: true, renderable: true });
  });
});

describe('mapDispatchToProps', () => {
  let dispatch;
  let props;
  beforeEach(() => {
    dispatch = mock.fn();
    props = capturedMapDispatch(dispatch);
  });

  it('onClose dispatches modal toggle', () => {
    props.onClose();
    assert.ok(onToggle.mock.callCount() > 0);
    assertCalledWith(dispatch, { type: 'MODAL_TOGGLE' });
  });

  it('onPanelChange dispatches the panel change action', () => {
    props.onPanelChange('fileType', 'image/png');
    assertCalledWith(onPanelChangeAction, 'fileType', 'image/png');
  });

  it('onBoundaryChange dispatches updateBoundaries', () => {
    const bounds = { x: 1 };
    props.onBoundaryChange(bounds);
    assertCalledWith(updateBoundaries, bounds);
  });
});
