import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { open, save } from '@tauri-apps/plugin-dialog';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  actionPointList,
  changeEntryDate,
  addStaff,
  addStudent,
  ApiError,
  appVersion,
  archiveStudent,
  closeWindow,
  createDatabase,
  deleteStaff,
  deleteStudent,
  findUpdate,
  initialTheme,
  installUpdate,
  onBackupProblem,
  onWindowClose,
  openDatabase,
  openRememberedDatabase,
  overview,
  pickExistingDatabasePath,
  pickNewDatabasePath,
  pickPdfPath,
  pickPicturePath,
  listStaff,
  listStudents,
  restoreStudent,
  removeStaffPhoto,
  reviewPage,
  saveEntry,
  savePdf,
  setFocus,
  setStaffPhoto,
  staffDeletionWarning,
  setTheme,
  studentHistory,
  updateStaff,
  updateStudent,
} from '.';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn() }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: vi.fn() }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(), save: vi.fn() }));

const path = 'C:\\Data\\Gennemgange på Sønderjylland\\elevgennemgang.sqlite';
const info = { path, fileName: 'elevgennemgang.sqlite', backupProblem: null };

describe('commands', () => {
  it('calls each command with its arguments and returns its result', async () => {
    vi.mocked(invoke).mockResolvedValue(info);

    await expect(createDatabase(path)).resolves.toEqual(info);
    expect(invoke).toHaveBeenLastCalledWith('create_database', { path });

    await expect(openDatabase(path)).resolves.toEqual(info);
    expect(invoke).toHaveBeenLastCalledWith('open_database', { path });

    vi.mocked(invoke).mockResolvedValue({ status: 'none' });
    await expect(openRememberedDatabase()).resolves.toEqual({ status: 'none' });
    expect(invoke).toHaveBeenLastCalledWith('open_remembered_database', {});

    vi.mocked(invoke).mockResolvedValue('0.4.0');
    await expect(findUpdate()).resolves.toBe('0.4.0');
    expect(invoke).toHaveBeenLastCalledWith('find_update', {});

    vi.mocked(invoke).mockResolvedValue(null);
    await installUpdate();
    expect(invoke).toHaveBeenLastCalledWith('install_update', {});

    await setTheme('dark');
    expect(invoke).toHaveBeenLastCalledWith('set_theme', { theme: 'dark' });
  });

  it('calls the student commands with their arguments', async () => {
    const list = {
      current: [],
      former: [],
      startTerms: {
        suggested: { term: 'august', year: 2026 },
        firstYear: 2000,
        lastYear: 2027,
      },
    };
    const student = {
      name: 'Ærø Østergård',
      start: { term: 'january', year: 2026 },
    } as const;
    vi.mocked(invoke).mockResolvedValue(list);

    await expect(listStudents()).resolves.toEqual(list);
    expect(invoke).toHaveBeenLastCalledWith('list_students', {});

    await archiveStudent(3);
    expect(invoke).toHaveBeenLastCalledWith('archive_student', { id: 3 });

    await restoreStudent(3);
    expect(invoke).toHaveBeenLastCalledWith('restore_student', { id: 3 });

    const saved = { outcome: 'saved', list };
    vi.mocked(invoke).mockResolvedValue(saved);
    await expect(
      addStudent(student, { allowSameName: false }),
    ).resolves.toEqual(saved);
    expect(invoke).toHaveBeenLastCalledWith('add_student', {
      student,
      allowSameName: false,
    });

    await updateStudent(3, student, { allowSameName: true });
    expect(invoke).toHaveBeenLastCalledWith('update_student', {
      id: 3,
      student,
      allowSameName: true,
    });
  });

  it('knows the student error kinds', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'studentNotFound' });
    const error: unknown = await archiveStudent(3).catch((e: unknown) => e);
    expect((error as ApiError).kind).toBe('studentNotFound');

    vi.mocked(invoke).mockRejectedValue({ kind: 'noFileOpen' });
    const noFile: unknown = await listStudents().catch((e: unknown) => e);
    expect((noFile as ApiError).kind).toBe('noFileOpen');
  });

  it('calls the staff commands with their arguments', async () => {
    const staff = [
      { id: 1, name: 'Karen Søgaard', initials: 'KASØ', photo: null },
    ];
    const typed = { name: 'Karen Søgaard', initials: 'kasø' };
    vi.mocked(invoke).mockResolvedValue(staff);

    await expect(listStaff()).resolves.toEqual(staff);
    expect(invoke).toHaveBeenLastCalledWith('list_staff', {});

    vi.mocked(invoke).mockResolvedValue({ outcome: 'saved', staff });
    await expect(addStaff(typed)).resolves.toEqual({
      outcome: 'saved',
      staff,
    });
    expect(invoke).toHaveBeenLastCalledWith('add_staff', { staff: typed });

    await updateStaff(1, typed);
    expect(invoke).toHaveBeenLastCalledWith('update_staff', {
      id: 1,
      staff: typed,
    });

    await setStaffPhoto(1, 'C:\\billeder\\karen.jpg');
    expect(invoke).toHaveBeenLastCalledWith('set_staff_photo', {
      id: 1,
      path: 'C:\\billeder\\karen.jpg',
    });

    await removeStaffPhoto(1);
    expect(invoke).toHaveBeenLastCalledWith('remove_staff_photo', { id: 1 });

    await staffDeletionWarning(1);
    expect(invoke).toHaveBeenLastCalledWith('staff_deletion_warning', {
      id: 1,
    });

    await deleteStaff(1);
    expect(invoke).toHaveBeenLastCalledWith('delete_staff', { id: 1 });

    await setFocus(4, [1, 2]);
    expect(invoke).toHaveBeenLastCalledWith('set_focus', {
      studentId: 4,
      staffIds: [1, 2],
    });

    vi.mocked(invoke).mockRejectedValue({ kind: 'staffNotFound' });
    const error: unknown = await updateStaff(7, typed).catch((e: unknown) => e);
    expect((error as ApiError).kind).toBe('staffNotFound');
  });

  it('calls the review commands with their arguments', async () => {
    vi.mocked(invoke).mockResolvedValue({ students: [] });

    await reviewPage();
    expect(invoke).toHaveBeenLastCalledWith('review_page', {});

    await changeEntryDate(5, '2026-12-09', '2026-12-04', '2026-12-09');
    expect(invoke).toHaveBeenLastCalledWith('change_entry_date', {
      studentId: 5,
      heldOn: '2026-12-09',
      date: '2026-12-04',
      today: '2026-12-09',
    });

    const entry = {
      wellbeing: { colour: 'yellow', text: 'Trives.' },
      readiness: { colour: null, text: 'Søger praktik.' },
      actionPoints: [{ text: 'Ring til mor', staff: [2] }],
    } as const;
    await saveEntry(
      5,
      '2026-12-01',
      true,
      {
        ...entry,
        actionPoints: entry.actionPoints.map((point) => ({
          ...point,
          staff: [...point.staff],
        })),
      },
      '2026-12-09',
    );
    expect(invoke).toHaveBeenLastCalledWith('save_entry', {
      studentId: 5,
      heldOn: '2026-12-01',
      stored: true,
      entry,
      today: '2026-12-09',
    });

    await overview();
    expect(invoke).toHaveBeenLastCalledWith('overview', {});

    await studentHistory(5);
    expect(invoke).toHaveBeenLastCalledWith('student_history', {
      studentId: 5,
    });

    await actionPointList();
    expect(invoke).toHaveBeenLastCalledWith('action_point_list', {});
  });

  it('knows the review error kinds', async () => {
    for (const kind of ['entryClosed', 'invalidEntry'] as const) {
      vi.mocked(invoke).mockRejectedValue({ kind });
      const error: unknown = await reviewPage().catch((e: unknown) => e);
      expect((error as ApiError).kind).toBe(kind);
    }
  });

  it('turns an error from the core into an ApiError with its kind', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'notElevgennemgang' });

    const error: unknown = await openDatabase(path).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).kind).toBe('notElevgennemgang');
  });

  it('deletes a student, and names a backup that could not be deleted', async () => {
    vi.mocked(invoke).mockResolvedValue(null);
    await deleteStudent(4);
    expect(invoke).toHaveBeenLastCalledWith('delete_student', { id: 4 });

    const copy = 'C:\\Data\\elevgennemgang-sikkerhedskopier\\kopi.sqlite';
    vi.mocked(invoke).mockRejectedValue({
      kind: 'backupNotDeleted',
      path: copy,
    });
    const error: unknown = await deleteStudent(4).catch((e: unknown) => e);

    expect((error as ApiError).kind).toBe('backupNotDeleted');
    expect((error as ApiError).path).toBe(copy);
  });

  it('saves a PDF and gives the path it was saved at', async () => {
    const pdf = 'C:\\Data\\Mads.pdf';
    const document = {
      title: 'Mads',
      blocks: [{ style: 'title' as const, text: 'Mads' }],
    };
    vi.mocked(invoke).mockResolvedValue(pdf);

    await expect(savePdf('C:\\Data\\Mads', document)).resolves.toBe(pdf);
    expect(invoke).toHaveBeenLastCalledWith('save_pdf', {
      path: 'C:\\Data\\Mads',
      document,
    });
  });

  it("gives the remembered file's error as a checked kind", async () => {
    vi.mocked(invoke).mockResolvedValue({
      status: 'failed',
      path,
      error: { kind: 'notFound' },
    });
    await expect(openRememberedDatabase()).resolves.toEqual({
      status: 'failed',
      path,
      error: 'notFound',
    });

    vi.mocked(invoke).mockResolvedValue({
      status: 'failed',
      path,
      error: { kind: 'somethingNew' },
    });
    await expect(openRememberedDatabase()).resolves.toEqual({
      status: 'failed',
      path,
      error: 'unexpected',
    });
  });

  it('reports anything else as an unexpected error', async () => {
    vi.mocked(invoke).mockRejectedValue('command open_database not allowed');

    const error: unknown = await openDatabase(path).catch((e: unknown) => e);

    expect((error as ApiError).kind).toBe('unexpected');
  });
});

