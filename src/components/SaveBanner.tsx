import { CircleAlert } from 'lucide-react';

import { Button } from './Button';
import styles from './SaveBanner.module.css';

export const NOT_SAVED_TEXT =
  'Elevgennemgang kan ikke gemme i filen. Det, du har skrevet, er ikke gemt endnu. Lad programmet stå åbent, og vælg Prøv igen.';

/** Under the header while a save has failed (DESIGN.md Save Status). */
export function SaveBanner({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className={styles.banner}>
      <CircleAlert aria-hidden="true" className={styles.icon} />
      <p className={styles.text}>{NOT_SAVED_TEXT}</p>
      <Button onClick={onRetry}>Prøv igen</Button>
    </div>
  );
}
