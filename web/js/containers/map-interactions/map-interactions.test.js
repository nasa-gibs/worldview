/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, test, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasClass,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen } from '@testing-library/react';

mock.module('../../util/context-menu', {
  cache: true,
  exports: {
    ContextMenuTrigger: ({ children }) => <div data-testid="context-menu-trigger">{children}</div>,
  },
});
mock.module('../../components/context-menu/context-menu', {
  cache: true,
  exports: { default: () => <div data-testid="right-click-menu" /> },
});
mock.module('../../components/map/zoom', {
  cache: true,
  exports: { default: () => <div data-testid="ol-zoom-buttons" /> },
});
mock.module('../../components/map/rotation', {
  cache: true,
  exports: { default: () => <div data-testid="ol-rotation-buttons" /> },
});
mock.module('./ol-vector-interactions', {
  cache: true,
  exports: { default: () => <div data-testid="ol-vector-interactions" /> },
});
mock.module('../../components/map/ol-measure-tool', {
  cache: true,
  exports: { default: () => <div data-testid="ol-measure-tool" /> },
});
mock.module('../../components/location-search/ol-coordinates-marker', {
  cache: true,
  exports: { default: () => <div data-testid="ol-coordinates-marker" /> },
});
mock.module('../../map/natural-events/natural-events', {
  cache: true,
  exports: { default: () => <div data-testid="natural-events" /> },
});
mock.module('../../components/dateline/datelines', {
  cache: true,
  exports: { default: () => <div data-testid="date-lines" /> },
});
mock.module('../../components/map/ol-coordinates', {
  cache: true,
  exports: {
    default: (() => {
      const capture = {};
      const MockOlCoordinates = (props) => {
        Object.assign(capture, props);
        return <div data-testid="ol-coordinates" />;
      };
      MockOlCoordinates.capture = capture;
      return { __esModule: true, default: MockOlCoordinates };
    })(),
  },
});
mock.module('react-redux', {
  cache: true,
  exports: {
    default: (() => {
      const actual = require('react-redux');
      const capture = {};
      const mockConnect = (msp) => {
        capture.msp = msp;
        return (Component) => Component;
      };
      mockConnect.connectCapture = capture;
      return { ...actual, connect: mockConnect };
    })(),
  },
});

const { default: MapInteractions } = require('./map-interactions');

let capturedMapStateToProps;

let olCoordinatesCapture;

before(() => {
  const { connect } = require('react-redux');
  capturedMapStateToProps = connect.connectCapture.msp;
  olCoordinatesCapture = require('../../components/map/ol-coordinates').default.capture;
});

const defaultProps = {
  isShowingClick: false,
  isDistractionFreeModeActive: false,
  isCoordinateSearchActive: false,
  isNaturalEventsActive: false,
};

beforeEach(() => {
  clearAllMocks();
  Object.keys(olCoordinatesCapture).forEach((k) => delete olCoordinatesCapture[k]);
});

const renderComponent = (overrides = {}) => render(
  <MapInteractions {...defaultProps} {...overrides} />,
);

describe('MapInteractions rendering', () => {
  test('renders all child components', () => {
    renderComponent();
    assertInDocument(screen.getByTestId('context-menu-trigger'));
    assertInDocument(screen.getByTestId('right-click-menu'));
    assertInDocument(screen.getByTestId('ol-zoom-buttons'));
    assertInDocument(screen.getByTestId('ol-rotation-buttons'));
    assertInDocument(screen.getByTestId('ol-coordinates'));
    assertInDocument(screen.getByTestId('ol-vector-interactions'));
    assertInDocument(screen.getByTestId('ol-measure-tool'));
    assertInDocument(screen.getByTestId('ol-coordinates-marker'));
    assertInDocument(screen.getByTestId('date-lines'));
  });

  test('renders the wv-map div inside ContextMenuTrigger', () => {
    const { container } = renderComponent();
    assertInDocument(container.querySelector('#wv-map'));
  });

  test('renders NaturalEvents when isNaturalEventsActive is true', () => {
    renderComponent({ isNaturalEventsActive: true });
    assertInDocument(screen.getByTestId('natural-events'));
  });

  test('does not render NaturalEvents when isNaturalEventsActive is false', () => {
    renderComponent({ isNaturalEventsActive: false });
    assertNotInDocument(screen.queryByTestId('natural-events'));
  });
});

