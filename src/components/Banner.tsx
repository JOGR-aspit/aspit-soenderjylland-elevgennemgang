import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import styles from './Banner.module.css';

interface BannerProps {
  /** The message: what happened, whether the data is safe and what to do. */
  children: ReactNode;
  /** The button at the end of the banner. */
  action: ReactNode;
}

/** A strip under the header about the whole window, not one screen, such
 * as a failed save (DESIGN.md Save Status). It stays in view while the
 * content scrolls. */
export function Banner({ children, action }: BannerProps) {
  return (
    <div role="alert" className={styles.banner}>
      <CircleAlert aria-hidden="true" className={styles.icon} />
      <div className={styles.text}>{children}</div>
      {action}
    </div>
  );
}
