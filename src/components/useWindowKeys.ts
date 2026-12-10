import { useEffect, useLayoutEffect, useRef } from 'react';

/** Hears keys pressed anywhere in the window, for a screen's shortcuts.
 * Nothing is heard while a dialog is open, because the dialog's own keys
 * apply then. `onKeyDown` may change on every render; the latest one is
 * called, also for a key pressed straight after typing. */
export function useWindowKeys(onKeyDown: (event: KeyboardEvent) => void) {
  // Updated before the browser can deliver the next key, so a shortcut
  // pressed straight after typing sees the text just typed.
  const latest = useRef(onKeyDown);
  useLayoutEffect(() => {
    latest.current = onKeyDown;
  });

  useEffect(() => {
    function listener(event: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return;
      latest.current(event);
    }
    document.addEventListener('keydown', listener);
    return () => {
      document.removeEventListener('keydown', listener);
    };
  }, []);
}
