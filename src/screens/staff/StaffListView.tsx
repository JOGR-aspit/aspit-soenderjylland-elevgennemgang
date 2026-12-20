import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { StaffMember } from '../../api';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import type { Save } from '../../components/useSaver';
import { sortByName } from '../byName';
import { StaffDialog } from './StaffDialog';
import styles from './StaffListView.module.css';
import { StaffRow, type StaffRowAction } from './StaffRow';

interface StaffListViewProps {
  /** Unsorted, as the core sends it. */
  staff: readonly StaffMember[];
  onChange: (staff: StaffMember[]) => void;
  save: Save;
}

/** Where focus goes once the list has changed. */
interface FocusTarget {
  staffId: number;
  action: StaffRowAction;
}

/** The staff list's toolbar and rows (DESIGN.md Staff List), and the
 * dialog that adds and changes staff. */
export function StaffListView({ staff, onChange, save }: StaffListViewProps) {
  const [dialog, setDialog] = useState<{ member: StaffMember | null } | null>(
    null,
  );
  const [message, setMessage] = useState('');
  const viewRef = useRef<HTMLDivElement>(null);
  const focusTarget = useRef<FocusTarget | null>(null);

  // A changed row is rendered anew in its place by name, so focus would
  // fall back to the start of the page. Put it back on the row instead.
  useEffect(() => {
    const target = focusTarget.current;
    focusTarget.current = null;
    if (target) {
      viewRef.current
        ?.querySelector<HTMLElement>(
          `[data-staff="${String(target.staffId)}"] [data-action="${target.action}"]`,
        )
        ?.focus();
    }
  }, [staff]);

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
              onEdit={(edited) => {
                setMessage('');
                setDialog({ member: edited });
              }}
            />
          ))}
        </ul>
      )}

      {dialog && (
        <StaffDialog
          member={dialog.member}
          save={save}
          onSaved={(changed) => {
            if (dialog.member) {
              focusTarget.current = {
                staffId: dialog.member.id,
                action: 'edit',
              };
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
