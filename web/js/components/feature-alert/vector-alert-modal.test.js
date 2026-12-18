import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { render, screen } from '@testing-library/react';
import VectorAlertModalBody from './vector-alert-modal';

describe('VectorAlertModalBody', () => {
  it('should render the main container with correct className', () => {
    const { container } = render(<VectorAlertModalBody />);
    const mainContainer = container.querySelector('.event-alert-modal-body');
    assertInDocument(mainContainer);
  });

  it('should render the first heading about vector vs raster layers', () => {
    render(<VectorAlertModalBody />);
    const heading = screen.getByText(
      'What are vector layers and how do they differ from raster (image) layers?',
    );
    assertInDocument(heading);
    assert.equal(heading.tagName, 'H2');
  });

  it('should render the first paragraph about vector and raster layers', () => {
    render(<VectorAlertModalBody />);
    const paragraph = screen.getByText(
      /Vector layers identify locations on earth using points, line segments or polygons/i,
    );
    assertInDocument(paragraph);
  });

  it('should render the second paragraph about zoom levels', () => {
    render(<VectorAlertModalBody />);
    const paragraph = screen.getByText(
      /To speed up map interactions, vector layers that have a vast number of features/i,
    );
    assertInDocument(paragraph);
  });

  it('should render the third heading about clickable features', () => {
    render(<VectorAlertModalBody />);
    const heading = screen.getByText(
      'How can I determine which layers have clickable features?',
    );
    assertInDocument(heading);
    assert.equal(heading.tagName, 'H2');
  });

  it('should render the third paragraph about pointer icon', () => {
    render(<VectorAlertModalBody />);
    const paragraph = screen.getByText(
      /If you see the blue pointer icon next to the layer in the sidebar Layer List/i,
    );
    assertInDocument(paragraph);
  });

  it('should render the vector-alert.png image', () => {
    render(<VectorAlertModalBody />);
    const image = screen.getByRole('img');
    assertInDocument(image);
    assertHasAttribute(image, 'src', 'images/vector-alert.png');
  });

  it('should render all rows with correct padding classes', () => {
    const { container } = render(<VectorAlertModalBody />);
    const rows = container.querySelectorAll('.row');
    assert.ok(rows.length > 0);

    rows.forEach((row) => {
      assert.equal(row.classList.contains('p-2') || row.classList.contains('p-3'), true);
    });
  });

  it('should render all content inside Col components', () => {
    const { container } = render(<VectorAlertModalBody />);
    const cols = container.querySelectorAll('.col');
    assert.ok(cols.length > 0);
  });

  it('should have all three main headings', () => {
    render(<VectorAlertModalBody />);
    const headings = screen.getAllByRole('heading', { level: 2 });
    assert.equal(headings.length, 3);
  });
});
