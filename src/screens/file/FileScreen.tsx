import { CircleAlert } from 'lucide-react';
import { useState } from 'react';

import {
  ApiError,
  createDatabase,
  openDatabase,
  pickExistingDatabasePath,
  pickNewDatabasePath,
  type DatabaseInfo,
  type ErrorKind,
} from '../../api';
import { AspitMark } from '../../components/AspitMark';
import { Button } from '../../components/Button';
import { useFocusOnChange } from '../../components/useFocusOnChange';
import styles from './FileScreen.module.css';
import { FILE_PROBLEMS, type ProblemAction } from './fileProblems';

export interface FileProblem {
  error: ErrorKind;
  /** The file it is about, or null if the problem came before a file was picked. */
  path: string | null;
  mode: 'create' | 'open';
}

interface FileScreenProps {
  /** The open file when the user is switching, or null on first start. */
  current: DatabaseInfo | null;
  initialProblem: FileProblem | null;
  onOpened: (database: DatabaseInfo) => void;
  onCancel: () => void;
}

const START_TEXT =
  'Elevgennemgang gemmer alle elever og gennemgange i én fil. Første gang opretter du filen. Bagefter åbner programmet den selv.';
const CREATE_LABEL = 'Opret en ny fil';
const OPEN_LABEL = 'Åbn en fil, I allerede har';

/** Choosing the file: the start screen, "Brug en anden fil", and every
 * problem with opening a file. */
export function FileScreen({
  current,
  initialProblem,
  onOpened,
  onCancel,
}: FileScreenProps) {
  const [problem, setProblem] = useState(initialProblem);
  const [busy, setBusy] = useState(false);
  const headingRef = useFocusOnChange<HTMLHeadingElement>(problem);

  async function openFile(mode: FileProblem['mode'], path: string) {
    try {
      const open = mode === 'create' ? createDatabase : openDatabase;
      onOpened(await open(path));
    } catch (error) {
      setProblem({ error: errorKind(error), path, mode });
    }
  }

  async function pickAndUse(mode: FileProblem['mode']) {
    const path =
      mode === 'create'
        ? await pickNewDatabasePath({
            title: CREATE_LABEL,
            defaultName: 'elevgennemgang.sqlite',
          })
        : await pickExistingDatabasePath({ title: OPEN_LABEL });
    if (path !== null) await openFile(mode, path);
  }

  function run(task: () => Promise<void>, mode: FileProblem['mode']) {
    setBusy(true);
    task()
      .catch((error: unknown) => {
        setProblem({ error: errorKind(error), path: null, mode });
      })
      .finally(() => {
        setBusy(false);
      });
  }

  function act(action: ProblemAction, { path, mode }: FileProblem) {
    switch (action) {
      case 'retry':
        // A problem without a path came from the file dialog: choose again.
        if (path === null) setProblem(null);
        else run(() => openFile(mode, path), mode);
        break;
      case 'findFile':
        run(() => pickAndUse('open'), 'open');
        break;
      case 'chooseAgain':
        setProblem(null);
        break;
    }
  }

  return (
    <main className={styles.screen}>
      <div className={styles.column}>
        <AspitMark className={styles.mark} />
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
          Elevgennemgang
        </h1>
        {problem ? (
          <>
            <div role="alert" className={styles.problem}>
              <CircleAlert aria-hidden="true" className={styles.problemIcon} />
              <div className={styles.problemText}>
                <p>{FILE_PROBLEMS[problem.error].message}</p>
                {problem.path !== null && (
                  <p className={styles.path}>{problem.path}</p>
                )}
              </div>
            </div>
            <div className={styles.actions}>
              {FILE_PROBLEMS[problem.error].actions.map(
                ({ action, label }, index) => (
                  <Button
                    key={action}
                    variant={index === 0 ? 'primary' : 'secondary'}
                    disabled={busy}
                    onClick={() => {
                      act(action, problem);
                    }}
                  >
                    {label}
                  </Button>
                ),
              )}
            </div>
          </>
        ) : (
          <>
            <p className={styles.text}>
              {current
                ? `Elevgennemgang bruger nu filen ${current.fileName}. Den fil, du vælger her, åbner programmet fremover.`
                : START_TEXT}
            </p>
            <div className={styles.actions}>
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => {
                  run(() => pickAndUse('create'), 'create');
                }}
              >
                {CREATE_LABEL}
              </Button>
              <Button
                disabled={busy}
                onClick={() => {
                  run(() => pickAndUse('open'), 'open');
                }}
              >
                {OPEN_LABEL}
              </Button>
            </div>
          </>
        )}
        {current && (
          <Button className={styles.cancel} disabled={busy} onClick={onCancel}>
            Annuller
          </Button>
        )}
      </div>
    </main>
  );
}

function errorKind(error: unknown): ErrorKind {
  return error instanceof ApiError ? error.kind : 'unexpected';
}
