import type { ButtonHTMLAttributes } from 'react';

import type { StaffMember } from '../../api';
import { StaffButton } from '../../components/StaffButton';
import { FOCUS, focusText } from '../../text/staff';

interface FocusButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** The staff with Fokus on the student, sorted by name. */
  focus: readonly StaffMember[];
}

/** A student's Fokus on Elever and on the review screen (DESIGN.md Staff
 * Button): "Fokus" and the first three chips by name, or "Ingen fokus",
 * with everyone in its name and tooltip. It opens the FocusPicker. */
export function FocusButton({ focus, ...rest }: FocusButtonProps) {
  return (
    <StaffButton
      chosen={focus}
      label={focusText(focus)}
      maxChips={3}
      prefix={FOCUS}
      emptyText="Ingen fokus"
      {...rest}
    />
  );
}
