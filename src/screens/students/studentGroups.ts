import type { Student } from '../../api';
import { STARTS_LATER, semesterTitle } from './studentText';

// Danish rules, so Æ, Ø and Å come after Z. SQLite sorts by byte value, so
// names are sorted here and not in the core (ARCHITECTURE.md).
const danish = new Intl.Collator('da');

export function sortByName(students: readonly Student[]): Student[] {
  return students.toSorted((a, b) => danish.compare(a.name, b.name));
}

export interface StudentGroup {
  title: string;
  students: Student[];
}

/** Current students under their semester, semester 1 first, then the
 * students who have not started yet. The core calculates each semester. */
export function groupBySemester(students: readonly Student[]): StudentGroup[] {
  const semesters = [...new Set(students.map((student) => student.semester))];
  return semesters
    .toSorted((a, b) => (a ?? Infinity) - (b ?? Infinity))
    .map((semester) => ({
      title: semester === null ? STARTS_LATER : semesterTitle(semester),
      students: sortByName(
        students.filter((student) => student.semester === semester),
      ),
    }));
}
