import { useEffect, useLayoutEffect, useRef } from 'react';

import type { Colour } from '../../api';

interface Shortcuts {
  onColour: (colour: Colour) => void;
  onNext: () => void;
  onPrevious: () => void;
  onHistory: () => void;
}

const COLOUR_KEYS: Record<string, Colour> = {
  Digit1: 'green',
  Digit2: 'yellow',
  Digit3: 'red',
  Numpad1: 'green',
  Numpad2: 'yellow',
  Numpad3: 'red',
};

/** The review screen's shortcuts, from anywhere on the screen, including
 * while typing (features/review.md Keyboard): Alt+1, Alt+2 and Alt+3 choose
 * a colour, Alt+↓ and Alt+↑ change student, and Alt+H opens the student's
 * history (features/overview-and-history.md). Only Alt without Ctrl counts,
 * because Windows reports AltGr as Ctrl+Alt, and AltGr+2 types "@" on a
 * Danish keyboard. Nothing happens while a dialog is open. */
export function useReviewShortcuts(shortcuts: Shortcuts) {
  // Updated before the browser can deliver the next key, so a shortcut
  // pressed straight after typing sees the text just typed.
  const latest = useRef(shortcuts);
  useLayoutEffect(() => {
    latest.current = shortcuts;
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      if (document.querySelector('dialog[open]')) return;
      const colour = COLOUR_KEYS[event.code];
      if (colour) {
        latest.current.onColour(colour);
      } else if (event.key === 'ArrowDown') {
        latest.current.onNext();
      } else if (event.key === 'ArrowUp') {
        latest.current.onPrevious();
      } else if (event.code === 'KeyH') {
        latest.current.onHistory();
      } else {
        return;
      }
      event.preventDefault();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);
}
