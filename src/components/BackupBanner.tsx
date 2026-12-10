import type { BackupFailure, BackupProblem } from '../api';
import { Banner } from './Banner';
import styles from './BackupBanner.module.css';
import { Button } from './Button';

const REASONS: Record<BackupFailure, string> = {
  cannotWrite: 'Mappen til sikkerhedskopierne kan ikke skrives i.',
  failed: 'Kopien kunne ikke laves.',
};

interface BackupBannerProps {
  problem: BackupProblem;
  onHide: () => void;
}

/** Under the header when a backup could not be made (features/gdpr.md).
 * The work goes on, so the user can hide it. */
export function BackupBanner({ problem, onHide }: BackupBannerProps) {
  return (
    <Banner
      tone="warning"
      action={<Button onClick={onHide}>Skjul beskeden</Button>}
    >
      <p>
        Der kunne ikke laves en sikkerhedskopi. Dine ændringer er stadig gemt.{' '}
        {REASONS[problem.reason]} Programmet prøver igen, næste gang filen
        åbnes.
      </p>
      <p className={styles.folder}>{problem.folder}</p>
    </Banner>
  );
}
