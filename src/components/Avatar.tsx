import { User } from 'lucide-react';

import styles from './Avatar.module.css';

interface AvatarProps {
  /** 28 px next to other content, 48 px on the staff list. */
  size: 'small' | 'large';
}

/** A staff member's round avatar: the neutral placeholder with the user
 * icon, so it can never be taken for a status swatch (DESIGN.md Staff
 * Chip). Hidden from screen readers, because the name beside it says who
 * it is. */
export function Avatar({ size }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={[styles.avatar, styles[size]].join(' ')}
    >
      <User className={styles.icon} />
    </span>
  );
}
