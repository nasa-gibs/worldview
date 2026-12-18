/* eslint-disable react/jsx-props-no-spreading */
import { describe, test, beforeEach } from 'node:test';
import { assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen } from '@testing-library/react';
import ImageDownloadWarning from './image-download-warning';

describe('ImageDownloadWarning Component', () => {
  const defaultProps = {
    message: 'Test warning message',
  };

  beforeEach(() => {
    clearAllMocks();
  });

  test('renders without crashing', () => {
    render(<ImageDownloadWarning {...defaultProps} />);
    assertInDocument(screen.getByText('Test warning message'));
  });

  test('displays the message prop', () => {
    const message = 'This is a test warning';
    render(<ImageDownloadWarning {...defaultProps} message={message} />);
    assertInDocument(screen.getByText(message));
  });

  test('displays the message prop (info)', () => {
    const type = 'info';
    render(<ImageDownloadWarning {...defaultProps} type={type} />);
    const infoIconContainer = screen.getByTestId(`image-download-${type}-container`);
    assertInDocument(infoIconContainer);
  });

  test('displays the message prop (warning)', () => {
    const type = 'warning';
    render(<ImageDownloadWarning {...defaultProps} type={type} />);
    const infoIconContainer = screen.getByTestId(`image-download-${type}-container`);
    assertInDocument(infoIconContainer);
  });

  test('displays the message prop (error)', () => {
    const type = 'error';
    render(<ImageDownloadWarning {...defaultProps} type={type} />);
    const infoIconContainer = screen.getByTestId(`image-download-${type}-container`);
    assertInDocument(infoIconContainer);
  });
});
