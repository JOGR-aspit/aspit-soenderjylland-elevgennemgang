import { useCallback, useState } from 'react';

/** A change to the file, including what to do with the core's answer. */
export type Write = () => Promise<void>;

/** Runs a write and reports whether it succeeded. */
export type Save = (write: Write) => Promise<boolean>;

export interface Saver {
  save: Save;
  /** A write is running. */
  saving: boolean;
  /** Runs the last failed write again; null when nothing is unsaved. */
  retry: (() => void) | null;
}

/** Tracks the writes in the main window for the save status and the error
 * banner (DESIGN.md Save Status). A failure stays until a write succeeds. */
export function useSaver(): Saver {
  const [running, setRunning] = useState(0);
  const [failed, setFailed] = useState<Write | null>(null);

  const save = useCallback<Save>(async (write) => {
    setRunning((count) => count + 1);
    try {
      await write();
      setFailed(null);
      return true;
    } catch {
      setFailed(() => write);
      return false;
    } finally {
      setRunning((count) => count - 1);
    }
  }, []);

  return {
    save,
    saving: running > 0,
    retry: failed
      ? () => {
          void save(failed);
        }
      : null,
  };
}
