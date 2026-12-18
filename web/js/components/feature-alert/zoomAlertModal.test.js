import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasClass, assertHasTextContent, assertInDocument } from '#test/dom';
import { render, screen } from '@testing-library/react';
import ZoomAlertModalBody from './zoomAlertModal';

describe('ZoomAlertModalBody', () => {
  it('should render without crashing', () => {
    render(<ZoomAlertModalBody />);
  });

  it('should render the main container with correct className', () => {
    const { container } = render(<ZoomAlertModalBody />);
    const eventAlertContainer = container.querySelector('.event-alert-modal-body');
    assertInDocument(eventAlertContainer);
  });

  it('should render the heading with correct text', () => {
    render(<ZoomAlertModalBody />);
    const heading = screen.getByRole('heading', { level: 2 });
    assertInDocument(heading);
    assertHasTextContent(heading, "Why can't I see the imagery at this zoom level?");
  });

  it('should render the description paragraph', () => {
    render(<ZoomAlertModalBody />);
    const paragraph = screen.getByText(/Imagery for certain layers is dynamically generated/i);
    assertInDocument(paragraph);
  });

  it('should render the complete message text', () => {
    render(<ZoomAlertModalBody />);
    assertInDocument(screen.getByText(/Imagery for certain layers is dynamically generated and only available when zoomed in\. Please zoom in to view this product\./i));
  });

  it('should render two Row components', () => {
    const { container } = render(<ZoomAlertModalBody />);
    const rows = container.querySelectorAll('.row');
    assert.equal(rows.length, 2);
  });

  it('should have correct padding classes on rows', () => {
    const { container } = render(<ZoomAlertModalBody />);
    const rows = container.querySelectorAll('.row');
    assertHasClass(rows[0], 'p-2');
    assertHasClass(rows[1], 'p-3');
  });

  it('should render Col components within Rows', () => {
    const { container } = render(<ZoomAlertModalBody />);
    const cols = container.querySelectorAll('.col');
    assert.ok(cols.length >= 2);
  });

  it('should have proper HTML structure', () => {
    const { container } = render(<ZoomAlertModalBody />);
    const eventAlertContainer = container.querySelector('.event-alert-modal-body');
    const rows = eventAlertContainer.querySelectorAll('.row');
    assert.equal(rows.length, 2);
    rows.forEach((row) => {
      assert.ok(row.querySelectorAll('.col').length > 0);
    });
  });
});
