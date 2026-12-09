import { Check } from 'lucide-react';
import { useRef, useState } from 'react';

import {
  addStudent,
  updateStudent,
  type NameProblem,
  type SaveStudentResult,
  type StartTermChoices,
  type Student,
  type StudentInput,
  type StudentList,
  type Term,
} from '../../api';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Notice } from '../../components/Notice';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TextField } from '../../components/TextField';
import type { Save } from '../../components/useSaver';
import styles from './StudentDialog.module.css';
import { sameNameText } from './studentText';

const NAME_PROBLEMS: Record<NameProblem, (maxChars: number) => string> = {
  missing: () => 'Skriv elevens navn.',
  tooLong: (maxChars) =>
    `Navnet er for langt. Det må højst være ${String(maxChars)} tegn.`,
};

const NOT_SAVED =
  'Elevgennemgang kan ikke gemme i filen. Eleven er ikke gemt endnu. Vælg Gem for at prøve igen.';

const TERMS: readonly { value: Term; label: string }[] = [
  { value: 'january', label: 'Januar' },
  { value: 'august', label: 'August' },
];

interface StudentDialogProps {
  /** The student to change, or null to add new students. */
  student: Student | null;
  startTerms: StartTermChoices;
  save: Save;
  onSaved: (list: StudentList) => void;
  onClose: () => void;
}

/** Adds students one after another, or changes one. Adding keeps the
 * dialog open with the same start term, so a new class is typed in one go. */
export function StudentDialog({
  student,
  startTerms,
  save,
  onSaved,
  onClose,
}: StudentDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(student?.name ?? '');
  const [start, setStart] = useState(student?.start ?? startTerms.suggested);
  const [problem, setProblem] = useState<string | null>(null);
  const [sameName, setSameName] = useState<readonly Student[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [added, setAdded] = useState('');
  const saving = useRef(false);

  function change(next: StudentInput) {
    setName(next.name);
    setStart(next.start);
    setProblem(null);
    setSameName(null);
  }

  function show(result: SaveStudentResult, input: StudentInput) {
    switch (result.outcome) {
      case 'saved':
        if (student) {
          dialogRef.current?.close();
        } else {
          change({ name: '', start: input.start });
          setAdded(`${input.name.trim()} er tilføjet.`);
        }
        onSaved(result.list);
        break;
      case 'invalidName':
        setProblem(NAME_PROBLEMS[result.problem](result.maxChars));
        break;
      case 'sameName':
        setSameName(result.others);
        break;
    }
  }

  async function submit() {
    if (saving.current) return;
    saving.current = true;
    const input = { name, start };
    // The warning is showing for this very name: the user chose to save.
    const options = { allowSameName: sameName !== null };
    setAdded('');
    const saved = await save(async () => {
      const result = student
        ? await updateStudent(student.id, input, options)
        : await addStudent(input, options);
      show(result, input);
    });
    setFailed(!saved);
    saving.current = false;
  }

  const years = offeredYears(startTerms, student?.start.year);

  return (
    <Dialog
      ref={dialogRef}
      title={student ? 'Redigér elev' : 'Tilføj elev'}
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
          label="Navn"
          value={name}
          autoComplete="off"
          spellCheck={false}
          error={problem}
          onChange={(event) => {
            change({ name: event.target.value, start });
          }}
        />
        <fieldset className={styles.start}>
          <legend className={styles.legend}>Startede</legend>
          <div className={styles.startControls}>
            <SegmentedControl
              label="Måned"
              options={TERMS}
              value={start.term}
              onChange={(term) => {
                change({ name, start: { ...start, term } });
              }}
            />
            <select
              aria-label="År"
              className={styles.year}
              value={start.year}
              onChange={(event) => {
                change({
                  name,
                  start: { ...start, year: Number(event.target.value) },
                });
              }}
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </fieldset>
        {sameName && (
          <Notice tone="warning">
            <p>{sameNameText(sameName)}</p>
            <p>Vælg Gem alligevel, hvis det er en anden elev.</p>
          </Notice>
        )}
        {failed && (
          <Notice tone="problem">
            <p>{NOT_SAVED}</p>
          </Notice>
        )}
        <div className={styles.buttons}>
          <Button type="submit" variant="primary">
            {sameName ? 'Gem alligevel' : 'Gem'}
          </Button>
          <Button
            onClick={() => {
              dialogRef.current?.close();
            }}
          >
            Luk
          </Button>
          {!student && (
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

/** The start years to choose from, newest first. A student's own year is
 * always offered, so the field never shows another year than the one saved. */
function offeredYears(
  { firstYear, lastYear }: StartTermChoices,
  ownYear: number | undefined,
): number[] {
  const years = Array.from(
    { length: lastYear - firstYear + 1 },
    (_, index) => lastYear - index,
  );
  if (ownYear !== undefined && !years.includes(ownYear)) {
    return [...years, ownYear].toSorted((a, b) => b - a);
  }
  return years;
}
