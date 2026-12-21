import { useRef, useState } from 'react';

import { changeEntryDate, type ChangeDateResult } from '../../api';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import type { Save } from '../../components/useSaver';
import styles from './ReviewDateDialog.module.css';
import { dateProblemText, MISSING_DATE } from './reviewText';

const NOT_SAVED =
  'Elevgennemgang kan ikke gemme i filen. Datoen er ikke rettet. Vælg Gem dato for at prøve igen.';

interface ReviewDateDialogProps {
  studentId: number;
  /** YYYY-MM-DD: the vurdering's date now. */
  heldOn: string;
  /** The date the screen was read on. */
  today: string;
  /** What was typed for the student could not be saved when the dialog
   * opened, so the date cannot change yet. */
  unsaved: boolean;
  save: Save;
  onChanged: (
    result: Extract<ChangeDateResult, { outcome: 'changed' }>,
    date: string,
  ) => void;
  onClose: () => void;
}

/** Corrects the date of the vurdering in the editor, the student's latest
 * (features/individual-reviews.md Dates). The core checks the date: not
 * after today, and after the student's vurdering before it. */
export function ReviewDateDialog({
  studentId,
  heldOn,
  today,
  unsaved,
  save,
  onChanged,
  onClose,
}: ReviewDateDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [date, setDate] = useState(heldOn);
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const saving = useRef(false);

  async function submit() {
    if (saving.current || unsaved) return;
    if (!date) {
      setProblem(MISSING_DATE);
      return;
    }
    saving.current = true;
    const saved = await save(async () => {
      const result = await changeEntryDate(studentId, heldOn, date, today);
      if (result.outcome === 'changed') {
        dialogRef.current?.close();
        onChanged(result, date);
      } else {
        setProblem(dateProblemText(result.problem, result.previous));
      }
    });
    setFailed(!saved);
    saving.current = false;
  }

  return (
    <Dialog ref={dialogRef} title="Ret dato" onClose={onClose}>
      {/* The core checks the date and the field shows its Danish message;
          the browser's own check would block it with an English one. */}
      <form
        noValidate
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          label="Dato for vurderingen"
          type="date"
          value={date}
          max={today}
          error={problem}
          onChange={(event) => {
            setDate(event.target.value);
            setProblem(null);
          }}
        />
        <p className={styles.consequence}>
          Det, I har skrevet, bliver i vurderingen. Dens semester følger den nye
          dato.
        </p>
        {unsaved && (
          <Notice tone="problem">
            <p>
              Det, du har skrevet om eleven, er ikke gemt endnu. Vælg Annuller
              og derefter Prøv igen øverst, før du retter datoen.
            </p>
          </Notice>
        )}
        {failed && (
          <Notice tone="problem">
            <p>{NOT_SAVED}</p>
          </Notice>
        )}
        <div className={styles.buttons}>
          <Button type="submit" variant="primary" disabled={unsaved}>
            Gem dato
          </Button>
          <Button
            onClick={() => {
              dialogRef.current?.close();
            }}
          >
            Annuller
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
