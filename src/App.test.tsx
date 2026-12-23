import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as api from './api';
import { App } from './App';

vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return {
    ...actual,
    listStaff: vi.fn(() => Promise.resolve([])),
    appVersion: vi.fn(() => '0.3.0'),
    findUpdate: vi.fn(),
    installUpdate: vi.fn(),
    initialTheme: vi.fn(() => 'light'),
    openRememberedDatabase: vi.fn(),
    createDatabase: vi.fn(),
    openDatabase: vi.fn(),
    setTheme: vi.fn(() => Promise.resolve()),
    pickNewDatabasePath: vi.fn(),
    pickExistingDatabasePath: vi.fn(),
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
    listStudents: vi.fn(() =>
      Promise.resolve({
        current: [],
        former: [],
        startTerms: {
          suggested: { term: 'august', year: 2026 },
          firstYear: 2000,
          lastYear: 2027,
        },
      }),
    ),
  };
});

const folder = 'C:\\Users\\lærer\\Documents\\Gennemgange på Sønderjylland';
const file = (name: string) => ({
  path: `${folder}\\${name}`,
  fileName: name,
  backupProblem: null,
});
const current = file('elevgennemgang.sqlite');
const other = file('andet.sqlite');

const START_TEXT =
  'Elevgennemgang gemmer alle elever og vurderinger i én fil. Første gang opretter du filen. Bagefter åbner programmet den selv.';

function startApp(status: api.DatabaseStatus) {
  vi.mocked(api.openRememberedDatabase).mockResolvedValue(status);
  const user = userEvent.setup();
  render(<App />);
  return user;
}

async function openSettings(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', { name: 'Indstillinger' }),
  );
}

// jsdom has no popover API, so the settings panel never opens there and its
// content counts as hidden. The running app is checked by hand.
function anotherFileButton() {
  return screen.getByRole('button', {
    name: 'Brug en anden fil',
    hidden: true,
  });
}

beforeEach(() => {
  document.documentElement.dataset.theme = 'light';
  // No update, unless a test says so.
  vi.mocked(api.findUpdate).mockResolvedValue(null);
  vi.mocked(api.installUpdate).mockResolvedValue();
});

describe('first start', () => {
  it('shows the start screen with its two choices', async () => {
    startApp({ status: 'none' });

    expect(await screen.findByText(START_TEXT)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Opret en ny fil' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Åbn en fil, I allerede har' }),
    ).toBeInTheDocument();
  });

  it('creates a new file and shows the main screen', async () => {
    const user = startApp({ status: 'none' });
    vi.mocked(api.pickNewDatabasePath).mockResolvedValue(current.path);
    vi.mocked(api.createDatabase).mockResolvedValue(current);

    await user.click(
      await screen.findByRole('button', { name: 'Opret en ny fil' }),
    );

    expect(api.createDatabase).toHaveBeenCalledWith(current.path);
    expect(await screen.findByText('Gemt')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Gennemgang' }),
    ).toBeVisible();
    await openSettings(user);
    expect(screen.getByText('elevgennemgang.sqlite')).toHaveAttribute(
      'title',
      current.path,
    );
  });

  it('opens a file the user already has', async () => {
    const user = startApp({ status: 'none' });
    vi.mocked(api.pickExistingDatabasePath).mockResolvedValue(current.path);
    vi.mocked(api.openDatabase).mockResolvedValue(current);

    await user.click(
      await screen.findByRole('button', { name: 'Åbn en fil, I allerede har' }),
    );

    expect(api.openDatabase).toHaveBeenCalledWith(current.path);
    expect(await screen.findByText('Gemt')).toBeInTheDocument();
  });

  it('changes nothing when the file dialog is cancelled', async () => {
    const user = startApp({ status: 'none' });
    vi.mocked(api.pickNewDatabasePath).mockResolvedValue(null);

    await user.click(
      await screen.findByRole('button', { name: 'Opret en ny fil' }),
    );

    expect(api.createDatabase).not.toHaveBeenCalled();
    expect(screen.getByText(START_TEXT)).toBeInTheDocument();
  });

  it('explains a refused file, leaves it alone and lets the user choose again', async () => {
    const user = startApp({ status: 'none' });
    vi.mocked(api.pickExistingDatabasePath).mockResolvedValue(other.path);
    vi.mocked(api.openDatabase).mockRejectedValue(
      new api.ApiError('notElevgennemgang'),
    );

    await user.click(
      await screen.findByRole('button', { name: 'Åbn en fil, I allerede har' }),
    );

    expect(
      await screen.findByText(
        'Den valgte fil er ikke fra Elevgennemgang. Filen er ikke ændret.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(other.path)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Vælg en anden fil' }));
    expect(
      screen.getByRole('button', { name: 'Opret en ny fil' }),
    ).toBeInTheDocument();
  });
});

