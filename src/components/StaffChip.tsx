import type { StaffMember } from '../api';
import { Avatar } from './Avatar';
import styles from './StaffChip.module.css';

/** How a staff member is shown next to something else: the avatar, then
 * the initials (DESIGN.md Staff Chip). The full name is the tooltip and
 * what screen readers hear, because they cannot read "KASØ" as a person.
 * Not interactive by itself. */
export function StaffChip({ member }: { member: StaffMember }) {
  return (
    <span className={styles.chip} title={member.name}>
      <Avatar photo={member.photo} size="small" />
      <span aria-hidden="true" className={styles.initials}>
        {member.initials}
      </span>
      <span className={styles.name}>{member.name}</span>
    </span>
  );
}
