// The system's file dialogs, which give the path the user picks. Only the
// core opens the file at that path.

import { open, save } from '@tauri-apps/plugin-dialog';

import { toApiError } from './errors';
import type { DialogText, NewFileDialogText } from './types';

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
