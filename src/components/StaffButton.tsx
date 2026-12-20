import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

import type { StaffMember } from '../api';
import { Button } from './Button';
import styles from './StaffButton.module.css';
import { StaffChip } from './StaffChip';

/** The most chips a button shows before "+2" stands for the rest. */
export const MAX_CHIPS = 3;

interface StaffButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  /** Sorted by name. */
  chosen: readonly StaffMember[];
  /** The button's name and tooltip: it lists everyone, also the staff the
   * button has no room for. */
  label: string;
  /** Shown before the chips, such as "Fokus". */
  prefix?: string;
  /** Shown instead of chips when no one is chosen; without it, the button
   * shows only its icon. */
  emptyText?: string;
  icon?: ReactNode;
}

/** A quiet button that shows the chips of the staff chosen for something,
 * Fokus or Ansvarlig, and opens the staff picker (DESIGN.md Staff
 * Button). */
export function StaffButton({
  chosen,
  label,
  prefix,
  emptyText,
  icon,
  className,
  ...rest
}: StaffButtonProps) {
  const shown = chosen.slice(0, MAX_CHIPS);
  const more = chosen.length - shown.length;
  return (
    <Button
      variant="quiet"
      icon={icon}
      aria-label={label}
      title={label}
      className={[styles.button, className].filter(Boolean).join(' ')}
      {...rest}
    >
      {chosen.length === 0 ? (
        emptyText
      ) : (
        <>
          {prefix}
          {shown.map((member) => (
            <StaffChip key={member.id} member={member} />
          ))}
          {more > 0 && <span className={styles.more}>+{more}</span>}
        </>
      )}
    </Button>
  );
}
