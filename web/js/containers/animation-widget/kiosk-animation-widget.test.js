/* eslint-disable react/jsx-props-no-spreading */
import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render } from '@testing-library/react';

mock.module('../../components/kiosk/util', {
  cache: true,
  exports: {
    formatKioskDate: mock.fn((date, hasSubdailyLayers) => (
      hasSubdailyLayers
        ? `subdaily:${date.toISOString()}`
        : `daily:${date.toISOString()}`
    )),
  },
});

const { formatKioskDate } = require('../../components/kiosk/util');
const { default: KioskAnimationWidget } = require('./kiosk-animation-widget');

const startDate = new Date('2023-01-01T00:00:00.000Z');

const endDate = new Date('2023-01-10T00:00:00.000Z');

const defaultProps = {
  startDate,
  endDate,
  hasSubdailyLayers: false,
};

const renderWidget = (overrides = {}) => render(
  <KioskAnimationWidget {...defaultProps} {...overrides} />,
);

beforeEach(() => {
  clearAllMocks();
});

describe('KioskAnimationWidget rendering', () => {
  test('renders wrapper and widget divs', () => {
    const { container } = renderWidget();
    assertInDocument(container.querySelector('.wv-kiosk-animation-wrapper'));
    assertInDocument(container.querySelector('.wv-kiosk-animation-widget'));
    assertInDocument(container.querySelector('.kiosk-animation-widget-row'));
  });

  test('renders " to " middle label', () => {
    const { container } = renderWidget();
    const middle = container.querySelector('#kiosk-animation-widget-middle-label');
    assertInDocument(middle);
    assert.equal(middle.textContent, ' to ');
  });

  test('renders two label spans', () => {
    const { container } = renderWidget();
    const labels = container.querySelectorAll('.kiosk-animation-widget-label');
    assert.equal(labels.length, 2);
  });

  test('renders formatted start date in first label', () => {
    renderWidget({ hasSubdailyLayers: false });
    const labels = document.querySelectorAll('.kiosk-animation-widget-label');
    assert.equal(labels[0].textContent, `daily:${startDate.toISOString()}`);
  });

  test('renders formatted end date in second label', () => {
    renderWidget({ hasSubdailyLayers: false });
    const labels = document.querySelectorAll('.kiosk-animation-widget-label');
    assert.equal(labels[1].textContent, `daily:${endDate.toISOString()}`);
  });

  test('renders subdaily formatted dates when hasSubdailyLayers is true', () => {
    renderWidget({ hasSubdailyLayers: true });
    const labels = document.querySelectorAll('.kiosk-animation-widget-label');
    assert.equal(labels[0].textContent, `subdaily:${startDate.toISOString()}`);
    assert.equal(labels[1].textContent, `subdaily:${endDate.toISOString()}`);
  });
});

describe('KioskAnimationWidget formatKioskDate calls', () => {
  test('calls formatKioskDate with startDate and hasSubdailyLayers', () => {
    renderWidget({ hasSubdailyLayers: false });
    assertCalledWith(formatKioskDate, startDate, false);
  });

  test('calls formatKioskDate with endDate and hasSubdailyLayers', () => {
    renderWidget({ hasSubdailyLayers: false });
    assertCalledWith(formatKioskDate, endDate, false);
  });

  test('calls formatKioskDate twice per render', () => {
    renderWidget();
    assert.equal(formatKioskDate.mock.callCount(), 2);
  });

  test('passes hasSubdailyLayers true to formatKioskDate', () => {
    renderWidget({ hasSubdailyLayers: true });
    assertCalledWith(formatKioskDate, startDate, true);
    assertCalledWith(formatKioskDate, endDate, true);
  });

  test('uses return value of formatKioskDate for display', () => {
    formatKioskDate.mock.mockImplementation(() => 'Mocked Date');
    renderWidget();
    const labels = document.querySelectorAll('.kiosk-animation-widget-label');
    assert.equal(labels[0].textContent, 'Mocked Date');
    assert.equal(labels[1].textContent, 'Mocked Date');
  });
});
