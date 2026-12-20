// The main window's events and closing it: the one other place, with the
// file dialogs, where the interface calls Tauri itself.

import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';

import { toApiError } from './errors';
import type { BackupProblem } from './types';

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
