import type { ByScale, Colour, Scale } from '../../api';
import { useWindowKeys } from '../../components/useWindowKeys';

interface Shortcuts {
  onColour: (scale: Scale, colour: Colour) => void;
  onNext: () => void;
  onPrevious: () => void;
  onStart: () => void;
  onHistory: () => void;
  onFocus: () => void;
}

/** The digit that chooses each colour on each scale with Alt, on the number
 * row or the number pad: Alt+1 to Alt+3 for Trivsel, Alt+4 to Alt+6 for
 * Parathed (features/trivsel-and-parathed.md). */
export const COLOUR_DIGITS: ByScale<Record<Colour, number>> = {
  wellbeing: { green: 1, yellow: 2, red: 3 },
  readiness: { green: 4, yellow: 5, red: 6 },
};

const COLOUR_KEYS = new Map<string, { scale: Scale; colour: Colour }>(
  Object.entries(COLOUR_DIGITS).flatMap(([scale, digits]) =>
    Object.entries(digits).flatMap(([colour, digit]) => {
      const chosen = { scale: scale as Scale, colour: colour as Colour };
      return [
        [`Digit${String(digit)}`, chosen],
        [`Numpad${String(digit)}`, chosen],
      ] as const;
    }),
  ),
);

/** The review screen's shortcuts, from anywhere on the screen, including
 * while typing (features/review.md Keyboard): Alt and a digit choose a
 * colour on a scale, Alt+↓ and Alt+↑ change student, Alt+N starts a new
 * vurdering (features/individual-reviews.md), Alt+H opens the student's
 * history (features/overview-and-history.md), and Alt+F the picker for
 * their Fokus (features/staff.md). Only Alt without
 * Ctrl counts, because Windows reports AltGr as Ctrl+Alt, and AltGr+2 types
 * "@" on a Danish keyboard. Nothing happens while a dialog is open. */
export function useReviewShortcuts(shortcuts: Shortcuts) {
  useWindowKeys((event) => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    const chosen = COLOUR_KEYS.get(event.code);
    if (chosen) {
      shortcuts.onColour(chosen.scale, chosen.colour);
    } else if (event.key === 'ArrowDown') {
      shortcuts.onNext();
    } else if (event.key === 'ArrowUp') {
      shortcuts.onPrevious();
    } else if (event.code === 'KeyN') {
      shortcuts.onStart();
    } else if (event.code === 'KeyH') {
      shortcuts.onHistory();
    } else if (event.code === 'KeyF') {
      shortcuts.onFocus();
    } else {
      return;
    }
    event.preventDefault();
  });
}
