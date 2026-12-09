import { useRef, useState } from 'react';

import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import styles from './UnsavedDialog.module.css';

/** What the user is about to do while a change cannot be saved. */
export type Leaving = 'close' | 'otherFile';

const TEXT: Record<Leaving, { consequence: string; leave: string }> = {
  close: {
    consequence: 'Hvis du lukker nu, går det tabt.',
    leave: 'Luk uden at gemme',
  },
  otherFile: {
    consequence: 'Hvis du skifter til en anden fil nu, går det tabt.',
    leave: 'Skift fil uden at gemme',
  },
};

interface UnsavedDialogProps {
  leaving: Leaving;
  /** Saves again; resolves true when everything is saved. */
  onRetry: () => Promise<boolean>;
  onLeave: () => void;
  onClose: () => void;
}

/** Asks before the window closes, or another file opens, while a change
 * cannot be saved (features/review.md Saving). */
export function UnsavedDialog({
  leaving,
  onRetry,
  onLeave,
  onClose,
}: UnsavedDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [stillFailing, setStillFailing] = useState(false);
  const text = TEXT[leaving];

  async function retry() {
    setStillFailing(false);
    if (await onRetry()) {
      dialogRef.current?.close();
      onLeave();
    } else {
      setStillFailing(true);
    }
  }

  return (
    <Dialog ref={dialogRef} title="Noget er ikke gemt" onClose={onClose}>
      <p className={styles.text}>
        Noget af det, du har skrevet, er ikke gemt. {text.consequence}
      </p>
      <div className={styles.buttons}>
        <Button
          variant="primary"
          onClick={() => {
            void retry();
          }}
        >
          Prøv igen
        </Button>
        <Button
          onClick={() => {
            dialogRef.current?.close();
            onLeave();
          }}
        >
          {text.leave}
        </Button>
        <Button
          onClick={() => {
            dialogRef.current?.close();
          }}
        >
          Annuller
        </Button>
      </div>
      <p role="status" className={styles.text}>
        {stillFailing && 'Det kan stadig ikke gemmes.'}
      </p>
    </Dialog>
  );
}
