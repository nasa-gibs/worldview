import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { render, screen } from '@testing-library/react';
import CompareAlertModalBody from './alert';

describe('CompareAlertModalBody', () => {
  it('renders the modal header correctly', () => {
    render(<CompareAlertModalBody />);
    assert.notEqual(screen.getByRole('heading', { level: 1 }), undefined);
    assert.notEqual(screen.getByText('How to get started?'), undefined);
  });

  it('renders the correct number of list items and images', () => {
    render(<CompareAlertModalBody />);

    const listItems = screen.getAllByRole('listitem');
    assert.equal(listItems.length, 3);

    const images = screen.getAllByRole('img');
    assert.equal(images.length, 3);

    assert.equal(images[0].getAttribute('src'), 'images/ab-tabs.png');
    assert.equal(images[1].getAttribute('src'), 'images/ab-picks.png');
    assert.equal(images[2].getAttribute('src'), 'images/ab-modes.png');
  });

  it('renders the descriptive text for each step', () => {
    render(<CompareAlertModalBody />);

    assert.notEqual(screen.getByText(/Select the respective tab \(A or B\) in order to update the layers/i), undefined);
    assert.notEqual(screen.getByText(/There are now two time sliders on the timeline/i), undefined);
    assert.notEqual(screen.getByText(/There are three compare modes/i), undefined);
  });
});
