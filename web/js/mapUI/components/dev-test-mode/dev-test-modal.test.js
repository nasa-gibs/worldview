import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasAttribute,
  assertHasClass,
  assertInDocument,
  assertNotInDocument,
} from '#test/dom';
import { render, screen } from '@testing-library/react';

mock.module('./dev-console-test', {
  cache: true,
  exports: { default: () => <div data-testid="console-test-mode" /> },
});
mock.module('./dev-preset-console-commands', {
  cache: true,
  exports: { default: () => <div data-testid="preset-console-commands" /> },
});
mock.module('./pixel-test-mode/dev-pixel-test', {
  cache: true,
  exports: { default: () => <div data-testid="pixel-test-mode" /> },
});
mock.module('./find-orbit-tracks-mode/dev-find-orbit-tracks-mode', {
  cache: true,
  exports: { default: () => <div data-testid="find-orbit-tracks-mode" /> },
});

const { default: DevTestModal } = require('./dev-test-modal');

function renderComponent() {
  return render(<DevTestModal />);
}

describe('DevTestModal', () => {
  describe('Rendering', () => {
    it('renders without crashing', () => {
      assert.doesNotThrow(() => renderComponent());
    });

    it('renders the outer wrapper with id "dev-block"', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('#dev-block'));
    });

    it('renders the outer wrapper with correct classes', () => {
      const { container } = renderComponent();
      assertHasClass(container.querySelector('#dev-block'), 'd-flex', 'flex-column', 'justify-content-center', 'align-items-center');
    });

    it('renders ConsoleTestMode', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('console-test-mode'));
    });

    it('renders PresetConsoleCommands', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('preset-console-commands'));
    });

    it('renders PixelTestMode', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('pixel-test-mode'));
    });

    it('renders exactly three active child components', () => {
      const { container } = renderComponent();
      assert.equal(container.querySelector('#dev-block').children.length, 3);
    });

    it('does NOT render FindOrbitTracksTestMode (commented out)', () => {
      renderComponent();
      assertNotInDocument(screen.queryByTestId('find-orbit-tracks-mode'));
    });
  });

  describe('Child component order', () => {
    it('renders ConsoleTestMode before PresetConsoleCommands', () => {
      const { container } = renderComponent();
      const children = Array.from(container.querySelector('#dev-block').children);
      const consoleIdx = children.findIndex((el) => el.dataset.testid === 'console-test-mode');
      const presetIdx = children.findIndex((el) => el.dataset.testid === 'preset-console-commands');
      assert.ok(consoleIdx < presetIdx);
    });

    it('renders PresetConsoleCommands before PixelTestMode', () => {
      const { container } = renderComponent();
      const children = Array.from(container.querySelector('#dev-block').children);
      const presetIdx = children.findIndex((el) => el.dataset.testid === 'preset-console-commands');
      const pixelIdx = children.findIndex((el) => el.dataset.testid === 'pixel-test-mode');
      assert.ok(presetIdx < pixelIdx);
    });

    it('renders ConsoleTestMode as the first child', () => {
      const { container } = renderComponent();
      const firstChild = container.querySelector('#dev-block').children[0];
      assertHasAttribute(firstChild, 'data-testid', 'console-test-mode');
    });

    it('renders PixelTestMode as the last child', () => {
      const { container } = renderComponent();
      const devBlock = container.querySelector('#dev-block');
      const lastChild = devBlock.children[devBlock.children.length - 1];
      assertHasAttribute(lastChild, 'data-testid', 'pixel-test-mode');
    });
  });
});
