import { useEffect, useId, type ReactNode, type RefObject } from 'react';

import styles from './Dialog.module.css';

interface DialogProps {
  /** Close the dialog with `ref.current.close()`, never by unmounting it, so
   * WebView2 returns focus to the button that opened it. */
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  /** Called once the dialog has closed, by Escape or by `close()`. */
  onClose: () => void;
  children: ReactNode;
}

/** A modal dialog: the rest of the window is inert behind a scrim, Escape
 * closes it, and focus starts in its first field (DESIGN.md Dialogs). */
export function Dialog({ ref, title, onClose, children }: DialogProps) {
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [ref]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={styles.dialog}
      onClose={(event) => {
        // React passes a dialog's close on to the dialogs around it, as a
        // question opened over a form is.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
