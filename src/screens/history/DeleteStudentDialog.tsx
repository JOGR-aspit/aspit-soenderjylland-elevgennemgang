import { useRef, useState } from 'react';

import { ApiError, deleteStudent, type Student } from '../../api';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { FilePath } from '../../components/FilePath';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import { startText } from '../../text/students';
import styles from './DeleteStudentDialog.module.css';

const UNSAVED_BEFORE =
  'Noget af det, du har skrevet, er ikke gemt endnu. Vælg Annuller og derefter Prøv igen øverst, før du sletter eleven.';

const BACKUP_NOT_DELETED =
  'En sikkerhedskopi kunne ikke slettes, så eleven er ikke slettet. Luk det program, der bruger filen, og prøv igen.';

const NOT_DELETED =
  'Elevgennemgang kan ikke slette eleven i filen. Eleven er ikke slettet. Vælg Slet eleven for altid for at prøve igen.';

interface DeleteStudentDialogProps {
  student: Student;
  /** Something typed could not be saved, so nothing may be deleted. */
  unsaved: boolean;
  /** Runs the deletion in order with the other writes (`useSaver`). */
  saveOnce: <T>(write: () => Promise<T>) => Promise<T>;
  onDeleted: () => void;
  onClose: () => void;
}

/** The confirmation before a student is deleted for good (DESIGN.md
 * Delete Student Dialog, features/gdpr.md). The student's name must be
 * typed, so the user sees which student goes; the text says what the app
 * cannot delete. */
export function DeleteStudentDialog({
  student,
  unsaved,
  saveOnce,
  onDeleted,
  onClose,
}: DeleteStudentDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { name } = student;
  const confirmed = typed.trim() === name;

  async function remove() {
    if (!confirmed || unsaved || deleting) return;
    setDeleting(true);
    setProblem(null);
    try {
      await saveOnce(() => deleteStudent(student.id));
      dialogRef.current?.close();
      onDeleted();
    } catch (error) {
      setProblem(
        error instanceof ApiError ? error : new ApiError('unexpected'),
      );
      setDeleting(false);
    }
  }

  return (
    <Dialog ref={dialogRef} title={`Slet ${name} helt?`} onClose={onClose}>
      <form
        noValidate
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void remove();
        }}
      >
        <p className={styles.who}>
          {name} · {startText(student)}
        </p>
        <div className={styles.text}>
          <p>
            Alle vurderinger og handlinger for {name} bliver slettet. Det kan
            ikke fortrydes.
          </p>
          <p>
            Programmets sikkerhedskopier bliver også slettet og erstattet af en
            ny kopi uden {name}.
          </p>
          <p>
            PDF&apos;er, kopier af filen og det gamle regneark skal I selv
            slette.
          </p>
          <p>
            Hvis {name} er nævnt i andre elevers vurderinger, bliver det ikke
            slettet. Tjek dem selv.
          </p>
        </div>
        <TextField
          label="Skriv elevens navn for at bekræfte"
          value={typed}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            setTyped(event.target.value);
          }}
        />
        {unsaved && (
          <Notice tone="problem">
            <p>{UNSAVED_BEFORE}</p>
          </Notice>
        )}
        {problem && (
          <Notice tone="problem">
            {problem.kind === 'backupNotDeleted' ? (
              <>
                <p>{BACKUP_NOT_DELETED}</p>
                {problem.path && <FilePath path={problem.path} />}
              </>
            ) : (
              <p>{NOT_DELETED}</p>
            )}
          </Notice>
        )}
        <div className={styles.buttons}>
          <Button
            onClick={() => {
              dialogRef.current?.close();
            }}
          >
            Annuller
          </Button>
          <Button
            type="submit"
            variant="destructive"
            disabled={!confirmed || unsaved || deleting}
          >
            Slet eleven for altid
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
