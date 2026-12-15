/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasAttribute, assertHasClass, assertInDocument } from '#test/dom';
import { esModule } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    Tooltip: ({
      isOpen, target, dangerouslySetInnerHTML, id, toggle,
    }) => (
      <div data-testid="tooltip-wrapper" data-open={String(isOpen)} data-target={target} id={id}>
        { }
        <div data-testid="tooltip" dangerouslySetInnerHTML={dangerouslySetInnerHTML} />
        <button type="button" data-testid="tooltip-toggle-btn" onClick={toggle}>toggle</button>
      </div>
    ),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon, className }) => (
      <span data-testid={`fa-${icon}`} className={className} />
    ),
  },
});
mock.module('../../util/util', {
  cache: true,
  exports: esModule({
    default: { cleanId: (str) => str.replace(/\W/g, '_') },
  }),
});

const { default: VectorMetaTooltip } = require('./tooltip');

const defaultProps = {
  id: 'row-0',
  index: 0,
  description: 'Feature description text',
};

const renderComponent = (props = {}) => render(
  <VectorMetaTooltip {...defaultProps} {...props} />,
);

describe('VectorMetaTooltip', () => {
  describe('rendering', () => {
    it('renders the outer container div', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('.vector-info-tooltip-case'));
    });

    it('renders the info icon', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('fa-info'));
    });

    it('info icon has vector-info-icon class', () => {
      renderComponent();
      assertHasClass(screen.getByTestId('fa-info'), 'vector-info-icon');
    });

    it('info icon has cursor-pointer class', () => {
      renderComponent();
      assertHasClass(screen.getByTestId('fa-info'), 'cursor-pointer');
    });

    it('computes the element id from util.cleanId', () => {
      renderComponent({ id: 'row-1', index: 2 });
      // cleanId("tooltiprow-12") → "tooltiprow_12"
      assertInDocument(document.getElementById('tooltiprow_12'));
    });

    it('renders the Tooltip with the description via dangerouslySetInnerHTML', () => {
      renderComponent({ description: '<b>Bold description</b>' });
      const tooltip = screen.getByTestId('tooltip');
      assert.ok(tooltip.innerHTML.includes('<b>Bold description</b>'));
    });

    it('Tooltip target matches the sub-case element id', () => {
      renderComponent({ id: 'row-0', index: 0 });
      const elId = 'tooltiprow_00';
      assertHasAttribute(screen.getByTestId('tooltip-wrapper'), 'data-target', elId);
    });
  });

  describe('initial state', () => {
    it('tooltip is closed by default', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('tooltip-wrapper'), 'data-open', 'false');
    });
  });

  describe('mouseEnter', () => {
    it('opens the tooltip on mouseEnter', () => {
      renderComponent();
      fireEvent.mouseEnter(document.querySelector('.vector-info-tooltip-case'));
      assertHasAttribute(screen.getByTestId('tooltip-wrapper'), 'data-open', 'true');
    });
  });

  describe('mouseLeave', () => {
    it('closes the tooltip on mouseLeave', () => {
      renderComponent();
      fireEvent.mouseEnter(document.querySelector('.vector-info-tooltip-case'));
      assertHasAttribute(screen.getByTestId('tooltip-wrapper'), 'data-open', 'true');
      fireEvent.mouseLeave(document.querySelector('.vector-info-tooltip-case'));
      assertHasAttribute(screen.getByTestId('tooltip-wrapper'), 'data-open', 'false');
    });
  });

  describe('state transitions via mouse events', () => {
    it('full open/close cycle: enter → open, leave → closed, enter → open again', () => {
      renderComponent();
      const wrapper = document.querySelector('.vector-info-tooltip-case');
      fireEvent.mouseEnter(wrapper);
      assertHasAttribute(screen.getByTestId('tooltip-wrapper'), 'data-open', 'true');
      fireEvent.mouseLeave(wrapper);
      assertHasAttribute(screen.getByTestId('tooltip-wrapper'), 'data-open', 'false');
      fireEvent.mouseEnter(wrapper);
      assertHasAttribute(screen.getByTestId('tooltip-wrapper'), 'data-open', 'true');
    });

    it('re-render with new description does not reset open state', () => {
      const { rerender } = renderComponent({ description: 'First' });
      const wrapper = document.querySelector('.vector-info-tooltip-case');
      fireEvent.mouseEnter(wrapper);
      assertHasAttribute(screen.getByTestId('tooltip-wrapper'), 'data-open', 'true');
      rerender(<VectorMetaTooltip {...defaultProps} description="Second" />);
      assertHasAttribute(screen.getByTestId('tooltip-wrapper'), 'data-open', 'true');
    });
  });
});
