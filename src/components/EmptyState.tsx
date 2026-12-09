import type { ReactNode } from 'react';

import styles from './EmptyState.module.css';

interface EmptyStateProps {
  /** What is missing, for example "Ingen elever endnu". */
  title: string;
  /** What to do about it, if anything. */
  hint?: ReactNode;
  /** The one action that makes sense, and any note about it. */
  children?: ReactNode;
}

/** A list or screen with nothing to show yet (DESIGN.md Empty and Error
 * States): a Level 1 panel with the title, a hint and one action. */
export function EmptyState({ title, hint, children }: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <h2 className={styles.title}>{title}</h2>
      {hint && <p className={styles.hint}>{hint}</p>}
      {children}
    </div>
  );
}

/** A note under an empty state's action, in the hint's style. */
export function EmptyNote({
  id,
  children,
}: {
  id?: string;
  children: ReactNode;
}) {
  return (
    <p id={id} className={styles.hint}>
      {children}
    </p>
  );
}
