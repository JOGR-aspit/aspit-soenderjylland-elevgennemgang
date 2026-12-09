import { useRef, useState } from 'react';

import { startReview, type ReviewPage } from '../../api';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Notice } from '../../components/Notice';
import type { Save } from '../../components/useSaver';
import { longDate } from '../../text/dates';
import styles from './ReviewDialogs.module.css';
import { ReviewDateField } from './ReviewDateField';
import { MISSING_DATE, dateProblemText } from './reviewText';

const UNSAVED_BEFORE =
  'Noget af det, du har skrevet, er ikke gemt endnu. Vælg Annuller og derefter Prøv igen øverst, før du starter en ny gennemgang.';

const NOT_SAVED =
  'Elevgennemgang kan ikke gemme i filen. Gennemgangen er ikke startet. Vælg Start gennemgangen for at prøve igen.';

interface StartReviewDialogProps {
  today: string;
  /** The earliest date the core allows, if any. */
  earliest: string | null;
  /** A review exists, and starting a new one makes it read-only. */
  replacesLatest: boolean;
  /** Something typed could not be saved, so no new review may start. */
  unsaved: boolean;
  save: Save;
  onStarted: (page: ReviewPage) => void;
  onClose: () => void;
}

/** Asks for the date and confirms it in large text before a review starts
 * (features/review.md Start a review). Cancelling creates nothing. */
export function StartReviewDialog({
  today,
  earliest,
  replacesLatest,
  unsaved,
  save,
  onStarted,
  onClose,
}: StartReviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [date, setDate] = useState(today);
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const starting = useRef(false);

  async function submit() {
    if (starting.current || unsaved) return;
    if (!date) {
      setProblem(MISSING_DATE);
      return;
    }
    starting.current = true;
    const saved = await save(async () => {
      const result = await startReview(date);
      if (result.outcome === 'started') {
        dialogRef.current?.close();
        onStarted(result.page);
      } else {
        setProblem(dateProblemText(result.problem, result.earliest));
      }
    });
    setFailed(!saved);
    starting.current = false;
  }

  return (
    <Dialog ref={dialogRef} title="Start ny gennemgang" onClose={onClose}>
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
          earliest={earliest}
          today={today}
          error={problem}
          onChange={(next) => {
            setDate(next);
            setProblem(null);
          }}
        />
        <div className={styles.confirm} aria-live="polite">
          {date && (
            <p className={styles.question}>
              Start en ny gennemgang den {longDate(date)}?
            </p>
          )}
          {replacesLatest && (
            <p className={styles.consequence}>
              Når den nye gennemgang er startet, kan den forrige ikke længere
              rettes.
            </p>
          )}
        </div>
        {unsaved && (
          <Notice tone="problem">
            <p>{UNSAVED_BEFORE}</p>
          </Notice>
        )}
        {failed && (
          <Notice tone="problem">
            <p>{NOT_SAVED}</p>
          </Notice>
        )}
        <div className={styles.buttons}>
          <Button type="submit" variant="primary" disabled={unsaved}>
            Start gennemgangen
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
