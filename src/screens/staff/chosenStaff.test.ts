import { describe, expect, it } from 'vitest';

import type { StaffMember } from '../../api';
import { chosenStaff } from './chosenStaff';

const member = (id: number, name: string): StaffMember => ({
  id,
  name,
  initials: 'XX',
  photo: null,
});

const staff = [
  member(1, 'Åse Nygaard'),
  member(2, 'Bo Ravn'),
  member(3, 'Karen Søgaard'),
];

describe('chosen staff', () => {
  it('are the staff members with the IDs, sorted by name the Danish way', () => {
    expect(chosenStaff(staff, [3, 1, 2]).map(({ id }) => id)).toEqual([
      2, 3, 1,
    ]);
  });

  it('leave out an ID the list does not have', () => {
    expect(chosenStaff(staff, [9, 2]).map(({ id }) => id)).toEqual([2]);
    expect(chosenStaff(staff, [])).toEqual([]);
  });
});
