/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasAttribute,
  assertHasClass,
  assertHasTextContent,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => <svg data-testid="fa-icon" />,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    UncontrolledTooltip: ({ children, target }) => (
      <div data-testid="tooltip" data-target={target}>{children}</div>
    ),
  },
});

const { default: LoopButton } = require('./loop-button');

describe('LoopButton Component', () => {
  let defaultProps;

  beforeEach(() => {
    defaultProps = {
      looping: false,
      onLoop: mock.fn(),
      isMobile: false,
    };
  });

  it('renders correctly in desktop mode when not looping', () => {
    render(<LoopButton {...defaultProps} />);

    const button = screen.getByRole('button', { name: 'Enable animation loop' });
    assertInDocument(button);
    assertHasClass(button, 'wv-loop-icon-case wv-icon-case no-drag');
    assertNotHasClass(button, 'active');

    assertHasTextContent(screen.getByTestId('tooltip'), 'Enable animation loop');
    assertHasAttribute(screen.getByTestId('tooltip'), 'data-target', 'loop-button');
    assertInDocument(screen.getByTestId('fa-icon'));
  });

  it('renders correctly when looping is true', () => {
    render(<LoopButton {...defaultProps} looping />);

    const button = screen.getByRole('button', { name: 'Disable animation loop' });
    assertHasClass(button, 'wv-loop-icon-case wv-icon-case no-drag active');

    assertHasTextContent(screen.getByTestId('tooltip'), 'Disable animation loop');
  });

  it('does not render tooltip when in mobile mode', () => {
    render(<LoopButton {...defaultProps} isMobile />);

    assertNotInDocument(screen.queryByTestId('tooltip'));
  });

  it('calls onLoop when button is clicked', () => {
    render(<LoopButton {...defaultProps} />);

    const button = screen.getByRole('button');
    fireEvent.click(button);

    assert.equal(defaultProps.onLoop.mock.callCount(), 1);
  });
});
