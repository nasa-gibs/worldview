import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderHook } from '@testing-library/react';
import usePrevious from './customHooks';

describe('usePrevious', () => {
  it('returns undefined on the first render', () => {
    const { result } = renderHook(() => usePrevious('initial'));
    assert.equal(result.current, undefined);
  });

  it('returns the previous string value after an update', () => {
    const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
      initialProps: { value: 'first' },
    });

    rerender({ value: 'second' });
    assert.equal(result.current, 'first');
  });

  it('returns the previous value after a second update', () => {
    const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
      initialProps: { value: 'first' },
    });

    rerender({ value: 'second' });
    rerender({ value: 'third' });
    assert.equal(result.current, 'second');
  });

  it('works with numeric values', () => {
    const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
      initialProps: { value: 1 },
    });

    rerender({ value: 2 });
    assert.equal(result.current, 1);
  });

  it('works with object values', () => {
    const obj1 = { a: 1 };
    const obj2 = { a: 2 };

    const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
      initialProps: { value: obj1 },
    });

    rerender({ value: obj2 });
    assert.equal(result.current, obj1);
  });

  it('works with boolean values', () => {
    const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
      initialProps: { value: false },
    });

    rerender({ value: true });
    assert.equal(result.current, false);
  });

  it('works with null values', () => {
    const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
      initialProps: { value: null },
    });

    rerender({ value: 'something' });
    assert.equal(result.current, null);
  });

  it('works with undefined values', () => {
    const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
      initialProps: { value: undefined },
    });

    rerender({ value: 'defined' });
    assert.equal(result.current, undefined);
  });

  it('does not update previous value when re-rendered with the same value', () => {
    const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
      initialProps: { value: 'same' },
    });

    rerender({ value: 'changed' });
    rerender({ value: 'changed' }); // same value again
    assert.equal(result.current, 'changed');
  });

  it('tracks multiple successive updates correctly', () => {
    const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
      initialProps: { value: 0 },
    });

    rerender({ value: 1 });
    assert.equal(result.current, 0);

    rerender({ value: 2 });
    assert.equal(result.current, 1);

    rerender({ value: 3 });
    assert.equal(result.current, 2);
  });

  it('works with array values', () => {
    const arr1 = [1, 2, 3];
    const arr2 = [4, 5, 6];

    const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
      initialProps: { value: arr1 },
    });

    rerender({ value: arr2 });
    assert.deepEqual(result.current, [1, 2, 3]);
    assert.equal(result.current, arr1);
  });
});
