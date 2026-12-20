// The errors the core reports, as the interface sees them (ARCHITECTURE.md:
// typed error kinds, never display text).

import type { ErrorKind } from './types';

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
export function errorKind(error: unknown): ErrorKind {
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
