import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  unitConvert,
  convertPaletteValue,
  getTemperatureUnitFromAbbrev,
  getAbbrevFromTemperatureUnit,
  checkTemperatureUnitConversion,
} from './util';

describe('getTemperatureUnitFromAbbrev', () => {
  test('returns Kelvin for K', () => {
    assert.equal(getTemperatureUnitFromAbbrev('K'), 'Kelvin');
  });

  test('returns Celsius for °C', () => {
    assert.equal(getTemperatureUnitFromAbbrev('°C'), 'Celsius');
  });

  test('returns Fahrenheit for °F', () => {
    assert.equal(getTemperatureUnitFromAbbrev('°F'), 'Fahrenheit');
  });

  test('returns undefined for unknown abbreviation', () => {
    assert.equal(getTemperatureUnitFromAbbrev('X'), undefined);
  });
});

describe('getAbbrevFromTemperatureUnit', () => {
  test('returns K for Kelvin', () => {
    assert.equal(getAbbrevFromTemperatureUnit('Kelvin'), 'K');
  });

  test('returns °C for Celsius', () => {
    assert.equal(getAbbrevFromTemperatureUnit('Celsius'), '°C');
  });

  test('returns °F for Fahrenheit', () => {
    assert.equal(getAbbrevFromTemperatureUnit('Fahrenheit'), '°F');
  });

  test('returns undefined for unknown unit', () => {
    assert.equal(getAbbrevFromTemperatureUnit('Unknown'), undefined);
  });
});

describe('unitConvert', () => {
  test('converts Fahrenheit to Celsius', () => {
    assert.equal(unitConvert(32, 'Fahrenheit', 'Celsius'), 0);
  });

  test('converts Celsius to Fahrenheit', () => {
    assert.equal(unitConvert(0, 'Celsius', 'Fahrenheit'), 32);
  });

  test('converts Celsius to Kelvin', () => {
    assert.equal(unitConvert(0, 'Celsius', 'Kelvin'), 273.15);
  });

  test('converts Fahrenheit to Kelvin', () => {
    assert.ok(Math.abs(unitConvert(32, 'Fahrenheit', 'Kelvin') - (273.15)) < 0.05);
  });

  test('converts Kelvin to Celsius', () => {
    assert.ok(Math.abs(unitConvert(273.15, 'Kelvin', 'Celsius') - (0)) < 0.05);
  });

  test('converts Kelvin to Fahrenheit', () => {
    assert.ok(Math.abs(unitConvert(273.15, 'Kelvin', 'Fahrenheit') - (32)) < 0.05);
  });

  test('returns undefined for unknown initialUnit', () => {
    assert.equal(unitConvert(100, 'Unknown', 'Celsius'), undefined);
  });

  test('returns undefined when initialUnit is Celsius but targetUnit is unknown', () => {
    assert.equal(unitConvert(100, 'Celsius', 'Unknown'), undefined);
  });

  test('returns undefined when initialUnit is Fahrenheit but targetUnit is unknown', () => {
    assert.equal(unitConvert(100, 'Fahrenheit', 'Unknown'), undefined);
  });

  test('returns undefined when initialUnit is Kelvin but targetUnit is unknown', () => {
    assert.equal(unitConvert(100, 'Kelvin', 'Unknown'), undefined);
  });
});

describe('checkTemperatureUnitConversion', () => {
  test('needsConversion is true when units differ', () => {
    const result = checkTemperatureUnitConversion('°C', 'Fahrenheit');
    assert.equal(result.needsConversion, true);
  });

  test('needsConversion is false when units are the same', () => {
    const result = checkTemperatureUnitConversion('°C', 'Celsius');
    assert.equal(result.needsConversion, false);
  });

  test('needsConversion is false when legendTempUnit is undefined (unknown abbrev)', () => {
    const result = checkTemperatureUnitConversion('X', 'Celsius');
    assert.equal(result.needsConversion, false);
  });

  test('needsConversion is false when globalTemperatureUnit is falsy', () => {
    const result = checkTemperatureUnitConversion('°C', '');
    assert.equal(result.needsConversion, false);
  });

  test('needsConversion is false when both units and globalTemperatureUnit are falsy', () => {
    const result = checkTemperatureUnitConversion('', '');
    assert.equal(result.needsConversion, false);
  });

  test('returns correct legendTempUnit', () => {
    const result = checkTemperatureUnitConversion('K', 'Celsius');
    assert.equal(result.legendTempUnit, 'Kelvin');
  });

  test('returns undefined legendTempUnit for unknown abbreviation', () => {
    const result = checkTemperatureUnitConversion('Z', 'Celsius');
    assert.equal(result.legendTempUnit, undefined);
  });

  test('needsConversion is true when Kelvin abbrev differs from globalTemperatureUnit Fahrenheit', () => {
    const result = checkTemperatureUnitConversion('K', 'Fahrenheit');
    assert.equal(result.needsConversion, true);
  });
});

describe('convertPaletteValue', () => {
  test('converts a single value from Fahrenheit to Celsius', () => {
    assert.equal(convertPaletteValue('32', 'Fahrenheit', 'Celsius'), '0.00 °C');
  });

  test('converts a single value from Celsius to Fahrenheit', () => {
    assert.equal(convertPaletteValue('0', 'Celsius', 'Fahrenheit'), '32.00 °F');
  });

  test('converts a single value from Celsius to Kelvin', () => {
    assert.equal(convertPaletteValue('0', 'Celsius', 'Kelvin'), '273.15 K');
  });

  test('converts a single value from Kelvin to Celsius', () => {
    assert.equal(convertPaletteValue('273.15', 'Kelvin', 'Celsius'), '0.00 °C');
  });

  test('converts a range value (double dash) from Celsius to Fahrenheit', () => {
    assert.equal(convertPaletteValue('0.0 – 100.0', 'Celsius', 'Fahrenheit'), '32.00 – 212.00 °F');
  });

  test('converts a range value from Fahrenheit to Celsius', () => {
    assert.equal(convertPaletteValue('32.0 – 212.0', 'Fahrenheit', 'Celsius'), '0.00 – 100.00 °C');
  });

  test('converts a range value from Kelvin to Fahrenheit', () => {
    const result = convertPaletteValue('273.15 – 373.15', 'Kelvin', 'Fahrenheit');
    assert.match(result, /°F$/);
  });

  test('handles a prefixed single value (e.g. < 180.0)', () => {
    const result = convertPaletteValue('< 32.0', 'Fahrenheit', 'Celsius');
    assert.equal(result, '< 0.00 °C');
  });

  test('handles a prefixed range min value', () => {
    const result = convertPaletteValue('≥ 0.0 – 100.0', 'Celsius', 'Fahrenheit');
    assert.equal(result, '≥ 32.00 – 212.00 °F');
  });

  test('converts a single Kelvin value to Celsius', () => {
    assert.equal(convertPaletteValue('373.15', 'Kelvin', 'Celsius'), '100.00 °C');
  });

  test('converts a range from Celsius to Kelvin', () => {
    const result = convertPaletteValue('0.0 – 100.0', 'Celsius', 'Kelvin');
    assert.equal(result, '273.15 – 373.15 K');
  });
});
