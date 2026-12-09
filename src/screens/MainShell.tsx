import type { DatabaseInfo, Theme } from '../api';
import { AppHeader } from '../components/AppHeader';
import { SaveBanner } from '../components/SaveBanner';
import { useSaver } from '../components/useSaver';
import styles from './MainShell.module.css';
import { StudentsScreen } from './students/StudentsScreen';

interface MainShellProps {
  database: DatabaseInfo;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onUseAnotherFile: () => void;
}

/** The main window once a file is open: the header, the save banner and
 * the current screen. */
export function MainShell({
  database,
  theme,
  onThemeChange,
  onUseAnotherFile,
}: MainShellProps) {
  const { save, saving, retry } = useSaver();
  return (
    <div className={styles.shell}>
      <div className={styles.top}>
        <AppHeader
          database={database}
          saving={saving}
          notSaved={retry !== null}
          theme={theme}
          onThemeChange={onThemeChange}
          onUseAnotherFile={onUseAnotherFile}
        />
        {retry && <SaveBanner onRetry={retry} />}
      </div>
      <main className={styles.content}>
        <StudentsScreen save={save} onUseAnotherFile={onUseAnotherFile} />
      </main>
    </div>
  );
}
