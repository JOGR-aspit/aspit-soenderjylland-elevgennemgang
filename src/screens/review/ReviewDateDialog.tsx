import { useRef, useState } from 'react';

import { changeReviewDate, type Review } from '../../api';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Notice } from '../../components/Notice';
import type { Save } from '../../components/useSaver';
import styles from './ReviewDialogs.module.css';
import { ReviewDateField } from './ReviewDateField';
import { MISSING_DATE, dateProblemText } from './reviewText';

const NOT_SAVED =
  'Elevgennemgang kan ikke gemme i filen. Datoen er ikke rettet. Vælg Gem dato for at prøve igen.';

interface ReviewDateDialogProps {
  review: Review;
  today: string;
  save: Save;
  onChanged: (review: Review) => void;
  onClose: () => void;
}

/** Corrects the latest review's date, under the same rules as a new review
 * (features/review.md Change the date of the latest review). */
export function ReviewDateDialog({
  review,
  today,
  save,
  onChanged,
  onClose,
}: ReviewDateDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [date, setDate] = useState(review.heldOn);
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const saving = useRef(false);

  async function submit() {
    if (saving.current) return;
    if (!date) {
      setProblem(MISSING_DATE);
      return;
    }
    saving.current = true;
    const saved = await save(async () => {
      const result = await changeReviewDate(review.id, date);
      if (result.outcome === 'changed') {
        dialogRef.current?.close();
        onChanged(result.review);
      } else {
        setProblem(dateProblemText(result.problem, result.earliest));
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
        <ReviewDateField
          label="Dato for gennemgangen"
          value={date}
          earliest={review.earliestDate}
          today={today}
          error={problem}
          onChange={(next) => {
            setDate(next);
            setProblem(null);
          }}
        />
        <p className={styles.consequence}>
          Eleverne og det, I har skrevet, bliver i gennemgangen. Deres semester
          følger den nye dato.
        </p>
        {failed && (
          <Notice tone="problem">
            <p>{NOT_SAVED}</p>
          </Notice>
        )}
        <div className={styles.buttons}>
          <Button type="submit" variant="primary">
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
