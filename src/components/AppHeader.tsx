import type { DatabaseInfo, Theme } from '../api';
import { AspitMark } from './AspitMark';
import styles from './AppHeader.module.css';
import { SettingsMenu } from './SettingsMenu';
import { ThemeSwitch } from './ThemeSwitch';

interface AppHeaderProps {
  database: DatabaseInfo;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onUseAnotherFile: () => void;
}

export function AppHeader({
  database,
  theme,
  onThemeChange,
  onUseAnotherFile,
}: AppHeaderProps) {
  return (
    <header className={styles.header}>
      <AspitMark />
      <span className={styles.appName}>Elevgennemgang</span>
      {/* The main navigation goes here once the features that need it exist. */}
      <div className={styles.end}>
        <p role="status" className={styles.saveStatus}>
          Gemt
        </p>
        <ThemeSwitch theme={theme} onChange={onThemeChange} />
        <SettingsMenu database={database} onUseAnotherFile={onUseAnotherFile} />
      </div>
    </header>
  );
}
