// TypeScript mirrors of the Rust core's command inputs, outputs and errors.
// Keep in step with src-tauri/src (see ARCHITECTURE.md, hand-written types).

export type Theme = 'light' | 'dark';

/** The error kinds of `AppError` in src-tauri/src/error.rs, plus `unexpected`
 * for anything that did not come from the core as a typed error. */
export type ErrorKind =
  | 'notFound'
  | 'notElevgennemgang'
  | 'newerVersion'
  | 'migrationFailed'
  | 'cannotWrite'
  | 'cannotOpen'
  | 'unexpected';

export interface DatabaseInfo {
  path: string;
  fileName: string;
}

export type DatabaseStatus =
  | { status: 'none' }
  | ({ status: 'open' } & DatabaseInfo)
  | { status: 'failed'; path: string; error: { kind: ErrorKind } };
