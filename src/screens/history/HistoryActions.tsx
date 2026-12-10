import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import type { History } from '../../api';
import { Button } from '../../components/Button';
import type { Saver } from '../../components/useSaver';
import { DeleteStudentDialog } from './DeleteStudentDialog';
import styles from './HistoryActions.module.css';

interface HistoryActionsProps {
  history: History;
  flush: Saver['flush'];
  saveOnce: Saver['saveOnce'];
  /** The student is deleted; the history can no longer be shown. */
  onDeleted: () => void;
}

/** What the user can do with a student's data from their history: delete
 * it for good (features/gdpr.md). */
export function HistoryActions({
  history,
  flush,
  saveOnce,
  onDeleted,
}: HistoryActionsProps) {
  /** The deletion dialog is open; `unsaved` if something typed could not
   * be saved when it opened. */
  const [deleting, setDeleting] = useState<{ unsaved: boolean } | null>(null);

  async function askToDelete() {
    setDeleting({ unsaved: !(await flush()) });
  }

  return (
    <>
      <div className={styles.buttons}>
        <Button
          variant="danger"
          icon={<Trash2 aria-hidden="true" />}
          onClick={() => {
            void askToDelete();
          }}
        >
          Slet eleven helt
        </Button>
      </div>
      {deleting && (
        <DeleteStudentDialog
          student={history.student}
          unsaved={deleting.unsaved}
          saveOnce={saveOnce}
          onDeleted={onDeleted}
          onClose={() => {
            setDeleting(null);
          }}
        />
      )}
    </>
  );
}
