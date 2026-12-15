import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assertInDocument } from '#test/dom';
import { render } from '@testing-library/react';
import LayerCoverageInfoModal from './info-modal';

describe('LayerCoverageInfoModal', () => {
  it('renders the outer container with class layer-coverage-info', () => {
    const { container } = render(<LayerCoverageInfoModal />);
    assertInDocument(container.querySelector('.layer-coverage-info'));
  });

  it('renders a <header> element', () => {
    const { container } = render(<LayerCoverageInfoModal />);
    assertInDocument(container.querySelector('header'));
  });

  it('renders two paragraphs inside the header', () => {
    const { container } = render(<LayerCoverageInfoModal />);
    const paragraphs = container.querySelector('header').querySelectorAll('p');
    assert.equal(paragraphs.length, 2);
  });

  it('first header paragraph mentions striped horizontal blue lines', () => {
    const { container } = render(<LayerCoverageInfoModal />);
    const firstP = container.querySelector('header p');
    assert.ok(firstP.textContent.includes('striped'));
    assert.ok(firstP.textContent.includes('blue lines'));
  });

  it('second header paragraph mentions solid blue line', () => {
    const { container } = render(<LayerCoverageInfoModal />);
    const paragraphs = container.querySelector('header').querySelectorAll('p');
    assert.ok(paragraphs[1].textContent.includes('solid blue line'));
  });

  it('renders the info-item-container div', () => {
    const { container } = render(<LayerCoverageInfoModal />);
    assertInDocument(container.querySelector('.layer-coverage-info-item-container'));
  });

  it('renders the left section with class layer-coverage-info-item-left', () => {
    const { container } = render(<LayerCoverageInfoModal />);
    assertInDocument(container.querySelector('.layer-coverage-info-item-left'));
  });

  it('renders the lc-axis image in the left section', () => {
    const { container } = render(<LayerCoverageInfoModal />);
    const img = container.querySelector('.layer-coverage-info-item-left img');
    assertInDocument(img);
    assert.equal(img.getAttribute('src'), 'images/lc-axis.png');
  });

  it('renders the right section with class layer-coverage-info-item-right', () => {
    const { container } = render(<LayerCoverageInfoModal />);
    assertInDocument(container.querySelector('.layer-coverage-info-item-right'));
  });

  it('renders the lc-toggle image in the right section', () => {
    const { container } = render(<LayerCoverageInfoModal />);
    const img = container.querySelector('.layer-coverage-info-item-right img');
    assertInDocument(img);
    assert.equal(img.getAttribute('src'), 'images/lc-toggle.png');
  });

  it('renders a <strong>Note:</strong> element', () => {
    const { getByText } = render(<LayerCoverageInfoModal />);
    assertInDocument(getByText('Note:'));
  });

  it('note paragraph mentions monthly layers', () => {
    const { container } = render(<LayerCoverageInfoModal />);
    const sections = container.querySelectorAll('.layer-coverage-info-item-right div');
    assert.ok(sections[1].textContent.includes('monthly layers'));
  });
});
