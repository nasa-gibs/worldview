/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertLastCalledWith } from '#test/assert';
import { assertHasStyle, assertInDocument } from '#test/dom';
import { clearAllMocks, esModule, returns } from '#test/mock';
import { render, cleanup } from '@testing-library/react';

// Stand-ins for Jest's automocks of these modules.
mock.module('ol/Overlay', {
  cache: true,
  exports: {
    default: mock.fn(function MockOverlay() {
      this.setPosition = mock.fn();
    }),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: esModule({ default: { dateAdd: mock.fn() } }),
});
mock.module('../../modules/compare/selectors', {
  cache: true,
  exports: { getCompareDates: mock.fn() },
});

const OlOverlay = require('ol/Overlay');
const { default: LineText } = require('./text');
const compareSelectors = require('../../modules/compare/selectors');
const { default: util } = require('../../util/util');

describe('LineText Component', () => {
  const mockMap = {
    addOverlay: mock.fn(),
  };

  const defaultProps = {
    active: true,
    date: new Date('2023-01-15'),
    x: 100,
    isCompareActive: false,
    isLeft: false,
    map: mockMap,
    textCoords: [100, 200],
  };

  beforeEach(() => {
    clearAllMocks();
    OlOverlay.mock.resetCalls();
  });

  afterEach(() => {
    cleanup();
  });

  describe('getDateText', () => {
    it('should display comparison text when compare is active (left)', () => {
      const props = {
        ...defaultProps, isCompareActive: true, isLeft: true, active: true,
      };
      const { container } = render(<LineText {...props} />);
      const texts = container.querySelectorAll('text');

      assert.equal(texts[0].textContent, '+ 1 day');
      assert.equal(texts[1].textContent, '');
    });

    it('should display comparison text when compare is active (right)', () => {
      const props = {
        ...defaultProps, isCompareActive: true, isLeft: false, active: true,
      };
      const { container } = render(<LineText {...props} />);
      const texts = container.querySelectorAll('text');

      assert.equal(texts[0].textContent, '');
      assert.equal(texts[1].textContent, '- 1 day');
    });

    it('should display dates from selector when compare is not active', () => {
      const mockDate = new Date('2023-01-15');
      const mockDateA = '2023-01-16';
      const mockDateB = '2023-01-15';
      const props = {
        ...defaultProps, date: mockDate, isCompareActive: false, active: true,
      };

      util.dateAdd.mock.mockImplementation(returns(new Date('2023-01-16')));
      compareSelectors.getCompareDates.mock.mockImplementation(returns({
        dateA: mockDateA,
        dateB: mockDateB,
      }));

      const { container } = render(<LineText {...props} />);
      const texts = container.querySelectorAll('text');

      assertCalledWith(util.dateAdd, mockDate, 'day', 1);
      assert.ok(compareSelectors.getCompareDates.mock.callCount() > 0);
      assert.equal(texts[0].textContent, mockDateA);
      assert.equal(texts[1].textContent, mockDateB);
    });
  });

  describe('render', () => {
    it('should render SVG with correct styling', () => {
      const { container } = render(<LineText {...defaultProps} />);
      const svg = container.querySelector('svg.dateline-text');

      assertInDocument(svg);
      assertHasStyle(svg, 'position: absolute');
      assertHasStyle(svg, 'pointer-events: none');
    });

    it('should render text elements when active is true', () => {
      const props = { ...defaultProps, active: true };
      const { container } = render(<LineText {...props} />);

      assert.equal(container.querySelectorAll('text').length, 2);
      assert.equal(container.querySelectorAll('rect').length, 2);
    });

    it('should not render text elements when active is false', () => {
      const props = { ...defaultProps, active: false };
      const { container } = render(<LineText {...props} />);

      assert.equal(container.querySelectorAll('text').length, 0);
      assert.equal(container.querySelectorAll('rect').length, 0);
    });

    it('should adjust text width for compare mode', () => {
      const props = { ...defaultProps, isCompareActive: true, active: true };
      compareSelectors.getCompareDates.mock.mockImplementation(returns({
        dateA: 'dateA',
        dateB: 'dateB',
      }));

      const { container } = render(<LineText {...props} />);
      const rects = container.querySelectorAll('rect');

      assert.equal(Number(rects[0].getAttribute('width')), 70);
      assert.equal(Number(rects[1].getAttribute('width')), 70);
    });

    it('should set correct text opacity based on date values', () => {
      compareSelectors.getCompareDates.mock.mockImplementation(returns({
        dateA: 'dateA',
        dateB: 'dateB',
      }));

      const { container } = render(<LineText {...defaultProps} active />);
      const texts = container.querySelectorAll('text');

      assert.equal(texts[0].getAttribute('opacity'), '1');
      assert.equal(texts[1].getAttribute('opacity'), '1');
    });

    it('should set zero opacity when date is null', () => {
      compareSelectors.getCompareDates.mock.mockImplementation(returns({
        dateA: null,
        dateB: null,
      }));

      const { container } = render(<LineText {...defaultProps} active />);
      const texts = container.querySelectorAll('text');

      assert.equal(texts[0].getAttribute('opacity'), '0');
      assert.equal(texts[1].getAttribute('opacity'), '0');
    });

    it('should position second rect correctly', () => {
      compareSelectors.getCompareDates.mock.mockImplementation(returns({
        dateA: 'dateA',
        dateB: 'dateB',
      }));

      const { container } = render(<LineText {...defaultProps} active />);
      const rects = container.querySelectorAll('rect');
      const texts = container.querySelectorAll('text');

      assert.equal(Number(rects[1].getAttribute('x')), 134);
      assert.equal(Number(texts[1].getAttribute('x')), 140);
    });

    it('should use correct SVG transform based on widths', () => {
      const props = { ...defaultProps, isCompareActive: false };
      const { container } = render(<LineText {...props} />);
      const svg = container.querySelector('svg');

      assert.ok(svg.style.transform.includes('translateX'));
    });

    it('should use shorter widths in compare mode for transform', () => {
      const props = { ...defaultProps, isCompareActive: true };
      const { container } = render(<LineText {...props} />);
      const svg = container.querySelector('svg');

      assert.equal(svg.style.transform, 'translateX(-85px)');
    });
  });

  describe('PropTypes', () => {
    it('should have correct propTypes defined', () => {
      assert.notEqual(LineText.propTypes, undefined);
      assert.notEqual(LineText.propTypes.active, undefined);
      assert.notEqual(LineText.propTypes.date, undefined);
      assert.notEqual(LineText.propTypes.x, undefined);
      assert.notEqual(LineText.propTypes.isCompareActive, undefined);
      assert.notEqual(LineText.propTypes.isLeft, undefined);
      assert.notEqual(LineText.propTypes.map, undefined);
      assert.notEqual(LineText.propTypes.textCoords, undefined);
    });
  });

  describe('Integration Tests', () => {
    it('should handle full lifecycle with compare mode', () => {
      compareSelectors.getCompareDates.mock.mockImplementation(returns({
        dateA: 'dateA',
        dateB: 'dateB',
      }));

      const mockOverlay = {
        setPosition: mock.fn(),
      };
      OlOverlay.mock.mockImplementation(() => mockOverlay);

      const { container, rerender } = render(<LineText {...defaultProps} isCompareActive />);

      assert.equal(container.querySelectorAll('text').length, 2);
      assert.ok(mockOverlay.setPosition.mock.callCount() > 0);

      rerender(<LineText {...defaultProps} isCompareActive x={200} textCoords={[200, 250]} />);
      assertLastCalledWith(mockOverlay.setPosition, [200, 250]);
    });

    it('should handle null date gracefully', () => {
      compareSelectors.getCompareDates.mock.mockImplementation(returns({
        dateA: null,
        dateB: null,
      }));

      const props = { ...defaultProps, date: null, active: true };
      const { container } = render(<LineText {...props} />);

      const texts = container.querySelectorAll('text');
      assert.equal(texts[0].getAttribute('opacity'), '0');
      assert.equal(texts[1].getAttribute('opacity'), '0');
    });

    it('should handle rect opacity based on date presence', () => {
      compareSelectors.getCompareDates.mock.mockImplementation(returns({
        dateA: '2023-01-16',
        dateB: null,
      }));

      const { container } = render(<LineText {...defaultProps} active />);
      const rects = container.querySelectorAll('rect');

      assert.equal(rects[0].getAttribute('opacity'), '0.85');
      assert.equal(rects[1].getAttribute('opacity'), '0');
    });
  });
});
