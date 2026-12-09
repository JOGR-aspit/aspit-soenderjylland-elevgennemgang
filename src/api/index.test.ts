import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  addStudent,
  ApiError,
  archiveStudent,
  createDatabase,
  initialTheme,
  openDatabase,
  openRememberedDatabase,
  pickExistingDatabasePath,
  pickNewDatabasePath,
  listStudents,
  restoreStudent,
  setTheme,
  updateStudent,
} from '.';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(), save: vi.fn() }));

const path = 'C:\\Data\\Gennemgange på Sønderjylland\\elevgennemgang.sqlite';
const info = { path, fileName: 'elevgennemgang.sqlite' };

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

    vi.mocked(invoke).mockResolvedValue(null);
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

  it('turns an error from the core into an ApiError with its kind', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'notElevgennemgang' });

    const error: unknown = await openDatabase(path).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).kind).toBe('notElevgennemgang');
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
  it('shows the given title and name, and only .sqlite files, when creating', async () => {
    vi.mocked(save).mockResolvedValue(path);

    await expect(
      pickNewDatabasePath({ title: 'Opret', defaultName: 'ny.sqlite' }),
    ).resolves.toBe(path);
    expect(save).toHaveBeenCalledWith({
      title: 'Opret',
      defaultPath: 'ny.sqlite',
      filters: [expect.objectContaining({ extensions: ['sqlite'] })],
    });
  });

  it('shows only .sqlite files when opening, and gives null when cancelled', async () => {
    vi.mocked(open).mockResolvedValue(null);

    await expect(
      pickExistingDatabasePath({ title: 'Åbn' }),
    ).resolves.toBeNull();
    expect(open).toHaveBeenCalledWith({
      title: 'Åbn',
      multiple: false,
      directory: false,
      filters: [expect.objectContaining({ extensions: ['sqlite'] })],
    });
  });
});

describe('initialTheme', () => {
  afterEach(() => {
    delete (window as { __ELEVGENNEMGANG__?: unknown }).__ELEVGENNEMGANG__;
  });

  it('reads the theme the core handed over before the page loaded', () => {
    (window as { __ELEVGENNEMGANG__?: unknown }).__ELEVGENNEMGANG__ = {
      theme: 'dark',
    };

    expect(initialTheme()).toBe('dark');
  });

  it('is light when the core handed over nothing', () => {
    expect(initialTheme()).toBe('light');
  });
});
