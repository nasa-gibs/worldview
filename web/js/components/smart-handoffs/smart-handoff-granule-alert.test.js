import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { render } from '@testing-library/react';
import GranuleAlertModalBody from './smart-handoff-granule-alert';

describe('GranuleAlertModalBody', () => {
  it('renders the modal heading', () => {
    const { getByRole } = render(<GranuleAlertModalBody />);
    assert.ok(getByRole('heading', { level: 1 }).textContent.includes('NONE'));
  });

  it('renders the explanatory paragraphs and the numbered list', () => {
    const { container } = render(<GranuleAlertModalBody />);
    assert.equal(container.querySelectorAll('p').length, 3);
    assert.equal(container.querySelectorAll('ol li').length, 2);
  });

  it('renders external reference links that open in a new tab safely', () => {
    const { container } = render(<GranuleAlertModalBody />);
    const links = container.querySelectorAll('a[target="_blank"]');
    assert.equal(links.length, 2);
    links.forEach((link) => {
      assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
      assert.match(link.getAttribute('href'), /^https:\/\//);
    });
  });

  it('renders within the basic-modal wrapper', () => {
    const { container } = render(<GranuleAlertModalBody />);
    assert.ok(container.querySelector('.basic-modal'));
  });
});
