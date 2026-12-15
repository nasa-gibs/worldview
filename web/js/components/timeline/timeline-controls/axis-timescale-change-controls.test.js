/* eslint-disable react/jsx-props-no-spreading */

import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasClass, assertInDocument } from '#test/dom';
import { render, fireEvent } from '@testing-library/react';

mock.module('./axis-timescale-change-tooltip', {
  cache: true,
  exports: {
    default: function MockTooltip({
      timeScale, toolTipHovered, changeTimeScale, hasSubdailyLayers,
    }) {
      return (
        <div
          data-testid="tooltip"
          data-timescale={timeScale}
          data-tooltip-hovered={String(toolTipHovered)}
          data-has-subdaily={String(hasSubdailyLayers)}
        >
          <button type="button" data-testid="change-timescale-btn" onClick={() => changeTimeScale('day')}>
            change
          </button>
        </div>
      );
    },
  },
});
mock.module('../../util/arrow', {
  cache: true,
  exports: {
    default: function MockArrow({ direction, onClick, type }) {
      return (
        <button
          type="button"
          data-testid={`arrow-${direction}`}
          data-type={type}
          onClick={onClick}
        >
          {direction}
        </button>
      );
    },
  },
});

const { default: AxisTimeScaleChangeControls } = require('./axis-timescale-change-controls');

const defaultProps = {
  timeScale: 'day',
  toolTipHovered: false,
  changeTimeScale: mock.fn(),
  hasSubdailyLayers: false,
  decrementTimeScale: mock.fn(),
  incrementTimeScale: mock.fn(),
};

const renderControls = (props = {}) => render(
  <AxisTimeScaleChangeControls {...defaultProps} {...props} />,
);

describe('AxisTimeScaleChangeControls', () => {
  beforeEach(() => {
    defaultProps.changeTimeScale.mock.resetCalls();
    defaultProps.decrementTimeScale.mock.resetCalls();
    defaultProps.incrementTimeScale.mock.resetCalls();
  });

  describe('rendering', () => {
    it('renders the outer container with correct class', () => {
      const { container } = renderControls();
      assertHasClass(container.firstChild, 'zoom-level-change-arrows');
    });

    it('renders the tooltip child', () => {
      const { getByTestId } = renderControls();
      assertInDocument(getByTestId('tooltip'));
    });

    it('renders an up arrow', () => {
      const { getByTestId } = renderControls();
      assertInDocument(getByTestId('arrow-up'));
    });

    it('renders a down arrow', () => {
      const { getByTestId } = renderControls();
      assertInDocument(getByTestId('arrow-down'));
    });

    it('up arrow has zoom-level-up type', () => {
      const { getByTestId } = renderControls();
      assert.equal(getByTestId('arrow-up').dataset.type, 'zoom-level-up');
    });

    it('down arrow has zoom-level-down type', () => {
      const { getByTestId } = renderControls();
      assert.equal(getByTestId('arrow-down').dataset.type, 'zoom-level-down');
    });
  });

  describe('prop forwarding to tooltip', () => {
    it('passes timeScale to tooltip', () => {
      const { getByTestId } = renderControls({ timeScale: 'month' });
      assert.equal(getByTestId('tooltip').dataset.timescale, 'month');
    });

    it('passes toolTipHovered=true to tooltip', () => {
      const { getByTestId } = renderControls({ toolTipHovered: true });
      assert.equal(getByTestId('tooltip').dataset.tooltipHovered, 'true');
    });

    it('passes toolTipHovered=false to tooltip', () => {
      const { getByTestId } = renderControls({ toolTipHovered: false });
      assert.equal(getByTestId('tooltip').dataset.tooltipHovered, 'false');
    });

    it('passes hasSubdailyLayers=true to tooltip', () => {
      const { getByTestId } = renderControls({ hasSubdailyLayers: true });
      assert.equal(getByTestId('tooltip').dataset.hasSubdaily, 'true');
    });

    it('passes hasSubdailyLayers=false to tooltip', () => {
      const { getByTestId } = renderControls({ hasSubdailyLayers: false });
      assert.equal(getByTestId('tooltip').dataset.hasSubdaily, 'false');
    });

    it('passes changeTimeScale through to tooltip and it is callable', () => {
      const changeTimeScale = mock.fn();
      const { getByTestId } = renderControls({ changeTimeScale });
      fireEvent.click(getByTestId('change-timescale-btn'));
      assertCalledWith(changeTimeScale, 'day');
    });
  });

  describe('onClickUp', () => {
    it('calls decrementTimeScale when up arrow is clicked', () => {
      const decrementTimeScale = mock.fn();
      const { getByTestId } = renderControls({ decrementTimeScale });
      fireEvent.click(getByTestId('arrow-up'));
      assert.equal(decrementTimeScale.mock.callCount(), 1);
    });

    it('does not call incrementTimeScale when up arrow is clicked', () => {
      const incrementTimeScale = mock.fn();
      const { getByTestId } = renderControls({ incrementTimeScale });
      fireEvent.click(getByTestId('arrow-up'));
      assert.equal(incrementTimeScale.mock.callCount(), 0);
    });
  });

  describe('onClickDown', () => {
    it('calls incrementTimeScale when down arrow is clicked', () => {
      const incrementTimeScale = mock.fn();
      const { getByTestId } = renderControls({ incrementTimeScale });
      fireEvent.click(getByTestId('arrow-down'));
      assert.equal(incrementTimeScale.mock.callCount(), 1);
    });

    it('does not call decrementTimeScale when down arrow is clicked', () => {
      const decrementTimeScale = mock.fn();
      const { getByTestId } = renderControls({ decrementTimeScale });
      fireEvent.click(getByTestId('arrow-down'));
      assert.equal(decrementTimeScale.mock.callCount(), 0);
    });
  });
});