describe('later starts', () => {
  it('opens the remembered file without asking', async () => {
    startApp({ status: 'open', ...current });

    expect(await screen.findByText('Gemt')).toBeInTheDocument();
    expect(api.pickExistingDatabasePath).not.toHaveBeenCalled();
  });

  it('shows where the missing remembered file was, and retries without creating it', async () => {
    const user = startApp({
      status: 'failed',
      path: current.path,
      error: 'notFound',
    });
    vi.mocked(api.openDatabase).mockResolvedValue(current);

    expect(
      await screen.findByText(
        'Elevgennemgang kan ikke finde filen med jeres elever og vurderinger. Den kan være flyttet, omdøbt eller ligge på et USB-stik, der ikke er sat i.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(current.path)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Find filen' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    expect(api.openDatabase).toHaveBeenCalledWith(current.path);
    expect(api.createDatabase).not.toHaveBeenCalled();
    expect(await screen.findByText('Gemt')).toBeInTheDocument();
  });

  it('offers to retry or find a remembered file that cannot be opened', async () => {
    startApp({ status: 'failed', path: current.path, error: 'cannotOpen' });

    expect(
      await screen.findByText(
        'Elevgennemgang kan ikke åbne filen. Filen er ikke ændret. Prøv igen, eller find filen.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Prøv igen' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Find filen' })).toBeVisible();
  });

  it('explains a failed migration and retries it', async () => {
    const user = startApp({
      status: 'failed',
      path: current.path,
      error: 'migrationFailed',
    });
    vi.mocked(api.openDatabase).mockResolvedValue(current);

    expect(
      await screen.findByText(
        'Filen kunne ikke gøres klar til denne udgave af Elevgennemgang. Jeres elever og vurderinger er ikke ændret.',
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    expect(api.openDatabase).toHaveBeenCalledWith(current.path);
    expect(await screen.findByText('Gemt')).toBeInTheDocument();
  });

  it('lets the user find a missing file', async () => {
    const user = startApp({
      status: 'failed',
      path: current.path,
      error: 'notFound',
    });
    vi.mocked(api.pickExistingDatabasePath).mockResolvedValue(other.path);
    vi.mocked(api.openDatabase).mockResolvedValue(other);

    await user.click(await screen.findByRole('button', { name: 'Find filen' }));

    expect(api.openDatabase).toHaveBeenCalledWith(other.path);
    expect(await screen.findByText('Gemt')).toBeInTheDocument();
  });
});

describe('updates', () => {
  const UPDATE_TEXT =
    'Elevgennemgang henter en ny udgave. Programmet lukker og åbner igen af sig selv. Jeres elever og vurderinger bliver ikke ændret. Åbner det ikke igen, så start det selv.';

  /** Starts the app while the core still looks for an update; the test
   * says when it is done. */
  function startLooking() {
    let answer: (version: string | null) => void = () => undefined;
    vi.mocked(api.findUpdate).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    startApp({ status: 'open', ...current });
    return {
      answer: (version: string | null) => {
        act(() => {
          answer(version);
        });
      },
    };
  }

  it('opens the file only after looking for an update, and says nothing when there is none', async () => {
    const { answer } = startLooking();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Elevgennemgang' }),
    ).toBeVisible();
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
    expect(api.openRememberedDatabase).not.toHaveBeenCalled();

    answer(null);

    expect(await screen.findByText('Gemt')).toBeInTheDocument();
    expect(api.installUpdate).not.toHaveBeenCalled();
  });

  it('looks for an update also when no file is remembered', async () => {
    startApp({ status: 'none' });

    expect(await screen.findByText(START_TEXT)).toBeInTheDocument();
    expect(api.findUpdate).toHaveBeenCalledTimes(1);
  });

  it('announces the update it installs, and opens no file meanwhile', async () => {
    // The core never answers: the installer closes the app.
    vi.mocked(api.installUpdate).mockReturnValue(new Promise(() => undefined));
    const { answer } = startLooking();
    const announced = screen.getByRole('alert');

    answer('0.4.0');

    await waitFor(() => {
      expect(announced).toHaveTextContent(UPDATE_TEXT);
    });
    expect(api.installUpdate).toHaveBeenCalledTimes(1);
    expect(api.openRememberedDatabase).not.toHaveBeenCalled();
  });

  it('opens the file when the update was not installed', async () => {
    vi.mocked(api.findUpdate).mockResolvedValue('0.4.0');
    startApp({ status: 'open', ...current });

    expect(await screen.findByText('Gemt')).toBeInTheDocument();
    expect(api.installUpdate).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(UPDATE_TEXT)).not.toBeInTheDocument();
  });

  it.each(['findUpdate', 'installUpdate'] as const)(
    'opens the file without an error when %s fails',
    async (command) => {
      vi.mocked(api.findUpdate).mockResolvedValue('0.4.0');
      vi.mocked(api[command]).mockRejectedValue(new api.ApiError('unexpected'));
      startApp({ status: 'open', ...current });

      expect(await screen.findByText('Gemt')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('shows the version of the app in the settings menu', async () => {
    const user = startApp({ status: 'open', ...current });

    await openSettings(user);

    expect(screen.getByText('Udgave 0.3.0')).toBeInTheDocument();
  });
});

describe('a file that cannot be written', () => {
  it('explains it and lets the user use another file', async () => {
    const user = startApp({ status: 'none' });
    vi.mocked(api.pickNewDatabasePath).mockResolvedValue(current.path);
    vi.mocked(api.createDatabase).mockRejectedValue(
      new api.ApiError('cannotWrite'),
    );

    await user.click(
      await screen.findByRole('button', { name: 'Opret en ny fil' }),
    );
    expect(
      await screen.findByText(
        'Elevgennemgang kan ikke gemme i filen. Måske er filen skrivebeskyttet, eller mappen er låst. Intet er ændret.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(current.path)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Brug en anden fil' }));

    expect(
      screen.getByRole('button', { name: 'Opret en ny fil' }),
    ).toBeInTheDocument();
  });
});

describe('using another file', () => {
  it('opens the other file and shows its name', async () => {
    const user = startApp({ status: 'open', ...current });
    vi.mocked(api.pickExistingDatabasePath).mockResolvedValue(other.path);
    vi.mocked(api.openDatabase).mockResolvedValue(other);

    await openSettings(user);
    await user.click(anotherFileButton());
    await user.click(
      screen.getByRole('button', { name: 'Åbn en fil, I allerede har' }),
    );

    await openSettings(user);
    expect(screen.getByText('andet.sqlite')).toHaveAttribute(
      'title',
      other.path,
    );
  });

  it('keeps the current file when the other one cannot be opened', async () => {
    const user = startApp({ status: 'open', ...current });
    vi.mocked(api.pickExistingDatabasePath).mockResolvedValue(other.path);
    vi.mocked(api.openDatabase).mockRejectedValue(
      new api.ApiError('newerVersion'),
    );

    await openSettings(user);
    await user.click(anotherFileButton());
    await user.click(
      screen.getByRole('button', { name: 'Åbn en fil, I allerede har' }),
    );
    expect(
      await screen.findByText(
        'Filen er lavet med en nyere udgave af Elevgennemgang. Filen er ikke ændret. Luk programmet, og åbn det igen, når computeren er på nettet. Så henter det selv den nyeste udgave.',
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Annuller' }));

    await openSettings(user);
    expect(screen.getByText('elevgennemgang.sqlite')).toBeInTheDocument();
  });

  it('moves keyboard focus to the file screen, just before its choices', async () => {
    const user = startApp({ status: 'open', ...current });

    await openSettings(user);
    await user.click(anotherFileButton());
    expect(
      screen.getByRole('heading', { name: 'Elevgennemgang' }),
    ).toHaveFocus();

    await user.tab();
    expect(
      screen.getByRole('button', { name: 'Opret en ny fil' }),
    ).toHaveFocus();
  });
});

describe('theme', () => {
  it('switches the whole window and remembers the choice', async () => {
    const user = startApp({ status: 'open', ...current });
    const themes = await screen.findByRole('radiogroup', { name: 'Tema' });

    await user.click(within(themes).getByRole('radio', { name: 'Mørk' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(api.setTheme).toHaveBeenCalledWith('dark');
    expect(within(themes).getByRole('radio', { name: 'Mørk' })).toBeChecked();
  });

  it('starts in the theme the core handed over', async () => {
    vi.mocked(api.initialTheme).mockReturnValue('dark');
    startApp({ status: 'open', ...current });

    const themes = await screen.findByRole('radiogroup', { name: 'Tema' });

    expect(within(themes).getByRole('radio', { name: 'Mørk' })).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
