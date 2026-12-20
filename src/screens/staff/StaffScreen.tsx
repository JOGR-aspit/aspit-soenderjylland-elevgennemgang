import { ArrowLeft } from 'lucide-react';

import { listStaff } from '../../api';
import { Button } from '../../components/Button';
import { ReadProblem } from '../../components/ReadProblem';
import { useFocusOnChange } from '../../components/useFocusOnChange';
import { useLoaded } from '../../components/useLoaded';
import type { Save, Saver } from '../../components/useSaver';
import { useWindowKeys } from '../../components/useWindowKeys';
import { StaffListView } from './StaffListView';
import styles from './StaffScreen.module.css';

const CANNOT_READ =
  'Elevgennemgang kan ikke læse listen over medarbejdere fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.';

interface StaffScreenProps {
  save: Save;
  saveOnce: Saver['saveOnce'];
  /** A staff member was deleted; the window forgets them. */
  onStaffDeleted: (staffId: number) => void;
  /** Back to the screen the staff list was opened from. */
  onBack: () => void;
  onUseAnotherFile: () => void;
  /** The open file, which a problem reading it names. */
  filePath: string;
}

/** "Medarbejdere", opened from Indstillinger (features/staff.md). It takes
 * the place of the screen it was opened from until the user goes back with
 * "Tilbage" or Escape. */
export function StaffScreen({
  save,
  saveOnce,
  onStaffDeleted,
  onBack,
  onUseAnotherFile,
  filePath,
}: StaffScreenProps) {
  // The list takes the place of the screen it was opened from, so its
  // heading takes focus when it opens.
  const headingRef = useFocusOnChange<HTMLHeadingElement>(null);
  const staff = useLoaded(listStaff, headingRef);

  // Escape goes back, from anywhere in the window. Not while a dialog is
  // open, and not from the settings menu or its button, where Escape
  // closes the menu.
  useWindowKeys((event) => {
    if (event.key !== 'Escape') return;
    const target = event.target;
    const inMenu =
      target instanceof Element &&
      target.closest('[popover], [popovertarget]') !== null;
    if (!inMenu) onBack();
  });

  return (
    <div className={styles.screen}>
      <div className={styles.top}>
        <Button icon={<ArrowLeft aria-hidden="true" />} onClick={onBack}>
          Tilbage
        </Button>
      </div>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        Medarbejdere
      </h1>
      {staff.state === 'failed' && (
        <ReadProblem
          path={filePath}
          message={CANNOT_READ}
          failures={staff.failures}
          onRetry={staff.reload}
          onUseAnotherFile={onUseAnotherFile}
        />
      )}
      {staff.state === 'loaded' && (
        <StaffListView
          staff={staff.data}
          onChange={staff.set}
          save={save}
          saveOnce={saveOnce}
          headingRef={headingRef}
          onDeleted={onStaffDeleted}
        />
      )}
    </div>
  );
}
