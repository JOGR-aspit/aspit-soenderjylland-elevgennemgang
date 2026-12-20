import { useCallback, useEffect, useRef, type RefObject } from 'react';

/** A button in a row of a list, found by the row's `data-<row>` attribute
 * and the button's `data-action`, or the screen's heading. */
export type FocusTarget =
  { row: string; id: number; action: string } | 'heading';

/** Puts focus where the user was once a list has been drawn anew after a
 * change, because a moved or changed row is rendered anew and focus would
 * fall back to the start of the page (ARCHITECTURE.md, keyboard focus).
 * Call the returned function with the target before the change; it is
 * used once, when `list` changes next. */
export function useFocusAfterChange(
  list: unknown,
  view: RefObject<HTMLElement | null>,
  heading?: RefObject<HTMLElement | null>,
  initial: FocusTarget | null = null,
) {
  const target = useRef<FocusTarget | null>(initial);
  useEffect(() => {
    const next = target.current;
    target.current = null;
    if (next === 'heading') {
      heading?.current?.focus();
    } else if (next) {
      view.current
        ?.querySelector<HTMLElement>(
          `[data-${next.row}="${String(next.id)}"] [data-action="${next.action}"]`,
        )
        ?.focus();
    }
  }, [list, view, heading]);
  return useCallback((next: FocusTarget) => {
    target.current = next;
  }, []);
}
