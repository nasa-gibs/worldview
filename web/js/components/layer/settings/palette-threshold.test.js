/* eslint-disable react/prop-types */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertChecked, assertHasAttribute, assertInDocument, assertNotChecked } from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('../../util/checkbox', {
  cache: true,
  exports: {
    default: (() => {
      function MockCheckbox({
        id, checked, onCheck, label,
      }) {
        return (
          <label htmlFor={id}>
            <input
              id={id}
              type="checkbox"
              checked={checked}
              onChange={onCheck}
              data-testid={`checkbox-${id}`}
            />
            {label}
          </label>
        );
      }
      return MockCheckbox;
    })(),
  },
});
mock.module('../../../modules/settings/util', {
  cache: true,
  exports: {
    checkTemperatureUnitConversion: mock.fn(() => ({
      needsConversion: false,
      legendTempUnit: null,
    })),
    convertPaletteValue: mock.fn((v) => v),
  },
});

const { default: PaletteThreshold } = require('./palette-threshold');

const legend = {
  refs: ['ref0', 'ref1', 'ref2', 'ref3', 'ref4'],
  tooltips: ['0°C', '25°C', '50°C', '75°C', '100°C'],
  units: 'K',
  minLabel: null,
  maxLabel: null,
};

const palette = {
  entries: { refs: ['ref0', 'ref1', 'ref2', 'ref3', 'ref4'] },
  squash: false,
  noclip: false,
};

const defaultProps = {
  legend,
  palette,
  setRange: mock.fn(),
  min: 0,
  max: 4,
  start: 0,
  end: 4,
  squashed: false,
  noclipped: false,
  index: 0,
  groupName: 'active',
  layerId: 'test-layer',
  globalTemperatureUnit: '',
};

const renderThreshold = (overrides = {}) => {
  const props = { ...defaultProps, ...overrides };
  return render(
    <PaletteThreshold
      legend={props.legend}
      palette={props.palette}
      setRange={props.setRange}
      min={props.min}
      max={props.max}
      start={props.start}
      end={props.end}
      squashed={props.squashed}
      noclipped={props.noclipped}
      index={props.index}
      groupName={props.groupName}
      layerId={props.layerId}
      globalTemperatureUnit={props.globalTemperatureUnit}
    />,
  );
};

beforeEach(() => {
  clearAllMocks();
});

describe('PaletteThreshold', () => {
  describe('layout', () => {
    it('renders the Thresholds heading', () => {
      renderThreshold();
      assertInDocument(screen.getByText('Thresholds'));
    });

    it('renders Squash Palette checkbox', () => {
      renderThreshold();
      assertInDocument(screen.getByText('Squash Palette'));
    });

    it('renders Clip Palette checkbox', () => {
      renderThreshold();
      assertInDocument(screen.getByText('Clip Palette'));
    });

    it('renders two range inputs (min and max sliders)', () => {
      renderThreshold();
      assert.equal(screen.getAllByRole('slider').length, 2);
    });
  });

  describe('squash checkbox', () => {
    it('renders unchecked when squashed is false', () => {
      renderThreshold({ squashed: false });
      assertNotChecked(screen.getByTestId('checkbox-wv-squash-button-check0'));
    });

    it('renders checked when squashed is true', () => {
      renderThreshold({ squashed: true });
      assertChecked(screen.getByTestId('checkbox-wv-squash-button-check0'));
    });

    it('calls setRange when squash checkbox is toggled', () => {
      const setRange = mock.fn();
      renderThreshold({ setRange });
      fireEvent.click(screen.getByTestId('checkbox-wv-squash-button-check0'));
      assert.ok(setRange.mock.callCount() > 0);
    });
  });

  describe('clip (noclip) checkbox', () => {
    it('renders checked (Clip active) when noclipped is false', () => {
      renderThreshold({ noclipped: false });
      assertChecked(screen.getByTestId('checkbox-wv-clip-button-check0'));
    });

    it('renders unchecked when noclipped is true', () => {
      renderThreshold({ noclipped: true });
      assertNotChecked(screen.getByTestId('checkbox-wv-clip-button-check0'));
    });

    it('calls setRange when clip checkbox is toggled', () => {
      const setRange = mock.fn();
      renderThreshold({ setRange });
      fireEvent.click(screen.getByTestId('checkbox-wv-clip-button-check0'));
      assert.ok(setRange.mock.callCount() > 0);
    });
  });

  describe('threshold sliders', () => {
    it('start slider has name="min"', () => {
      renderThreshold();
      const sliders = screen.getAllByRole('slider');
      assertHasAttribute(sliders[0], 'name', 'min');
    });

    it('end slider has name="max"', () => {
      renderThreshold();
      const sliders = screen.getAllByRole('slider');
      assertHasAttribute(sliders[1], 'name', 'max');
    });

    it('calls debounced setRange when start slider changes to a new value', () => {
      useFakeTimers();
      const setRange = mock.fn();
      renderThreshold({ setRange, start: 0, end: 4 });
      const sliders = screen.getAllByRole('slider');
      fireEvent.change(sliders[0], { target: { value: '1' } });
      mock.timers.runAll();
      assert.ok(setRange.mock.callCount() > 0);
      mock.timers.reset();
    });

    it('calls debounced setRange when end slider changes to a new value', () => {
      useFakeTimers();
      const setRange = mock.fn();
      renderThreshold({ setRange, start: 0, end: 4 });
      const sliders = screen.getAllByRole('slider');
      fireEvent.change(sliders[1], { target: { value: '3' } });
      mock.timers.runAll();
      assert.ok(setRange.mock.callCount() > 0);
      mock.timers.reset();
    });
  });

  describe('label display', () => {
    it('renders the start tooltip label with units appended', () => {
      renderThreshold({ start: 0, end: 4 });
      assertInDocument(screen.getByText('0°C K'));
    });

    it('renders the end tooltip label with units appended', () => {
      renderThreshold({ start: 0, end: 4 });
      assertInDocument(screen.getByText('100°C K'));
    });

    it('appends units to non-zero start label', () => {
      renderThreshold({ start: 1, end: 4 });
      assertInDocument(screen.getByText('25°C K'));
    });
  });
});
