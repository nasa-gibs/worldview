/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, mock } from 'node:test';
import {
  assertHasClass,
  assertHasTextContent,
  assertInDocument,
  assertNotHasClass,
  assertNotInDocument,
} from '#test/dom';
import { render, screen } from '@testing-library/react';

// adjust the import path if necessary

// Mock the child components to isolate the testing to GifPanelGrid
mock.module('../util/monospace-date', {
  cache: true,
  exports: {
    default: (() => {
      return function MockMonospaceDate({ date }) {
        return <span data-testid="monospace-date">{date}</span>;
      };
    })(),
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => <svg data-testid="fa-icon" />,
  },
});

const { default: GifPanelGrid } = require('./gif-panel-grid');

describe('GifPanelGrid Component', () => {
  const defaultProps = {
    startDate: '2026-05-01',
    endDate: '2026-05-20',
    speed: 10,
    increment: '1 Day',
    valid: true,
    height: 1080,
    width: 1920,
    maxImageDimensionSize: 4096,
    maxGifSize: 250,
    requestSize: 125.556,
  };

  it('renders correctly with valid props', () => {
    render(<GifPanelGrid {...defaultProps} />);

    // Check basic text rendering
    assertInDocument(screen.getByText('Start Date:'));
    assertInDocument(screen.getByText('End Date:'));
    assertInDocument(screen.getByText('10 Frames Per Second'));
    assertInDocument(screen.getByText('1 Day'));
    assertInDocument(screen.getByText('4096px'));
    assertInDocument(screen.getByText('1920px x 1080px'));

    // Check mocked MonospaceDate components
    const dates = screen.getAllByTestId('monospace-date');
    assertHasTextContent(dates[0], '2026-05-01');
    assertHasTextContent(dates[1], '2026-05-20');

    // Check renderImageSize output for valid state
    assertInDocument(screen.getByText('250 MB / ~125.56 MB'));

    // Ensure the invalid icon is NOT rendered
    assertNotInDocument(screen.queryByTestId('fa-icon'));

    // Ensure the dimension container does NOT have the invalid class
    const dimensionContainer = screen.getByText('4096px').parentElement;
    assertHasClass(dimensionContainer, 'grid-child gif-max-size');
    assertNotHasClass(dimensionContainer, 'gif-size-invalid');
  });

  it('renders correctly with invalid props (exceeds size/dimensions)', () => {
    const invalidProps = {
      ...defaultProps,
      valid: false,
      requestSize: 300.123, // Larger than maxGifSize
    };

    render(<GifPanelGrid {...invalidProps} />);

    // Check renderImageSize output for invalid state
    // Note the tilde string differences: "~300.12 MB" vs "/ ~125.56 MB"
    assertInDocument(screen.getByText('250 MB ~300.12 MB'));

    // The 'times' icon should now be rendered
    assertInDocument(screen.getByTestId('fa-icon'));

    // The size container should have the invalid class
    const sizeContainer = screen.getByText('250 MB ~300.12 MB').parentElement;
    assertHasClass(sizeContainer, 'gif-size-invalid');

    // Ensure the max dimension container has the invalid class
    const dimensionContainer = screen.getByText('4096px').parentElement;
    assertHasClass(dimensionContainer, 'gif-size-invalid');
  });
});
