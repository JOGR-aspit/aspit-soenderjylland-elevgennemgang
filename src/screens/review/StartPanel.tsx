import { Plus } from 'lucide-react';

import { Button } from '../../components/Button';
import { longDate } from '../../text/dates';
import styles from './StartPanel.module.css';

interface StartPanelProps {
  /** The date a new vurdering gets: the date the screen was read on. */
  today: string;
  /** The button takes the cursor as the student opens. */
  autoFocus: boolean;
  onStart: () => void;
}

/** In the editor's place while it is not open: "Start ny vurdering" with
 * its shortcut, and the date the vurdering gets (DESIGN.md Layout, review
 * screen). */
export function StartPanel({ today, autoFocus, onStart }: StartPanelProps) {
  return (
    <div className={styles.start}>
      <span className={styles.action}>
        <Button
          variant="primary"
          icon={<Plus aria-hidden="true" />}
          aria-keyshortcuts="Alt+N"
          autoFocus={autoFocus}
          onClick={onStart}
        >
          Start ny vurdering
        </Button>
        <span aria-hidden="true" className={styles.shortcut}>
          Alt+N
        </span>
      </span>
      <p className={styles.hint}>
        Vurderingen får dagens dato, {longDate(today)}.
      </p>
    </div>
  );
}
