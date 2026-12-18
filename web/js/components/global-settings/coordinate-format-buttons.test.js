/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: () => <span data-testid="font-awesome-icon" />,
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Button: ({ children, onClick, id, ...props }) => (
      <button onClick={onClick} id={id} data-testid={`button-${id}`} {...props}>
        {children}
      </button>
    ),
    ButtonGroup: ({ children }) => <div data-testid="button-group">{children}</div>,
    UncontrolledTooltip: ({ children, id, target }) => (
      <div data-testid={`tooltip-${id}`} data-target={target}>
        {children}
      </div>
    ),
  },
});

const { default: CoordinateFormatButtons } = require('./coordinate-format-buttons');

describe('CoordinateFormatButtons', () => {
  it('should render the component with heading', () => {
    const mockChangeCoordinateFormat = mock.fn();
    render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dd"
      />,
    );

    assertInDocument(screen.getByText(/Coordinate Format \(latitude, longitude\)/i));
  });

  it('should render tooltip with correct text', () => {
    const mockChangeCoordinateFormat = mock.fn();
    render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dd"
      />,
    );

    assertInDocument(screen.getByText('Applied to all on screen coordinates'));
  });

  it('should render info icon', () => {
    const mockChangeCoordinateFormat = mock.fn();
    render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dd"
      />,
    );

    assertInDocument(screen.getByTestId('font-awesome-icon'));
  });

  it('should render three buttons for each coordinate format', () => {
    const mockChangeCoordinateFormat = mock.fn();
    render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dd"
      />,
    );

    assertInDocument(screen.getByTestId('button-group'));
    assertInDocument(screen.getByTestId('button-latlon-dd-btn'));
    assertInDocument(screen.getByTestId('button-latlon-dm-btn'));
    assertInDocument(screen.getByTestId('button-latlon-dms-btn'));
  });

  it('should display correct label text on buttons', () => {
    const mockChangeCoordinateFormat = mock.fn();
    render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dd"
      />,
    );

    assertInDocument(screen.getByText('DD'));
    assertInDocument(screen.getByText('DDM'));
    assertInDocument(screen.getByText('DMS'));
  });

  it('should call changeCoordinateFormat when DD button is clicked', () => {
    const mockChangeCoordinateFormat = mock.fn();
    render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dm"
      />,
    );

    fireEvent.click(screen.getByTestId('button-latlon-dd-btn'));
    assertCalledWith(mockChangeCoordinateFormat, 'latlon-dd');
    assert.equal(mockChangeCoordinateFormat.mock.callCount(), 1);
  });

  it('should call changeCoordinateFormat when DDM button is clicked', () => {
    const mockChangeCoordinateFormat = mock.fn();
    render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dd"
      />,
    );

    fireEvent.click(screen.getByTestId('button-latlon-dm-btn'));
    assertCalledWith(mockChangeCoordinateFormat, 'latlon-dm');
    assert.equal(mockChangeCoordinateFormat.mock.callCount(), 1);
  });

  it('should call changeCoordinateFormat when DMS button is clicked', () => {
    const mockChangeCoordinateFormat = mock.fn();
    render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dd"
      />,
    );

    fireEvent.click(screen.getByTestId('button-latlon-dms-btn'));
    assertCalledWith(mockChangeCoordinateFormat, 'latlon-dms');
    assert.equal(mockChangeCoordinateFormat.mock.callCount(), 1);
  });

  it('should have correct aria labels on buttons', () => {
    const mockChangeCoordinateFormat = mock.fn();
    render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dd"
      />,
    );

    assertInDocument(screen.getByLabelText('Set latlon-dd Format'));
    assertInDocument(screen.getByLabelText('Set latlon-dm Format'));
    assertInDocument(screen.getByLabelText('Set latlon-dms Format'));
  });

  it('should have settings-component className on root div', () => {
    const mockChangeCoordinateFormat = mock.fn();
    const { container } = render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dd"
      />,
    );

    assertInDocument(container.querySelector('.settings-component'));
  });

  it('should have correct wv-header className on h3', () => {
    const mockChangeCoordinateFormat = mock.fn();
    const { container } = render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dd"
      />,
    );

    assertInDocument(container.querySelector('.wv-header'));
  });

  it('should render tooltip with correct id and target', () => {
    const mockChangeCoordinateFormat = mock.fn();
    render(
      <CoordinateFormatButtons
        changeCoordinateFormat={mockChangeCoordinateFormat}
        coordinateFormat="latlon-dd"
      />,
    );

    const tooltip = screen.getByTestId('tooltip-coordinate-setting-tooltip');
    assertHasAttribute(tooltip, 'data-target', 'coordinate-format-buttons-info-icon');
  });
});
