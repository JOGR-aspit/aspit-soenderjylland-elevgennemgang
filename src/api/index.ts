// The only module that talks to the Rust core (ARCHITECTURE.md). Components
// call these functions and can be tested against a fake of this module.

import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';

import type {
  DatabaseInfo,
  DatabaseStatus,
  DatabaseStatusFromCore,
  DialogText,
  ErrorKind,
  NewFileDialogText,
  SaveStudentResult,
  StudentInput,
  StudentList,
  Theme,
} from './types';

export type {
  DatabaseInfo,
  DatabaseStatus,
  DialogText,
  ErrorKind,
  FileErrorKind,
  NameProblem,
  NewFileDialogText,
  SaveStudentResult,
  StartTerm,
  StartTermChoices,
  Student,
  StudentInput,
  StudentList,
  Term,
  Theme,
} from './types';

export class ApiError extends Error {
  readonly kind: ErrorKind;

  constructor(kind: ErrorKind) {
    super(`Elevgennemgang core error: ${kind}`);
    this.name = 'ApiError';
    this.kind = kind;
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
];

/** The kind of an error from the core, or `unexpected` for anything else. */
function errorKind(error: unknown): ErrorKind {
  if (typeof error === 'object' && error !== null && 'kind' in error) {
    const kind = ERROR_KINDS.find((known) => known === error.kind);
    if (kind) return kind;
  }
  return 'unexpected';
}

function toApiError(error: unknown): ApiError {
  return new ApiError(errorKind(error));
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

const FILE_FILTERS = [{ name: 'Elevgennemgang', extensions: ['sqlite'] }];

/** Asks where to create a new file. Gives null when the user cancels. */
export async function pickNewDatabasePath({
  title,
  defaultName,
}: NewFileDialogText): Promise<string | null> {
  try {
    return await save({
      title,
      defaultPath: defaultName,
      filters: FILE_FILTERS,
    });
  } catch (error) {
    throw toApiError(error);
  }
}

/** Asks for an existing file. Gives null when the user cancels. */
export async function pickExistingDatabasePath({
  title,
}: DialogText): Promise<string | null> {
  try {
    return await open({
      title,
      multiple: false,
      directory: false,
      filters: FILE_FILTERS,
    });
  } catch (error) {
    throw toApiError(error);
  }
}
