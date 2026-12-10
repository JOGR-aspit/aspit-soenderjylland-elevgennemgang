import { CircleAlert, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import styles from './Banner.module.css';

interface BannerProps {
  /** A problem stops the work; a warning tells of something that did not
   * happen while the work goes on, as `Notice` does inside a screen. */
  tone: 'problem' | 'warning';
  /** The message: what happened, whether the data is safe and what to do. */
  children: ReactNode;
  /** The button at the end of the banner. */
  action: ReactNode;
}

/** A strip under the header about the whole window, not one screen, such
 * as a failed save (DESIGN.md Save Status). It stays in view while the
 * content scrolls. */
export function Banner({ tone, children, action }: BannerProps) {
  const Icon = tone === 'problem' ? CircleAlert : TriangleAlert;
  return (
    <div
      role="alert"
      className={[styles.banner, styles[tone]].filter(Boolean).join(' ')}
    >
      <Icon aria-hidden="true" className={styles.icon} />
      <div className={styles.text}>{children}</div>
      {action}
    </div>
  );
}
