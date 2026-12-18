import { describe, it, beforeEach, mock } from 'node:test';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertInDocument } from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, screen, fireEvent } from '@testing-library/react';
import OpacitySelect from './opacity';

const layer = { id: 'test-layer' };

const renderOpacity = (overrides = {}) => {
  const props = { layer, start: 100, setOpacity: mock.fn(), ...overrides };
  return render(
    <OpacitySelect
      layer={props.layer}
      start={props.start}
      setOpacity={props.setOpacity}
    />,
  );
};

beforeEach(() => {
  clearAllMocks();
});

describe('OpacitySelect', () => {
  describe('layout', () => {
    it('renders the Opacity heading', () => {
      renderOpacity();
      assertInDocument(screen.getByText('Opacity'));
    });

    it('renders the range slider', () => {
      renderOpacity();
      assertInDocument(screen.getByRole('slider'));
    });

    it('renders the opacity label', () => {
      renderOpacity({ start: 75 });
      assertInDocument(screen.getByText('75%'));
    });

    it('defaults to 100% when start is not provided', () => {
      render(<OpacitySelect layer={layer} setOpacity={mock.fn()} />);
      assertInDocument(screen.getByText('100%'));
    });
  });

  describe('slider attributes', () => {
    it('sets slider defaultValue to the start prop', () => {
      renderOpacity({ start: 60 });
      assertHasAttribute(screen.getByRole('slider'), 'value', '60');
    });
  });

  describe('onChange', () => {
    it('updates the displayed percentage when slider changes', () => {
      renderOpacity({ start: 100 });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '50' } });
      assertInDocument(screen.getByText('50%'));
    });

    it('calls setOpacity with layer id and normalized value', () => {
      const setOpacity = mock.fn();
      useFakeTimers();
      renderOpacity({ start: 100, setOpacity });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '80' } });
      mock.timers.runAll();
      assertCalledWith(setOpacity, 'test-layer', '0.80');
      mock.timers.reset();
    });

    it('passes opacity as 2 decimal string to setOpacity', () => {
      const setOpacity = mock.fn();
      useFakeTimers();
      renderOpacity({ start: 100, setOpacity });
      fireEvent.change(screen.getByRole('slider'), { target: { value: '33' } });
      mock.timers.runAll();
      assertCalledWith(setOpacity, 'test-layer', '0.33');
      mock.timers.reset();
    });
  });
});
