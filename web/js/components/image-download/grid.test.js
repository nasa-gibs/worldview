/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import {
  assertDisabled,
  assertEnabled,
  assertHasClass,
  assertInDocument,
  assertNotHasClass,
} from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import ResolutionTable from './grid';

describe('ResolutionTable', () => {
  const defaultProps = {
    fileSize: '2',
    width: 100,
    height: 200,
    maxImageSize: '4096',
    onClick: mock.fn(),
    validLayers: true,
    validSize: true,
  };

  beforeEach(() => {
    clearAllMocks();
  });

  it('renders valid image size and maximum size when validSize is true', () => {
    render(<ResolutionTable {...defaultProps} />);

    assertInDocument(screen.getByText('Raw Size'));
    assertInDocument(screen.getByText('Maximum'));
    assertInDocument(screen.getByText('~2 MB'));

    const imageSizeContainer = screen.getByText('~2 MB').closest('#wv-image-size');
    assertHasClass(imageSizeContainer, 'wv-image-size');
    assertNotHasClass(imageSizeContainer, 'wv-image-size-invalid');

    const maxSizeContainer = screen.getByText('4096').closest('.wv-image-max-size');
    assertHasClass(maxSizeContainer, 'wv-image-max-size');
    assertNotHasClass(maxSizeContainer, 'wv-image-size-invalid');

    assertInDocument(screen.getByText('100 x 200px'));
    assertEnabled(screen.getByRole('button', { name: 'Download' }));
  });

  it('renders invalid image size and marks maximum size invalid when validSize is false', () => {
    render(
      <ResolutionTable
        {...defaultProps}
        validSize={false}
        fileSize="3"
        width={5}
        height={10}
        maxImageSize="1024"
      />,
    );

    const invalidSizeContainer = screen.getByText('~3MB').closest('#wv-image-size');
    assertHasClass(invalidSizeContainer, 'wv-image-size-invalid');

    const maxSizeContainer = screen.getByText('1024').closest('.wv-image-max-size');
    assertHasClass(maxSizeContainer, 'wv-image-max-size');
    assertHasClass(maxSizeContainer, 'wv-image-size-invalid');

    assertInDocument(screen.getByText('5 x 10px'));
    assertDisabled(screen.getByRole('button', { name: 'Download' }));
  });

  it('calls onClick with width and height when the Download button is clicked', async () => {
    const onClick = mock.fn();
    render(<ResolutionTable {...defaultProps} onClick={onClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Download' }));

    assert.equal(onClick.mock.callCount(), 1);
    assertCalledWith(onClick, 100, 200);
  });
});
