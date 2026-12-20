import type { StaffMember } from '../../api';
import { StaffPicker } from '../../components/StaffPicker';
import { sortByName } from '../byName';

interface FocusPickerProps {
  studentName: string;
  /** Every staff member. */
  staff: readonly StaffMember[];
  chosen: readonly number[];
  onChange: (focus: number[]) => void;
  onClose: () => void;
}

/** The staff picker for a student's Fokus, on Elever and on the review
 * screen (features/staff.md): every staff member, sorted by name. */
export function FocusPicker({
  studentName,
  staff,
  chosen,
  onChange,
  onClose,
}: FocusPickerProps) {
  return (
    <StaffPicker
      title={`Fokus på ${studentName}`}
      groups={[{ title: 'Medarbejdere', staff: sortByName(staff) }]}
      chosen={chosen}
      onChange={onChange}
      onClose={onClose}
    />
  );
}
