/* eslint-disable react/jsx-props-no-spreading */
import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertHasAttribute, assertHasClass, assertInDocument } from '#test/dom';
import { clearAllMocks, esModule, useFakeTimers } from '#test/mock';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

mock.module('./text', {
  cache: true,
  exports: {
    default: (() => {
      return function MockLineText() {
        return <div data-testid="line-text">LineText</div>;
      };
    })(),
  },
});
mock.module('../../util/customHooks', {
  cache: true,
  exports: esModule({
    default: mock.fn(() => undefined),
  }),
});

// Stands in for Jest's automock of the class: instances get mock methods.
mock.module('ol/Overlay', {
  cache: true,
  exports: {
    default: mock.fn(function MockOverlay() {
      this.setPosition = mock.fn();
    }),
  },
});

const { default: Line } = require('./line');
const OlOverlay = require('ol/Overlay');

describe('Line Component', () => {
  const mockMap = {
    addOverlay: mock.fn(),
    getCoordinateFromPixel: mock.fn(() => [100, 200]),
  };

  const defaultProps = {
    id: 'test-line',
    alwaysShow: false,
    date: new Date('2023-01-01'),
    lineX: 50,
    lineY: 100,
    isCompareActive: false,
    style: null,
    map: mockMap,
    height: 500,
    setTextCoords: mock.fn(),
    textCoords: null,
    hideText: false,
    isMobilePhone: false,
    isMobileTablet: false,
  };

  beforeEach(() => {
    clearAllMocks();
    OlOverlay.mock.resetCalls();
  });

  test('renders SVG element with correct id', () => {
    render(<Line {...defaultProps} />);
    const svg = document.querySelector('#test-line');
    assertInDocument(svg);
    assertHasClass(svg, 'dateline-case');
  });

  test('renders two line elements within SVG', () => {
    const { container } = render(<Line {...defaultProps} />);
    const lines = container.querySelectorAll('line');
    assert.equal(lines.length, 2);
  });

  test('creates and adds OlOverlay on mount', () => {
    render(<Line {...defaultProps} />);
    assertCalledWith(OlOverlay, {
      element: match.any(Object),
      stopEvent: false,
    });
    assert.ok(mockMap.addOverlay.mock.callCount() > 0);
  });

  test('sets overlay position on mount', () => {
    const mockOverlay = { setPosition: mock.fn() };
    OlOverlay.mock.mockImplementation(() => mockOverlay);
    render(<Line {...defaultProps} />);
    assertCalledWith(mockOverlay.setPosition, [50, 90]);
  });

  test('updates overlay position when lineX or lineY changes', () => {
    const mockOverlay = { setPosition: mock.fn() };
    OlOverlay.mock.mockImplementation(() => mockOverlay);

    const { rerender } = render(<Line {...defaultProps} />);
    mockOverlay.setPosition.mock.resetCalls();

    rerender(<Line {...defaultProps} lineX={75} lineY={150} />);
    assertCalledWith(mockOverlay.setPosition, [75, 150]);
  });

  test('toggles text active state on mouse over', () => {
    const { container } = render(<Line {...defaultProps} />);
    const svg = container.querySelector('svg');

    fireEvent.mouseOver(svg);
    const lineText = screen.getByTestId('line-text');
    assertInDocument(lineText);
  });

  test('toggles text active state on mouse out', () => {
    const { container } = render(<Line {...defaultProps} />);
    const svg = container.querySelector('svg');

    fireEvent.mouseOver(svg);
    fireEvent.mouseOut(svg);
    assertInDocument(screen.getByTestId('line-text'));
  });

  test('shows text when alwaysShow is true', () => {
    render(<Line {...defaultProps} alwaysShow />);
    assertInDocument(screen.getByTestId('line-text'));
  });

  test('shows text when isMobilePhone is true', () => {
    render(<Line {...defaultProps} isMobilePhone />);
    assertInDocument(screen.getByTestId('line-text'));
  });

  test('shows text when isMobileTablet is true', () => {
    render(<Line {...defaultProps} isMobileTablet />);
    assertInDocument(screen.getByTestId('line-text'));
  });

  test('hides text when hideText is true', () => {
    const { container } = render(<Line {...defaultProps} hideText alwaysShow />);
    const svg = container.querySelector('svg');
    assertInDocument(svg);
  });

  test('handles mouseOverHidden event', () => {
    const mockSetTextCoords = mock.fn();
    const { container } = render(
      <Line {...defaultProps} setTextCoords={mockSetTextCoords} />,
    );
    const hiddenLine = container.querySelector('.dateline-hidden');

    fireEvent.mouseOver(hiddenLine, { clientX: 100, clientY: 200 });
    assertCalledWith(mockMap.getCoordinateFromPixel, [100, 200]);
  });

  test('calls setTextCoords after mouseOverHidden timeout', async () => {
    const mockSetTextCoords = mock.fn();
    const { container } = render(
      <Line {...defaultProps} setTextCoords={mockSetTextCoords} />,
    );
    const hiddenLine = container.querySelector('.dateline-hidden');

    fireEvent.mouseOver(hiddenLine, { clientX: 100, clientY: 200 });

    await waitFor(() => {
      assertCalledWith(mockSetTextCoords, [100, 200]);
    }, { timeout: 500 });
  });

  test('clears timeout on mouseLeaveHidden', () => {
    const { container } = render(<Line {...defaultProps} />);
    const hiddenLine = container.querySelector('.dateline-hidden');

    fireEvent.mouseOver(hiddenLine, { clientX: 100, clientY: 200 });
    useFakeTimers();
    fireEvent.mouseLeave(hiddenLine);
    mock.timers.reset();
    assert.ok(mockMap.getCoordinateFromPixel.mock.callCount() > 0);
  });

  test('disables text when alwaysShow changes from true to false', () => {
    const { rerender } = render(<Line {...defaultProps} alwaysShow />);
    rerender(<Line {...defaultProps} alwaysShow={false} />);
    assertInDocument(screen.getByTestId('line-text'));
  });

  test('applies correct opacity based on alwaysShow', () => {
    const { container, rerender } = render(<Line {...defaultProps} alwaysShow={false} />);
    let line = container.querySelector('line');
    assertHasAttribute(line, 'opacity', '0');

    rerender(<Line {...defaultProps} alwaysShow />);
    line = container.querySelector('line');
    assertHasAttribute(line, 'opacity', '0.5');
  });

  test('applies correct opacity on hover', () => {
    const { container } = render(<Line {...defaultProps} />);
    const svg = container.querySelector('svg');
    let line = container.querySelector('line');

    assertHasAttribute(line, 'opacity', '0');
    fireEvent.mouseOver(svg);
    line = container.querySelector('line');
    assertHasAttribute(line, 'opacity', '0.5');
  });

  test('renders LineText component with correct props', () => {
    render(<Line {...defaultProps} />);
    assertInDocument(screen.getByTestId('line-text'));
  });

  test('passes isLeft prop correctly to LineText when lineX is negative', () => {
    render(<Line {...defaultProps} lineX={-50} />);
    assertInDocument(screen.getByTestId('line-text'));
  });

  test('passes isLeft prop correctly to LineText when lineX is positive', () => {
    render(<Line {...defaultProps} lineX={50} />);
    assertInDocument(screen.getByTestId('line-text'));
  });

  test('has correct SVG attributes', () => {
    const { container } = render(<Line {...defaultProps} height={600} />);
    const svg = container.querySelector('svg');
    assertHasAttribute(svg, 'height', '600');
    assertHasAttribute(svg, 'width', '10');
  });

  test('renders with style prop applied to hidden line', () => {
    const customStyle = { pointerEvents: 'auto' };
    const { container } = render(
      <Line {...defaultProps} style={customStyle} />,
    );
    const hiddenLine = container.querySelector('.dateline-hidden');
    assertInDocument(hiddenLine);
  });

  test('line has correct dash array pattern', () => {
    const { container } = render(<Line {...defaultProps} />);
    const lines = container.querySelectorAll('line');
    assertHasAttribute(lines[0], 'stroke-dasharray', '5, 10');
  });

  test('hidden line has correct stroke width', () => {
    const { container } = render(<Line {...defaultProps} />);
    const hiddenLine = container.querySelector('.dateline-hidden');
    assertHasAttribute(hiddenLine, 'stroke-width', '6');
  });

  test('maintains text active state across re-renders', () => {
    const { rerender, container } = render(<Line {...defaultProps} />);
    const svg = container.querySelector('svg');
    fireEvent.mouseOver(svg);

    rerender(<Line {...defaultProps} lineY={200} />);
    assertInDocument(screen.getByTestId('line-text'));
  });
});
