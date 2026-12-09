import { CircleAlert } from 'lucide-react';

import type { DatabaseInfo, Theme } from '../api';
import { AspitMark } from './AspitMark';
import styles from './AppHeader.module.css';
import { MainNav, type ScreenName } from './MainNav';
import { SettingsMenu } from './SettingsMenu';
import { ThemeSwitch } from './ThemeSwitch';

interface AppHeaderProps {
  database: DatabaseInfo;
  screen: ScreenName;
  onScreenChange: (screen: ScreenName) => void;
  saving: boolean;
  /** The last save failed and has not been made since. */
  notSaved: boolean;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onUseAnotherFile: () => void;
}

export function AppHeader({
  database,
  screen,
  onScreenChange,
  saving,
  notSaved,
  theme,
  onThemeChange,
  onUseAnotherFile,
}: AppHeaderProps) {
  return (
    <header className={styles.header}>
      <AspitMark />
      <span className={styles.appName}>Elevgennemgang</span>
      <MainNav current={screen} onSelect={onScreenChange} />
      <div className={styles.end}>
        <SaveStatus saving={saving} notSaved={notSaved} />
        <ThemeSwitch theme={theme} onChange={onThemeChange} />
        <SettingsMenu database={database} onUseAnotherFile={onUseAnotherFile} />
      </div>
    </header>
  );
}

/** Steady text, no animation: "Gemt", "Gemmer …" or "Ikke gemt". */
function SaveStatus({
  saving,
  notSaved,
}: {
  saving: boolean;
  notSaved: boolean;
}) {
  if (saving) {
    return (
      <p role="status" className={styles.saveStatus}>
        Gemmer …
      </p>
    );
  }
  if (notSaved) {
    return (
      <p
        role="status"
        className={[styles.saveStatus, styles.notSaved].join(' ')}
      >
        <CircleAlert aria-hidden="true" className={styles.statusIcon} />
        Ikke gemt
      </p>
    );
  }
  return (
    <p role="status" className={styles.saveStatus}>
      Gemt
    </p>
  );
}
