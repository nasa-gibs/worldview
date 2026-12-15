/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, act, fireEvent, screen } from '@testing-library/react';
import Tooltip from './tooltip';

const defaultProps = {
  text: 'Hover me',
  dataArray: ['Option A', 'Option B', 'Option C'],
  onClick: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <Tooltip {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
});

describe('Tooltip', () => {
  describe('initial render', () => {
    it('renders the text span', () => {
      renderComponent();
      assertInDocument(screen.getByText('Hover me'));
    });

    it('renders the wv-tooltip-case container', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('.wv-tooltip-case'));
    });

    it('renders the wv-tooltip div', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('.wv-tooltip'));
    });

    it('tooltip is not visible initially (no inline visibility style)', () => {
      const { container } = renderComponent();
      const tooltip = container.querySelector('.wv-tooltip');
      assert.equal(tooltip.style.visibility, '');
    });

    it('renders a list item for each dataArray element', () => {
      renderComponent();
      assertInDocument(screen.getByText('Option A'));
      assertInDocument(screen.getByText('Option B'));
      assertInDocument(screen.getByText('Option C'));
    });

    it('renders the correct number of list items', () => {
      const { container } = renderComponent();
      assert.equal(container.querySelectorAll('li').length, 3);
    });

    it('each list item has the correct id from dataArray', () => {
      const { container } = renderComponent();
      const items = container.querySelectorAll('li');
      assert.equal(items[0].id, 'Option A');
      assert.equal(items[1].id, 'Option B');
      assert.equal(items[2].id, 'Option C');
    });

    it('each list item has a unique key derived from value and index', () => {
      const { container } = renderComponent({ dataArray: ['X', 'X'] });
      const items = container.querySelectorAll('li');
      // Both items render — duplicate value is disambiguated by index in key
      assert.equal(items.length, 2);
    });

    it('renders an empty list when dataArray is empty', () => {
      const { container } = renderComponent({ dataArray: [] });
      assert.equal(container.querySelectorAll('li').length, 0);
    });
  });

  describe('mouseOver / mouseOut — hover state', () => {
    it('sets visibility:visible on the tooltip when mouse enters', () => {
      const { container } = renderComponent();
      act(() => {
        fireEvent.mouseEnter(container.querySelector('.wv-tooltip-case'));
      });
      assert.equal(container.querySelector('.wv-tooltip').style.visibility, 'visible');
    });

    it('clears visibility after mouse leaves', () => {
      const { container } = renderComponent();
      const wrapper = container.querySelector('.wv-tooltip-case');
      act(() => { fireEvent.mouseEnter(wrapper); });
      act(() => { fireEvent.mouseLeave(wrapper); });
      assert.equal(container.querySelector('.wv-tooltip').style.visibility, '');
    });

    it('toggling hover on and off multiple times works correctly', () => {
      const { container } = renderComponent();
      const wrapper = container.querySelector('.wv-tooltip-case');
      act(() => { fireEvent.mouseEnter(wrapper); });
      assert.equal(container.querySelector('.wv-tooltip').style.visibility, 'visible');
      act(() => { fireEvent.mouseLeave(wrapper); });
      assert.equal(container.querySelector('.wv-tooltip').style.visibility, '');
      act(() => { fireEvent.mouseEnter(wrapper); });
      assert.equal(container.querySelector('.wv-tooltip').style.visibility, 'visible');
    });
  });

  describe('onClick', () => {
    it('calls the onClick prop when a list item is clicked', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      act(() => { fireEvent.click(screen.getByText('Option A')); });
      assert.equal(onClick.mock.callCount(), 1);
    });

    it('calls onClick for each clicked item', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      act(() => { fireEvent.click(screen.getByText('Option A')); });
      act(() => { fireEvent.click(screen.getByText('Option B')); });
      assert.equal(onClick.mock.callCount(), 2);
    });

    it('passes the synthetic event object to onClick', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      act(() => { fireEvent.click(screen.getByText('Option C')); });
      // The onClick handler receives the SyntheticEvent (dataEl in the inline arrow)
      assertCalledWith(onClick, match.objectContaining({ type: 'click' }));
    });
  });
});
