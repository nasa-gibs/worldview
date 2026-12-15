/* eslint-disable react/prop-types */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertHasClass, assertHasStyle, assertInDocument } from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ id, className }) => (
      <span id={id} className={className} data-testid="font-awesome-icon" />
    ),
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Button: ({
      children, onClick, style, className,
    }) => (
      <button
        type="button"
        onClick={onClick}
        style={style}
        className={className}
        data-testid={`button-${children.toString().trim()
          .toLowerCase()
          .replace(/\s+/g, '-')}`}
      >
        {children}
      </button>
    ),
    UncontrolledTooltip: ({
      children, id, target, placement,
    }) => (
      <div
        data-testid="uncontrolled-tooltip"
        data-id={id}
        data-target={target}
        data-placement={placement}
      >
        {children}
      </div>
    ),
  },
});
mock.module('ol/proj', {
  cache: true,
  exports: {
    transformExtent: mock.fn((extent) => extent),
  },
});
mock.module('../../../modules/layers/selectors', {
  cache: true,
  exports: {
    getActiveLayers: mock.fn(() => [{ id: 'layer-1' }, { id: 'layer-2' }]),
  },
});

const { default: PresetConsoleCommands } = require('./dev-preset-console-commands');
const { transformExtent } = require('ol/proj');

const mockStore = configureMockStore();

const mockView = {
  getZoom: mock.fn(() => 5),
  calculateExtent: mock.fn(() => [-180, -90, 180, 90]),
};

const mockMap = {
  getView: mock.fn(() => mockView),
  getSize: mock.fn(() => [800, 600]),
};

const mockActiveLayers = [{ id: 'layer-1' }, { id: 'layer-2' }];

const mockParameters = { proj: 'geographic', t: '2024-01-01' };

function buildStore(overrides = {}) {
  return mockStore({
    map: { ui: { selected: mockMap } },
    compare: { activeString: 'activeA' },
    parameters: mockParameters,
    ...overrides,
  });
}

function renderComponent(storeOverride) {
  const store = storeOverride ?? buildStore();
  const utils = render(
    <Provider store={store}>
      <PresetConsoleCommands />
    </Provider>,
  );
  return { ...utils, store };
}

