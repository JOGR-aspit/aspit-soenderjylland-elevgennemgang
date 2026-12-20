import { semesterTitle } from '../text/semesters';
import { sortByName } from './byName';

/** Students as the core sends them, with their semester on a given day:
 * today on the Elever screen, the review date on the review screen. */
interface InSemester {
  name: string;
  /** Calculated by the core; null before the student starts. */
  semester: number | null;
}

/** Students in the order their semester groups show them: semester 1
 * first, the students who have not started last, and names sorted within
 * each semester. */
export function inSemesterOrder<T extends InSemester>(
  students: readonly T[],
): T[] {
  const place = (semester: number | null) =>
    semester ?? Number.MAX_SAFE_INTEGER;
  // The sort is stable, so names stay sorted within each semester.
  return sortByName(students).sort(
    (a, b) => place(a.semester) - place(b.semester),
  );
}

export interface SemesterGroup<T> {
  title: string;
  students: T[];
}

/** Students under their semester, in `inSemesterOrder`, with the students
 * who have not started under `notStartedTitle`. */
export function groupBySemester<T extends InSemester>(
  students: readonly T[],
  notStartedTitle: string,
): SemesterGroup<T>[] {
  const ordered = inSemesterOrder(students);
  return [...new Set(ordered.map((student) => student.semester))].map(
    (semester) => ({
      title: semester === null ? notStartedTitle : semesterTitle(semester),
      students: ordered.filter((student) => student.semester === semester),
    }),
  );
}
