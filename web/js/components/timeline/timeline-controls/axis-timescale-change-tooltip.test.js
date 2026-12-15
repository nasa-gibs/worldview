/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasClass, assertInDocument, assertNotInDocument } from '#test/dom';
import { render, fireEvent } from '@testing-library/react';

import AxisTimeScaleChangeTooltip from './axis-timescale-change-tooltip';

const defaultProps = {
  timeScale: 'day',
  toolTipHovered: false,
  changeTimeScale: mock.fn(),
  hasSubdailyLayers: false,
};

const renderTooltip = (props = {}) => render(
  <AxisTimeScaleChangeTooltip {...defaultProps} {...props} />,
);

describe('AxisTimeScaleChangeTooltip', () => {
  beforeEach(() => {
    defaultProps.changeTimeScale.mock.resetCalls();
  });

  describe('rendering', () => {
    it('renders the outer container with id zoom-btn-container-axis', () => {
      const { container } = renderTooltip();
      assertInDocument(container.querySelector('#zoom-btn-container-axis'));
    });

    it('renders the current zoom span with the timeScale text', () => {
      const { getByText } = renderTooltip({ timeScale: 'Month' });
      assertInDocument(getByText('Month'));
    });

    it('current zoom span has zoom-level-display-text class', () => {
      const { container } = renderTooltip();
      assertHasClass(container.querySelector('#current-zoom'), 'zoom-level-display-text');
    });

    it('current zoom span includes zoom-{timeScale} class (lowercased)', () => {
      const { container } = renderTooltip({ timeScale: 'Day' });
      assertHasClass(container.querySelector('#current-zoom'), 'zoom-day');
    });

    it('renders YEAR, MONTH, DAY menu items always', () => {
      const { getByText } = renderTooltip();
      assertInDocument(getByText('YEAR'));
      assertInDocument(getByText('MONTH'));
      assertInDocument(getByText('DAY'));
    });

    it('does not render HOUR or MINUTE when hasSubdailyLayers is false', () => {
      const { queryByText } = renderTooltip({ hasSubdailyLayers: false });
      assertNotInDocument(queryByText('HOUR'));
      assertNotInDocument(queryByText('MINUTE'));
    });

    it('renders HOUR and MINUTE when hasSubdailyLayers is true', () => {
      const { getByText } = renderTooltip({ hasSubdailyLayers: true });
      assertInDocument(getByText('HOUR'));
      assertInDocument(getByText('MINUTE'));
    });
  });

  describe('tooltip visibility', () => {
    it('hides the zoom tooltip when toolTipHovered is false', () => {
      const { container } = renderTooltip({ toolTipHovered: false });
      assert.equal(container.querySelector('.wv-zoom-tooltip').style.display, 'none');
    });

    it('shows the zoom tooltip when toolTipHovered is true', () => {
      const { container } = renderTooltip({ toolTipHovered: true });
      assert.equal(container.querySelector('.wv-zoom-tooltip').style.display, 'block');
    });
  });

  describe('changeTimeScale calls', () => {
    it('calls changeTimeScale with 1 when YEAR is clicked', () => {
      const changeTimeScale = mock.fn();
      const { getByText } = renderTooltip({ changeTimeScale });
      fireEvent.click(getByText('YEAR'));
      assertCalledWith(changeTimeScale, 1);
    });

    it('calls changeTimeScale with 2 when MONTH is clicked', () => {
      const changeTimeScale = mock.fn();
      const { getByText } = renderTooltip({ changeTimeScale });
      fireEvent.click(getByText('MONTH'));
      assertCalledWith(changeTimeScale, 2);
    });

    it('calls changeTimeScale with 3 when DAY is clicked', () => {
      const changeTimeScale = mock.fn();
      const { getByText } = renderTooltip({ changeTimeScale });
      fireEvent.click(getByText('DAY'));
      assertCalledWith(changeTimeScale, 3);
    });

    it('calls changeTimeScale with 4 when HOUR is clicked', () => {
      const changeTimeScale = mock.fn();
      const { getByText } = renderTooltip({ changeTimeScale, hasSubdailyLayers: true });
      fireEvent.click(getByText('HOUR'));
      assertCalledWith(changeTimeScale, 4);
    });

    it('calls changeTimeScale with 5 when MINUTE is clicked', () => {
      const changeTimeScale = mock.fn();
      const { getByText } = renderTooltip({ changeTimeScale, hasSubdailyLayers: true });
      fireEvent.click(getByText('MINUTE'));
      assertCalledWith(changeTimeScale, 5);
    });

    it('calls changeTimeScale exactly once per click', () => {
      const changeTimeScale = mock.fn();
      const { getByText } = renderTooltip({ changeTimeScale });
      fireEvent.click(getByText('YEAR'));
      assert.equal(changeTimeScale.mock.callCount(), 1);
    });
  });

  describe('zoom span classes and ids', () => {
    it('YEAR span has id zoom-years and class zoom-years', () => {
      const { container } = renderTooltip();
      const el = container.querySelector('#zoom-years');
      assertInDocument(el);
      assertHasClass(el, 'zoom-years');
    });

    it('MONTH span has id zoom-months and class zoom-months', () => {
      const { container } = renderTooltip();
      const el = container.querySelector('#zoom-months');
      assertInDocument(el);
      assertHasClass(el, 'zoom-months');
    });

    it('DAY span has id zoom-days and class zoom-days', () => {
      const { container } = renderTooltip();
      const el = container.querySelector('#zoom-days');
      assertInDocument(el);
      assertHasClass(el, 'zoom-days');
    });

    it('HOUR span has id zoom-hours and class zoom-hours when subdaily', () => {
      const { container } = renderTooltip({ hasSubdailyLayers: true });
      const el = container.querySelector('#zoom-hours');
      assertInDocument(el);
      assertHasClass(el, 'zoom-hours');
    });

    it('MINUTE span has id zoom-minutes and class zoom-minutes when subdaily', () => {
      const { container } = renderTooltip({ hasSubdailyLayers: true });
      const el = container.querySelector('#zoom-minutes');
      assertInDocument(el);
      assertHasClass(el, 'zoom-minutes');
    });
  });
});
