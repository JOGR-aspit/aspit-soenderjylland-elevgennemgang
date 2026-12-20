import { Plus } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';

import {
  archiveStudent,
  restoreStudent,
  type StaffMember,
  type Student,
  type StudentList,
} from '../../api';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import type { Save } from '../../components/useSaver';
import { sortByName } from '../byName';
import { groupBySemester } from '../semesterGroups';
import { StudentDialog } from './StudentDialog';
import styles from './StudentListView.module.css';
import { StudentRow, type MoveAction, type RowAction } from './StudentRow';
import { STARTS_LATER } from '../../text/students';
import { movedText } from './studentText';

interface StudentListViewProps {
  list: StudentList;
  /** Every staff member, for the chips of each student's Fokus. */
  staff: readonly StaffMember[];
  onChooseFocus: (student: Student) => void;
  onListChange: (list: StudentList) => void;
  save: Save;
  /** The status text the list starts with. */
  message: string;
  /** Takes focus when the row it would otherwise go to is gone. */
  headingRef: RefObject<HTMLHeadingElement | null>;
  /** The student whose history was just closed: their "Se historik" gets
   * focus, with the former students shown if they are one. */
  returnTo: number | null;
  onShowHistory: (studentId: number) => void;
}

/** Where focus goes once the list has changed. */
type FocusTarget = { studentId: number; action: RowAction } | 'heading';

export function StudentListView({
  list,
  staff,
  onChooseFocus,
  onListChange,
  save,
  message: startMessage,
  headingRef,
  returnTo,
  onShowHistory,
}: StudentListViewProps) {
  const [showFormer, setShowFormer] = useState(() =>
    list.former.some(({ id }) => id === returnTo),
  );
  const [dialog, setDialog] = useState<{ student: Student | null } | null>(
    null,
  );
  const [message, setMessage] = useState(startMessage);
  const viewRef = useRef<HTMLDivElement>(null);
  const formerRef = useRef<HTMLElement>(null);
  const focusTarget = useRef<FocusTarget | null>(
    returnTo === null ? null : { studentId: returnTo, action: 'history' },
  );
  /** The user just ticked "Vis tidligere elever". */
  const formerShown = useRef(false);

  const groups = groupBySemester(list.current, STARTS_LATER);
  const former = sortByName(list.former);

  // A moved or changed row is rendered anew, so focus would fall back to
  // the start of the page. Put it where the user was instead.
  useEffect(() => {
    const target = focusTarget.current;
    focusTarget.current = null;
    if (target === 'heading') {
      headingRef.current?.focus();
    } else if (target) {
      viewRef.current
        ?.querySelector<HTMLElement>(
          `[data-student="${String(target.studentId)}"] [data-action="${target.action}"]`,
        )
        ?.focus();
    }
  }, [list, headingRef]);

  // The former students are below the current ones, often out of sight.
  useEffect(() => {
    if (showFormer && formerShown.current) {
      formerShown.current = false;
      formerRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [showFormer]);

  function move(student: Student, action: MoveAction) {
    const shown =
      action === 'archive' ? groups.flatMap((group) => group.students) : former;
    const next = neighbour(shown, student);
    setMessage('');
    void save(async () => {
      const changed = await (action === 'archive'
        ? archiveStudent(student.id)
        : restoreStudent(student.id));
      focusTarget.current = next ? { studentId: next.id, action } : 'heading';
      setMessage(movedText(action, student.name));
      onListChange(changed);
    });
  }

  function rows(students: readonly Student[]) {
    return (
      <ul className={styles.rows}>
        {students.map((student) => (
          <StudentRow
            key={student.id}
            student={student}
            staff={staff}
            onChooseFocus={(chosen) => {
              setMessage('');
              onChooseFocus(chosen);
            }}
            onEdit={(edited) => {
              setMessage('');
              setDialog({ student: edited });
            }}
            onMove={move}
            onShowHistory={onShowHistory}
          />
        ))}
      </ul>
    );
  }

  const noStudents = list.current.length === 0 && list.former.length === 0;

  return (
    <div ref={viewRef} className={styles.view}>
      <div className={styles.toolbar}>
        <Button
          variant="primary"
          icon={<Plus aria-hidden="true" />}
          onClick={() => {
            setMessage('');
            setDialog({ student: null });
          }}
        >
          Tilføj elev
        </Button>
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={showFormer}
            onChange={(event) => {
              formerShown.current = event.target.checked;
              setShowFormer(event.target.checked);
            }}
            className={styles.checkbox}
          />
          Vis tidligere elever
        </label>
        <p role="status" className={styles.message}>
          {message}
        </p>
      </div>

      {list.current.length === 0 ? (
        <EmptyState
          title={noStudents ? 'Ingen elever endnu' : 'Ingen nuværende elever'}
          hint={noStudents && 'Vælg Tilføj elev for at komme i gang.'}
        />
      ) : (
        groups.map((group) => (
          <Group key={group.title} title={group.title}>
            {rows(group.students)}
          </Group>
        ))
      )}

      {showFormer && (
        <Group title="Tidligere elever" ref={formerRef}>
          {former.length === 0 ? (
            <p className={styles.noFormer}>Ingen tidligere elever</p>
          ) : (
            rows(former)
          )}
        </Group>
      )}

      {dialog && (
        <StudentDialog
          student={dialog.student}
          startTerms={list.startTerms}
          save={save}
          onSaved={(changed) => {
            if (dialog.student) {
              focusTarget.current = {
                studentId: dialog.student.id,
                action: 'edit',
              };
            }
            onListChange(changed);
          }}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}

interface GroupProps {
  title: string;
  ref?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/** A titled part of the list, announced as a region with its title. */
function Group({ title, ref, children }: GroupProps) {
  const titleId = useId();
  return (
    <section ref={ref} aria-labelledby={titleId} className={styles.group}>
      <h2 id={titleId} className={styles.groupTitle}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The student after `student` in the shown order, or before it if it is
 * the last one. */
function neighbour(shown: readonly Student[], student: Student) {
  const index = shown.findIndex(({ id }) => id === student.id);
  return shown[index + 1] ?? shown[index - 1] ?? null;
}
