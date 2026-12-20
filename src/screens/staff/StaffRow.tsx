import { CircleAlert, ImageMinus, ImagePlus, Pencil } from 'lucide-react';
import { useId } from 'react';

import type { StaffMember } from '../../api';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import styles from './StaffRow.module.css';

export type StaffRowAction = 'edit' | 'photo';

interface StaffRowProps {
  member: StaffMember;
  /** Why the picture just chosen for this staff member cannot be used. */
  problem: string | null;
  onEdit: (member: StaffMember) => void;
  onChoosePhoto: (member: StaffMember) => void;
  onRemovePhoto: (member: StaffMember) => void;
}

/** One staff member: avatar, name, initials and the row's actions. The
 * buttons are described by the name, so a screen reader says whose row
 * they act on. */
export function StaffRow({
  member,
  problem,
  onEdit,
  onChoosePhoto,
  onRemovePhoto,
}: StaffRowProps) {
  const nameId = useId();
  return (
    <li className={styles.row} data-staff={member.id}>
      <span className={styles.who}>
        <Avatar photo={member.photo} size="large" />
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
        <Button
          variant="quiet"
          icon={<ImagePlus aria-hidden="true" />}
          aria-describedby={nameId}
          data-action="photo"
          onClick={() => {
            onChoosePhoto(member);
          }}
        >
          {member.photo === null ? 'Vælg billede' : 'Skift billede'}
        </Button>
        {member.photo !== null && (
          <Button
            variant="quiet"
            icon={<ImageMinus aria-hidden="true" />}
            aria-describedby={nameId}
            onClick={() => {
              onRemovePhoto(member);
            }}
          >
            Fjern billede
          </Button>
        )}
      </span>
      {problem && (
        <p role="alert" className={styles.problem}>
          <CircleAlert aria-hidden="true" className={styles.problemIcon} />
          {problem}
        </p>
      )}
    </li>
  );
}
