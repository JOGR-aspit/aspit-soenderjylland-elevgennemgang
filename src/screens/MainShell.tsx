import type { DatabaseInfo, Theme } from '../api';
import { AppHeader } from '../components/AppHeader';
import { useFocusOnChange } from '../components/useFocusOnChange';
import styles from './MainShell.module.css';

interface MainShellProps {
  database: DatabaseInfo;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onUseAnotherFile: () => void;
}

export function MainShell({
  database,
  theme,
  onThemeChange,
  onUseAnotherFile,
}: MainShellProps) {
  const headingRef = useFocusOnChange<HTMLHeadingElement>();
  return (
    <div className={styles.shell}>
      <AppHeader
        database={database}
        theme={theme}
        onThemeChange={onThemeChange}
        onUseAnotherFile={onUseAnotherFile}
      />
      <main className={styles.content}>
        {/* Milestone 2 replaces this empty state with the student list. */}
        <div className={styles.empty}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.heading}>
            Filen er åben
          </h1>
          <p className={styles.text}>
            Elevgennemgang bruger nu filen {database.fileName}. I en senere
            udgave kan du tilføje elever her.
          </p>
        </div>
      </main>
    </div>
  );
}
