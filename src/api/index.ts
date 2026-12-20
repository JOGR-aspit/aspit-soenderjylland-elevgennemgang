// The only module that talks to the Rust core (ARCHITECTURE.md). Components
// call these functions and can be tested against a fake of this module.

import { invoke } from '@tauri-apps/api/core';

import { errorKind, toApiError } from './errors';

import type {
  ActionPointList,
  ChangeDateResult,
  DatabaseInfo,
  DatabaseStatus,
  DatabaseStatusFromCore,
  Entry,
  History,
  Overview,
  PdfDocument,
  Review,
  ReviewPage,
  SaveStaffResult,
  SaveStudentResult,
  SetPhotoResult,
  StaffDeletionWarning,
  StaffInput,
  StaffMember,
  StartReviewResult,
  StudentInput,
  StudentList,
  Theme,
} from './types';

export type {
  ActionPoint,
  ActionPointList,
  BackupFailure,
  BackupProblem,
  ByScale,
  ChangeDateResult,
  Colour,
  ColourDrop,
  Colours,
  DatabaseInfo,
  DatabaseStatus,
  DateProblem,
  DialogText,
  Entry,
  EntryLimits,
  ErrorKind,
  FileErrorKind,
  History,
  HistoryReview,
  InitialsProblem,
  LatestReview,
  NameProblem,
  NewFileDialogText,
  Overview,
  OverviewStudent,
  PdfBlock,
  PdfDocument,
  PdfStyle,
  PreviousEntry,
  Progress,
  Rating,
  Review,
  ReviewPage,
  ReviewStudent,
  SaveStaffResult,
  SaveStudentResult,
  Scale,
  SetPhotoResult,
  StaffDeletionWarning,
  StaffInput,
  StaffMember,
  StartReviewResult,
  StartTerm,
  StartTermChoices,
  Strip,
  Student,
  StudentActionPoints,
  StudentEntries,
  StudentInput,
  StudentList,
  Swatch,
  Term,
  Theme,
} from './types';

export { ApiError, toApiError } from './errors';
export {
  pickExistingDatabasePath,
  pickNewDatabasePath,
  pickPdfPath,
  pickPicturePath,
} from './dialogs';
export { closeWindow, onBackupProblem, onWindowClose } from './window';

async function call<T>(
  command: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    throw toApiError(error);
  }
}

/** The theme the core handed over in an initialization script, so the first
 * frame is drawn in the right theme. */
export function initialTheme(): Theme {
  const handedOver = (window as { __ELEVGENNEMGANG__?: { theme?: unknown } })
    .__ELEVGENNEMGANG__;
  return handedOver?.theme === 'dark' ? 'dark' : 'light';
}

export async function openRememberedDatabase(): Promise<DatabaseStatus> {
  const status = await call<DatabaseStatusFromCore>('open_remembered_database');
  return status.status === 'failed'
    ? { ...status, error: errorKind(status.error) }
    : status;
}

export function createDatabase(path: string): Promise<DatabaseInfo> {
  return call('create_database', { path });
}

export function openDatabase(path: string): Promise<DatabaseInfo> {
  return call('open_database', { path });
}

export function setTheme(theme: Theme): Promise<void> {
  return call('set_theme', { theme });
}

export function listStudents(): Promise<StudentList> {
  return call('list_students');
}

interface SaveOptions {
  /** Save even if another student has the same name. */
  allowSameName: boolean;
}

export function addStudent(
  student: StudentInput,
  { allowSameName }: SaveOptions,
): Promise<SaveStudentResult> {
  return call('add_student', { student, allowSameName });
}

export function updateStudent(
  id: number,
  student: StudentInput,
  { allowSameName }: SaveOptions,
): Promise<SaveStudentResult> {
  return call('update_student', { id, student, allowSameName });
}

/** Moves a student to the former students. Gives the new list. */
export function archiveStudent(id: number): Promise<StudentList> {
  return call('archive_student', { id });
}

/** Moves a former student back. Gives the new list. */
export function restoreStudent(id: number): Promise<StudentList> {
  return call('restore_student', { id });
}

/** Every staff member, unsorted. */
export function listStaff(): Promise<StaffMember[]> {
  return call('list_staff');
}

export function addStaff(staff: StaffInput): Promise<SaveStaffResult> {
  return call('add_staff', { staff });
}

export function updateStaff(
  id: number,
  staff: StaffInput,
): Promise<SaveStaffResult> {
  return call('update_staff', { id, staff });
}

/** Makes a photo from the picture at `path` and gives it to the staff
 * member. Only the core reads the picture. */
export function setStaffPhoto(
  id: number,
  path: string,
): Promise<SetPhotoResult> {
  return call('set_staff_photo', { id, path });
}

/** Takes a staff member's photo away. Gives the new list. */
export function removeStaffPhoto(id: number): Promise<StaffMember[]> {
  return call('remove_staff_photo', { id });
}

/** What deleting the staff member would take away. */
export function staffDeletionWarning(
  id: number,
): Promise<StaffDeletionWarning> {
  return call('staff_deletion_warning', { id });
}

/** Deletes a staff member with their Fokus and responsibilities; the
 * students and action points stay. Gives the new list. */
export function deleteStaff(id: number): Promise<StaffMember[]> {
  return call('delete_staff', { id });
}

/** Makes `staffIds` the student's Fokus. Gives nothing back: what was
 * ticked lives in the interface. */
export function setFocus(studentId: number, staffIds: number[]): Promise<void> {
  return call('set_focus', { studentId, staffIds });
}

/** The latest review with every entry, or what starting the first one
 * needs. */
export function reviewPage(): Promise<ReviewPage> {
  return call('review_page');
}

/** Starts a review on `date` (YYYY-MM-DD). */
export function startReview(date: string): Promise<StartReviewResult> {
  return call('start_review', { date });
}

/** Moves the latest review to `date` (YYYY-MM-DD). */
export function changeReviewDate(
  reviewId: number,
  date: string,
): Promise<ChangeDateResult> {
  return call('change_review_date', { reviewId, date });
}

/** Replaces a student's entry in the latest review with what was typed.
 * Gives the review's new student list. */
export function saveEntry(
  reviewId: number,
  studentId: number,
  entry: Entry,
): Promise<Review> {
  return call('save_entry', { reviewId, studentId, entry });
}

/** Every current student with their recent colours and drops. */
export function overview(): Promise<Overview> {
  return call('overview');
}

/** Every review a student, current or former, took part in. */
export function studentHistory(studentId: number): Promise<History> {
  return call('student_history', { studentId });
}

/** The action points from the latest review, grouped by student, or null
 * before the first review. */
export function actionPointList(): Promise<ActionPointList | null> {
  return call('action_point_list');
}

/** Deletes a student and everything about them, including every backup
 * (features/gdpr.md). A backup that cannot be deleted stops it before the
 * student is touched: `backupNotDeleted`, with the copy's path. */
export function deleteStudent(id: number): Promise<void> {
  return call('delete_student', { id });
}

/** Writes a PDF of `document` at `path`, adding `.pdf` if it lacks it.
 * Gives the path it was written at. */
export function savePdf(path: string, document: PdfDocument): Promise<string> {
  return call('save_pdf', { path, document });
}
