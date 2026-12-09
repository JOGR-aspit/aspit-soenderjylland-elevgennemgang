import { Button } from './Button';
import { Notice } from './Notice';
import styles from './ReadProblem.module.css';

interface ReadProblemProps {
  /** What could not be read, and that the file is unchanged. */
  message: string;
  onRetry: () => void;
  onUseAnotherFile: () => void;
}

/** A screen's data could not be read from the file (DESIGN.md Empty and
 * Error States). It takes the place of the data, so nothing partial is
 * shown as if it were complete. */
export function ReadProblem({
  message,
  onRetry,
  onUseAnotherFile,
}: ReadProblemProps) {
  return (
    <div className={styles.problem}>
      <Notice tone="problem">
        <p>{message}</p>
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
