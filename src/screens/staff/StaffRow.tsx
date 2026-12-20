import { Pencil } from 'lucide-react';
import { useId } from 'react';

import type { StaffMember } from '../../api';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import styles from './StaffRow.module.css';

export type StaffRowAction = 'edit';

interface StaffRowProps {
  member: StaffMember;
  onEdit: (member: StaffMember) => void;
}

/** One staff member: avatar, name, initials and the row's actions. The
 * buttons are described by the name, so a screen reader says whose row
 * they act on. */
export function StaffRow({ member, onEdit }: StaffRowProps) {
  const nameId = useId();
  return (
    <li className={styles.row} data-staff={member.id}>
      <span className={styles.who}>
        <Avatar size="large" />
        <span id={nameId} className={styles.name}>
          {member.name}
        </span>
      </span>
      <span className={styles.initials}>{member.initials}</span>
      <span className={styles.actions}>
        <Button
          variant="quiet"
          icon={<Pencil aria-hidden="true" />}
          aria-describedby={nameId}
          data-action="edit"
          onClick={() => {
            onEdit(member);
          }}
        >
          Redigér
        </Button>
      </span>
    </li>
  );
}
