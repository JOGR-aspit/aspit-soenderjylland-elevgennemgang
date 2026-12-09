import { semesterTitle } from '../text/semesters';

// Danish rules, so Æ, Ø and Å come after Z. SQLite sorts by byte value, so
// names are sorted here and not in the core (ARCHITECTURE.md).
const danish = new Intl.Collator('da');

interface Named {
  name: string;
}

/** Students as the core sends them, with their semester on a given day:
 * today on the Elever screen, the review date on the review screen. */
interface InSemester extends Named {
  /** Calculated by the core; null before the student starts. */
  semester: number | null;
}

export function sortByName<T extends Named>(students: readonly T[]): T[] {
  return students.toSorted((a, b) => danish.compare(a.name, b.name));
}

export interface SemesterGroup<T> {
  title: string;
  students: T[];
}

/** Students under their semester, semester 1 first, then the students who
 * have not started under `notStartedTitle`. Names are sorted within each
 * group. */
export function groupBySemester<T extends InSemester>(
  students: readonly T[],
  notStartedTitle: string,
): SemesterGroup<T>[] {
  const semesters = [...new Set(students.map((student) => student.semester))];
  return semesters
    .toSorted((a, b) => (a ?? Infinity) - (b ?? Infinity))
    .map((semester) => ({
      title: semester === null ? notStartedTitle : semesterTitle(semester),
      students: sortByName(
        students.filter((student) => student.semester === semester),
      ),
    }));
}
