/* eslint-disable react/jsx-props-no-spreading */
import { describe, test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasClass, assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import Notify from './notify';

describe('Notify Component', () => {
  const defaultProps = {
    bodyText: 'Test notification message',
    cancel: mock.fn(),
    accept: mock.fn(),
  };

  beforeEach(() => {
    clearAllMocks();
  });

  test('renders without crashing', () => {
    render(<Notify {...defaultProps} />);
    assertInDocument(screen.getByText('Test notification message'));
  });

  test('displays the bodyText prop', () => {
    const bodyText = 'This is a test notification';
    render(<Notify {...defaultProps} bodyText={bodyText} />);
    assertInDocument(screen.getByText(bodyText));
  });

  test('renders Cancel button', () => {
    render(<Notify {...defaultProps} />);
    const cancelButton = screen.getAllByRole('button', { name: 'Cancel' })[0];
    assertInDocument(cancelButton);
    assertHasClass(cancelButton, 'cancel-notify');
  });

  test('renders OK button', () => {
    render(<Notify {...defaultProps} />);
    const okButton = screen.getAllByRole('button', { name: 'OK' })[0];
    assertInDocument(okButton);
    assertHasClass(okButton, 'accept-notify');
  });

  test('calls cancel callback when Cancel button is clicked', () => {
    const cancelMock = mock.fn();
    render(<Notify {...defaultProps} cancel={cancelMock} />);
    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);
    assert.equal(cancelMock.mock.callCount(), 1);
  });

  test('calls accept callback when OK button is clicked', () => {
    const acceptMock = mock.fn();
    render(<Notify {...defaultProps} accept={acceptMock} />);
    const okButton = screen.getByText('OK');
    fireEvent.click(okButton);
    assert.equal(acceptMock.mock.callCount(), 1);
  });

  test('renders with optional props undefined', () => {
    const minimalProps = { bodyText: '', cancel: mock.fn(), accept: mock.fn() };
    render(<Notify {...minimalProps} />);
    assertInDocument(screen.getByText('Cancel'));
    assertInDocument(screen.getByText('OK'));
  });

  test('renders notify div with correct className', () => {
    render(<Notify {...defaultProps} />);
    const notifyDiv = screen.getByText('Test notification message').closest('div');
    assertHasClass(notifyDiv, 'notify');
  });

  test('handles empty bodyText', () => {
    render(<Notify {...defaultProps} bodyText="" />);
    const notifyDiv = document.querySelector('.notify');
    assertInDocument(notifyDiv);
  });

  test('cancel button has correct type', () => {
    render(<Notify {...defaultProps} />);
    const cancelButton = screen.getAllByRole('button', { name: 'Cancel' })[0];
    assert.equal(cancelButton.tagName, 'BUTTON');
  });

  test('accept button has correct type', () => {
    render(<Notify {...defaultProps} />);
    const okButton = screen.getAllByRole('button', { name: 'OK' })[0];
    assert.equal(okButton.tagName, 'BUTTON');
  });
});
