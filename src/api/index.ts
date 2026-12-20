// The only module that talks to the Rust core (ARCHITECTURE.md). Components
// call these functions and can be tested against a fake of this module.

import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { open, save } from '@tauri-apps/plugin-dialog';

import type {
  ActionPointList,
  BackupProblem,
  ChangeDateResult,
  DatabaseInfo,
  DatabaseStatus,
  DatabaseStatusFromCore,
  DialogText,
  Entry,
  ErrorKind,
  History,
  NewFileDialogText,
  Overview,
  PdfDocument,
  Review,
  ReviewPage,
  SaveStaffResult,
  SaveStudentResult,
  SetPhotoResult,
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

export class ApiError extends Error {
  readonly kind: ErrorKind;
  /** The file the error is about, when the core names one: the backup
   * copy that could not be deleted. */
  readonly path: string | null;

  constructor(kind: ErrorKind, path: string | null = null) {
    super(`Elevgennemgang core error: ${kind}`);
    this.name = 'ApiError';
    this.kind = kind;
    this.path = path;
  }
}

const ERROR_KINDS: readonly ErrorKind[] = [
  'notFound',
  'notElevgennemgang',
  'newerVersion',
  'migrationFailed',
  'cannotWrite',
  'cannotOpen',
  'noFileOpen',
  'studentNotFound',
  'staffNotFound',
  'reviewClosed',
  'invalidEntry',
  'backupNotDeleted',
];

/** The kind of an error from the core, or `unexpected` for anything else. */
function errorKind(error: unknown): ErrorKind {
  if (typeof error === 'object' && error !== null && 'kind' in error) {
    const kind = ERROR_KINDS.find((known) => known === error.kind);
    if (kind) return kind;
  }
  return 'unexpected';
}

/** Any error, from the core or not, as an `ApiError`: what a screen that
 * shows the error's kind catches. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const path =
    typeof error === 'object' &&
    error !== null &&
    'path' in error &&
    typeof error.path === 'string'
      ? error.path
      : null;
  return new ApiError(errorKind(error), path);
}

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

/** Calls `beforeClose` when the user closes the window. The window closes
 * if it resolves true and stays open otherwise. Gives a function that
 * stops listening. */
export async function onWindowClose(
  beforeClose: () => Promise<boolean>,
): Promise<() => void> {
  try {
    return await getCurrentWindow().onCloseRequested(async (event) => {
      if (!(await beforeClose())) event.preventDefault();
    });
  } catch (error) {
    throw toApiError(error);
  }
}

/** The event the core sends when a backup made before a change failed
 * (src-tauri/src/commands.rs). */
const BACKUP_FAILED_EVENT = 'backup-failed';

/** Calls `onProblem` each time a backup made before a change fails; the
 * change itself was saved. Gives a function that stops listening. */
export async function onBackupProblem(
  onProblem: (problem: BackupProblem) => void,
): Promise<() => void> {
  try {
    return await listen<BackupProblem>(BACKUP_FAILED_EVENT, (event) => {
      onProblem(event.payload);
    });
  } catch (error) {
    throw toApiError(error);
  }
}

/** Closes the window without asking `onWindowClose` again. */
export async function closeWindow(): Promise<void> {
  try {
    await getCurrentWindow().destroy();
  } catch (error) {
    throw toApiError(error);
  }
}

/** Asks where to create a new file. Gives null when the user cancels. */
export async function pickNewDatabasePath({
  title,
  fileType,
  defaultName,
}: NewFileDialogText): Promise<string | null> {
  try {
    return await save({
      title,
      defaultPath: defaultName,
      filters: [{ name: fileType, extensions: ['sqlite'] }],
    });
  } catch (error) {
    throw toApiError(error);
  }
}

/** Asks for an existing file. Gives null when the user cancels. */
export async function pickExistingDatabasePath({
  title,
  fileType,
}: DialogText): Promise<string | null> {
  try {
    return await open({
      title,
      multiple: false,
      directory: false,
      filters: [{ name: fileType, extensions: ['sqlite'] }],
    });
  } catch (error) {
    throw toApiError(error);
  }
}

/** Asks where to save a PDF. Gives null when the user cancels. */
export async function pickPdfPath({
  title,
  fileType,
  defaultName,
}: NewFileDialogText): Promise<string | null> {
  try {
    return await save({
      title,
      defaultPath: defaultName,
      filters: [{ name: fileType, extensions: ['pdf'] }],
    });
  } catch (error) {
    throw toApiError(error);
  }
}

/** Asks for a picture of a staff member, JPG or PNG. Gives null when the
 * user cancels. */
export async function pickPicturePath({
  title,
  fileType,
}: DialogText): Promise<string | null> {
  try {
    return await open({
      title,
      multiple: false,
      directory: false,
      filters: [{ name: fileType, extensions: ['jpg', 'jpeg', 'png'] }],
    });
  } catch (error) {
    throw toApiError(error);
  }
}
