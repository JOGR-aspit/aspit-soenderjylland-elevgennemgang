import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useSaver } from './useSaver';

/** A write that finishes when the test says so. */
function pendingWrite() {
  let finish: () => void = () => undefined;
  let fail: () => void = () => undefined;
  const promise = new Promise<void>((resolve, reject) => {
    finish = resolve;
    fail = () => {
      reject(new Error('cannot write'));
    };
  });
  return { write: vi.fn(() => promise), finish, fail };
}

describe('useSaver', () => {
  it('runs writes one at a time, in the order they were made', async () => {
    const { result } = renderHook(() => useSaver());
    const first = pendingWrite();
    const second = pendingWrite();

    act(() => {
      void result.current.save(first.write);
      void result.current.save(second.write);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(first.write).toHaveBeenCalled();
    expect(second.write).not.toHaveBeenCalled();
    expect(result.current.saving).toBe(true);

    await act(async () => {
      first.finish();
      await Promise.resolve();
    });
    expect(second.write).toHaveBeenCalled();

    await act(async () => {
      second.finish();
      await Promise.resolve();
    });
    expect(result.current.saving).toBe(false);
  });

  it('keeps a failed write for a retry, and ignores a retry while one runs', async () => {
    const { result } = renderHook(() => useSaver());
    const write = vi.fn<() => Promise<void>>(() =>
      Promise.reject(new Error('cannot write')),
    );

    await act(async () => {
      await result.current.save(write);
    });
    expect(result.current.retry).not.toBeNull();

    const retried = pendingWrite();
    write.mockImplementation(retried.write);
    act(() => {
      result.current.retry?.();
      result.current.retry?.();
    });
    await act(async () => {
      retried.finish();
      await Promise.resolve();
    });

    expect(write).toHaveBeenCalledTimes(2);
    expect(result.current.retry).toBeNull();
  });
});
