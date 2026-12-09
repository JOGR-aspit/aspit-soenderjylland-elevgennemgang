import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ApiError,
  createDatabase,
  initialTheme,
  openDatabase,
  openRememberedDatabase,
  pickExistingDatabasePath,
  pickNewDatabasePath,
  setTheme,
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
