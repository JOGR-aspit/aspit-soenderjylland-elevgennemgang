import { User } from 'lucide-react';

import styles from './Avatar.module.css';

interface AvatarProps {
  /** The staff member's photo as a base64 JPEG, or null for the
   * placeholder. */
  photo: string | null;
  /** 28 px next to other content, 48 px on the staff list. */
  size: 'small' | 'large';
}

/** A staff member's round avatar: their photo, or the neutral placeholder
 * with the user icon, so it can never be taken for a status swatch
 * (DESIGN.md Staff Chip). Hidden from screen readers, because the name
 * beside it says who it is. */
export function Avatar({ photo, size }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={[styles.avatar, styles[size]].join(' ')}
    >
      {photo === null ? (
        <User className={styles.icon} />
      ) : (
        <img
          src={`data:image/jpeg;base64,${photo}`}
          alt=""
          className={styles.photo}
        />
      )}
    </span>
  );
}
