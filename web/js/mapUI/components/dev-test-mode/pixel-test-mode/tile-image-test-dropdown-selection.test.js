/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import {
  assertHasAttribute,
  assertHasClass,
  assertHasStyle,
  assertHasTextContent,
  assertInDocument,
} from '#test/dom';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Dropdown: ({ children, isOpen, toggle, className }) => (
      <div
        data-testid="dropdown"
        data-open={String(isOpen)}
        className={className}
      >
        <button type="button" data-testid="dropdown-toggle-trigger" onClick={toggle} />
        {children}
      </div>
    ),
    DropdownToggle: ({ children, style, caret }) => (
      <button
        type="button"
        data-testid="dropdown-toggle"
        style={style}
        data-caret={String(!!caret)}
      >
        {children}
      </button>
    ),
    DropdownMenu: ({ children, style, className }) => (
      <div data-testid="dropdown-menu" style={style} className={className}>
        {children}
      </div>
    ),
    DropdownItem: ({ children, onClick, className }) => (
      <button
        type="button"
        data-testid={`dropdown-item-${children}`}
        onClick={onClick}
        className={className}
      >
        {children}
      </button>
    ),
  },
});

const { default: TileImageTestModeDropdown } = require('./tile-image-test-dropdown-selection');

const mockActiveLayers = [
  { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', period: 'daily' },
  { id: 'VIIRS_SNPP_Orbital_Track', period: 'daily' },
  { id: 'GOES-East_ABI_Band2_Red_Visible_1km', period: 'subdaily' },
];

const mockLayerSelection = { id: 'Select Layer', period: 'daily' };

function buildProps(overrides = {}) {
  return {
    activeLayers: mockActiveLayers,
    layerSelection: mockLayerSelection,
    setLayerSelection: mock.fn(),
    ...overrides,
  };
}

function renderComponent(overrides = {}) {
  const props = buildProps(overrides);
  const utils = render(<TileImageTestModeDropdown {...props} />);
  return { ...utils, props };
}

describe('TileImageTestModeDropdown', () => {
  describe('Rendering', () => {
    it('renders without crashing', () => {
      assert.doesNotThrow(() => renderComponent());
    });

    it('renders the Dropdown wrapper', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('dropdown'));
    });

    it('renders the Dropdown with class "mb-3 mt-2"', () => {
      renderComponent();
      assertHasClass(screen.getByTestId('dropdown'), 'mb-3', 'mt-2');
    });

    it('renders the DropdownToggle with the current layerSelection id', () => {
      renderComponent();
      assertHasTextContent(screen.getByTestId('dropdown-toggle'), 'Select Layer');
    });

    it('renders the DropdownToggle with the correct background color', () => {
      renderComponent();
      assertHasStyle(screen.getByTestId('dropdown-toggle'), { backgroundColor: '#d54e21' });
    });

    it('renders the DropdownToggle with caret', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('dropdown-toggle'), 'data-caret', 'true');
    });

    it('renders the DropdownMenu with class "bg-dark"', () => {
      renderComponent();
      assertHasClass(screen.getByTestId('dropdown-menu'), 'bg-dark');
    });

    it('renders the DropdownMenu with correct transform style', () => {
      renderComponent();
      assertHasStyle(screen.getByTestId('dropdown-menu'), {
        transform: 'translate3d(-30px, 0px, 0px)',
      });
    });

    it('renders a DropdownItem for each active layer', () => {
      renderComponent();
      mockActiveLayers.forEach((layer) => {
        assertInDocument(screen.getByTestId(`dropdown-item-${layer.id}`));
      });
    });

    it('renders the correct number of DropdownItems', () => {
      renderComponent();
      assert.equal(screen.getAllByTestId(/^dropdown-item-/).length, mockActiveLayers.length);
    });

    it('renders each DropdownItem with correct text', () => {
      renderComponent();
      mockActiveLayers.forEach((layer) => {
        assertHasTextContent(screen.getByTestId(`dropdown-item-${layer.id}`), layer.id);
      });
    });

    it('renders each DropdownItem with correct classes', () => {
      renderComponent();
      mockActiveLayers.forEach((layer) => {
        assertHasClass(screen.getByTestId(`dropdown-item-${layer.id}`), 'text-white', 'bg-dark');
      });
    });

    it('reflects a different layerSelection id in the toggle', () => {
      renderComponent({ layerSelection: { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', period: 'daily' } });
      assertHasTextContent(screen.getByTestId('dropdown-toggle'), 'MODIS_Terra_CorrectedReflectance_TrueColor');
    });

    it('renders with an empty activeLayers array without crashing', () => {
      assert.doesNotThrow(() => renderComponent({ activeLayers: [] }));
    });

    it('renders no DropdownItems when activeLayers is empty', () => {
      renderComponent({ activeLayers: [] });
      assert.equal(screen.queryAllByTestId(/^dropdown-item-/).length, 0);
    });
  });

  describe('dropdownOpen state / toggle', () => {
    it('renders dropdown as closed (isOpen=false) by default', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('dropdown'), 'data-open', 'false');
    });

    it('opens the dropdown when toggle is called', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-toggle-trigger'));
      assertHasAttribute(screen.getByTestId('dropdown'), 'data-open', 'true');
    });

    it('closes the dropdown on second toggle call', () => {
      renderComponent();
      fireEvent.click(screen.getByTestId('dropdown-toggle-trigger'));
      fireEvent.click(screen.getByTestId('dropdown-toggle-trigger'));
      assertHasAttribute(screen.getByTestId('dropdown'), 'data-open', 'false');
    });

    it('toggles open/closed correctly across multiple clicks', () => {
      renderComponent();
      const trigger = screen.getByTestId('dropdown-toggle-trigger');
      fireEvent.click(trigger);
      assertHasAttribute(screen.getByTestId('dropdown'), 'data-open', 'true');
      fireEvent.click(trigger);
      assertHasAttribute(screen.getByTestId('dropdown'), 'data-open', 'false');
      fireEvent.click(trigger);
      assertHasAttribute(screen.getByTestId('dropdown'), 'data-open', 'true');
    });
  });

  describe('handleSelection', () => {
    it('calls setLayerSelection when a DropdownItem is clicked', () => {
      const { props } = renderComponent();
      fireEvent.click(screen.getByTestId(`dropdown-item-${mockActiveLayers[0].id}`));
      assert.equal(props.setLayerSelection.mock.callCount(), 1);
    });

    it('calls setLayerSelection with the correct layer object', () => {
      const { props } = renderComponent();
      fireEvent.click(screen.getByTestId(`dropdown-item-${mockActiveLayers[0].id}`));
      assertCalledWith(props.setLayerSelection, mockActiveLayers[0]);
    });

    it('calls setLayerSelection with the second layer when second item is clicked', () => {
      const { props } = renderComponent();
      fireEvent.click(screen.getByTestId(`dropdown-item-${mockActiveLayers[1].id}`));
      assertCalledWith(props.setLayerSelection, mockActiveLayers[1]);
    });

    it('calls setLayerSelection with the third layer when third item is clicked', () => {
      const { props } = renderComponent();
      fireEvent.click(screen.getByTestId(`dropdown-item-${mockActiveLayers[2].id}`));
      assertCalledWith(props.setLayerSelection, mockActiveLayers[2]);
    });

    it('does not call setLayerSelection before any item is clicked', () => {
      const { props } = renderComponent();
      assert.equal(props.setLayerSelection.mock.callCount(), 0);
    });

    it('calls setLayerSelection once per click even when clicked multiple times', () => {
      const { props } = renderComponent();
      const item = screen.getByTestId(`dropdown-item-${mockActiveLayers[0].id}`);
      fireEvent.click(item);
      fireEvent.click(item);
      assert.equal(props.setLayerSelection.mock.callCount(), 2);
    });

    it('always passes the full layer object including period', () => {
      const { props } = renderComponent();
      fireEvent.click(screen.getByTestId(`dropdown-item-${mockActiveLayers[2].id}`));
      assertCalledWith(props.setLayerSelection, match.objectContaining({ id: 'GOES-East_ABI_Band2_Red_Visible_1km', period: 'subdaily' }));
    });
  });
});
