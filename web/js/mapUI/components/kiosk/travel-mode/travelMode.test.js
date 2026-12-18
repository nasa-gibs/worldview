import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { render, screen } from '@testing-library/react';

mock.module('./travelModeTitle', {
  cache: true,
  exports: { default: () => <div data-testid="travel-mode-title" /> },
});
mock.module('./travelModeColorbars', {
  cache: true,
  exports: { default: () => <div data-testid="travel-mode-colorbars" /> },
});

const { default: TravelMode } = require('./travelMode');

function renderComponent() {
  return render(<TravelMode />);
}

describe('TravelMode', () => {
  describe('Rendering', () => {
    it('renders without crashing', () => {
      assert.doesNotThrow(() => renderComponent());
    });

    it('renders the outer wrapper with id "travel-mode"', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('#travel-mode'));
    });

    it('renders TravelModeTitle', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('travel-mode-title'));
    });

    it('renders TravelModeColorbars', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('travel-mode-colorbars'));
    });

    it('renders exactly two children inside the wrapper', () => {
      const { container } = renderComponent();
      assert.equal(container.querySelector('#travel-mode').children.length, 2);
    });
  });

  describe('Child component order', () => {
    it('renders TravelModeTitle before TravelModeColorbars', () => {
      const { container } = renderComponent();
      const children = Array.from(container.querySelector('#travel-mode').children);
      const titleIdx = children.findIndex((el) => el.dataset.testid === 'travel-mode-title');
      const colorbarsIdx = children.findIndex((el) => el.dataset.testid === 'travel-mode-colorbars');
      assert.ok(titleIdx < colorbarsIdx);
    });

    it('renders TravelModeTitle as the first child', () => {
      const { container } = renderComponent();
      const firstChild = container.querySelector('#travel-mode').children[0];
      assertHasAttribute(firstChild, 'data-testid', 'travel-mode-title');
    });

    it('renders TravelModeColorbars as the last child', () => {
      const { container } = renderComponent();
      const wrapper = container.querySelector('#travel-mode');
      const lastChild = wrapper.children[wrapper.children.length - 1];
      assertHasAttribute(lastChild, 'data-testid', 'travel-mode-colorbars');
    });
  });
});
