import { useCallback, useEffect, useRef, useState } from 'react';

/** A change to the file, including what to do with the core's answer. */
export type Write = () => Promise<void>;

/** Runs a write and reports whether it succeeded. `key` names what the
 * write saves, such as one student's entry: a later write with the same key
 * carries everything the earlier one did. Writes without a key share one. */
export type Save = (write: Write, key?: string) => Promise<boolean>;

/** The longest a typed change waits before it is sent: under a second, so
 * at most the last second of typing is lost if the app stops (NFR-02). */
export const SAVE_DELAY_MS = 750;

export interface Saver {
  /** Runs a write after the writes before it. It replaces a waiting change
   * with the same key. */
  save: Save;
  /** Runs `write` at most `SAVE_DELAY_MS` after the first change for `key`
   * that has not been sent. A later change replaces the write without
   * postponing it, so the file keeps up while the typist keeps typing. */
  saveSoon: (write: Write, key: string) => void;
  /** Runs a write after the writes before it and gives its answer. A
   * failure is the caller's to show and is never repeated: for a change
   * the user confirms in a dialog that answers there, such as deleting a
   * student. */
  saveOnce: <T>(write: () => Promise<T>) => Promise<T>;
  /** Sends every waiting change now. Resolves true once everything is saved,
   * or with `key` once that key's writes are, and false if a write has
   * failed and not been saved since. */
  flush: (key?: string) => Promise<boolean>;
  /** A write is waiting to be sent or running. */
  saving: boolean;
  /** Runs every failed write again, also those without a key; null when
   * nothing is unsaved. */
  retry: (() => void) | null;
}

const NO_KEY = '';

interface Waiting {
  write: Write;
  timer: ReturnType<typeof setTimeout>;
}

/** Tracks the writes in the main window for the save status and the error
 * banner (DESIGN.md Save Status). A failure stays until a write with the
 * same key succeeds, so a failed save of one student's entry is not
 * forgotten when the next student's entry is saved; the next change sends
 * it again (features/review.md Saving).
 *
 * Writes run one at a time, in the order they were made. Each write answers
 * with what the screen shows next, so answers that arrived out of order
 * could show an older state than the file has. */
export function useSaver(): Saver {
  const [running, setRunning] = useState(0);
  const [waitingCount, setWaitingCount] = useState(0);
  const [failed, setFailed] = useState<ReadonlyMap<string, Write>>(new Map());
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const failedNow = useRef<ReadonlyMap<string, Write>>(new Map());
  const waiting = useRef(new Map<string, Waiting>());
  const retrying = useRef(new Set<string>());

  const markFailed = useCallback((key: string, write: Write | null) => {
    const next = new Map(failedNow.current);
    if (write) next.set(key, write);
    else next.delete(key);
    failedNow.current = next;
    setFailed(next);
  }, []);

  const stopWaiting = useCallback((key: string) => {
    const change = waiting.current.get(key);
    if (!change) return;
    clearTimeout(change.timer);
    waiting.current.delete(key);
    setWaitingCount(waiting.current.size);
  }, []);

  /** Puts a write in the queue. */
  const run = useCallback(
    (write: Write, key: string) => {
      setRunning((count) => count + 1);
      const done = queue.current.then(async () => {
        try {
          await write();
          markFailed(key, null);
          return true;
        } catch {
          markFailed(key, write);
          return false;
        } finally {
          retrying.current.delete(key);
          setRunning((count) => count - 1);
        }
      });
      queue.current = done;
      return done;
    },
    [markFailed],
  );

  /** Runs failed writes again, each once until it has run, sending a newer
   * waiting change for the same key instead of the failed one. */
  const runFailed = useCallback(
    (which: (key: string) => boolean) => {
      for (const [key, write] of failedNow.current) {
        if (!which(key) || retrying.current.has(key)) continue;
        retrying.current.add(key);
        const newer = waiting.current.get(key)?.write;
        stopWaiting(key);
        void run(newer ?? write, key);
      }
    },
    [run, stopWaiting],
  );

  const save = useCallback<Save>(
    (write, key = NO_KEY) => {
      stopWaiting(key);
      // The next change retries a failed write that has a key: it carries
      // a whole entry, so sending it again is safe. A write without a key,
      // such as adding a student, is repeated only when the user asks.
      runFailed((failedKey) => failedKey !== key && failedKey !== NO_KEY);
      return run(write, key);
    },
    [run, runFailed, stopWaiting],
  );

  const saveSoon = useCallback(
    (write: Write, key: string) => {
      const change = waiting.current.get(key);
      if (change) {
        change.write = write;
        return;
      }
      const timer = setTimeout(() => {
        const latest = waiting.current.get(key);
        if (latest) void save(latest.write, key);
      }, SAVE_DELAY_MS);
      waiting.current.set(key, { write, timer });
      setWaitingCount(waiting.current.size);
    },
    [save],
  );

  const saveOnce = useCallback(<T>(write: () => Promise<T>) => {
    setRunning((count) => count + 1);
    const done = queue.current.then(write).finally(() => {
      setRunning((count) => count - 1);
    });
    // The next write waits for this one, whatever its answer.
    queue.current = done.catch(() => undefined);
    return done;
  }, []);

  const flush = useCallback(
    async (key?: string) => {
      for (const [waitingKey, change] of [...waiting.current]) {
        void save(change.write, waitingKey);
      }
      await queue.current;
      return key === undefined
        ? failedNow.current.size === 0
        : !failedNow.current.has(key);
    },
    [save],
  );

  // A change still waiting when the main window part goes away belongs to
  // a file that may no longer be open, so it must not be sent later.
  useEffect(() => {
    const changes = waiting.current;
    return () => {
      for (const change of changes.values()) clearTimeout(change.timer);
      changes.clear();
    };
  }, []);

  return {
    save,
    saveSoon,
    saveOnce,
    flush,
    saving: running > 0 || waitingCount > 0,
    // A second press while a retry runs does not save the same thing twice.
    retry:
      failed.size > 0
        ? () => {
            runFailed(() => true);
          }
        : null,
  };
}
