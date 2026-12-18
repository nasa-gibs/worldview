/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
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
    FontAwesomeIcon: ({ icon }) => <svg data-testid={`fa-icon-${icon}`} />,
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

const { default: PlayButton } = require('./play-button');

describe('PlayButton Component', () => {
  let defaultProps;

  beforeEach(() => {
    defaultProps = {
      playing: false,
      pause: mock.fn(),
      play: mock.fn(),
      isDisabled: false,
      isMobile: false,
    };
  });

  it('renders correctly when not playing and not disabled', () => {
    render(<PlayButton {...defaultProps} />);

    const button = screen.getByRole('button', { name: 'Play animation' });
    assertInDocument(button);
    assertHasClass(button, 'wv-anim-play-case wv-icon-case no-drag');
    assertNotHasClass(button, 'disabled');

    assertHasTextContent(screen.getByTestId('tooltip'), 'Play animation');
    assertInDocument(screen.getByTestId('fa-icon-play'));

    fireEvent.click(button);
    assert.equal(defaultProps.play.mock.callCount(), 1);
    assert.equal(defaultProps.pause.mock.callCount(), 0);
  });

  it('renders correctly when playing is true', () => {
    render(<PlayButton {...defaultProps} playing />);

    const button = screen.getByRole('button', { name: 'Pause animation' });
    assertInDocument(button);

    assertHasTextContent(screen.getByTestId('tooltip'), 'Pause animation');
    assertInDocument(screen.getByTestId('fa-icon-pause'));

    fireEvent.click(button);
    assert.equal(defaultProps.pause.mock.callCount(), 1);
    assert.equal(defaultProps.play.mock.callCount(), 0);
  });

  it('renders correctly when disabled is true', () => {
    render(<PlayButton {...defaultProps} isDisabled />);

    const expectedLabel = 'Too many animation frames. Reduce time range or increase increment size.';
    const button = screen.getByRole('button', { name: expectedLabel });

    assertHasClass(button, 'disabled');
    assertHasTextContent(screen.getByTestId('tooltip'), expectedLabel);

    fireEvent.click(button);
    assert.equal(defaultProps.play.mock.callCount(), 0);
    assert.equal(defaultProps.pause.mock.callCount(), 0);
  });

  it('does not render tooltip when isMobile is true', () => {
    render(<PlayButton {...defaultProps} isMobile />);

    assertNotInDocument(screen.queryByTestId('tooltip'));
  });
});
