import { Plus } from 'lucide-react';
import { useRef, useState, type RefObject } from 'react';

import {
  pickPicturePath,
  removeStaffPhoto,
  setStaffPhoto,
  type StaffMember,
} from '../../api';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { useFocusAfterChange } from '../../components/useFocusAfterChange';
import type { Save, Saver } from '../../components/useSaver';
import { sortByName } from '../byName';
import { StaffDialog } from './StaffDialog';
import styles from './StaffListView.module.css';
import { StaffRow, type StaffRowAction } from './StaffRow';
import { unusablePictureText } from './staffText';

const NO_PICKER =
  'Vinduet til at vælge et billede kunne ikke åbnes. Billedet er ikke ændret. Prøv igen.';

interface StaffListViewProps {
  /** Unsorted, as the core sends it. */
  staff: readonly StaffMember[];
  onChange: (staff: StaffMember[]) => void;
  save: Save;
  saveOnce: Saver['saveOnce'];
  /** Takes focus when a staff member's row is gone. */
  headingRef: RefObject<HTMLHeadingElement | null>;
  onDeleted: (staffId: number) => void;
}

/** The staff list's toolbar and rows (DESIGN.md Staff List), and the
 * dialog that adds and changes staff. */
export function StaffListView({
  staff,
  onChange,
  save,
  saveOnce,
  headingRef,
  onDeleted,
}: StaffListViewProps) {
  const [dialog, setDialog] = useState<{ member: StaffMember | null } | null>(
    null,
  );
  const [message, setMessage] = useState('');
  /** The staff member whose picture cannot be chosen or used, and why. */
  const [unusable, setUnusable] = useState<{
    staffId: number;
    problem: string;
  } | null>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const focusAfterChange = useFocusAfterChange(staff, viewRef, headingRef);
  const focusOn = (staffId: number, action: StaffRowAction) => {
    focusAfterChange({ row: 'staff', id: staffId, action });
  };

  async function choosePhoto(member: StaffMember) {
    setMessage('');
    setUnusable(null);
    let path: string | null;
    try {
      path = await pickPicturePath({
        title: `Vælg et billede af ${member.name}`,
        fileType: 'Billeder',
      });
    } catch {
      setUnusable({ staffId: member.id, problem: NO_PICKER });
      return;
    }
    if (path === null) return;
    await save(async () => {
      const result = await setStaffPhoto(member.id, path);
      if (result.outcome === 'unusable') {
        setUnusable({
          staffId: member.id,
          problem: unusablePictureText(result.maxMegabytes),
        });
        return;
      }
      focusOn(member.id, 'photo');
      onChange(result.staff);
    });
  }

  function removePhoto(member: StaffMember) {
    setMessage('');
    setUnusable(null);
    void save(async () => {
      const changed = await removeStaffPhoto(member.id);
      // The button that was pressed is gone with the photo.
      focusOn(member.id, 'photo');
      onChange(changed);
    });
  }

  return (
    <div ref={viewRef} className={styles.view}>
      <div className={styles.toolbar}>
        <Button
          variant="primary"
          icon={<Plus aria-hidden="true" />}
          onClick={() => {
            setMessage('');
            setDialog({ member: null });
          }}
        >
          Tilføj medarbejder
        </Button>
        <p role="status" className={styles.message}>
          {message}
        </p>
      </div>

      {staff.length === 0 ? (
        <EmptyState
          title="Ingen medarbejdere endnu"
          hint="Vælg Tilføj medarbejder for at komme i gang."
        />
      ) : (
        <ul aria-label="Medarbejdere" className={styles.rows}>
          {sortByName(staff).map((member) => (
            <StaffRow
              key={member.id}
              member={member}
              problem={
                unusable?.staffId === member.id ? unusable.problem : null
              }
              onEdit={(edited) => {
                setMessage('');
                setUnusable(null);
                setDialog({ member: edited });
              }}
              onChoosePhoto={(chosen) => {
                void choosePhoto(chosen);
              }}
              onRemovePhoto={removePhoto}
            />
          ))}
        </ul>
      )}

      {dialog && (
        <StaffDialog
          member={dialog.member}
          save={save}
          saveOnce={saveOnce}
          onDeleted={(deleted, changed) => {
            focusAfterChange('heading');
            setMessage('Medarbejderen er slettet.');
            onChange(changed);
            onDeleted(deleted);
          }}
          onSaved={(changed) => {
            if (dialog.member) {
              focusOn(dialog.member.id, 'edit');
            }
            onChange(changed);
          }}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}