describe('MapInteractions getMapClasses', () => {
  test('wv-map div always has base wv-map class', () => {
    const { container } = renderComponent();
    assertHasClass(container.querySelector('#wv-map'), 'wv-map');
  });

  test('adds cursor-pointer when isShowingClick and not isCoordinateSearchActive', () => {
    const { container } = renderComponent({
      isShowingClick: true,
      isCoordinateSearchActive: false,
    });
    assertHasClass(container.querySelector('#wv-map'), 'cursor-pointer');
  });

  test('does not add cursor-pointer when isShowingClick is false', () => {
    const { container } = renderComponent({
      isShowingClick: false,
      isCoordinateSearchActive: false,
    });
    assertNotHasClass(container.querySelector('#wv-map'), 'cursor-pointer');
  });

  test('does not add cursor-pointer when isCoordinateSearchActive is true', () => {
    const { container } = renderComponent({
      isShowingClick: true,
      isCoordinateSearchActive: true,
      isDistractionFreeModeActive: true,
    });
    assertNotHasClass(container.querySelector('#wv-map'), 'cursor-pointer');
  });

  test('adds cursor-crosshair when isCoordinateSearchActive and not isDistractionFreeModeActive', () => {
    const { container } = renderComponent({
      isCoordinateSearchActive: true,
      isDistractionFreeModeActive: false,
    });
    assertHasClass(container.querySelector('#wv-map'), 'cursor-crosshair');
  });

  test('does not add cursor-crosshair when isDistractionFreeModeActive is true', () => {
    const { container } = renderComponent({
      isCoordinateSearchActive: true,
      isDistractionFreeModeActive: true,
    });
    assertNotHasClass(container.querySelector('#wv-map'), 'cursor-crosshair');
  });

  test('does not add cursor-crosshair when isCoordinateSearchActive is false', () => {
    const { container } = renderComponent({
      isCoordinateSearchActive: false,
      isDistractionFreeModeActive: false,
    });
    assertNotHasClass(container.querySelector('#wv-map'), 'cursor-crosshair');
  });

  test('adds distraction-free-active when isDistractionFreeModeActive is true', () => {
    const { container } = renderComponent({ isDistractionFreeModeActive: true });
    assertHasClass(container.querySelector('#wv-map'), 'distraction-free-active');
  });

  test('does not add distraction-free-active when isDistractionFreeModeActive is false', () => {
    const { container } = renderComponent({ isDistractionFreeModeActive: false });
    assertNotHasClass(container.querySelector('#wv-map'), 'distraction-free-active');
  });

  test('can combine cursor-pointer and distraction-free-active classes', () => {
    const { container } = renderComponent({
      isShowingClick: true,
      isCoordinateSearchActive: false,
      isDistractionFreeModeActive: true,
    });
    const mapDiv = container.querySelector('#wv-map');
    assertHasClass(mapDiv, 'cursor-pointer');
    assertHasClass(mapDiv, 'distraction-free-active');
  });
});

describe('MapInteractions OlCoordinates props', () => {
  test('passes show=true when isDistractionFreeModeActive is false', () => {
    renderComponent({ isDistractionFreeModeActive: false });
    assert.equal(olCoordinatesCapture.show, true);
  });

  test('passes show=false when isDistractionFreeModeActive is true', () => {
    renderComponent({ isDistractionFreeModeActive: true });
    assert.equal(olCoordinatesCapture.show, false);
  });
});

describe('MapInteractions mapStateToProps', () => {
  const buildState = ({
    naturalEvents = true,
    isCoordinateSearchActive = false,
    isClickable = false,
    isDistractionFreeModeActive = false,
    eventsActive = false,
  } = {}) => ({
    config: { features: { naturalEvents } },
    locationSearch: { isCoordinateSearchActive },
    map: { isClickable },
    ui: { isDistractionFreeModeActive },
    events: { active: eventsActive },
  });

  test('maps map.isClickable to isShowingClick', () => {
    const result = capturedMapStateToProps(buildState({ isClickable: true }));
    assert.equal(result.isShowingClick, true);
  });

  test('maps ui.isDistractionFreeModeActive', () => {
    const result = capturedMapStateToProps(buildState({ isDistractionFreeModeActive: true }));
    assert.equal(result.isDistractionFreeModeActive, true);
  });

  test('maps locationSearch.isCoordinateSearchActive', () => {
    const result = capturedMapStateToProps(buildState({ isCoordinateSearchActive: true }));
    assert.equal(result.isCoordinateSearchActive, true);
  });

  test('isNaturalEventsActive is true when naturalEvents and events.active are both true', () => {
    const result = capturedMapStateToProps(buildState({ naturalEvents: true, eventsActive: true }));
    assert.equal(result.isNaturalEventsActive, true);
  });

  test('isNaturalEventsActive is false when config.features.naturalEvents is false', () => {
    const result = capturedMapStateToProps(buildState({
      naturalEvents: false,
      eventsActive: true,
    }));
    assert.equal(result.isNaturalEventsActive, false);
  });

  test('isNaturalEventsActive is false when events.active is false', () => {
    const result = capturedMapStateToProps(buildState({
      naturalEvents: true,
      eventsActive: false,
    }));
    assert.equal(result.isNaturalEventsActive, false);
  });
});
