import type { StaffMember } from '../api';
import { StaffChip } from './StaffChip';
import styles from './StaffChipList.module.css';

interface StaffChipListProps {
  /** Sorted by name. */
  staff: readonly StaffMember[];
  /** What the staff are, for screen readers, such as "Ansvarlige". */
  label?: string;
  /** The element that names the list instead of `label`. */
  labelledBy?: string;
  /** Compact Staff Chips, closer together, where the list must stay
   * narrow. */
  compact?: boolean;
  className?: string;
}

/** Staff Chips in a row that wraps, as a list (DESIGN.md Staff Chip). Draws
 * nothing without staff. */
export function StaffChipList({
  staff,
  label,
  labelledBy,
  compact = false,
  className,
}: StaffChipListProps) {
  if (staff.length === 0) return null;
  return (
    <ul
      aria-label={label}
      aria-labelledby={labelledBy}
      className={[styles.chips, compact && styles.compact, className]
        .filter(Boolean)
        .join(' ')}
    >
      {staff.map((member) => (
        <li key={member.id}>
          <StaffChip member={member} compact={compact} />
        </li>
      ))}
    </ul>
  );
}
