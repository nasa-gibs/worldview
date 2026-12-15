/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertNotCalledWith, match } from '#test/assert';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { clearAllMocks, esModule, mockImplementationOnce, rejects, resolves } from '#test/mock';
import { render, act } from '@testing-library/react';

const mockCreateGIF = mock.fn();

const mockCancel = mock.fn();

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
mock.module('../modules/animation/gifstream', {
  cache: true,
  exports: esModule({
    default: class MockGifStream {
      createGIF(...args) { mockCreateGIF(...args); }

      cancel(...args) { mockCancel(...args); }
    },
  }),
});
mock.module('../components/animation-widget/gif-panel', {
  cache: true,
  exports: {
    default: (props) => {
      mockGifPanelProps = props;
      return <div data-testid="gif-panel" />;
    },
  },
});
mock.module('../components/animation-widget/gif-post-creation', {
  cache: true,
  exports: {
    default: (props) => {
      mockGifResultsProps = props;
      return <div data-testid="gif-results" />;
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
mock.module('reactstrap', {
  cache: true,
  exports: {
    Modal: (props) => {
      mockModalProps = props;
      return <div data-testid="modal">{props.children}</div>;
    },
    ModalBody: ({ children }) => <div data-testid="modal-body">{children}</div>,
    ModalHeader: (props) => (
      <div data-testid="modal-header">
        {props.children}
        {props.close}
      </div>
    ),
    Progress: (props) => <div data-testid="progress" data-value={props.value} />,
    Spinner: () => <div data-testid="spinner" />,
  },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    transform: mock.fn((coord) => coord),
  },
});
mock.module('../util/util', {
  cache: true,
  exports: esModule({
    default: {
      formatCoordinate: mock.fn((coord) => `fmt(${coord.join(',')})`),
      warn: mock.fn(),
    },
  }),
});
mock.module('../modules/image-download/util', {
  cache: true,
  exports: {
    imageUtilCalculateResolution: mock.fn(() => '1km'),
    imageUtilGetCoordsFromPixelValues: mock.fn(() => [[0, 0], [10, 10]]),
    captureAnimationFrames: mock.fn(() => Promise.resolve([{ id: 'canvas-0' }, { id: 'canvas-1' }])),
    captureMapBackdrop: mock.fn(() => Promise.resolve('blob:backdrop')),
  },
});
mock.module('../modules/map/util', {
  cache: true,
  exports: {
    promiseImageryForTime: mock.fn(() => Promise.resolve()),
  },
});
mock.module('../modules/date/actions', {
  cache: true,
  exports: {
    selectDate: mock.fn((date) => ({ type: 'SELECT_DATE', date })),
  },
});
mock.module('../modules/date/selectors', {
  cache: true,
  exports: {
    getSelectedDate: mock.fn(() => new Date('2020-01-05T00:00:00Z')),
  },
});
mock.module('../modules/date/constants', {
  cache: true,
  exports: {
    TIME_SCALE_FROM_NUMBER: {
      1: 'year', 2: 'month', 3: 'day', 4: 'hour', 5: 'minute',
    },
  },
});
mock.module('../modules/animation/selectors', {
  cache: true,
  exports: esModule({
    default: mock.fn(() => [
      { date: new Date('2020-01-01T00:00:00Z'), text: 'a', delay: 100 },
      { date: new Date('2020-01-02T00:00:00Z'), text: 'b', delay: 100 },
    ]),
  }),
});
mock.module('../modules/animation/util', {
  cache: true,
  exports: {
    getStampProps: mock.fn(() => ({
      stampHeight: 30,
      dateStamp: {
        fontSize: 20, x: 5, y: 6, align: 'left',
      },
    })),
    svgToCanvas: mock.fn(() => ({ width: 100, height: 30 })),
    getNumberOfSteps: mock.fn(() => 12),
  },
});
mock.module('../modules/animation/actions', {
  cache: true,
  exports: {
    changeCropBounds: mock.fn((bounds) => ({ type: 'CHANGE_CROP_BOUNDS', bounds })),
  },
});
mock.module('../modules/layers/selectors', {
  cache: true,
  exports: {
    subdailyLayersActive: mock.fn(() => false),
  },
});
mock.module('../modules/date/util', {
  cache: true,
  exports: {
    formatDisplayDate: mock.fn((date) => `display-${date}`),
  },
});
mock.module('lodash', {
  cache: true,
  exports: {
    default: {
      ...require('lodash'),
      debounce: (fn) => fn,
    },
  },
});

let capturedMapState;

let capturedMapDispatch;

let mockGifPanelProps = null;

let mockGifResultsProps = null;

let mockCropProps = null;

let mockModalProps = null;

const Gif = require('./gif').default;

const getAnimationFrames = require('../modules/animation/selectors').default;

const { captureAnimationFrames, captureMapBackdrop } = require('../modules/image-download/util');

const { promiseImageryForTime } = require('../modules/map/util');

const { getStampProps, svgToCanvas, getNumberOfSteps } = require('../modules/animation/util');

const { changeCropBounds } = require('../modules/animation/actions');

const defaultProps = {
  boundaries: null,
  startDate: new Date('2020-01-01T00:00:00Z'),
  endDate: new Date('2020-01-10T00:00:00Z'),
  startDateStr: '2020 JAN 01',
  endDateStr: '2020 JAN 10',
  getFramesFunc: mock.fn(() => [
    { date: new Date('2020-01-01T00:00:00Z'), text: 'a', delay: 100 },
  ]),
  promiseImagery: mock.fn(() => Promise.resolve()),
  selectDate: mock.fn(),
  currentDate: new Date('2020-01-05T00:00:00Z'),
  increment: '1 day Between Frames',
  map: {
    ui: {
      selected: {
        getView: mock.fn(() => ({
          getZoom: mock.fn(() => 3),
          getCenter: mock.fn(() => [0, 0]),
        })),
        getTargetElement: mock.fn(() => document.createElement('div')),
        getCoordinateFromPixel: mock.fn(() => [0, 0]),
      },
    },
  },
  numberOfFrames: 12,
  onBoundaryChange: mock.fn(),
  onClose: mock.fn(),
  proj: { id: 'geographic', crs: 'EPSG:4326', resolutions: [1, 2] },
  screenHeight: 800,
  screenWidth: 1200,
  speed: 3,
};

const renderComponent = (props = {}) => render(<Gif {...defaultProps} {...props} />);

// jsdom implements neither object-URL helper
before(() => {
  URL.createObjectURL = mock.fn(() => 'blob:frame');
  URL.revokeObjectURL = mock.fn();
});

beforeEach(() => {
  clearAllMocks();
  mockGifPanelProps = null;
  mockGifResultsProps = null;
  mockCropProps = null;
  mockModalProps = null;
});

describe('GIF selectable box', () => {
  it('renders the gif panel and crop with default boundaries', () => {
    const { getByTestId } = renderComponent();
    assertInDocument(getByTestId('gif-panel'));
    assertInDocument(getByTestId('crop'));
    // default boundaries x=500,y=300,x2=700,y2=500
    assert.equal(mockCropProps.x, 500);
    assert.equal(mockCropProps.width, 200);
    assert.equal(mockGifPanelProps.startDate, '2020 JAN 01');
    assert.equal(mockGifPanelProps.numberOfFrames, 12);
  });

  it('toggles the showDates checkbox', () => {
    renderComponent();
    assert.equal(mockGifPanelProps.showDates, true);
    act(() => {
      mockGifPanelProps.onCheck();
    });
    assert.equal(mockGifPanelProps.showDates, false);
  });

  it('renders the close button which calls onClose', () => {
    const onClose = mock.fn();
    const { container } = renderComponent({ onClose });
    const btn = container.querySelector('.modal-close-btn');
    btn.click();
    assert.ok(onClose.mock.callCount() > 0);
  });

  it('updates boundaries and modal offsets on crop change', () => {
    const onBoundaryChange = mock.fn();
    renderComponent({ onBoundaryChange });
    act(() => {
      mockCropProps.onChange({
        x: 100, y: 100, width: 80, height: 60,
      });
    });
    assertCalledWith(onBoundaryChange, {
      x: 100, y: 100, x2: 180, y2: 160,
    });
    assert.equal(mockCropProps.x, 100);
    assert.equal(mockCropProps.width, 80);
  });
});

describe('getModalOffsets placement', () => {
  it('places the modal to the left when it would overflow on the right', () => {
    renderComponent({
      boundaries: {
        x: 700, y: 100, x2: 1100, y2: 300,
      },
    });
    // left = 1120 > 1200-342 → x - padding - width = 700-20-342 = 338
    assert.equal(mockModalProps.style.left, 338);
  });

  it('places the modal below when no room on either side and y < height', () => {
    renderComponent({
      boundaries: {
        x: 50, y: 100, x2: 1190, y2: 300,
      },
    });
    // left = 1210 → 1210-342-20 = 848; y(100) < 280 → top = y2 = 300
    assert.equal(mockModalProps.style.left, 848);
    assert.equal(mockModalProps.style.top, 300);
  });

  it('places the modal above when no room on either side and y >= height', () => {
    renderComponent({
      boundaries: {
        x: 50, y: 400, x2: 1190, y2: 600,
      },
    });
    // top = y - padding - height = 400-20-280 = 100
    assert.equal(mockModalProps.style.top, 100);
  });

  it('clamps the modal to the bottom of the screen', () => {
    renderComponent({
      boundaries: {
        x: 500, y: 700, x2: 700, y2: 780,
      },
    });
    // top = 680; 680+280 > 800 → 800-20-280 = 500
    assert.equal(mockModalProps.style.top, 500);
  });
});

describe('GIF creation flow', () => {
  const clickCreate = async (width = 300, height = 200, resolution = 250) => {
    await act(async () => {
      await mockGifPanelProps.onClick(width, height, resolution);
    });
  };

  it('captures frames then encodes and shows results on success', async () => {
    const { getByTestId } = renderComponent();
    await clickCreate();

    assertCalledWith(captureAnimationFrames, match.objectContaining({
      metersPerPixel: 250,
      pixelBbox: [500, 300, 700, 500],
      originalDate: defaultProps.currentDate,
    }));
    assert.ok(getStampProps.mock.callCount() > 0);
    assert.ok(svgToCanvas.mock.callCount() > 0);
    assert.ok(mockCreateGIF.mock.callCount() > 0);

    const [options, onComplete] = mockCreateGIF.mock.calls[0].arguments;
    // Encoding progress occupies the upper half of the bar
    act(() => {
      options.progressCallback(42);
    });
    assertHasAttribute(getByTestId('progress'), 'data-value', '71');

    act(() => {
      onComplete({ blob: { size: 1024000 } });
    });
    assertInDocument(getByTestId('gif-results'));
    assert.equal(mockGifResultsProps.gifObject.width, 300);
    assert.equal(mockGifResultsProps.gifObject.size, 1);
  });

  it('passes each frame date to the capture routine', async () => {
    renderComponent({
      getFramesFunc: mock.fn(() => [
        { date: new Date('2020-01-01T00:00:00Z'), text: 'a', delay: 100 },
        { date: new Date('2020-01-02T00:00:00Z'), text: 'b', delay: 100 },
      ]),
    });
    await clickCreate();
    const { dates } = captureAnimationFrames.mock.calls[0].arguments[0];
    assert.equal(dates.length, 2);
    assert.deepEqual(dates[0], new Date('2020-01-01T00:00:00Z'));
  });

  it('hands captured canvases to the encoder without a PNG round trip', async () => {
    renderComponent({
      getFramesFunc: mock.fn(() => [
        { date: new Date('2020-01-01T00:00:00Z'), text: 'a', delay: 100 },
        { date: new Date('2020-01-02T00:00:00Z'), text: 'b', delay: 100 },
      ]),
    });
    await clickCreate();
    const [options] = mockCreateGIF.mock.calls[0].arguments;
    assert.equal(options.images.length, 2);
    options.images.forEach((image) => {
      assert.notEqual(image.canvas, undefined);
      assert.equal(image.src, undefined);
    });
    assertNotCalledWith(URL.createObjectURL, match.anything());
  });

  it('freezes the map backdrop before the map is scaled for capture', async () => {
    const callOrder = [];
    mockImplementationOnce(captureMapBackdrop, () => {
      callOrder.push('captureMapBackdrop');
      return Promise.resolve('blob:backdrop');
    });
    mockImplementationOnce(captureAnimationFrames, () => {
      callOrder.push('captureAnimationFrames');
      return Promise.resolve([{ id: 'canvas-0' }, { id: 'canvas-1' }]);
    });
    renderComponent();
    await clickCreate();
    assert.ok(captureMapBackdrop.mock.callCount() > 0);
    // The backdrop must be grabbed before prepareMapForCapture mutates the map
    assert.deepEqual(callOrder, ['captureMapBackdrop', 'captureAnimationFrames']);
  });

  it('revokes the backdrop object URL once capture finishes', async () => {
    renderComponent();
    await clickCreate();
    assertCalledWith(URL.revokeObjectURL, 'blob:backdrop');
  });

  it('still captures when the backdrop cannot be produced', async () => {
    mockImplementationOnce(captureMapBackdrop, resolves(null));
    renderComponent();
    await clickCreate();
    assert.ok(captureAnimationFrames.mock.callCount() > 0);
    assert.ok(mockCreateGIF.mock.callCount() > 0);
  });

  it('resets state when GIF creation errors', async () => {
    const { getByTestId, queryByTestId } = renderComponent();
    await clickCreate();
    const [, onComplete] = mockCreateGIF.mock.calls[0].arguments;
    act(() => {
      onComplete({ error: 'failed' });
    });
    assert.equal(queryByTestId('gif-results'), null);
    assertInDocument(getByTestId('gif-panel'));
  });

  it('resets state when GIF creation is cancelled while mounted', async () => {
    const { getByTestId } = renderComponent();
    await clickCreate();
    const [, onComplete] = mockCreateGIF.mock.calls[0].arguments;
    act(() => {
      onComplete({ cancelled: true });
    });
    assertInDocument(getByTestId('gif-panel'));
  });

  it('returns to the panel when capture is aborted', async () => {
    const abortError = new DOMException('cancelled', 'AbortError');
    mockImplementationOnce(captureAnimationFrames, rejects(abortError));
    const { getByTestId } = renderComponent();
    await clickCreate();
    assert.equal(mockCreateGIF.mock.callCount(), 0);
    assertInDocument(getByTestId('gif-panel'));
  });

  it('does not capture when the frame list is unavailable (too many frames)', async () => {
    const getFramesFunc = mock.fn(() => false);
    renderComponent({ getFramesFunc });
    await clickCreate();
    assert.equal(captureAnimationFrames.mock.callCount(), 0);
    assert.equal(mockCreateGIF.mock.callCount(), 0);
  });

  it('cancels the gif stream when unmounted while downloading', async () => {
    const { unmount } = renderComponent();
    await clickCreate();
    unmount();
    assert.ok(mockCancel.mock.callCount() > 0);
  });

  it('does not cancel when unmounted while idle', () => {
    const { unmount } = renderComponent();
    unmount();
    assert.equal(mockCancel.mock.callCount(), 0);
  });
});

describe('mapStateToProps', () => {
  const makeState = (overrides = {}) => ({
    screenSize: { screenWidth: 1440, screenHeight: 900 },
    proj: { selected: { id: 'geographic', crs: 'EPSG:4326' } },
    animation: {
      speed: 5,
      startDate: new Date('2020-01-01T00:00:00Z'),
      endDate: new Date('2020-01-05T00:00:00Z'),
      boundaries: { x: 1, y: 2, x2: 3, y2: 4 },
      gifActive: true,
    },
    map: { ui: {} },
    date: {
      customSelected: false,
      autoSelected: false,
      interval: 3,
      customInterval: 4,
      customDelta: 2,
    },
    config: { features: {}, parameters: {} },
    layers: { active: { layers: [] } },
    ...overrides,
  });

  it('maps animation state with standard increment', () => {
    const result = capturedMapState(makeState());
    assert.equal(result.increment, '1 day Between Frames');
    assert.equal(result.speed, 5);
    assert.equal(result.isActive, true);
    assert.equal(result.numberOfFrames, 12);
    assert.ok(getNumberOfSteps.mock.callCount() > 0);
  });

  it('uses the custom interval when customSelected', () => {
    const state = makeState();
    state.date.customSelected = true;
    const result = capturedMapState(state);
    assert.equal(result.increment, '2 hour Between Frames');
  });

  it('uses Auto Interval when autoSelected', () => {
    const state = makeState();
    state.date.autoSelected = true;
    const result = capturedMapState(state);
    assert.equal(result.increment, 'Auto Interval Between Frames');
  });

  it('getFramesFunc proxies to getAnimationFrames with state', () => {
    const state = makeState();
    const result = capturedMapState(state);
    result.getFramesFunc({ opt: 1 });
    assertCalledWith(getAnimationFrames, { opt: 1 }, state);
  });

  it('promiseImagery proxies to promiseImageryForTime with state', () => {
    const state = makeState();
    const result = capturedMapState(state);
    const date = new Date('2020-01-02T00:00:00Z');
    result.promiseImagery(date);
    assertCalledWith(promiseImageryForTime, state, date, undefined, false);
  });
});

describe('mapDispatchToProps', () => {
  it('onBoundaryChange dispatches changeCropBounds', () => {
    const dispatch = mock.fn();
    const props = capturedMapDispatch(dispatch);
    props.onBoundaryChange({ x: 9 });
    assertCalledWith(changeCropBounds, { x: 9 });
    assertCalledWith(dispatch, { type: 'CHANGE_CROP_BOUNDS', bounds: { x: 9 } });
  });

  it('selectDate dispatches the date action', () => {
    const dispatch = mock.fn();
    const props = capturedMapDispatch(dispatch);
    const date = new Date('2020-01-03T00:00:00Z');
    props.selectDate(date);
    assertCalledWith(dispatch, { type: 'SELECT_DATE', date });
  });
});
