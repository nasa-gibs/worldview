import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { render } from '@testing-library/react';
import SmartHandoffNotAvailableModal from './smart-handoff-not-available-modal';

describe('SmartHandoffNotAvailableModal', () => {
  it('renders the modal heading', () => {
    const { getByRole } = render(<SmartHandoffNotAvailableModal />);
    assert.ok(getByRole('heading', { level: 1 }).textContent.includes('Why are some layers not available for download?'));
  });

  it('renders the explanatory paragraphs', () => {
    const { container } = render(<SmartHandoffNotAvailableModal />);
    assert.equal(container.querySelectorAll('p').length, 4);
  });

  it('renders the MODIS True Color reference link safely', () => {
    const { container } = render(<SmartHandoffNotAvailableModal />);
    const link = container.querySelector('a[target="_blank"]');
    assert.equal(link.getAttribute('rel'), 'noreferrer');
    assert.match(link.getAttribute('href'), /^https:\/\//);
  });

  it('renders within the basic-modal wrapper', () => {
    const { container } = render(<SmartHandoffNotAvailableModal />);
    assert.ok(container.querySelector('.basic-modal'));
  });
});