describe('PresetConsoleCommands', () => {
  beforeEach(() => {
    clearAllMocks();
    mock.method(console, 'log', () => {});
    mock.method(console, 'table', () => {});
  });

  afterEach(() => {
    console.log.mock.restore();
    console.table.mock.restore();
  });

  describe('Rendering', () => {
    it('renders without crashing', () => {
      assert.doesNotThrow(() => renderComponent());
    });

    it('renders the "Preset Console Commands" heading', () => {
      renderComponent();
      assertInDocument(screen.getByText('Preset Console Commands'));
    });

    it('renders the heading as an h5 element', () => {
      renderComponent();
      assert.equal(screen.getByText('Preset Console Commands').tagName, 'H5');
    });

    it('renders the info icon', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('font-awesome-icon'));
    });

    it('renders the tooltip with correct id', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-id', 'console-test-tooltip');
    });

    it('renders the tooltip with correct target', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-target', 'console-test-info-icon');
    });

    it('renders the tooltip with placement "right"', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-placement', 'right');
    });

    it('renders the tooltip with the correct content', () => {
      renderComponent();
      assertInDocument(screen.getByText('Print preset commands to the console.'));
    });

    it('renders the "Get Zoom" button', () => {
      renderComponent();
      assertInDocument(screen.getByText('Get Zoom'));
    });

    it('renders the "Get Visible Extent" button', () => {
      renderComponent();
      assertInDocument(screen.getByText('Get Visible Extent'));
    });

    it('renders the "Get Active Layers" button', () => {
      renderComponent();
      assertInDocument(screen.getByText('Get Active Layers'));
    });

    it('renders the "Get Parameters" button', () => {
      renderComponent();
      assertInDocument(screen.getByText('Get Parameters'));
    });

    it('renders all four buttons', () => {
      renderComponent();
      assert.equal(screen.getAllByRole('button').length, 4);
    });

    it('renders the horizontal divider span', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('span.border-top'));
    });
  });

  describe('Layout and CSS classes', () => {
    it('renders the outer wrapper with correct flex classes', () => {
      const { container } = renderComponent();
      assertHasClass(container.firstChild, 'd-flex', 'flex-column', 'justify-content-center', 'align-items-center', 'w-100', 'mt-3');
    });

    it('renders the inner header row with correct flex classes', () => {
      const { container } = renderComponent();
      const innerRow = container.querySelector('.d-flex.flex-row');
      assertInDocument(innerRow);
      assertHasClass(innerRow, 'justify-content-center', 'align-items-center');
    });

    it('renders the heading with correct classes', () => {
      renderComponent();
      assertHasClass(screen.getByText('Preset Console Commands'), 'h5', 'fw-bold', 'd-inline-block', 'me-1');
    });

    it('renders "Get Zoom" button with mb-3 class', () => {
      renderComponent();
      assertHasClass(screen.getByTestId('button-get-zoom'), 'mb-3');
    });

    it('renders "Get Visible Extent" button with mb-3 class', () => {
      renderComponent();
      assertHasClass(screen.getByTestId('button-get-visible-extent'), 'mb-3');
    });

    it('renders all buttons with the correct background color', () => {
      renderComponent();
      screen.getAllByRole('button').forEach((button) => {
        assertHasStyle(button, { backgroundColor: '#d54e21' });
      });
    });

    it('renders all buttons with 48% width', () => {
      renderComponent();
      screen.getAllByRole('button').forEach((button) => {
        assertHasStyle(button, { width: '48%' });
      });
    });
  });

  describe('getZoom', () => {
    it('calls map.getView().getZoom() when "Get Zoom" is clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Zoom'));
      assert.equal(mockView.getZoom.mock.callCount(), 1);
    });

    it('logs the zoom level when "Get Zoom" is clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Zoom'));
      assertCalledWith(console.log, 5);
    });

    it('logs the correct zoom value from the map view', () => {
      mockView.getZoom.mock.mockImplementation(() => 8);
      renderComponent();
      fireEvent.click(screen.getByText('Get Zoom'));
      assertCalledWith(console.log, 8);
    });

    it('does not call console.log before "Get Zoom" is clicked', () => {
      renderComponent();
      assert.equal(console.log.mock.callCount(), 0);
    });
  });

  describe('getVisibleExtent', () => {
    it('calls map.getView().calculateExtent() with map size when "Get Visible Extent" is clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Visible Extent'));
      assertCalledWith(mockView.calculateExtent, [800, 600]);
    });

    it('logs the EPSG:4326 header', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Visible Extent'));
      assertCalledWith(console.log, '------ESPG:4326------');
    });

    it('logs the EPSG:3857 header', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Visible Extent'));
      assertCalledWith(console.log, '------ESPG:3857------');
    });

    it('calls console.table with the raw extent', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Visible Extent'));
      assertCalledWith(console.table, [-180, -90, 180, 90]);
    });

    it('calls transformExtent with correct arguments', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Visible Extent'));
      assertCalledWith(transformExtent, [-180, -90, 180, 90], 'EPSG:4326', 'EPSG:3857');
    });

    it('calls console.table with the transformed extent', () => {
      const transformed = [100, 200, 300, 400];
      transformExtent.mock.mockImplementation(returns(transformed));
      renderComponent();
      fireEvent.click(screen.getByText('Get Visible Extent'));
      assertCalledWith(console.table, transformed);
    });

    it('calls console.log twice and console.table twice', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Visible Extent'));
      assert.equal(console.log.mock.callCount(), 2);
      assert.equal(console.table.mock.callCount(), 2);
    });
  });

  describe('returnActiveLayers', () => {
    it('logs activeLayers when "Get Active Layers" is clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Active Layers'));
      assertCalledWith(console.log, mockActiveLayers);
    });

    it('does not call console.log before "Get Active Layers" is clicked', () => {
      renderComponent();
      assert.equal(console.log.mock.callCount(), 0);
    });

    it('calls console.log exactly once when clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Active Layers'));
      assert.equal(console.log.mock.callCount(), 1);
    });
  });

  describe('getParameters', () => {
    it('logs parameters when "Get Parameters" is clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Parameters'));
      assertCalledWith(console.log, mockParameters);
    });

    it('does not call console.log before "Get Parameters" is clicked', () => {
      renderComponent();
      assert.equal(console.log.mock.callCount(), 0);
    });

    it('logs updated parameters when the store has different values', () => {
      const customParams = { proj: 'arctic', t: '2020-06-15' };
      renderComponent(buildStore({ parameters: customParams }));
      fireEvent.click(screen.getByText('Get Parameters'));
      assertCalledWith(console.log, customParams);
    });

    it('calls console.log exactly once when clicked', () => {
      renderComponent();
      fireEvent.click(screen.getByText('Get Parameters'));
      assert.equal(console.log.mock.callCount(), 1);
    });
  });
});
