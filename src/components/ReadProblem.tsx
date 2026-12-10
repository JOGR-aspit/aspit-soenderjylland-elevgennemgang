import { Button } from './Button';
import { FilePath } from './FilePath';
import { Notice } from './Notice';
import styles from './ReadProblem.module.css';

interface ReadProblemProps {
  /** What could not be read, and that the file is unchanged. */
  message: string;
  /** The file, for whoever helps find it. */
  path: string;
  /** The reads that failed in a row. Each new one is announced again, while
   * "Prøv igen" keeps focus. */
  failures: number;
  onRetry: () => void;
  onUseAnotherFile: () => void;
}

/** A screen's data could not be read from the file (DESIGN.md Empty and
 * Error States). It takes the place of the data, so nothing partial is
 * shown as if it were complete. */
export function ReadProblem({
  message,
  path,
  failures,
  onRetry,
  onUseAnotherFile,
}: ReadProblemProps) {
  return (
    <div className={styles.problem}>
      <Notice key={failures} tone="problem">
        <p>{message}</p>
        <FilePath path={path} />
      </Notice>
      <div className={styles.actions}>
        <Button variant="primary" onClick={onRetry}>
          Prøv igen
        </Button>
        <Button onClick={onUseAnotherFile}>Brug en anden fil</Button>
      </div>
    </div>
  );
}
