/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  assertHasClass,
  assertHasTextContent,
  assertInDocument,
  assertNotHasClass,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('../../modules/settings/constants', {
  cache: true,
  exports: {
    TEMPERATURE_UNITS: ['Celsius', 'Fahrenheit', 'Kelvin'],
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => <svg data-testid="fa-icon" />,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    default: (() => {
      const originalModule = require('reactstrap');
      return {
        ...originalModule,
        UncontrolledTooltip: ({ children }) => <div data-testid="tooltip">{children}</div>,
      };
    })(),
  },
});

const { default: TemperatureUnitButtons } = require('./temperature-unit-buttons');

describe('TemperatureUnitButtons Component', () => {
  const mockChangeTemperatureUnit = mock.fn();

  beforeEach(() => {
    clearAllMocks();
  });

  it('renders all temperature unit buttons and the Defaults button', () => {
    render(
      <TemperatureUnitButtons
        changeTemperatureUnit={mockChangeTemperatureUnit}
        globalTemperatureUnit="Celsius"
      />,
    );

    assertInDocument(screen.getByText('Temperature Unit'));
    assertInDocument(screen.getByText('Celsius'));
    assertInDocument(screen.getByText('Fahrenheit'));
    assertInDocument(screen.getByText('Kelvin'));
    assertInDocument(screen.getByText('Defaults'));
    assertHasTextContent(screen.getByTestId('tooltip'), 'Applied to relevant temperature layers');
  });

  it('calls changeTemperatureUnit with the correct unit when a button is clicked', () => {
    render(
      <TemperatureUnitButtons
        changeTemperatureUnit={mockChangeTemperatureUnit}
        globalTemperatureUnit="Celsius"
      />,
    );

    fireEvent.click(screen.getByText('Fahrenheit'));
    assertCalledWith(mockChangeTemperatureUnit, 'Fahrenheit');
    assert.equal(mockChangeTemperatureUnit.mock.callCount(), 1);
  });

  it('calls changeTemperatureUnit with an empty string when the Defaults button is clicked', () => {
    render(
      <TemperatureUnitButtons
        changeTemperatureUnit={mockChangeTemperatureUnit}
        globalTemperatureUnit="Celsius"
      />,
    );

    fireEvent.click(screen.getByText('Defaults'));
    assertCalledWith(mockChangeTemperatureUnit, '');
    assert.equal(mockChangeTemperatureUnit.mock.callCount(), 1);
  });

  it('sets the active state correctly based on globalTemperatureUnit prop', () => {
    const { rerender } = render(
      <TemperatureUnitButtons
        changeTemperatureUnit={mockChangeTemperatureUnit}
        globalTemperatureUnit="Fahrenheit"
      />,
    );

    assertHasClass(screen.getByText('Fahrenheit'), 'active');
    assertNotHasClass(screen.getByText('Celsius'), 'active');
    assertNotHasClass(screen.getByText('Defaults'), 'active');

    rerender(
      <TemperatureUnitButtons
        changeTemperatureUnit={mockChangeTemperatureUnit}
        globalTemperatureUnit=""
      />,
    );

    assertHasClass(screen.getByText('Defaults'), 'active');
    assertNotHasClass(screen.getByText('Fahrenheit'), 'active');
  });
});
