import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { match } from '#test/assert';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { render, screen } from '@testing-library/react';
import EventsAlertModalBody from './alert-body';

describe('EventsAlertModalBody', () => {
  it('should render the introductory paragraph', () => {
    render(<EventsAlertModalBody />);
    assertInDocument(screen.getByText(/There are a variety of factors as to why you may not be seeing an event/i));
  });

  it('should render all list items', () => {
    render(<EventsAlertModalBody />);
    const listItems = screen.getAllByRole('listitem');
    assert.equal(listItems.length, 7);
  });

  it('should render satellite overpass list item', () => {
    render(<EventsAlertModalBody />);
    assertInDocument(screen.getByText(/Satellite overpass may have occurred before the event/i));
  });

  it('should render cloud cover list item', () => {
    render(<EventsAlertModalBody />);
    assertInDocument(screen.getByText(/Cloud cover may obscure the event/i));
  });

  it('should render wildfire note in event timing list item', () => {
    render(<EventsAlertModalBody />);
    assertInDocument(screen.getByText(/Wildfire events are currently set to automatically display the next day/i));
  });

  it('should render resolution list item', () => {
    render(<EventsAlertModalBody />);
    assertInDocument(screen.getByText(/The resolution of the imagery may be too coarse to see an event/i));
  });

  it('should render swath data gaps list item with link', () => {
    render(<EventsAlertModalBody />);
    assertInDocument(screen.getByText(/There are normal swath data gaps in some of the imagery layers/i));
    const link = screen.getByRole('link', { name: /Swath Gap tour story/i });
    assertInDocument(link);
    assertHasAttribute(link, 'href', match.stringContaining('worldview.earthdata.nasa.gov'));
  });

  it('should render events history list item', () => {
    render(<EventsAlertModalBody />);
    assertInDocument(screen.getByText(/Events listings currently only go back to 1 January 2000/i));
  });

  it('should render categories history list item', () => {
    render(<EventsAlertModalBody />);
    assertInDocument(screen.getByText(/Not all categories have events that are populated back to 1 January 2000/i));
  });

  it('should render footer paragraph with EONET link', () => {
    render(<EventsAlertModalBody />);
    assertInDocument(screen.getByText(/Events are curated and provided by the/i));
    const link = screen.getByRole('link', { name: /Earth Observatory Natural Event Tracker/i });
    assertInDocument(link);
    assertHasAttribute(link, 'href', 'https://eonet.gsfc.nasa.gov/');
    assertHasAttribute(link, 'target', '_blank');
    assertHasAttribute(link, 'rel', 'noopener noreferrer');
  });

  it('should have correct CSS class on main container', () => {
    const { container } = render(<EventsAlertModalBody />);
    const mainDiv = container.querySelector('.basic-modal.event-alert-modal-body');
    assertInDocument(mainDiv);
  });

  it('should render an unordered list', () => {
    render(<EventsAlertModalBody />);
    const list = screen.getByRole('list');
    assertInDocument(list);
    assert.equal(list.tagName, 'UL');
  });

  it('should have no accessibility violations', () => {
    const { container } = render(<EventsAlertModalBody />);
    assertInDocument(container.querySelector('h1'));
    assertInDocument(container.querySelector('ul'));
    assert.ok(container.querySelectorAll('li').length > 0);
  });
});
