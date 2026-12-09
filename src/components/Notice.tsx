import { CircleAlert, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import styles from './Notice.module.css';

interface NoticeProps {
  /** A problem stops the work; a warning asks the user to check something. */
  tone: 'problem' | 'warning';
  className?: string;
  children: ReactNode;
}

/** A message that appears in answer to something the user did, so it is
 * announced at once. Icon and border carry the tone, never colour alone. */
export function Notice({ tone, className, children }: NoticeProps) {
  const Icon = tone === 'problem' ? CircleAlert : TriangleAlert;
  return (
    <div
      role="alert"
      className={[styles.notice, styles[tone], className]
        .filter(Boolean)
        .join(' ')}
    >
      <Icon aria-hidden="true" className={styles.icon} />
      <div className={styles.text}>{children}</div>
    </div>
  );
}
