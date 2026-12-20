import { Check } from 'lucide-react';
import { useRef, useState } from 'react';

import {
  addStaff,
  updateStaff,
  type SaveStaffResult,
  type StaffInput,
  type StaffMember,
} from '../../api';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import type { Save, Saver } from '../../components/useSaver';
import { DeleteStaff } from './DeleteStaffDialog';
import styles from './StaffDialog.module.css';
import {
  initialsProblemText,
  nameProblemText,
  sameInitialsText,
} from './staffText';

const NOT_SAVED =
  'Elevgennemgang kan ikke gemme i filen. Medarbejderen er ikke gemt endnu. Vælg Gem for at prøve igen.';

const NO_INPUT: StaffInput = { name: '', initials: '' };

interface StaffDialogProps {
  /** The staff member to change, or null to add new staff. */
  member: StaffMember | null;
  save: Save;
  saveOnce: Saver['saveOnce'];
  onSaved: (staff: StaffMember[]) => void;
  /** The staff member was deleted; gives the list without them. */
  onDeleted: (staffId: number, staff: StaffMember[]) => void;
  onClose: () => void;
}

/** Adds staff one after another, or changes one (features/staff.md). Adding
 * keeps the dialog open with empty fields and the cursor in "Navn", so the
 * next one can be typed straight away. */
export function StaffDialog({
  member,
  save,
  saveOnce,
  onSaved,
  onDeleted,
  onClose,
}: StaffDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState<StaffInput>(member ?? NO_INPUT);
  const [nameProblem, setNameProblem] = useState<string | null>(null);
  const [initialsProblem, setInitialsProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [added, setAdded] = useState('');
  const saving = useRef(false);

  function show(result: SaveStaffResult, saved: StaffInput) {
    switch (result.outcome) {
      case 'saved':
        if (member) {
          dialogRef.current?.close();
        } else {
          setInput(NO_INPUT);
          setAdded(`${saved.name.trim()} er tilføjet.`);
          nameRef.current?.focus();
        }
        onSaved(result.staff);
        break;
      case 'invalidName':
        setNameProblem(nameProblemText(result.problem, result.maxChars));
        break;
      case 'invalidInitials':
        setInitialsProblem(
          initialsProblemText(
            result.problem,
            result.minLetters,
            result.maxLetters,
          ),
        );
        break;
      case 'sameInitials':
        setInitialsProblem(sameInitialsText(result.other));
        break;
    }
  }

  async function submit() {
    if (saving.current) return;
    saving.current = true;
    const typed = { name: input.name, initials: input.initials };
    setAdded('');
    const saved = await save(async () => {
      const result = member
        ? await updateStaff(member.id, typed)
        : await addStaff(typed);
      show(result, typed);
    });
    setFailed(!saved);
    saving.current = false;
  }

  return (
    <Dialog
      ref={dialogRef}
      title={member ? 'Redigér medarbejder' : 'Tilføj medarbejder'}
      onClose={onClose}
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          ref={nameRef}
          label="Navn"
          value={input.name}
          autoComplete="off"
          spellCheck={false}
          error={nameProblem}
          onChange={(event) => {
            setInput({ ...input, name: event.target.value });
            setNameProblem(null);
          }}
        />
        <TextField
          label="Initialer"
          value={input.initials}
          autoComplete="off"
          spellCheck={false}
          error={initialsProblem}
          onChange={(event) => {
            setInput({ ...input, initials: event.target.value });
            setInitialsProblem(null);
          }}
        />
        {failed && (
          <Notice tone="problem">
            <p>{NOT_SAVED}</p>
          </Notice>
        )}
        <div className={styles.buttons}>
          <Button type="submit" variant="primary">
            Gem
          </Button>
          <Button
            onClick={() => {
              dialogRef.current?.close();
            }}
          >
            Luk
          </Button>
          {member && (
            <DeleteStaff
              member={member}
              saveOnce={saveOnce}
              className={styles.delete}
              onDeleted={(staff) => {
                dialogRef.current?.close();
                onDeleted(member.id, staff);
              }}
            />
          )}
          {!member && (
            <p role="status" className={styles.added}>
              {added && (
                <>
                  <Check aria-hidden="true" className={styles.addedIcon} />
                  {added}
                </>
              )}
            </p>
          )}
        </div>
      </form>
    </Dialog>
  );
}
