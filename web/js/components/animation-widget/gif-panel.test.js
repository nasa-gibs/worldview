/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertLastCalledWith } from '#test/assert';
import { assertHasTextContent, assertInDocument } from '#test/dom';
import { clearAllMocks, returns } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('../../modules/image-download/util', {
  cache: true,
  exports: {
    getDimensions: mock.fn(),
    estimateMaxImageSize: mock.fn(() => Promise.resolve({ height: 8200, width: 8200 })),
  },
});
mock.module('../util/selector', {
  cache: true,
  exports: {
    default: (() => {
      return function MockSelectionList(props) {
        return (
          <select
            data-testid="selection-list"
            value={props.value}
            onChange={(e) => props.onChange(props.optionName, e.target.value)}
          >
            <option value="1km">1km</option>
            <option value="2km">2km</option>
          </select>
        );
      };
    })(),
  },
});
mock.module('./gif-panel-grid', {
  cache: true,
  exports: {
    default: (() => {
      return function MockGifPanelGrid(props) {
        return (
          <div data-testid="gif-panel-grid">
            <span data-testid="grid-valid">{props.valid.toString()}</span>
            <span data-testid="grid-request-size">{props.requestSize}</span>
            <button data-testid="grid-download-click" onClick={props.onClick}>Grid Download</button>
          </div>
        );
      };
    })(),
  },
});
mock.module('../util/button', {
  cache: true,
  exports: {
    default: (() => {
      return function MockButton(props) {
        return (
          <button
            data-testid={props.text ? `button-${props.text.replace(/\s+/g, '-')}` : 'button-default'}
            onClick={props.onClick}
            disabled={props.valid === false}
          >
            {props.text || 'Default Button'}
          </button>
        );
      };
    })(),
  },
});
mock.module('../util/checkbox', {
  cache: true,
  exports: {
    default: (() => {
      return function MockCheckbox(props) {
        return (
          <input
            type="checkbox"
            data-testid="checkbox-dates"
            checked={props.checked}
            onChange={props.onCheck}
          />
        );
      };
    })(),
  },
});

const { default: GifPanel } = require('./gif-panel');
const { getDimensions } = require('../../modules/image-download/util');

describe('GifPanel Component', () => {
  let defaultProps;

  beforeEach(() => {
    clearAllMocks();

    defaultProps = {
      map: {},
      lonlats: [0, 0, 10, 10],
      startDate: '2026-05-01',
      endDate: '2026-05-20',
      onCheck: mock.fn(),
      showDates: true,
      numberOfFrames: 10,
      firstLabel: 'Resolution (per pixel):',
      onClick: mock.fn(),
      onDownloadClick: mock.fn(),
      speed: 5,
      resolutions: { '1km': '1km', '2km': '2km' },
      resolution: '1km',
      increment: '1 Day',
    };

    getDimensions.mock.mockImplementation(returns({ width: 1000, height: 1000 }));
  });

  it('renders correctly with valid dimensions and calculates request size', () => {
    render(<GifPanel {...defaultProps} />);

    assertInDocument(screen.getByText('Resolution (per pixel):'));

    assertHasTextContent(screen.getByTestId('grid-request-size'), '28.59');
    assertHasTextContent(screen.getByTestId('grid-valid'), 'true');
  });

  it('handles resolution change which updates state', () => {
    render(<GifPanel {...defaultProps} />);

    const selector = screen.getByTestId('selection-list');
    fireEvent.change(selector, { target: { value: '2km' } });

    assertLastCalledWith(getDimensions, {}, [0, 0, 10, 10], '2km');
  });

  it('triggers onClick handler with width, height and resolution for Create GIF button', () => {
    render(<GifPanel {...defaultProps} />);

    const createBtn = screen.getByTestId('button-Create-GIF');
    fireEvent.click(createBtn);

    assertCalledWith(defaultProps.onClick, 1000, 1000, '1km');
  });

  it('triggers onCheck handler for checkbox', () => {
    render(<GifPanel {...defaultProps} />);

    const checkbox = screen.getByTestId('checkbox-dates');
    fireEvent.click(checkbox);

    assert.ok(defaultProps.onCheck.mock.callCount() > 0);
  });

  it('evaluates valid=false if request size exceeds MAX_GIF_SIZE', () => {
    getDimensions.mock.mockImplementation(returns({ width: 8000, height: 8000 }));

    render(<GifPanel {...defaultProps} />);

    assertHasTextContent(screen.getByTestId('grid-valid'), 'false');
  });

  it('evaluates valid=false if width or height is 0', () => {
    getDimensions.mock.mockImplementation(returns({ width: 0, height: 1000 }));
    render(<GifPanel {...defaultProps} />);
    assertHasTextContent(screen.getByTestId('grid-valid'), 'false');

    getDimensions.mock.mockImplementation(returns({ width: 1000, height: 0 }));
    render(<GifPanel {...defaultProps} />);
    assertHasTextContent(screen.getAllByTestId('grid-valid')[1], 'false');
  });

  it('evaluates valid=false if width or height exceeds MAX_IMAGE_DIMENSION_SIZE (8200)', () => {
    getDimensions.mock.mockImplementation(returns({ width: 8201, height: 100 }));
    render(<GifPanel {...defaultProps} numberOfFrames={1} />);
    assertHasTextContent(screen.getByTestId('grid-valid'), 'false');

    getDimensions.mock.mockImplementation(returns({ width: 100, height: 8201 }));
    render(<GifPanel {...defaultProps} numberOfFrames={1} />);
    assertHasTextContent(screen.getAllByTestId('grid-valid')[1], 'false');
  });

  it('passes onDownloadClick to GifPanelGrid', () => {
    render(<GifPanel {...defaultProps} />);
    const gridDownloadBtn = screen.getByTestId('grid-download-click');
    fireEvent.click(gridDownloadBtn);

    assert.ok(defaultProps.onDownloadClick.mock.callCount() > 0);
  });
});
