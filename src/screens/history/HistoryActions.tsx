import { Check, FileDown, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  pickPdfPath,
  savePdf,
  type History,
  type StaffMember,
} from '../../api';
import { Button } from '../../components/Button';
import { FilePath } from '../../components/FilePath';
import { Notice } from '../../components/Notice';
import type { Saver } from '../../components/useSaver';
import { DeleteStudentDialog } from './DeleteStudentDialog';
import styles from './HistoryActions.module.css';
import { pdfDocument, pdfFileName } from './historyPdf';

const PDF_NOT_SAVED =
  "PDF'en kunne ikke gemmes. Elevens oplysninger er ikke ændret. Vælg et andet sted, og prøv igen.";

/** Where the PDF went: saved at `path`, or not saved, with the place the
 * user chose if there was one. */
type PdfOutcome =
  { saved: true; path: string } | { saved: false; path: string | null };

interface HistoryActionsProps {
  history: History;
  /** Every staff member, whom the PDF names by full name. */
  staff: readonly StaffMember[];
  flush: Saver['flush'];
  saveOnce: Saver['saveOnce'];
  /** The student is deleted; the history can no longer be shown. */
  onDeleted: () => void;
}

/** What the user can do with a student's data from their history: hand it
 * over as a PDF or delete it for good (features/gdpr.md). */
export function HistoryActions({
  history,
  staff,
  flush,
  saveOnce,
  onDeleted,
}: HistoryActionsProps) {
  const { student } = history;
  const [pdf, setPdf] = useState<PdfOutcome | null>(null);
  const [savingPdf, setSavingPdf] = useState(false);
  /** The deletion dialog is open; `unsaved` if something typed could not
   * be saved when it opened. */
  const [deleting, setDeleting] = useState<{ unsaved: boolean } | null>(null);

  async function saveAsPdf() {
    setSavingPdf(true);
    let chosen: string | null = null;
    try {
      chosen = await pickPdfPath({
        title: 'Gem som PDF',
        fileType: 'PDF',
        defaultName: pdfFileName(student.name, history.today),
      });
      if (chosen === null) return;
      setPdf(null);
      setPdf({
        saved: true,
        path: await savePdf(chosen, pdfDocument(history, staff)),
      });
    } catch {
      setPdf({ saved: false, path: chosen });
    } finally {
      setSavingPdf(false);
    }
  }

  async function askToDelete() {
    setDeleting({ unsaved: !(await flush()) });
  }

  return (
    <>
      <div className={styles.buttons}>
        <Button
          icon={<FileDown aria-hidden="true" />}
          disabled={savingPdf}
          onClick={() => {
            void saveAsPdf();
          }}
        >
          Gem som PDF
        </Button>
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
      {pdf?.saved && (
        <p role="status" className={styles.saved}>
          <Check aria-hidden="true" className={styles.check} />
          <span>PDF&apos;en er gemt.</span>
          <FilePath path={pdf.path} />
        </p>
      )}
      {pdf && !pdf.saved && (
        <Notice tone="problem" className={styles.notSaved}>
          <p>{PDF_NOT_SAVED}</p>
          {pdf.path && <FilePath path={pdf.path} />}
        </Notice>
      )}
      {deleting && (
        <DeleteStudentDialog
          student={student}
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
