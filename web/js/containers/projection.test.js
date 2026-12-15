/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { clearAllMocks, esModule } from '#test/mock';
import { render } from '@testing-library/react';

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
mock.module('../components/util/icon-list', {
  cache: true,
  exports: {
    default: (props) => {
      capturedIconListProps = props;
      return <div data-testid="icon-list" />;
    },
  },
});
mock.module('googleTagManager', {
  cache: true,
  exports: esModule({
    default: { pushEvent: mock.fn() },
  }),
});
mock.module('../modules/projection/actions', {
  cache: true,
  exports: esModule({
    default: mock.fn((id) => ({ type: 'CHANGE_PROJECTION', id })),
  }),
});
mock.module('../modules/modal/actions', {
  cache: true,
  exports: {
    onToggle: mock.fn(() => ({ type: 'MODAL_TOGGLE' })),
  },
});
mock.module('../modules/date/actions', {
  cache: true,
  exports: {
    changeTimeScale: mock.fn((val) => ({ type: 'CHANGE_TIME_SCALE', val })),
    selectInterval: mock.fn(() => ({ type: 'SELECT_INTERVAL' })),
    changeAutoInterval: mock.fn((val) => ({ type: 'CHANGE_AUTO_INTERVAL', val })),
  },
});

let capturedMapState;

let capturedMapDispatch;

let capturedIconListProps;

const ProjectionList = require('./projection').default;

const googleTagManager = require('googleTagManager').default;

const changeProjection = require('../modules/projection/actions').default;

const { onToggle } = require('../modules/modal/actions');

const {
  changeTimeScale: changeTimeScaleAction,
  changeAutoInterval: changeAutoIntervalAction,
} = require('../modules/date/actions');

const defaultProps = {
  projection: 'geographic',
  projectionArray: [],
  isMobile: false,
  layers: [],
  updateProjection: mock.fn(),
  onCloseModal: mock.fn(),
  changeTimeScale: mock.fn(),
  changeAutoInterval: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <ProjectionList {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
  capturedIconListProps = null;
});

describe('ProjectionList component', () => {
  it('renders IconList with small size on desktop', () => {
    renderComponent();
    assert.equal(capturedIconListProps.size, 'small');
    assert.equal(capturedIconListProps.active, 'geographic');
  });

  it('renders IconList with large size on mobile', () => {
    renderComponent({ isMobile: true });
    assert.equal(capturedIconListProps.size, 'large');
  });

  it('only closes the modal when the same projection is clicked', () => {
    const updateProjection = mock.fn();
    const onCloseModal = mock.fn();
    renderComponent({ updateProjection, onCloseModal });
    capturedIconListProps.onClick('geographic');
    assert.equal(updateProjection.mock.callCount(), 0);
    assert.ok(onCloseModal.mock.callCount() > 0);
    assertCalledWith(googleTagManager.pushEvent, {
      event: 'change_projection',
      projection: 'geographic',
    });
  });

  it('updates projection with daily defaults when no TEMPO layers exist', () => {
    const updateProjection = mock.fn();
    const changeTimeScale = mock.fn();
    const changeAutoInterval = mock.fn();
    renderComponent({ updateProjection, changeTimeScale, changeAutoInterval });
    capturedIconListProps.onClick('arctic');
    assertCalledWith(updateProjection, 'arctic');
    assertCalledWith(changeAutoInterval, false);
    assertCalledWith(changeTimeScale, 3);
  });

  it('enables auto interval when visible TEMPO layers support the projection', () => {
    const changeTimeScale = mock.fn();
    const changeAutoInterval = mock.fn();
    const layers = [{
      id: 'TEMPO_NO2',
      visible: true,
      projections: { geographic: {} },
    }];
    renderComponent({
      projection: 'arctic', layers, changeTimeScale, changeAutoInterval,
    });
    capturedIconListProps.onClick('geographic');
    assertCalledWith(changeAutoInterval, true);
    assertCalledWith(changeTimeScale, 4);
  });
});

describe('mapStateToProps', () => {
  const makeState = (config = {}) => ({
    config,
    models: { foo: 'bar' },
    proj: { id: 'arctic' },
    screenSize: { isMobileDevice: true },
    layers: { active: { layers: [{ id: 'x' }] } },
  });

  it('uses the default projection array when config has none', () => {
    const result = capturedMapState(makeState());
    assert.equal(result.projectionArray.length, 3);
    assert.equal(result.projectionArray[0].key, 'arctic');
    assert.equal(result.projection, 'arctic');
    assert.equal(result.isMobile, true);
    assert.deepEqual(result.layers, [{ id: 'x' }]);
  });

  it('builds the projection array from config.ui.projections', () => {
    const config = {
      ui: {
        projections: [
          { name: 'Custom', style: 'star', id: 'custom' },
        ],
      },
    };
    const result = capturedMapState(makeState(config));
    assert.deepEqual(result.projectionArray, [{
      text: 'Custom',
      iconClass: ' ui-icon icon-large',
      iconName: 'star',
      id: 'change-custom-button',
      key: 'custom',
    }]);
  });
});

describe('mapDispatchToProps', () => {
  let dispatch;
  let props;
  beforeEach(() => {
    dispatch = mock.fn();
    props = capturedMapDispatch(dispatch);
  });

  it('updateProjection dispatches changeProjection', () => {
    props.updateProjection('antarctic');
    assertCalledWith(changeProjection, 'antarctic');
    assertCalledWith(dispatch, { type: 'CHANGE_PROJECTION', id: 'antarctic' });
  });

  it('onCloseModal dispatches onToggle', () => {
    props.onCloseModal();
    assert.ok(onToggle.mock.callCount() > 0);
  });

  it('changeTimeScale dispatches the time scale action', () => {
    props.changeTimeScale(3);
    assertCalledWith(changeTimeScaleAction, 3);
  });

  it('changeAutoInterval dispatches the auto interval action', () => {
    props.changeAutoInterval(true);
    assertCalledWith(changeAutoIntervalAction, true);
  });
});
