import { useCallback, useRef, useState } from 'react';

/** A change to the file, including what to do with the core's answer. */
export type Write = () => Promise<void>;

/** Runs a write and reports whether it succeeded. */
export type Save = (write: Write) => Promise<boolean>;

export interface Saver {
  save: Save;
  /** A write is running or waiting to run. */
  saving: boolean;
  /** Runs the last failed write again; null when nothing is unsaved. */
  retry: (() => void) | null;
}

/** Tracks the writes in the main window for the save status and the error
 * banner (DESIGN.md Save Status). A failure stays until a write succeeds.
 *
 * Writes run one at a time, in the order they were made. Each write answers
 * with what the screen shows next, so answers that arrived out of order
 * could show an older state than the file has. */
export function useSaver(): Saver {
  const [waiting, setWaiting] = useState(0);
  const [failed, setFailed] = useState<Write | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waitingNow = useRef(0);

  const save = useCallback<Save>((write) => {
    waitingNow.current += 1;
    setWaiting((count) => count + 1);
    const done = queue.current.then(async () => {
      try {
        await write();
        setFailed(null);
        return true;
      } catch {
        setFailed(() => write);
        return false;
      } finally {
        waitingNow.current -= 1;
        setWaiting((count) => count - 1);
      }
    });
    queue.current = done;
    return done;
  }, []);

  return {
    save,
    saving: waiting > 0,
    retry: failed
      ? () => {
          // A second press while the retry runs would save the same thing twice.
          if (waitingNow.current === 0) void save(failed);
        }
      : null,
  };
}
