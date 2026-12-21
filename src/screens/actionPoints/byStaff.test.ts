import { describe, expect, it } from 'vitest';

import type {
  ActionPointList,
  StaffMember,
  StudentActionPoints,
} from '../../api';
import { NO_COLOURS, point } from '../../test/fixtures';
import { actionPointsByStaff } from './byStaff';

const member = (id: number, name: string): StaffMember => ({
  id,
  name,
  initials: 'XX',
  photo: null,
});
const karen = member(1, 'Karen Søgaard');
const bo = member(2, 'Bo Ravn');
const aase = member(3, 'Åse Nygaard');

function student(
  id: number,
  name: string,
  semester: number,
  ...actionPoints: ReturnType<typeof point>[]
): StudentActionPoints {
  return {
    id,
    name,
    semester,
    heldOn: '2026-12-09',
    colours: NO_COLOURS,
    actionPoints,
  };
}

const list = (...students: StudentActionPoints[]): ActionPointList => ({
  reviewId: 1,
  students,
});

const summary = (byStaff: ReturnType<typeof actionPointsByStaff>) => ({
  groups: byStaff.groups.map((group) => [
    group.member.name,
    group.points.map(
      ({ student, point, others }) =>
        `${student.name}: ${point.text}${others.length > 0 ? ` + ${others.map(({ name }) => name).join(', ')}` : ''}`,
    ),
  ]),
  without: byStaff.withoutStaff.map(
    ({ student, point }) => `${student.name}: ${point.text}`,
  ),
});

describe('action points by staff member', () => {
  it('groups them by staff member by name, in the review order within each', () => {
    const byStaff = actionPointsByStaff(
      list(
        student(1, 'Mads Hansen', 3, point('Ring til mor', [1, 2])),
        student(2, 'Anna Berg', 1, point('Følg op', [3]), point('Tal med UU')),
        student(3, 'Bo Berg', 1, point('Book møde', [1])),
      ),
      [karen, bo, aase],
    );

    expect(summary(byStaff)).toEqual({
      groups: [
        ['Bo Ravn', ['Mads Hansen: Ring til mor + Karen Søgaard']],
        [
          'Karen Søgaard',
          ['Bo Berg: Book møde', 'Mads Hansen: Ring til mor + Bo Ravn'],
        ],
        ['Åse Nygaard', ['Anna Berg: Følg op']],
      ],
      without: ['Anna Berg: Tal med UU'],
    });
  });

  it('leaves out staff without action points and counts a deleted one as no one', () => {
    const byStaff = actionPointsByStaff(
      list(student(1, 'Mads Hansen', 3, point('Ring til mor', [9]))),
      [karen],
    );

    expect(summary(byStaff)).toEqual({
      groups: [],
      without: ['Mads Hansen: Ring til mor'],
    });
  });
});
