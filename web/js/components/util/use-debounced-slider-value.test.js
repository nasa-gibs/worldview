import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { useFakeTimers } from '#test/mock';
import { renderHook, act } from '@testing-library/react';
import useDebouncedSliderValue from './use-debounced-slider-value';

beforeEach(() => {
  useFakeTimers();
});

afterEach(() => {
  mock.timers.runAll();
  mock.timers.reset();
});

describe('useDebouncedSliderValue', () => {
  it('initializes value from propValue', () => {
    const { result } = renderHook(() => useDebouncedSliderValue(3, mock.fn()));
    const [value] = result.current;
    assert.equal(value, 3);
  });

  it('updates value immediately on slide, before the debounce fires', () => {
    const { result } = renderHook(() => useDebouncedSliderValue(3, mock.fn()));
    act(() => {
      const [, onSlide] = result.current;
      onSlide(7);
    });
    const [value] = result.current;
    assert.equal(value, 7);
  });

  it('only calls commit once, after the debounce delay, for a rapid sequence of slides', () => {
    const commit = mock.fn();
    const { result } = renderHook(() => useDebouncedSliderValue(1, commit, 250));
    act(() => {
      const [, onSlide] = result.current;
      onSlide(2);
      onSlide(3);
      onSlide(4);
    });
    assert.equal(commit.mock.callCount(), 0);
    act(() => {
      mock.timers.tick(250);
    });
    assert.equal(commit.mock.callCount(), 1);
    assertCalledWith(commit, 4);
  });

  it('ignores external propValue updates while actively sliding', () => {
    const { result, rerender } = renderHook(
      ({ propValue }) => useDebouncedSliderValue(propValue, mock.fn()),
      { initialProps: { propValue: 1 } },
    );
    act(() => {
      const [, onSlide] = result.current;
      onSlide(5);
    });
    rerender({ propValue: 9 });
    const [value] = result.current;
    assert.equal(value, 5);
  });

  it('resumes mirroring external propValue updates after the commit fires', () => {
    const { result, rerender } = renderHook(
      ({ propValue }) => useDebouncedSliderValue(propValue, mock.fn(), 250),
      { initialProps: { propValue: 1 } },
    );
    act(() => {
      const [, onSlide] = result.current;
      onSlide(5);
      mock.timers.tick(250);
    });
    rerender({ propValue: 9 });
    const [value] = result.current;
    assert.equal(value, 9);
  });
});
