/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, mockImplementationOnce } from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';

mock.module('../../util/util', {
  cache: true,
  exports: {
    events: {
      on: mock.fn(),
      off: mock.fn(),
      trigger: mock.fn(),
    },
    MAP_SINGLE_CLICK: 'map:singleclick',
    MAP_CONTEXT_MENU: 'map:contextmenu',
  },
});
mock.module('../../util/context-menu/index', {
  cache: true,
  exports: {
    ContextMenu: ({ children }) => <div data-testid="context-menu-wrapper">{children}</div>,
    MenuItem: ({ children, onClick, className, attributes }) => (
      <div data-testid={`menu-item-${attributes?.id}`} className={className} onClick={onClick}>
        {children}
      </div>
    ),
    MenuItemDivider: () => <hr />,
  },
});
mock.module('../location-search/copy-tooltip', {
  cache: true,
  exports: {
    default: function MockTooltip() {
      return <div data-testid="copy-tooltip" />;
    },
  },
});
mock.module('copy-to-clipboard', {
  cache: true,
  exports: { default: mock.fn(() => Promise.resolve()) },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    transform: mock.fn(() => [0, 0]),
  },
});
mock.module('../location-search/util', {
  cache: true,
  exports: {
    getFormattedCoordinates: mock.fn(() => '0.000, 0.000'),
    getNormalizedCoordinate: mock.fn(() => [0, 0]),
  },
});
mock.module('../../modules/location-search/util', {
  cache: true,
  exports: {
    areCoordinatesWithinExtent: mock.fn(() => true),
  },
});
mock.module('../../modules/measure/actions', {
  cache: true,
  exports: {
    changeUnits: mock.fn(() => ({ type: 'CHANGE_UNITS' })),
  },
});

const copy = require('copy-to-clipboard');
const { default: RightClickMenu } = require('./context-menu');
const util = require('../../util/util');
const { areCoordinatesWithinExtent } = require('../../modules/location-search/util');

const mockStore = configureStore([]);

