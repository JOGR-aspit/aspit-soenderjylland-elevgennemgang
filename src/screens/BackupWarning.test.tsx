import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as api from '../api';
import type { BackupProblem, DatabaseInfo } from '../api';
import { MainShell } from './MainShell';

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api')>();
  return {
    ...actual,
    listStaff: vi.fn(() => Promise.resolve([])),
    reviewPage: vi.fn(() =>
      Promise.resolve({
        today: '2026-12-09',
        list: {
          students: [],
          progress: { coloured: 0, total: 0, complete: false },
        },
        entries: [],
        limits: { textMaxChars: 2000, actionPointMaxChars: 300 },
      }),
    ),
    onWindowClose: vi.fn(() => Promise.resolve(() => undefined)),
    onBackupProblem: vi.fn(),
  };
});

const FOLDER = 'C:\\Data\\elevgennemgang-sikkerhedskopier';

let report: (problem: BackupProblem) => void;
let stopListening: () => void;

beforeEach(() => {
  stopListening = vi.fn();
  vi.mocked(api.onBackupProblem).mockImplementation((callback) => {
    report = callback;
    return Promise.resolve(stopListening);
  });
});

function showShell(backupProblem: BackupProblem | null = null) {
  const database: DatabaseInfo = {
    path: 'C:\\Data\\elevgennemgang.sqlite',
    fileName: 'elevgennemgang.sqlite',
    backupProblem,
  };
  return render(
    <MainShell
      version="0.3.0"
      database={database}
      theme="light"
      onThemeChange={vi.fn()}
      onUseAnotherFile={vi.fn()}
    />,
  );
}

const warning = () =>
  screen
    .getByText(/Der kunne ikke laves en sikkerhedskopi/)
    .closest('[role="alert"]') as HTMLElement;

describe('the backup warning', () => {
  it('shows a backup that failed before the file was updated, until hidden', async () => {
    const user = userEvent.setup();
    showShell({ folder: FOLDER, reason: 'cannotWrite' });

    const shown = warning();
    expect(shown).toHaveTextContent(
      'Der kunne ikke laves en sikkerhedskopi. Dine ændringer er stadig gemt.',
    );
    expect(shown).toHaveTextContent(
      'Mappen til sikkerhedskopierne kan ikke skrives i.',
    );
    expect(shown).toHaveTextContent(FOLDER);

    await user.click(
      within(shown).getByRole('button', { name: 'Skjul beskeden' }),
    );

    expect(
      screen.queryByText(/Der kunne ikke laves en sikkerhedskopi/),
    ).not.toBeInTheDocument();
  });

  it('shows a backup that failed during a change', async () => {
    showShell();
    await screen.findByRole('heading', { level: 1 });
    expect(
      screen.queryByText(/Der kunne ikke laves en sikkerhedskopi/),
    ).not.toBeInTheDocument();

    act(() => {
      report({ folder: FOLDER, reason: 'failed' });
    });

    expect(warning()).toHaveTextContent('Kopien kunne ikke laves.');
    expect(warning()).toHaveTextContent(
      'Programmet prøver igen, næste gang filen åbnes.',
    );
  });

  it('stops listening when the file is closed', async () => {
    const { unmount } = showShell();
    await screen.findByRole('heading', { level: 1 });

    unmount();

    expect(stopListening).toHaveBeenCalled();
  });
});
