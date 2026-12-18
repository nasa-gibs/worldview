/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, mock } from 'node:test';
import {
  assertEmptyDOMElement,
  assertHasAttribute,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { render, screen } from '@testing-library/react';

mock.module('reactstrap', {
  cache: true,
  exports: {
    UncontrolledTooltip: ({
      id, trigger, target, placement, delay, fade, innerClassName, children,
    }) => (
      <div
        data-testid="uncontrolled-tooltip"
        data-id={id}
        data-trigger={trigger}
        data-target={target}
        data-placement={placement}
        data-delay={JSON.stringify(delay)}
        data-fade={String(fade)}
        data-inner-classname={innerClassName}
      >
        {children}
      </div>
    ),
  },
});

const { default: HoverTooltip } = require('./hover-tooltip');

const defaultProps = {
  target: 'some-element',
  labelText: 'Helpful hint',
};

const renderComponent = (props = {}) => render(
  <HoverTooltip {...defaultProps} {...props} />,
);

describe('HoverTooltip', () => {
  describe('when isMobile is falsy (default)', () => {
    it('renders the UncontrolledTooltip', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('uncontrolled-tooltip'));
    });

    it('passes target prop to UncontrolledTooltip', () => {
      renderComponent({ target: 'my-target' });
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-target', 'my-target');
    });

    it('passes labelText as children to UncontrolledTooltip', () => {
      renderComponent({ labelText: 'Some label' });
      assertInDocument(screen.getByText('Some label'));
    });

    it('passes placement "bottom" when provided', () => {
      renderComponent({ placement: 'bottom' });
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-placement', 'bottom');
    });

    it('passes custom placement when provided', () => {
      renderComponent({ placement: 'top' });
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-placement', 'top');
    });

    it('passes delay { show: 50, hide: 0 } when provided', () => {
      renderComponent({ delay: { show: 50, hide: 0 } });
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-delay', JSON.stringify({ show: 50, hide: 0 }));
    });

    it('passes custom delay when provided', () => {
      renderComponent({ delay: { show: 200, hide: 100 } });
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-delay', JSON.stringify({ show: 200, hide: 100 }));
    });

    it('passes fade=true when provided', () => {
      renderComponent({ fade: true });
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-fade', 'true');
    });

    it('passes fade=false when provided', () => {
      renderComponent({ fade: false });
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-fade', 'false');
    });

    it('passes empty innerClassName when provided', () => {
      renderComponent({ innerClassName: '' });
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-inner-classname', '');
    });

    it('passes custom innerClassName when provided', () => {
      renderComponent({ innerClassName: 'my-inner' });
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-inner-classname', 'my-inner');
    });

    it('sets trigger to "hover"', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-trigger', 'hover');
    });

    it('sets id to "center-align-tooltip"', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('uncontrolled-tooltip'), 'data-id', 'center-align-tooltip');
    });
  });

  describe('when isMobile is true', () => {
    it('renders nothing', () => {
      const { container } = renderComponent({ isMobile: true });
      assertEmptyDOMElement(container);
    });

    it('does not render UncontrolledTooltip', () => {
      renderComponent({ isMobile: true });
      assertNotInDocument(screen.queryByTestId('uncontrolled-tooltip'));
    });
  });
});
