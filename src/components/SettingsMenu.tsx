import { Settings, Users } from 'lucide-react';
import { useId, type RefObject } from 'react';

import type { DatabaseInfo } from '../api';
import { Button } from './Button';
import styles from './SettingsMenu.module.css';

interface SettingsMenuProps {
  database: DatabaseInfo;
  /** The version of the running app, to read aloud when asking for help. */
  version: string;
  onUseAnotherFile: () => void;
  onShowStaff: () => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
}

/** A light-dismiss popover: Escape and a click outside close it. */
export function SettingsMenu({
  database,
  version,
  onUseAnotherFile,
  onShowStaff,
  buttonRef,
}: SettingsMenuProps) {
  const panelId = useId();
  return (
    <>
      <Button
        ref={buttonRef}
        popoverTarget={panelId}
        icon={<Settings aria-hidden="true" />}
      >
        Indstillinger
      </Button>
      <div id={panelId} popover="auto" className={styles.panel}>
        <p className={styles.label}>Fil:</p>
        <p className={styles.fileName} title={database.path}>
          {database.fileName}
        </p>
        <Button onClick={onUseAnotherFile}>Brug en anden fil</Button>
        {/* Closes the menu as the staff list opens in place of the screen. */}
        <Button
          popoverTarget={panelId}
          popoverTargetAction="hide"
          icon={<Users aria-hidden="true" />}
          onClick={onShowStaff}
        >
          Medarbejdere
        </Button>
        <p className={styles.version}>Udgave {version}</p>
      </div>
    </>
  );
}
