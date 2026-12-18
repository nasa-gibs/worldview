/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, before, after, beforeEach, mock } from 'node:test';
import { assertCalledWith, match } from '#test/assert';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('file-saver', {
  cache: true,
  exports: {
    saveAs: mock.fn(),
  },
});
mock.module('googleTagManager', {
  cache: true,
  exports: {
    pushEvent: mock.fn(),
  },
});
mock.module('util', {
  cache: true,
  exports: {
    format: mock.fn((fmt, start, end) => `nasa-worldview-${start}-to-${end}.gif`),
  },
});
mock.module('lodash/capitalize', {
  cache: true,
  exports: { default: mock.fn((str) => str.charAt(0).toUpperCase() + str.slice(1)) },
});
mock.module('../util/monospace-date', {
  cache: true,
  exports: {
    default: (() => {
      return function MockMonospaceDate({ date }) {
        return <span data-testid={`date-${date}`}>{date}</span>;
      };
    })(),
  },
});
mock.module('../util/button', {
  cache: true,
  exports: {
    default: (() => {
      return function MockButton({ text, onClick }) {
        return (
          <button data-testid="download-button" onClick={onClick}>
            {text}
          </button>
        );
      };
    })(),
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Modal: ({ children, style, className }) => <div data-testid="modal" className={className} style={style}>{children}</div>,
    ModalHeader: ({ children }) => <div data-testid="modal-header">{children}</div>,
    ModalBody: ({ children }) => <div data-testid="modal-body">{children}</div>,
  },
});

const { default: GifResults } = require('./gif-post-creation');
const FileSaver = require('file-saver');
const googleTagManager = require('googleTagManager');

describe('GifResults Component', () => {
  let defaultProps;

  before(() => {
    global.URL.createObjectURL = mock.fn(() => 'mock-blob-url');
  });

  after(() => {
    global.URL.createObjectURL.mock.restore();
  });

  beforeEach(() => {
    clearAllMocks();

    defaultProps = {
      speed: 10,
      startDate: '2026-05-01',
      endDate: '2026-05-20',
      increment: 'days',
      gifObject: { blob: new Blob(['mock-data'], { type: 'image/gif' }), size: 15 },
      boundaries: { x: 0, y: 0, x2: 1000, y2: 800 },
      screenWidth: 1920,
      screenHeight: 1080,
      onClose: mock.fn(),
      closeBtn: <button>Close</button>,
    };
  });

  it('renders correctly with calculated styles and dimensions', () => {
    const { container } = render(<GifResults {...defaultProps} />);

    assertInDocument(screen.getByTestId('modal'));
    assertInDocument(screen.getByTestId('modal-header'));

    const img = container.querySelector('img');
    assertHasAttribute(img, 'src', 'mock-blob-url');
    assertHasAttribute(img, 'width', '1000');
    assertHasAttribute(img, 'height', '800');

    assertInDocument(screen.getByText('15 MB'));
    assertInDocument(screen.getByText('10 fps'));
    assertInDocument(screen.getByText('Days'));

    assertInDocument(screen.getByTestId('date-2026-05-01'));
    assertInDocument(screen.getByTestId('date-2026-05-20'));
  });

  it('restricts image dimensions based on screen size', () => {
    const smallScreenProps = {
      ...defaultProps,
      screenWidth: 1000,
      screenHeight: 800,
    };

    const { container } = render(<GifResults {...smallScreenProps} />);

    const img = container.querySelector('img');
    assertHasAttribute(img, 'width', '802');
    assertHasAttribute(img, 'height', '680');
  });

  it('triggers download and pushes googleTagManager event for medium size', () => {
    render(<GifResults {...defaultProps} />);

    const downloadBtn = screen.getByTestId('download-button');
    fireEvent.click(downloadBtn);

    assertCalledWith(FileSaver.saveAs, defaultProps.gifObject.blob, 'nasa-worldview-2026-05-01-to-2026-05-20.gif');

    assertCalledWith(googleTagManager.pushEvent, {
      event: 'GIF_download',
      GIF: {
        downloadSize: '5MB-25MB',
        increments: 'days',
        frameSpeed: 10,
      },
    });
  });

  it('pushes googleTagManager event with size range <5MB', () => {
    const smallGifProps = {
      ...defaultProps,
      gifObject: { blob: new Blob(), size: 3 },
    };

    render(<GifResults {...smallGifProps} />);

    fireEvent.click(screen.getByTestId('download-button'));

    assertCalledWith(googleTagManager.pushEvent, match.objectContaining({
      GIF: match.objectContaining({ downloadSize: '<5MB' }),
    }));
  });

  it('pushes googleTagManager event with size range >25MB', () => {
    const largeGifProps = {
      ...defaultProps,
      gifObject: { blob: new Blob(), size: 30 },
    };

    render(<GifResults {...largeGifProps} />);

    fireEvent.click(screen.getByTestId('download-button'));

    assertCalledWith(googleTagManager.pushEvent, match.objectContaining({
      GIF: match.objectContaining({ downloadSize: '>25MB' }),
    }));
  });
});
