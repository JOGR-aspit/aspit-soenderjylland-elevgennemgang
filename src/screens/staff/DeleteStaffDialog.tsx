import { Trash2 } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';

import {
  deleteStaff,
  staffDeletionWarning,
  type StaffDeletionWarning,
  type StaffMember,
} from '../../api';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Notice } from '../../components/Notice';
import { useLoaded } from '../../components/useLoaded';
import type { Saver } from '../../components/useSaver';
import { sortByName, sortByNameOf } from '../byName';
import styles from './DeleteStaffDialog.module.css';
import { otherLossText } from './staffText';

const CANNOT_READ =
  'Elevgennemgang kan ikke læse, hvad medarbejderen er knyttet til. Medarbejderen er ikke slettet. Vælg Annuller, og prøv igen.';

const NOT_DELETED =
  'Elevgennemgang kan ikke slette medarbejderen i filen. Medarbejderen er ikke slettet. Vælg Slet medarbejderen for at prøve igen.';

interface DeleteStaffProps {
  member: StaffMember;
  saveOnce: Saver['saveOnce'];
  className?: string;
  /** Gives the staff list without them. */
  onDeleted: (staff: StaffMember[]) => void;
}

/** "Slet medarbejderen" in the edit dialog, a danger button apart from the
 * others, and the question it opens over the dialog. */
export function DeleteStaff({
  member,
  saveOnce,
  className,
  onDeleted,
}: DeleteStaffProps) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button
        variant="danger"
        icon={<Trash2 aria-hidden="true" />}
        className={className}
        onClick={() => {
          setAsking(true);
        }}
      >
        Slet medarbejderen
      </Button>
      {asking && (
        <DeleteStaffDialog
          member={member}
          saveOnce={saveOnce}
          onDeleted={onDeleted}
          onClose={() => {
            setAsking(false);
          }}
        />
      )}
    </>
  );
}

interface DeleteStaffDialogProps {
  member: StaffMember;
  /** Runs the deletion in order with the other writes (`useSaver`). */
  saveOnce: Saver['saveOnce'];
  /** Gives the staff list without them. */
  onDeleted: (staff: StaffMember[]) => void;
  onClose: () => void;
}

/** The question before a staff member is deleted (features/staff.md,
 * FR-051): it says which current students lose them as Fokus, which action
 * points in the students' latest vurderinger lose them as responsible, and
 * how many others do. "Annuller" comes first, as in the delete student
 * dialog, so the safe choice is the first one reached. */
function DeleteStaffDialog({
  member,
  saveOnce,
  onDeleted,
  onClose,
}: DeleteStaffDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const read = useCallback(() => staffDeletionWarning(member.id), [member.id]);
  const warning = useLoaded(read);
  const [failed, setFailed] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    if (deleting) return;
    setDeleting(true);
    setFailed(false);
    try {
      const staff = await saveOnce(() => deleteStaff(member.id));
      dialogRef.current?.close();
      onDeleted(staff);
    } catch {
      setFailed(true);
      setDeleting(false);
    }
  }

  return (
    <Dialog
      ref={dialogRef}
      // The initials tell two staff with one name apart.
      title={`Slet ${member.name} (${member.initials})?`}
      onClose={onClose}
    >
      {warning.state === 'loaded' && (
        <Losses name={member.name} warning={warning.data} />
      )}
      {warning.state === 'failed' && (
        <Notice tone="problem">
          <p>{CANNOT_READ}</p>
        </Notice>
      )}
      {failed && (
        <Notice tone="problem">
          <p>{NOT_DELETED}</p>
        </Notice>
      )}
      <div className={styles.buttons}>
        <Button
          onClick={() => {
            dialogRef.current?.close();
          }}
        >
          Annuller
        </Button>
        <Button
          variant="destructive"
          disabled={warning.state !== 'loaded' || deleting}
          onClick={() => {
            void remove();
          }}
        >
          Slet medarbejderen
        </Button>
      </div>
    </Dialog>
  );
}

interface LossesProps {
  name: string;
  warning: StaffDeletionWarning;
}

/** What the staff member's name leaves, or the plain question. */
function Losses({ name, warning }: LossesProps) {
  const focusId = useId();
  const latestId = useId();
  if (!warning.tiesAnyone) {
    return (
      <div className={styles.text}>
        <p>
          {name} har ikke fokus på nogen elever og er ikke ansvarlig for nogen
          handlinger.
        </p>
        <p>Det kan ikke fortrydes.</p>
      </div>
    );
  }
  const latest = sortByNameOf(
    warning.latestActionPoints,
    ({ studentName }) => studentName,
  );
  return (
    <div className={styles.text}>
      {warning.focus.length > 0 && (
        <div className={styles.loss}>
          <p id={focusId}>{name} har fokus på:</p>
          <ul aria-labelledby={focusId} className={styles.list}>
            {sortByName(warning.focus).map((student) => (
              <li key={student.id}>{student.name}</li>
            ))}
          </ul>
        </div>
      )}
      {latest.length > 0 && (
        <div className={styles.loss}>
          <p id={latestId}>
            {name} er ansvarlig for disse handlinger fra elevernes seneste
            vurderinger:
          </p>
          <ul aria-labelledby={latestId} className={styles.list}>
            {latest.map((point, index) => (
              <li key={index}>
                {point.studentName}: {point.text}
              </li>
            ))}
          </ul>
        </div>
      )}
      {warning.otherActionPoints > 0 && (
        <p>{otherLossText(warning.otherActionPoints, latest.length > 0)}</p>
      )}
      <p>Det kan ikke fortrydes.</p>
    </div>
  );
}
