/* eslint-disable react/prop-types */
/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasAttribute, assertHasClass, assertInDocument, assertNotHasClass } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';

mock.module('@edsc/earthdata-react-icons/horizon-design-system/hds/ui', {
  cache: true,
  exports: {
    ArrowFilledUp: ({ className, size }) => (
      <span data-testid="arrow-icon" className={className} data-size={size} />
    ),
  },
});

const { default: Arrow } = require('./arrow');

const defaultProps = {
  onClick: mock.fn(),
  type: 'day',
  direction: 'up',
  isKioskModeActive: false,
  arrowSize: '16px',
};

const renderComponent = (props = {}) => render(
  <Arrow {...defaultProps} {...props} />,
);

describe('Arrow', () => {
  beforeEach(() => {
    clearAllMocks();
  });

  describe('button element', () => {
    it('renders a button', () => {
      renderComponent();
      assertInDocument(screen.getByRole('button'));
    });

    it('button has type="button"', () => {
      renderComponent();
      assertHasAttribute(screen.getByRole('button'), 'type', 'button');
    });

    it('sets data-interval to the type prop', () => {
      renderComponent({ type: 'month' });
      assertHasAttribute(screen.getByRole('button'), 'data-interval', 'month');
    });
  });

  describe('aria-label', () => {
    it('sets aria-label to "Increment {type}" when direction is "up"', () => {
      renderComponent({ direction: 'up', type: 'day' });
      assertHasAttribute(screen.getByRole('button'), 'aria-label', 'Increment day');
    });

    it('sets aria-label to "Decrement {type}" when direction is "down"', () => {
      renderComponent({ direction: 'down', type: 'year' });
      assertHasAttribute(screen.getByRole('button'), 'aria-label', 'Decrement year');
    });

    it('sets aria-label to "Decrement {type}" for non-up direction', () => {
      renderComponent({ direction: 'left', type: 'hour' });
      assertHasAttribute(screen.getByRole('button'), 'aria-label', 'Decrement hour');
    });
  });

  describe('className — kiosk mode', () => {
    it('applies "d-none" when isKioskModeActive is true', () => {
      renderComponent({ isKioskModeActive: true, direction: 'up' });
      assertHasClass(screen.getByRole('button'), 'd-none');
    });

    it('does not apply "d-none" when isKioskModeActive is false', () => {
      renderComponent({ isKioskModeActive: false, direction: 'up' });
      assertNotHasClass(screen.getByRole('button'), 'd-none');
    });

    it('applies "date-arrows date-arrow-up" when isKioskModeActive is false and direction is "up"', () => {
      renderComponent({ isKioskModeActive: false, direction: 'up' });
      assertHasClass(screen.getByRole('button'), 'date-arrows', 'date-arrow-up');
    });

    it('applies "date-arrows date-arrow-down" when isKioskModeActive is false and direction is "down"', () => {
      renderComponent({ isKioskModeActive: false, direction: 'down' });
      assertHasClass(screen.getByRole('button'), 'date-arrows', 'date-arrow-down');
    });
  });

  describe('onClick handler', () => {
    it('calls onClick when the button is clicked', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      fireEvent.click(screen.getByRole('button'));
      assert.equal(onClick.mock.callCount(), 1);
    });

    it('does not call onClick before the button is clicked', () => {
      const onClick = mock.fn();
      renderComponent({ onClick });
      assert.equal(onClick.mock.callCount(), 0);
    });
  });

  describe('ArrowFilledUp icon', () => {
    it('renders the icon', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('arrow-icon'));
    });

    it('sets className to "{direction}arrow" on the icon', () => {
      renderComponent({ direction: 'up' });
      assertHasClass(screen.getByTestId('arrow-icon'), 'uparrow');
    });

    it('sets className to "downarrow" when direction is "down"', () => {
      renderComponent({ direction: 'down' });
      assertHasClass(screen.getByTestId('arrow-icon'), 'downarrow');
    });

    it('passes arrowSize as size to the icon', () => {
      renderComponent({ arrowSize: '24px' });
      assertHasAttribute(screen.getByTestId('arrow-icon'), 'data-size', '24px');
    });
  });
});
