import type { ReactNode, RefObject } from 'react';

import { AspitMark } from './AspitMark';
import styles from './TitleScreen.module.css';

interface TitleScreenProps {
  /** The heading, for a screen that moves focus to it. */
  headingRef?: RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
}

/** A screen before the main window, which has no header: the AspIT mark and
 * the app's name, with the screen's content under them in one column. */
export function TitleScreen({ headingRef, children }: TitleScreenProps) {
  return (
    <main className={styles.screen}>
      <div className={styles.column}>
        <AspitMark className={styles.mark} />
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
          Elevgennemgang
        </h1>
        {children}
      </div>
    </main>
  );
}
