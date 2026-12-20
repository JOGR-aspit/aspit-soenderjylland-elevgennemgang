import type { ButtonHTMLAttributes } from 'react';

import type { StaffMember } from '../../api';
import { StaffButton } from '../../components/StaffButton';
import { FOCUS, focusText } from '../../text/staff';
import { chosenStaff } from './chosenStaff';

interface FocusButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Every staff member. */
  staff: readonly StaffMember[];
  /** The student's Fokus, by ID. */
  focus: readonly number[];
}

/** A student's Fokus on Elever and on the review screen (DESIGN.md Staff
 * Button): "Fokus" and the first three chips by name, or "Ingen fokus",
 * with everyone in its name and tooltip. It opens the FocusPicker. */
export function FocusButton({ staff, focus, ...rest }: FocusButtonProps) {
  const chosen = chosenStaff(staff, focus);
  return (
    <StaffButton
      chosen={chosen}
      label={focusText(chosen)}
      maxChips={3}
      prefix={FOCUS}
      emptyText="Ingen fokus"
      {...rest}
    />
  );
}