describe('file dialogs', () => {
  it('shows the given title, name and file type, and only .sqlite files, when creating', async () => {
    vi.mocked(save).mockResolvedValue(path);

    await expect(
      pickNewDatabasePath({
        title: 'Opret',
        fileType: 'Ny fil',
        defaultName: 'ny.sqlite',
      }),
    ).resolves.toBe(path);
    expect(save).toHaveBeenCalledWith({
      title: 'Opret',
      defaultPath: 'ny.sqlite',
      filters: [{ name: 'Ny fil', extensions: ['sqlite'] }],
    });
  });

  it('shows only .sqlite files when opening, and gives null when cancelled', async () => {
    vi.mocked(open).mockResolvedValue(null);

    await expect(
      pickExistingDatabasePath({ title: 'Åbn', fileType: 'Gammel fil' }),
    ).resolves.toBeNull();
    expect(open).toHaveBeenCalledWith({
      title: 'Åbn',
      multiple: false,
      directory: false,
      filters: [{ name: 'Gammel fil', extensions: ['sqlite'] }],
    });
  });

  it('shows the given title, name and file type, and only .pdf files, when saving a PDF', async () => {
    vi.mocked(save).mockResolvedValue(null);

    await expect(
      pickPdfPath({
        title: 'Gem som PDF',
        fileType: 'Udskrift',
        defaultName: 'Mads.pdf',
      }),
    ).resolves.toBeNull();
    expect(save).toHaveBeenCalledWith({
      title: 'Gem som PDF',
      defaultPath: 'Mads.pdf',
      filters: [{ name: 'Udskrift', extensions: ['pdf'] }],
    });
  });

  it('shows only JPG and PNG files when choosing a picture', async () => {
    vi.mocked(open).mockResolvedValue('C:\\billeder\\karen.jpg');

    await expect(
      pickPicturePath({ title: 'Vælg et billede', fileType: 'Billeder' }),
    ).resolves.toBe('C:\\billeder\\karen.jpg');
    expect(open).toHaveBeenCalledWith({
      title: 'Vælg et billede',
      multiple: false,
      directory: false,
      filters: [{ name: 'Billeder', extensions: ['jpg', 'jpeg', 'png'] }],
    });
  });
});