describe('RightClickMenu', () => {
  let store;
  let eventHandlers = {};

  const getInitialState = (overrides = {}) => ({
    map: {
      ui: {
        selected: {
          getCoordinateFromPixel: mock.fn(() => [0, 0]),
        },
      },
    },
    proj: {
      selected: {
        crs: 'EPSG:4326',
      },
    },
    measure: {
      unitOfMeasure: 'km',
      isActive: false,
      allMeasurements: {
        'EPSG:4326': {
          'measurement-1': {},
        },
      },
    },
    locationSearch: { coordinates: [0, 0], isCoordinateSearchActive: false },
    config: {},
    screenSize: {
      isMobileDevice: false,
    },
    ...overrides,
  });

  beforeEach(() => {
    clearAllMocks();
    eventHandlers = {};

    util.events.on.mock.mockImplementation((event, handler) => {
      eventHandlers[event] = handler;
    });

    store = mockStore(getInitialState());
  });

  const triggerContextMenu = (pixel = [0, 0]) => {
    act(() => {
      if (eventHandlers['map:contextmenu']) {
        eventHandlers['map:contextmenu']({
          originalEvent: { preventDefault: mock.fn() },
          pixel,
        });
      }
    });
  };

  const triggerSingleClick = () => {
    act(() => {
      if (eventHandlers['map:singleclick']) {
        eventHandlers['map:singleclick']();
      }
    });
  };

  it('renders correctly and sets up event listeners', () => {
    render(
      <Provider store={store}>
        <RightClickMenu />
      </Provider>,
    );
    assert.ok(util.events.on.mock.callCount() > 0);
  });

  it('cleans up event listeners on unmount', () => {
    const { unmount } = render(
      <Provider store={store}>
        <RightClickMenu />
      </Provider>,
    );
    unmount();
    assert.ok(util.events.off.mock.callCount() > 0);
  });

  it('shows menu when map context menu event is triggered within extent', () => {
    mockImplementationOnce(areCoordinatesWithinExtent, () => true);
    render(
      <Provider store={store}>
        <RightClickMenu />
      </Provider>,
    );

    triggerContextMenu([100, 100]);
    assert.notEqual(screen.getByTestId('context-menu-wrapper'), undefined);
  });

  it('does not show menu if areCoordinatesWithinExtent is false', () => {
    mockImplementationOnce(areCoordinatesWithinExtent, () => false);
    render(
      <Provider store={store}>
        <RightClickMenu />
      </Provider>,
    );

    triggerContextMenu([100, 100]);
    assert.equal(screen.queryByTestId('context-menu-wrapper'), null);
  });

  it('ignores context menu event if measurement is active', () => {
    store = mockStore(getInitialState({
      measure: { unitOfMeasure: 'km', isActive: true, allMeasurements: { 'EPSG:4326': {} } },
    }));

    render(
      <Provider store={store}>
        <RightClickMenu />
      </Provider>,
    );

    triggerContextMenu([100, 100]);
    assert.equal(screen.queryByTestId('context-menu-wrapper'), null);
  });

  it('hides menu on map single click', () => {
    mockImplementationOnce(areCoordinatesWithinExtent, () => true);
    render(
      <Provider store={store}>
        <RightClickMenu />
      </Provider>,
    );

    triggerContextMenu([100, 100]);
    assert.notEqual(screen.getByTestId('context-menu-wrapper'), undefined);

    triggerSingleClick();
    assert.equal(screen.queryByTestId('context-menu-wrapper'), null);
  });

  it('handles add place marker click', () => {
    mockImplementationOnce(areCoordinatesWithinExtent, () => true);
    render(
      <Provider store={store}>
        <RightClickMenu />
      </Provider>,
    );

    triggerContextMenu([100, 100]);
    const markerItem = screen.getByTestId('menu-item-context-menu-add-marker');
    fireEvent.click(markerItem);

    assertCalledWith(util.events.trigger, 'context-menu:location', match.anything(), match.anything(), match.anything());
  });

  it('handles copy coordinates to clipboard', async () => {
    mockImplementationOnce(areCoordinatesWithinExtent, () => true);
    render(
      <Provider store={store}>
        <RightClickMenu />
      </Provider>,
    );

    triggerContextMenu([100, 100]);
    const copyItem = screen.getByTestId('menu-item-context-menu-copy');

    await act(async () => {
      fireEvent.click(copyItem);
    });

    assert.ok(copy.mock.callCount() > 0);
  });

  it('handles measure distance click', () => {
    mockImplementationOnce(areCoordinatesWithinExtent, () => true);
    render(
      <Provider store={store}>
        <RightClickMenu />
      </Provider>,
    );

    triggerContextMenu([100, 100]);
    const distanceItem = screen.getByTestId('menu-item-context-menu-measure-distance');
    fireEvent.click(distanceItem);

    assertCalledWith(util.events.trigger, 'measure:distance');
  });

  it('handles measure area click', () => {
    mockImplementationOnce(areCoordinatesWithinExtent, () => true);
    render(
      <Provider store={store}>
        <RightClickMenu />
      </Provider>,
    );

    triggerContextMenu([100, 100]);
    const areaItem = screen.getByTestId('menu-item-context-menu-measure-area');
    fireEvent.click(areaItem);

    assertCalledWith(util.events.trigger, 'measure:area');
  });

  it('handles clear measurements click', () => {
    mockImplementationOnce(areCoordinatesWithinExtent, () => true);
    render(
      <Provider store={store}>
        <RightClickMenu />
      </Provider>,
    );

    triggerContextMenu([100, 100]);
    const clearItem = screen.getByTestId('menu-item-context-menu-clear-measurements');
    fireEvent.click(clearItem);

    assertCalledWith(util.events.trigger, 'measure:clear');
  });
});
