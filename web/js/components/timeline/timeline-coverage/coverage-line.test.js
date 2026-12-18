/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument, assertNotInDocument } from '#test/dom';
import { render } from '@testing-library/react';

mock.module('../../../modules/date/util', {
  cache: true,
  exports: {
    formatDisplayDate: mock.fn((date) => `MOCK_${date.toISOString().split('T')[0]}`),
  },
});

const { default: CoverageLine } = require('./coverage-line');

const defaultOption = {
  leftOffset: 0,
  isWidthGreaterThanRendered: false,
  width: 100,
  layerStartBeforeAxisFront: false,
  layerEndBeforeAxisBack: false,
};

const defaultProps = {
  id: 'test-layer',
  options: [{ ...defaultOption }],
  lineType: 'SINGLE',
  startDate: '2020-01-01T00:00:00.000Z',
  endDate: '2020-12-31T00:00:00.000Z',
  color: 'rgb(0, 69, 123)',
  layerPeriod: 'days',
  index: '0',
  positionTransformX: 50,
};

const renderComponent = (props = {}) => render(
  <svg>
    <CoverageLine {...defaultProps} {...props} />
  </svg>,
);

const getRect = (container) => container.querySelector('.layer-coverage-line');

describe('CoverageLine', () => {
  describe('getFormattedDisplayDates — SINGLE lineType', () => {
    it('formats both dates and builds toolTipText', () => {
      const result = CoverageLine.getFormattedDisplayDates(
        'SINGLE', '2020-01-01T00:00:00.000Z', '2020-12-31T00:00:00.000Z', 'days',
      );
      assert.equal(result.dateRangeStart, 'MOCK_2020-01-01');
      assert.equal(result.dateRangeEnd, 'MOCK_2020-12-31');
      assert.equal(result.toolTipText, 'MOCK_2020-01-01 to MOCK_2020-12-31');
    });

    it('uses "Start" when startDate is null', () => {
      const result = CoverageLine.getFormattedDisplayDates(
        'SINGLE', null, '2020-12-31T00:00:00.000Z', 'days',
      );
      assert.equal(result.dateRangeStart, 'Start');
      assert.equal(result.toolTipText, 'Start to MOCK_2020-12-31');
    });

    it('uses "Present" when endDate is null', () => {
      const result = CoverageLine.getFormattedDisplayDates(
        'SINGLE', '2020-01-01T00:00:00.000Z', null, 'days',
      );
      assert.equal(result.dateRangeEnd, 'Present');
      assert.equal(result.toolTipText, 'MOCK_2020-01-01 to Present');
    });

    it('uses "Start" and "Present" when both dates are null', () => {
      const result = CoverageLine.getFormattedDisplayDates('SINGLE', null, null, 'days');
      assert.equal(result.dateRangeStart, 'Start');
      assert.equal(result.dateRangeEnd, 'Present');
      assert.equal(result.toolTipText, 'Start to Present');
    });
  });

  describe('getFormattedDisplayDates — MULTI lineType / minutes period', () => {
    it('extracts time portion and builds hh:mm toolTipText', () => {
      const result = CoverageLine.getFormattedDisplayDates(
        'MULTI', '2020-01-01T14:50:00.000Z', '2020-01-01T15:00:00.000Z', 'minutes',
      );
      assert.equal(result.toolTipText, '14:50 to 15:00');
    });

    it('replaces colons and dots in dateRangeStart with underscores', () => {
      const result = CoverageLine.getFormattedDisplayDates(
        'MULTI', '2020-01-01T14:50:00.000Z', '2020-01-01T15:00:00.000Z', 'minutes',
      );
      assert.equal(result.dateRangeStart, '14_50_00_000Z');
    });

    it('replaces colons and dots in dateRangeEnd with underscores', () => {
      const result = CoverageLine.getFormattedDisplayDates(
        'MULTI', '2020-01-01T14:50:00.000Z', '2020-01-01T15:00:00.000Z', 'minutes',
      );
      assert.equal(result.dateRangeEnd, '15_00_00_000Z');
    });
  });

  describe('getFormattedDisplayDates — MULTI lineType / non-minutes period', () => {
    it('formats full dates for days period', () => {
      const result = CoverageLine.getFormattedDisplayDates(
        'MULTI', '2020-01-01T00:00:00.000Z', '2020-12-31T00:00:00.000Z', 'days',
      );
      assert.equal(result.dateRangeStart, 'MOCK_2020-01-01');
      assert.equal(result.dateRangeEnd, 'MOCK_2020-12-31');
      assert.equal(result.toolTipText, 'MOCK_2020-01-01 to MOCK_2020-12-31');
    });

    it('formats full dates for months period', () => {
      const result = CoverageLine.getFormattedDisplayDates(
        'MULTI', '2020-01-01T00:00:00.000Z', '2020-06-01T00:00:00.000Z', 'months',
      );
      assert.equal(result.toolTipText, 'MOCK_2020-01-01 to MOCK_2020-06-01');
    });
  });

  describe('getFormattedDisplayDates — unknown lineType', () => {
    it('returns undefined values for unrecognised lineType', () => {
      const result = CoverageLine.getFormattedDisplayDates(
        'UNKNOWN', '2020-01-01T00:00:00.000Z', '2020-12-31T00:00:00.000Z', 'days',
      );
      assert.equal(result.dateRangeStart, undefined);
      assert.equal(result.dateRangeEnd, undefined);
      assert.equal(result.toolTipText, undefined);
    });
  });

  describe('rendering', () => {
    it('renders a <g> with clipPath per option', () => {
      const { container } = renderComponent();
      const groups = container.querySelectorAll('g[clip-path="url(#coverageLineBoundary)"]');
      assert.equal(groups.length, 1);
    });

    it('renders multiple <g> elements for multiple options', () => {
      const { container } = renderComponent({
        options: [{ ...defaultOption }, { ...defaultOption, leftOffset: 10 }],
      });
      const groups = container.querySelectorAll('g[clip-path="url(#coverageLineBoundary)"]');
      assert.equal(groups.length, 2);
    });

    it('renders a <rect> with class layer-coverage-line', () => {
      const { container } = renderComponent();
      assertInDocument(getRect(container));
    });

    it('rect has a <title> containing the toolTipText', () => {
      const { container } = renderComponent();
      const title = getRect(container).querySelector('title');
      assert.equal(title.textContent, 'MOCK_2020-01-01 to MOCK_2020-12-31');
    });

    it('rect id encodes layer id, dateRangeStart and dateRangeEnd', () => {
      const { container } = renderComponent();
      const rect = getRect(container);
      assert.ok(rect.id.includes('test-layer'));
      assert.ok(rect.id.includes('MOCK_2020-01-01'));
      assert.ok(rect.id.includes('MOCK_2020-12-31'));
    });

    it('rect id for minutes MULTI uses underscore-encoded time strings', () => {
      const { container } = renderComponent({
        lineType: 'MULTI',
        layerPeriod: 'minutes',
        startDate: '2020-01-01T14:50:00.000Z',
        endDate: '2020-01-01T15:00:00.000Z',
      });
      const rect = getRect(container);
      assert.ok(rect.id.includes('14_50_00_000Z'));
      assert.ok(rect.id.includes('15_00_00_000Z'));
    });

    it('renders nothing when options array is empty', () => {
      const { container } = renderComponent({ options: [] });
      assertNotInDocument(container.querySelector('.layer-coverage-line'));
    });
  });

  describe('patternType — rect fill', () => {
    it('uses coverage-line-pattern for blue color', () => {
      const { container } = renderComponent({ color: 'rgb(0, 69, 123)' });
      assert.equal(getRect(container).getAttribute('fill'), 'url(#coverage-line-pattern)');
    });

    it('uses coverage-line-pattern-hidden for non-blue color', () => {
      const { container } = renderComponent({ color: 'rgb(116, 116, 116)' });
      assert.equal(getRect(container).getAttribute('fill'), 'url(#coverage-line-pattern-hidden)');
    });
  });

  describe('lineWidth — Math.max(width, 0)', () => {
    it('uses positive width as-is', () => {
      const { container } = renderComponent({
        options: [{ ...defaultOption, width: 80 }],
      });
      assert.equal(getRect(container).getAttribute('width'), '80px');
    });

    it('clamps negative width to 0', () => {
      const { container } = renderComponent({
        options: [{ ...defaultOption, width: -10 }],
      });
      assert.equal(getRect(container).getAttribute('width'), '0px');
    });

    it('uses 0 for zero width', () => {
      const { container } = renderComponent({
        options: [{ ...defaultOption, width: 0 }],
      });
      assert.equal(getRect(container).getAttribute('width'), '0px');
    });
  });

  describe('rectTransform', () => {
    it('uses positionTransformX when leftOffset=0, isWidthGreaterThanRendered=true, layerEndBeforeAxisBack=false', () => {
      const { container } = renderComponent({
        positionTransformX: 50,
        options: [{
          ...defaultOption,
          leftOffset: 0,
          isWidthGreaterThanRendered: true,
          layerEndBeforeAxisBack: false,
        }],
      });
      assert.equal(getRect(container).getAttribute('transform'), 'translate(50)');
    });

    it('uses leftOffset when leftOffset is non-zero', () => {
      const { container } = renderComponent({
        options: [{ ...defaultOption, leftOffset: 30 }],
      });
      assert.equal(getRect(container).getAttribute('transform'), 'translate(30)');
    });

    it('uses leftOffset when isWidthGreaterThanRendered is false', () => {
      const { container } = renderComponent({
        positionTransformX: 50,
        options: [{ ...defaultOption, leftOffset: 0, isWidthGreaterThanRendered: false }],
      });
      assert.equal(getRect(container).getAttribute('transform'), 'translate(0)');
    });
  });

  describe('lineRadius — rect rx attribute', () => {
    it('is "6" when isWidthGreaterThanRendered is false', () => {
      const { container } = renderComponent({
        options: [{ ...defaultOption, isWidthGreaterThanRendered: false }],
      });
      assert.equal(getRect(container).getAttribute('rx'), '6');
    });

    it('is "6" when isWidthGreaterThanRendered=true and leftOffset is non-zero', () => {
      const { container } = renderComponent({
        options: [{ ...defaultOption, isWidthGreaterThanRendered: true, leftOffset: 5 }],
      });
      assert.equal(getRect(container).getAttribute('rx'), '6');
    });

    it('is "0" when isWidthGreaterThanRendered=true, leftOffset=0, no false-transform', () => {
      const { container } = renderComponent({
        options: [{
          ...defaultOption,
          leftOffset: 0,
          isWidthGreaterThanRendered: true,
          layerEndBeforeAxisBack: false,
          layerStartBeforeAxisFront: false,
        }],
      });
      assert.equal(getRect(container).getAttribute('rx'), '0');
    });
  });

  describe('false transform branch', () => {
    it('fires when isWidthGreaterThanRendered=true and layerEndBeforeAxisBack=true: adjusts width, transform, rx=6', () => {
      const { container } = renderComponent({
        positionTransformX: 50,
        options: [{
          ...defaultOption,
          leftOffset: 0,
          isWidthGreaterThanRendered: true,
          layerEndBeforeAxisBack: true,
          width: 100,
        }],
      });
      const rect = getRect(container);
      assert.equal(rect.getAttribute('width'), '50px');           // 100 - 50
      assert.equal(rect.getAttribute('transform'), 'translate(50)'); // 0 + 50
      assert.equal(rect.getAttribute('rx'), '6');
    });

    it('fires when isWidthGreaterThanRendered=false and layerStartBeforeAxisFront=true: adjusts width, transform, rx=6', () => {
      const { container } = renderComponent({
        positionTransformX: 50,
        options: [{
          ...defaultOption,
          leftOffset: 0,
          isWidthGreaterThanRendered: false,
          layerStartBeforeAxisFront: true,
          width: 100,
        }],
      });
      const rect = getRect(container);
      assert.equal(rect.getAttribute('width'), '50px');
      assert.equal(rect.getAttribute('transform'), 'translate(50)');
      assert.equal(rect.getAttribute('rx'), '6');
    });

    it('does not fire when leftOffset is non-zero', () => {
      const { container } = renderComponent({
        positionTransformX: 50,
        options: [{
          ...defaultOption,
          leftOffset: 10,
          isWidthGreaterThanRendered: true,
          layerEndBeforeAxisBack: true,
          width: 100,
        }],
      });
      const rect = getRect(container);
      assert.equal(rect.getAttribute('width'), '100px');
      assert.equal(rect.getAttribute('transform'), 'translate(10)');
    });
  });
});