describe('what the core hands over before the page loads', () => {
  afterEach(() => {
    delete (window as { __ELEVGENNEMGANG__?: unknown }).__ELEVGENNEMGANG__;
  });

  it('is the theme and the version of the app', () => {
    (window as { __ELEVGENNEMGANG__?: unknown }).__ELEVGENNEMGANG__ = {
      theme: 'dark',
      version: '0.3.0',
    };

    expect(initialTheme()).toBe('dark');
    expect(appVersion()).toBe('0.3.0');
  });

  it('is the light theme when the core handed over nothing', () => {
    expect(initialTheme()).toBe('light');
  });
});

describe('closing the window', () => {
  type Handler = (event: { preventDefault: () => void }) => Promise<void>;

  function fakeWindow() {
    let handler: Handler = () => Promise.resolve();
    const window = {
      onCloseRequested: vi.fn((next: Handler) => {
        handler = next;
        return Promise.resolve(() => undefined);
      }),
      destroy: vi.fn(() => Promise.resolve()),
    };
    vi.mocked(getCurrentWindow).mockReturnValue(
      window as unknown as ReturnType<typeof getCurrentWindow>,
    );
    return {
      window,
      close: (event: { preventDefault: () => void }) => handler(event),
    };
  }

  it('keeps the window open when the check before closing says so', async () => {
    const { close } = fakeWindow();
    const beforeClose = vi.fn(() => Promise.resolve(false));
    await onWindowClose(beforeClose);

    const event = { preventDefault: vi.fn() };
    await close(event);

    expect(beforeClose).toHaveBeenCalled();
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it('lets the window close when the check before closing allows it', async () => {
    const { close } = fakeWindow();
    await onWindowClose(() => Promise.resolve(true));

    const event = { preventDefault: vi.fn() };
    await close(event);

    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it('closes the window without asking again', async () => {
    const { window } = fakeWindow();

    await closeWindow();

    expect(window.destroy).toHaveBeenCalled();
  });
});

describe('backup problems', () => {
  it('passes each backup problem the core reports on, until stopped', async () => {
    let deliver: (event: { payload: unknown }) => void = () => undefined;
    const stop = vi.fn();
    vi.mocked(listen).mockImplementation((_name, handler) => {
      deliver = handler as typeof deliver;
      return Promise.resolve(stop);
    });
    const problem = {
      folder: 'C:\\Data\\elevgennemgang-sikkerhedskopier',
      reason: 'cannotWrite',
    };
    const seen = vi.fn();

    const stopListening = await onBackupProblem(seen);
    deliver({ payload: problem });
    stopListening();

    expect(listen).toHaveBeenCalledWith('backup-failed', expect.any(Function));
    expect(seen).toHaveBeenCalledWith(problem);
    expect(stop).toHaveBeenCalled();
  });

  it('turns a failure to listen into an error from the core', async () => {
    vi.mocked(listen).mockRejectedValue(new Error('no IPC'));

    await expect(onBackupProblem(vi.fn())).rejects.toEqual(
      new ApiError('unexpected'),
    );
  });
});
