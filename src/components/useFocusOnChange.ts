import { useEffect, useRef } from 'react';

/** Focuses the returned element when the screen mounts and whenever `key`
 * changes, so keyboard and screen-reader users land on the new content
 * instead of at the top of the document. Use it on a heading that comes
 * before the screen's controls, with `tabIndex={-1}`. A field the user
 * types in first takes `autoFocus` instead, as the summary of the student
 * just opened. */
export function useFocusOnChange<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [key]);
  return ref;
}
