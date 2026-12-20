import { UserCheck } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import type { StaffMember } from '../../api';
import { StaffButton } from '../../components/StaffButton';
import { StaffPicker, type StaffGroup } from '../../components/StaffPicker';
import { responsibleText } from '../../text/staff';
import { sortByName } from '../byName';
import { chosenStaff } from '../staff/chosenStaff';
import {
  chooseStaff,
  leaveField,
  typeInField,
  type ActionPointField,
} from './actionPoints';
import styles from './EntryEditor.module.css';
import { limitText } from './reviewText';

interface ActionPointListProps {
  fields: readonly ActionPointField[];
  maxChars: number;
  /** Every staff member, for the Ansvarlig buttons and their picker. */
  staff: readonly StaffMember[];
  /** The student's Fokus, whom the picker lists first. */
  focus: readonly number[];
  /** The first field gets the cursor when the list appears. */
  autoFocusFirst: boolean;
  onChange: (fields: readonly ActionPointField[]) => void;
}

/** One single-line field per action point, each with its Ansvarlig button,
 * always ending with one empty field (DESIGN.md Entry Editor). Enter moves
 * to the next field; Backspace in an empty field moves to the one before,
 * and leaving an empty field other than the last removes it. Alt+A in an
 * action point opens the picker for its responsible staff. */
export function ActionPointList({
  fields,
  maxChars,
  staff,
  focus,
  autoFocusFirst,
  onChange,
}: ActionPointListProps) {
  const labelId = useId();
  const limitId = useId();
  const inputs = useRef(new Map<number, HTMLInputElement>());
  /** The field whose responsible staff are being chosen. */
  const [choosing, setChoosing] = useState<number | null>(null);
  const atLimit = fields.some(({ text }) => text.length >= maxChars);
  const chosenField = fields.find(({ id }) => id === choosing);

  function focusField(index: number) {
    const target = fields[index];
    if (target) inputs.current.get(target.id)?.focus();
  }

  return (
    <div role="group" aria-labelledby={labelId} className={styles.field}>
      <div className={styles.labelRow}>
        <span id={labelId} className={styles.label}>
          Handlinger
        </span>
        {atLimit && (
          <span id={limitId} className={styles.limit}>
            {limitText(maxChars, 'En handling')}
          </span>
        )}
      </div>
      <ol className={styles.actionPoints}>
        {fields.map((field, index) => {
          const last = index === fields.length - 1;
          const hasText = field.text.trim() !== '';
          const responsible = chosenStaff(staff, field.staff);
          return (
            <li key={field.id} className={styles.actionPointRow}>
              <input
                ref={(input) => {
                  if (input) inputs.current.set(field.id, input);
                  else inputs.current.delete(field.id);
                }}
                type="text"
                autoFocus={autoFocusFirst && index === 0}
                aria-label={
                  last ? 'Ny handling' : `Handling ${String(index + 1)}`
                }
                aria-describedby={
                  atLimit && field.text.length >= maxChars ? limitId : undefined
                }
                placeholder={last ? 'Skriv en handling' : undefined}
                autoComplete="off"
                maxLength={maxChars}
                value={field.text}
                className={styles.actionPoint}
                onChange={(event) => {
                  onChange(typeInField(fields, field.id, event.target.value));
                }}
                onBlur={() => {
                  const left = leaveField(fields, field.id);
                  if (left !== fields) onChange(left);
                }}
                onKeyDown={(event) => {
                  if (isAltA(event) && hasText && !last) {
                    event.preventDefault();
                    setChoosing(field.id);
                  } else if (event.key === 'Enter') {
                    event.preventDefault();
                    focusField(index + 1);
                  } else if (
                    event.key === 'Backspace' &&
                    field.text === '' &&
                    !last
                  ) {
                    // Leaving the empty field removes it.
                    event.preventDefault();
                    focusField(index > 0 ? index - 1 : index + 1);
                  }
                }}
              />
              {/* The button's place is kept in every row, so a field keeps
                  its width when its first letter makes it an action point. */}
              {hasText && !last ? (
                <StaffButton
                  chosen={responsible}
                  label={responsibleText(responsible)}
                  maxChips={2}
                  title={`${responsibleText(responsible)} (Alt+A)`}
                  aria-keyshortcuts="Alt+A"
                  icon={<UserCheck aria-hidden="true" />}
                  onClick={() => {
                    setChoosing(field.id);
                  }}
                />
              ) : (
                <span aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ol>
      {chosenField && (
        <StaffPicker
          title={`Ansvarlig for: ${chosenField.text.trim()}`}
          groups={pickerGroups(staff, focus)}
          chosen={chosenField.staff}
          onChange={(chosen) => {
            onChange(chooseStaff(fields, chosenField.id, chosen));
          }}
          onClose={() => {
            setChoosing(null);
          }}
        />
      )}
    </div>
  );
}

/** Alt+A without Ctrl, which AltGr would add on Windows. */
function isAltA(event: React.KeyboardEvent) {
  return (
    event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    event.code === 'KeyA'
  );
}

/** The student's Fokus first, under "Elevens fokus", then the others; one
 * group when the student has no Fokus. */
function pickerGroups(
  staff: readonly StaffMember[],
  focus: readonly number[],
): StaffGroup[] {
  const sorted = sortByName(staff);
  return [
    {
      title: 'Elevens fokus',
      staff: sorted.filter(({ id }) => focus.includes(id)),
    },
    {
      title: 'Andre medarbejdere',
      staff: sorted.filter(({ id }) => !focus.includes(id)),
    },
  ];
}
