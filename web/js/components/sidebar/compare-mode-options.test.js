import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { render, fireEvent } from '@testing-library/react';
import CompareModeOptions from './compare-mode-options';

describe('CompareModeOptions', () => {
  it('is visible when active and not mobile', () => {
    const { container } = render(
      <CompareModeOptions isActive isMobile={false} selected="swipe" onclick={() => {}} />,
    );
    const wrapper = container.querySelector('#wv-ab-mode-selection-case');
    assert.ok(wrapper);
    assert.equal(wrapper.style.display, 'block');
  });

  it('is hidden when not active', () => {
    const { container } = render(
      <CompareModeOptions isActive={false} isMobile={false} selected="swipe" onclick={() => {}} />,
    );
    assert.equal(container.querySelector('#wv-ab-mode-selection-case').style.display, 'none');
  });

  it('is hidden on mobile even when active', () => {
    const { container } = render(
      <CompareModeOptions isActive isMobile selected="swipe" onclick={() => {}} />,
    );
    assert.equal(container.querySelector('#wv-ab-mode-selection-case').style.display, 'none');
  });

  it('renders the title and the three comparison type buttons', () => {
    const { getByText } = render(
      <CompareModeOptions isActive isMobile={false} selected="swipe" onclick={() => {}} />,
    );
    assert.ok(getByText('Comparison Mode'));
    assert.ok(getByText('Swipe'));
    assert.ok(getByText('Opacity'));
    assert.ok(getByText('Spy'));
  });

  it('disables only the currently selected mode button', () => {
    const { getByText } = render(
      <CompareModeOptions isActive isMobile={false} selected="opacity" onclick={() => {}} />,
    );
    assert.equal(getByText('Swipe').disabled, false);
    assert.equal(getByText('Opacity').disabled, true);
    assert.equal(getByText('Spy').disabled, false);
  });

  it('calls onclick with the mode when an enabled button is clicked', () => {
    const onclick = mock.fn();
    const { getByText } = render(
      <CompareModeOptions isActive isMobile={false} selected="swipe" onclick={onclick} />,
    );
    fireEvent.click(getByText('Opacity'));
    assertCalledWith(onclick, 'opacity');

    fireEvent.click(getByText('Spy'));
    assertCalledWith(onclick, 'spy');
  });

  it('calls onclick with "swipe" when the Swipe button is enabled and clicked', () => {
    const onclick = mock.fn();
    const { getByText } = render(
      <CompareModeOptions isActive isMobile={false} selected="opacity" onclick={onclick} />,
    );
    fireEvent.click(getByText('Swipe'));
    assertCalledWith(onclick, 'swipe');
  });
});
