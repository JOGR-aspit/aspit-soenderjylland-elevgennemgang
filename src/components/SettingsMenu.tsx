import { Settings } from 'lucide-react';
import { useId } from 'react';

import type { DatabaseInfo } from '../api';
import { Button } from './Button';
import styles from './SettingsMenu.module.css';

interface SettingsMenuProps {
  database: DatabaseInfo;
  onUseAnotherFile: () => void;
}

/** A light-dismiss popover: Escape and a click outside close it. */
export function SettingsMenu({
  database,
  onUseAnotherFile,
}: SettingsMenuProps) {
  const panelId = useId();
  return (
    <>
      <Button popoverTarget={panelId} icon={<Settings aria-hidden="true" />}>
        Indstillinger
      </Button>
      <div id={panelId} popover="auto" className={styles.panel}>
        <p className={styles.label}>Fil:</p>
        <p className={styles.fileName} title={database.path}>
          {database.fileName}
        </p>
        <Button onClick={onUseAnotherFile}>Brug en anden fil</Button>
      </div>
    </>
  );
}
