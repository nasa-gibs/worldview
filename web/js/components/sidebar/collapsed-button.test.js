/* eslint-disable react/prop-types */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { render, fireEvent } from '@testing-library/react';

mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: (props) => <span data-testid={`fa-${props.icon}`} className={props.className} />,
  },
});

const { default: CollapsedButton } = require('./collapsed-button');

describe('CollapsedButton', () => {
  it('renders the expand button with the correct aria-label', () => {
    const { getByLabelText } = render(<CollapsedButton numberOfLayers={3} onclick={() => {}} />);
    assert.ok(getByLabelText('Expand sidebar'));
  });

  it('renders desktop layout with "N Layers" text and a caret icon', () => {
    const { getByText, getByTestId, container } = render(
      <CollapsedButton isMobile={false} numberOfLayers={5} onclick={() => {}} />,
    );
    assert.ok(getByText('5 Layers'));
    assert.ok(getByTestId('fa-caret-down'));
    assert.ok(getByTestId('fa-layer-group'));
    assert.ok(container.querySelector('.sidebar-expand'));
    assert.equal(container.querySelector('.sidebar-expand.mobile'), null);
  });

  it('renders mobile layout with just the count and no caret icon', () => {
    const { getByText, queryByTestId, container } = render(
      <CollapsedButton isMobile numberOfLayers={7} onclick={() => {}} />,
    );
    assert.ok(getByText('7'));
    assert.equal(queryByTestId('fa-caret-down'), null);
    assert.ok(container.querySelector('.sidebar-expand.mobile'));
  });

  it('calls onclick when the button is clicked', () => {
    const onclick = mock.fn();
    const { getByLabelText } = render(
      <CollapsedButton isMobile={false} numberOfLayers={2} onclick={onclick} />,
    );
    fireEvent.click(getByLabelText('Expand sidebar'));
    assert.equal(onclick.mock.callCount(), 1);
  });
});
