import { useEffect, useId, useRef } from 'react';

import type { StaffMember } from '../api';
import { Button } from './Button';
import { Dialog } from './Dialog';
import styles from './StaffPicker.module.css';
import { StaffChip } from './StaffChip';

export interface StaffGroup {
  /** Shown above the group's staff when there is more than one group. */
  title: string;
  /** Sorted by name. */
  staff: readonly StaffMember[];
}

interface StaffPickerProps {
  title: string;
  /** Every staff member, in the groups to show them in. */
  groups: readonly StaffGroup[];
  chosen: readonly number[];
  /** Each tick or untick, which the caller saves at once. */
  onChange: (chosen: number[]) => void;
  onClose: () => void;
}

/** One checkbox per staff member, the chip then the full name (DESIGN.md
 * Staff Picker). Each change is saved at once, so the dialog only closes,
 * with "Luk" or Escape, and focus goes back where it was. */
export function StaffPicker({
  title,
  groups,
  chosen,
  onChange,
  onClose,
}: StaffPickerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const everyone = groups.flatMap((group) => group.staff);

  // Focus starts on the first checkbox. The dialog would otherwise give it
  // to the list itself when the list scrolls, as WebView2 lets the
  // keyboard scroll it. Runs after the dialog has opened.
  useEffect(() => {
    dialogRef.current
      ?.querySelector<HTMLInputElement>('input[type="checkbox"]')
      ?.focus();
  }, []);

  function toggle(staffId: number, ticked: boolean) {
    onChange(
      ticked
        ? [...chosen, staffId]
        : chosen.filter((chosenId) => chosenId !== staffId),
    );
  }

  return (
    <Dialog ref={dialogRef} title={title} onClose={onClose}>
      {everyone.length === 0 ? (
        <p className={styles.none}>
          Der er ingen medarbejdere endnu. Du tilføjer dem under Indstillinger,
          Medarbejdere.
        </p>
      ) : (
        <div className={styles.groups}>
          {groups
            .filter((group) => group.staff.length > 0)
            .map((group, _, shown) => (
              <Group
                key={group.title}
                title={shown.length > 1 ? group.title : null}
                staff={group.staff}
                everyone={everyone}
                chosen={chosen}
                onToggle={toggle}
              />
            ))}
        </div>
      )}
      <div className={styles.buttons}>
        <Button
          onClick={() => {
            dialogRef.current?.close();
          }}
        >
          Luk
        </Button>
      </div>
    </Dialog>
  );
}

interface GroupProps {
  title: string | null;
  staff: readonly StaffMember[];
  everyone: readonly StaffMember[];
  chosen: readonly number[];
  onToggle: (staffId: number, ticked: boolean) => void;
}

function Group({ title, staff, everyone, chosen, onToggle }: GroupProps) {
  const titleId = useId();
  return (
    <div
      role="group"
      aria-labelledby={title === null ? undefined : titleId}
      className={styles.group}
    >
      {title !== null && (
        <p id={titleId} className={styles.groupTitle}>
          {title}
        </p>
      )}
      <ul className={styles.staff}>
        {staff.map((member) => (
          <li key={member.id}>
            <label className={styles.option}>
              <input
                type="checkbox"
                checked={chosen.includes(member.id)}
                className={styles.checkbox}
                onChange={(event) => {
                  onToggle(member.id, event.target.checked);
                }}
              />
              <span aria-hidden="true" className={styles.chip}>
                <StaffChip member={member} />
              </span>
              <span className={styles.name}>
                {member.name}
                {sharesName(member, everyone) && (
                  // Two staff with one name are told apart by initials. The
                  // space stays outside the span, so the checkbox's name
                  // keeps it.
                  <>
                    {' '}
                    <span className={styles.initials}>({member.initials})</span>
                  </>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

function sharesName(member: StaffMember, everyone: readonly StaffMember[]) {
  return everyone.some(
    (other) => other.id !== member.id && other.name === member.name,
  );
}
