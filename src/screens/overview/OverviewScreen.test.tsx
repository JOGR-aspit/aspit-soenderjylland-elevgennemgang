import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as api from '../../api';
import type {
  Colour,
  Overview,
  OverviewStudent,
  Strip,
  Swatch,
} from '../../api';
import { MainShell } from '../MainShell';

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api')>();
  return {
    ...actual,
    reviewPage: vi.fn(() =>
      Promise.resolve({
        today: '2026-12-09',
        latest: null,
        earliestStartDate: null,
        canStart: true,
        limits: { summaryMaxChars: 2000, actionPointMaxChars: 300 },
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
    overview: vi.fn(),
    studentHistory: vi.fn(),
  };
});

const DATES = ['2026-03-10', '2026-08-12', '2026-12-09'];

/** A strip over DATES: a colour, 'none' for no colour, or null where the
 * student was not in the review. */
function strip(...places: (Colour | 'none' | null)[]): Strip {
  return places.map((place, index): Swatch | null =>
    place === null
      ? null
      : { heldOn: DATES[index] ?? '', colour: place === 'none' ? null : place },
  );
}

function student(
  id: number,
  name: string,
  semester: number | null,
  places: Strip,
  dropped: OverviewStudent['dropped'] = null,
): OverviewStudent {
  return { id, name, semester, strip: places, dropped };
}

const mads = student(1, 'Mads Hansen', 3, strip('green', 'yellow', 'red'), {
  from: 'yellow',
  to: 'red',
});
const aase = student(2, 'Åse Bøgh', 3, strip('green', 'none', 'green'));
const bo = student(3, 'Bo Berg', 1, strip(null, null, 'yellow'));
const zenia = student(4, 'Zenia Holm', null, strip(null, null, null));

function overviewOf(
  students: OverviewStudent[],
  { dates = DATES, anyFormer = false } = {},
): Overview {
  return { dates, students, anyFormer };
}

async function showOverview(shown: Overview) {
  vi.mocked(api.overview).mockResolvedValue(shown);
  const user = userEvent.setup();
  render(
    <MainShell
      database={{
        path: 'C:\\elevgennemgang.sqlite',
        fileName: 'x.sqlite',
        backupProblem: null,
      }}
      theme="light"
      onThemeChange={vi.fn()}
      onUseAnotherFile={vi.fn()}
    />,
  );
  await screen.findByRole('heading', { level: 1, name: 'Gennemgang' });
  await user.click(screen.getByRole('button', { name: 'Overblik' }));
  await screen.findByRole('heading', { level: 1, name: 'Overblik' });
  return user;
}

const rowOf = (name: string) => {
  const row = screen.getByRole('button', { name }).closest('tr');
  if (!row) throw new Error(`no row for ${name}`);
  return row;
};

const swatchesIn = (row: HTMLElement) =>
  within(row)
    .queryAllByRole('img')
    .map((swatch) => swatch.getAttribute('aria-label'));

beforeEach(() => {
  vi.mocked(api.overview).mockReset();
});

describe('the overview', () => {
  it('is in the navigation between Gennemgang and Handlinger', async () => {
    await showOverview(overviewOf([mads]));

    const nav = screen.getByRole('navigation', { name: 'Hovedmenu' });
    expect(
      within(nav)
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['Gennemgang', 'Overblik', 'Handlinger', 'Elever']);
    expect(
      within(nav).getByRole('button', { name: 'Overblik' }),
    ).toHaveAttribute('aria-current', 'page');
  });

  it('lists the current students by semester, with dated columns of colours', async () => {
    await showOverview(overviewOf([zenia, aase, mads, bo]));

    expect(screen.getByRole('table', { name: 'Overblik' })).toBeVisible();
    expect(
      screen.getAllByRole('columnheader').map((header) => header.textContent),
    ).toEqual(['Elev', '10-03-2026', '12-08-2026', '09-12-2026']);
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(['1. semester', '3. semester', 'Starter senere']);
    const names = within(screen.getByRole('table'))
      .getAllByRole('button')
      .map((name) => name.textContent);
    expect(names).toEqual(['Bo Berg', 'Mads Hansen', 'Åse Bøgh', 'Zenia Holm']);
    expect(swatchesIn(rowOf('Mads Hansen'))).toEqual([
      'Grøn, 10. marts 2026',
      'Gul, 12. august 2026',
      'Rød, 9. december 2026',
    ]);
  });

  it('leaves a blank where a student was not in a review, and an empty swatch where they had no colour', async () => {
    await showOverview(overviewOf([aase, bo, zenia]));

    expect(swatchesIn(rowOf('Bo Berg'))).toEqual(['Gul, 9. december 2026']);
    expect(rowOf('Bo Berg').querySelectorAll('td')).toHaveLength(
      DATES.length + 1,
    );
    expect(swatchesIn(rowOf('Åse Bøgh'))).toEqual([
      'Grøn, 10. marts 2026',
      'Ingen farve, 12. august 2026',
      'Grøn, 9. december 2026',
    ]);
    expect(swatchesIn(rowOf('Zenia Holm'))).toEqual([]);
  });

  it('marks a student who dropped and says what changed', async () => {
    await showOverview(overviewOf([mads, aase]));

    expect(within(rowOf('Mads Hansen')).getByText('Faldet')).toBeVisible();
    expect(
      within(rowOf('Mads Hansen')).getByTitle('Faldet fra Gul til Rød'),
    ).toBeVisible();
    expect(
      within(rowOf('Mads Hansen')).getByText('Faldet').closest('td'),
    ).toHaveTextContent('Faldet fra Gul til Rød');
    expect(within(rowOf('Åse Bøgh')).queryByText('Faldet')).toBeNull();
  });
});

describe('an overview without reviews or students', () => {
  it('lists the students without columns before the first review', async () => {
    await showOverview(overviewOf([mads], { dates: [] }));

    expect(screen.getByText('Der er ingen gennemgange endnu.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Mads Hansen' })).toBeVisible();
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
  });

  it('says there are no students yet and leads to Elever', async () => {
    const user = await showOverview(overviewOf([], { dates: [] }));

    expect(screen.getByText('Ingen elever endnu')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Gå til Elever' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Elever' }),
    ).toBeVisible();
  });

  it('says there are no current students when only former students exist', async () => {
    await showOverview(overviewOf([], { anyFormer: true }));

    expect(screen.getByText('Ingen nuværende elever')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Gå til Elever' })).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('when the overview cannot be read', () => {
  /** Opens the overview, whose first read fails. */
  async function showFailingOverview() {
    vi.mocked(api.overview).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    const user = userEvent.setup();
    render(
      <MainShell
        database={{
          path: 'C:\\elevgennemgang.sqlite',
          fileName: 'x.sqlite',
          backupProblem: null,
        }}
        theme="light"
        onThemeChange={vi.fn()}
        onUseAnotherFile={vi.fn()}
      />,
    );
    await screen.findByRole('heading', { level: 1, name: 'Gennemgang' });
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await screen.findByText(/kan ikke læse overblikket/);
    return user;
  }

  it('says so, shows nothing as if it were complete, and tries again', async () => {
    const user = await showFailingOverview();

    expect(screen.getByText(/kan ikke læse overblikket/)).toBeVisible();
    expect(screen.getByText('C:\\elevgennemgang.sqlite')).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();

    vi.mocked(api.overview).mockResolvedValue(overviewOf([mads]));
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));
    expect(await screen.findByRole('table')).toBeVisible();
    // The button that had focus is gone with the problem.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Overblik' }),
    ).toHaveFocus();
  });

  it('keeps focus on Prøv igen when the file still cannot be read', async () => {
    const user = await showFailingOverview();
    const firstProblem = screen.getByRole('alert');

    vi.mocked(api.overview).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    // A new alert is announced again, so the user hears that it failed.
    await waitFor(() => {
      expect(screen.getByRole('alert')).not.toBe(firstProblem);
    });
    expect(screen.getByRole('alert')).toHaveTextContent(
      /kan ikke læse overblikket/,
    );
    expect(screen.getByRole('button', { name: 'Prøv igen' })).toHaveFocus();
  });

  it('leaves focus where the user moved it while reading again', async () => {
    const user = await showFailingOverview();
    let answer: (read: Overview) => void = () => undefined;
    vi.mocked(api.overview).mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    const settings = screen.getByRole('button', { name: 'Indstillinger' });
    act(() => {
      settings.focus();
    });
    await act(async () => {
      answer(overviewOf([mads]));
      await Promise.resolve();
    });

    expect(await screen.findByRole('table')).toBeVisible();
    expect(settings).toHaveFocus();
  });
});
