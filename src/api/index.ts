// The only module that talks to the Rust core (ARCHITECTURE.md). Components
// call these functions and can be tested against a fake of this module.

import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';

import type { DatabaseInfo, DatabaseStatus, ErrorKind, Theme } from './types';

export type { DatabaseInfo, DatabaseStatus, ErrorKind, Theme } from './types';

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
];

function toApiError(error: unknown): ApiError {
  if (typeof error === 'object' && error !== null && 'kind' in error) {
    const kind = ERROR_KINDS.find((known) => known === error.kind);
    if (kind) return new ApiError(kind);
  }
  return new ApiError('unexpected');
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

export function openRememberedDatabase(): Promise<DatabaseStatus> {
  return call('open_remembered_database');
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

const FILE_FILTERS = [{ name: 'Elevgennemgang', extensions: ['sqlite'] }];

/** Asks where to create a new file. Gives null when the user cancels. */
export async function pickNewDatabasePath(): Promise<string | null> {
  try {
    return await save({
      title: 'Opret en ny fil',
      defaultPath: 'elevgennemgang.sqlite',
      filters: FILE_FILTERS,
    });
  } catch (error) {
    throw toApiError(error);
  }
}

/** Asks for an existing file. Gives null when the user cancels. */
export async function pickExistingDatabasePath(): Promise<string | null> {
  try {
    return await open({
      title: 'Åbn en fil, I allerede har',
      multiple: false,
      directory: false,
      filters: FILE_FILTERS,
    });
  } catch (error) {
    throw toApiError(error);
  }
}
