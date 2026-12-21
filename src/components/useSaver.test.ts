import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SAVE_DELAY_MS, useSaver } from './useSaver';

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

  it('runs a confirmed write after the writes before it, and leaves its failure to the caller', async () => {
    const { result } = renderHook(() => useSaver());
    const before = pendingWrite();
    const confirmed = vi.fn(() => Promise.reject(new Error('cannot write')));

    let answer: Promise<unknown> = Promise.resolve();
    act(() => {
      void result.current.save(before.write);
      answer = result.current.saveOnce(confirmed);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(confirmed).not.toHaveBeenCalled();

    await act(async () => {
      before.finish();
      await answer.catch(() => undefined);
    });

    expect(confirmed).toHaveBeenCalledTimes(1);
    await expect(answer).rejects.toThrow('cannot write');
    expect(result.current.retry).toBeNull();
    expect(result.current.saving).toBe(false);
    await act(async () => {
      expect(await result.current.flush()).toBe(true);
    });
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

describe('useSaver with typed changes', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const ok = () => vi.fn<() => Promise<void>>(() => Promise.resolve());
  const failing = () =>
    vi.fn<() => Promise<void>>(() => Promise.reject(new Error('cannot write')));

  it('sends a change at most SAVE_DELAY_MS after it was typed, also while typing goes on', async () => {
    expect(SAVE_DELAY_MS).toBeLessThan(1000);
    const { result } = renderHook(() => useSaver());
    const sent: { change: number; at: number }[] = [];
    // Ten seconds of typing, a change every 100 ms.
    for (let change = 0; change < 100; change += 1) {
      act(() => {
        result.current.saveSoon(() => {
          sent.push({ change, at: Date.now() });
          return Promise.resolve();
        }, 'mads');
      });
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DELAY_MS));

    const start = sent[0] ? sent[0].at - SAVE_DELAY_MS : 0;
    for (let change = 0; change < 100; change += 1) {
      const typedAt = start + change * 100;
      const savedAt = sent.find((save) => save.change >= change)?.at;
      expect(savedAt).toBeDefined();
      expect((savedAt ?? Infinity) - typedAt).toBeLessThanOrEqual(1000);
    }
    expect(sent.length).toBeLessThan(20);
  });

  it('shows a change as being saved while it waits to be sent', async () => {
    const { result } = renderHook(() => useSaver());

    act(() => {
      result.current.saveSoon(ok(), 'mads');
    });
    expect(result.current.saving).toBe(true);

    await act(() => vi.advanceTimersByTimeAsync(SAVE_DELAY_MS));
    expect(result.current.saving).toBe(false);
  });

  it('lets a write replace a waiting change with the same key', async () => {
    const { result } = renderHook(() => useSaver());
    const waiting = ok();
    const now = ok();

    act(() => {
      result.current.saveSoon(waiting, 'mads');
    });
    await act(() => result.current.save(now, 'mads'));
    await act(() => vi.advanceTimersByTimeAsync(1000));

    expect(now).toHaveBeenCalledTimes(1);
    expect(waiting).not.toHaveBeenCalled();
  });

  it('sends waiting changes at once on flush, and tells whether everything is saved', async () => {
    const { result } = renderHook(() => useSaver());
    const mads = ok();
    const peter = ok();

    act(() => {
      result.current.saveSoon(mads, 'mads');
      result.current.saveSoon(peter, 'peter');
    });
    let saved: boolean | undefined;
    await act(async () => {
      saved = await result.current.flush();
    });

    expect(mads).toHaveBeenCalledTimes(1);
    expect(peter).toHaveBeenCalledTimes(1);
    expect(saved).toBe(true);

    act(() => {
      result.current.saveSoon(failing(), 'mads');
    });
    await act(async () => {
      saved = await result.current.flush();
    });
    expect(saved).toBe(false);
  });

  it('tells on flush whether the writes with one key are saved', async () => {
    const { result } = renderHook(() => useSaver());
    await act(() => result.current.save(failing(), 'peter'));

    act(() => {
      result.current.saveSoon(ok(), 'mads');
    });
    let saved: boolean | undefined;
    await act(async () => {
      saved = await result.current.flush('mads');
    });
    expect(saved).toBe(true);

    act(() => {
      result.current.saveSoon(failing(), 'mads');
    });
    await act(async () => {
      saved = await result.current.flush('mads');
    });
    expect(saved).toBe(false);
  });

  it('keeps a failure until a write with the same key is saved', async () => {
    const { result } = renderHook(() => useSaver());

    await act(() => result.current.save(failing(), 'mads'));
    await act(() => result.current.save(ok(), 'peter'));
    expect(result.current.retry).not.toBeNull();

    await act(() => result.current.save(ok(), 'mads'));
    expect(result.current.retry).toBeNull();
  });

  it('retries a failed write with a key on the next change, whatever its key', async () => {
    const { result } = renderHook(() => useSaver());
    const mads = failing();
    await act(() => result.current.save(mads, 'mads'));
    mads.mockImplementation(() => Promise.resolve());

    await act(() => result.current.save(ok(), 'peter'));

    expect(mads).toHaveBeenCalledTimes(2);
    expect(result.current.retry).toBeNull();
  });

  it('retries a failed write once per change, not once per write waiting behind it', async () => {
    const { result } = renderHook(() => useSaver());
    const mads = failing();
    await act(() => result.current.save(mads, 'mads'));
    const peter = pendingWrite();

    act(() => {
      void result.current.save(peter.write, 'peter');
      void result.current.save(ok(), 'peter');
    });
    await act(async () => {
      peter.finish();
      await Promise.resolve();
    });
    await act(() => vi.advanceTimersByTimeAsync(0));

    // Once with the first change, then again with the next one after it failed.
    expect(mads.mock.calls.length).toBeLessThanOrEqual(3);
    expect(result.current.retry).not.toBeNull();
  });

  it('does not repeat a failed write without a key on its own', async () => {
    const { result } = renderHook(() => useSaver());
    // Such as adding a student, which the user may have given up on.
    const add = failing();
    await act(() => result.current.save(add));
    add.mockImplementation(() => Promise.resolve());

    await act(() => result.current.save(ok(), 'mads'));
    expect(add).toHaveBeenCalledTimes(1);
    expect(result.current.retry).not.toBeNull();

    await act(() => result.current.save(ok()));
    expect(add).toHaveBeenCalledTimes(1);
    expect(result.current.retry).toBeNull();
  });

  it('retries every failed write, sending a newer waiting change instead of an old one', async () => {
    const { result } = renderHook(() => useSaver());
    const oldMads = failing();
    const peter = failing();
    await act(() => result.current.save(oldMads, 'mads'));
    await act(() => result.current.save(peter, 'peter'));
    peter.mockImplementation(() => Promise.resolve());
    const newMads = ok();
    act(() => {
      result.current.saveSoon(newMads, 'mads');
    });

    act(() => {
      result.current.retry?.();
    });
    await act(() => vi.advanceTimersByTimeAsync(0));

    // Once, and again when Peter's change was saved; not on the retry.
    expect(oldMads).toHaveBeenCalledTimes(2);
    expect(newMads).toHaveBeenCalledTimes(1);
    expect(peter).toHaveBeenCalledTimes(2);
    expect(result.current.retry).toBeNull();
  });

  it('drops waiting changes when the window part that made them is gone', async () => {
    const { result, unmount } = renderHook(() => useSaver());
    const waiting = ok();

    act(() => {
      result.current.saveSoon(waiting, 'mads');
    });
    unmount();
    await vi.advanceTimersByTimeAsync(1000);

    expect(waiting).not.toHaveBeenCalled();
  });
});
