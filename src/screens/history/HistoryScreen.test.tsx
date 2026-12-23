import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as api from '../../api';
import type {
  History,
  HistoryEntry,
  ReviewPage,
  Student,
  StudentList,
} from '../../api';
import {
  colours,
  entry,
  rating,
  reviewPageOf,
  reviewStudent,
} from '../../test/fixtures';
import { MainShell } from '../MainShell';

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api')>();
  return {
    ...actual,
    listStaff: vi.fn(() => Promise.resolve([])),
    reviewPage: vi.fn(),
    saveEntry: vi.fn(),
    onWindowClose: vi.fn(() => Promise.resolve(() => undefined)),
    listStudents: vi.fn(),
    overview: vi.fn(),
    studentHistory: vi.fn(),
  };
});

const TODAY = '2026-12-09';

/** A current student, or a former one when `archivedOn` is given. */
function student(
  id: number,
  name: string,
  semester: number | null,
  archivedOn?: string,
  focus: number[] = [],
): Student {
  const start = { term: 'august', year: 2025 } as const;
  return archivedOn === undefined
    ? { id, name, start, semester, current: true, archivedOn: null, focus }
    : { id, name, start, semester, current: false, archivedOn, focus };
}

const mads = student(1, 'Mads Hansen', 3);
const peter = student(2, 'Peter Jensen', 3, '2026-11-02');
const bo = student(3, 'Bo Berg', 3);
const everyone = [mads, peter, bo];

const entries: HistoryEntry[] = [
  {
    id: 1,
    heldOn: '2026-03-10',
    semester: 2,
    ...entry('green', 'Trives.\nGod uge.', ['Ring til mor']),
  },
  {
    id: 4,
    heldOn: '2026-08-12',
    semester: 3,
    ...entry(null, 'Ikke drøftet færdig.'),
  },
  {
    id: 9,
    heldOn: TODAY,
    semester: 3,
    ...entry('yellow', 'Sover dårligt.', [], rating('red', 'Ikke klar.')),
  },
];

/** The history as the core sends it: its graphs end today, or for a
 * former student on the day they left, after the first vurdering. */
function historyOf(shown: Student, of: HistoryEntry[] = entries): History {
  const period = shown.current
    ? { start: '2025-12-09', end: TODAY }
    : { start: '2025-11-02', end: shown.archivedOn };
  return { student: shown, entries: of, period, today: TODAY };
}

const noReview: ReviewPage = reviewPageOf([]);

/** Mads and Bo, each with a vurdering dated today, open in the editor. */
const reviewWithMads: ReviewPage = reviewPageOf(
  [reviewStudent(1, 'Mads Hansen'), reviewStudent(3, 'Bo Berg')],
  {
    1: { latest: { heldOn: TODAY, ...entry('green', '') } },
    3: { latest: { heldOn: TODAY, ...entry('green', '') } },
  },
);

function studentList(current: Student[], former: Student[]): StudentList {
  return {
    current,
    former,
    startTerms: {
      suggested: { term: 'august', year: 2026 },
      firstYear: 2000,
      lastYear: 2027,
    },
  };
}

async function showApp(page: ReviewPage = noReview) {
  vi.mocked(api.reviewPage).mockResolvedValue(page);
  const user = userEvent.setup();
  render(
    <MainShell
      version="0.3.0"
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
  await screen.findByRole('heading', { level: 1 });
  return user;
}

const historyHeading = (name: string) =>
  screen.findByRole('heading', { level: 1, name });

const summary = () =>
  screen.getByRole('textbox', { name: 'Opsummering af trivsel' });

beforeEach(() => {
  vi.mocked(api.studentHistory).mockReset();
  vi.mocked(api.studentHistory).mockImplementation((id) => {
    const shown = everyone.find((each) => each.id === id);
    return shown
      ? Promise.resolve(historyOf(shown))
      : Promise.reject(new api.ApiError('studentNotFound'));
  });
  vi.mocked(api.overview).mockResolvedValue({
    students: [
      {
        id: 1,
        name: 'Mads Hansen',
        semester: 3,
        swatches: [
          { heldOn: '2026-03-10', colours: colours('green') },
          { heldOn: TODAY, colours: colours('yellow', 'red') },
        ],
        latestOn: TODAY,
        dropped: {
          wellbeing: { from: 'green', to: 'yellow' },
          readiness: null,
        },
        focus: [],
        actionPoints: [],
      },
    ],
    period: { start: '2025-12-09', end: TODAY },
    anyFormer: true,
  });
  vi.mocked(api.listStudents).mockResolvedValue(studentList([mads], [peter]));
});

describe("a student's history", () => {
  it('shows who the student is, the graphs oldest first and the entries newest first', async () => {
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );

    await historyHeading('Mads Hansen');
    expect(api.studentHistory).toHaveBeenCalledWith(1);
    expect(
      screen.getByText('3. semester · Startede august 2025'),
    ).toBeVisible();
    const swatches = (name: string) =>
      within(screen.getByRole('list', { name }))
        .getAllByRole('button')
        .map((swatch) => swatch.getAttribute('aria-label'));
    expect(screen.getByText('i dag')).toBeInTheDocument();
    expect(swatches('Trivsel i alle vurderingerne')).toEqual([
      'Trivsel: Grøn, 10. marts 2026',
      'Trivsel: Ingen farve, 12. august 2026',
      'Trivsel: Gul, 9. december 2026',
    ]);
    expect(swatches('Parathed i alle vurderingerne')).toEqual([
      'Parathed: Ingen farve, 10. marts 2026',
      'Parathed: Ingen farve, 12. august 2026',
      'Parathed: Rød, 9. december 2026',
    ]);
    const shown = screen.getAllByRole('article');
    expect(
      shown.map(
        (entry) => within(entry).getByRole('heading', { level: 2 }).textContent,
      ),
    ).toEqual(['9. december 2026', '12. august 2026', '10. marts 2026']);
    expect(shown[0]).toHaveTextContent('Trivsel: Gul');
    expect(shown[0]).toHaveTextContent('Sover dårligt.');
    expect(shown[0]).toHaveTextContent('Parathed: Rød');
    expect(shown[0]).toHaveTextContent('Ikke klar.');
    expect(shown[2]).toHaveTextContent('Trivsel: Grøn');
    expect(shown[2]).toHaveTextContent('Parathed: Ingen farve');
    expect(
      within(shown[0] as HTMLElement).getByRole('img', {
        name: 'Parathed: Rød, 9. december 2026',
      }),
    ).toBeVisible();
    expect(shown[0]).toHaveTextContent('Ingen handlinger');
    expect(shown[1]).toHaveTextContent('Trivsel: Ingen farve');
    expect(shown[1]).toHaveTextContent('Ikke drøftet færdig.');
    expect(screen.queryByText(/Ingen vurdering i denne/)).toBeNull();
    expect(
      within(shown[2] as HTMLElement).getByRole('listitem'),
    ).toHaveTextContent('Ring til mor');
  });

  it("shows the student's Fokus in its header, sorted by name", async () => {
    vi.mocked(api.listStaff).mockResolvedValue([
      { id: 1, name: 'Karen Søgaard', initials: 'KASØ', photo: null },
      { id: 2, name: 'Bo Ravn', initials: 'BORA', photo: null },
    ]);
    vi.mocked(api.studentHistory).mockResolvedValue(
      historyOf(student(1, 'Mads Hansen', 3, undefined, [1, 2])),
    );
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );

    await historyHeading('Mads Hansen');
    const focus = screen.getByRole('list', { name: 'Fokus' });
    expect(
      within(focus)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['BORABo Ravn', 'KASØKaren Søgaard']);
    expect(within(focus).getByText('Bo Ravn')).toBeInTheDocument();
  });

  it("shows each action point's responsible staff in the entries", async () => {
    vi.mocked(api.listStaff).mockResolvedValue([
      { id: 1, name: 'Karen Søgaard', initials: 'KASØ', photo: null },
    ]);
    vi.mocked(api.studentHistory).mockResolvedValue(
      historyOf(mads, [
        {
          id: 1,
          heldOn: TODAY,
          semester: 3,
          ...entry('green', ''),
          actionPoints: [{ text: 'Ring til mor', staff: [1] }],
        },
      ]),
    );
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );

    await historyHeading('Mads Hansen');
    const responsible = within(screen.getByRole('article')).getByRole('list', {
      name: 'Ansvarlige',
    });
    expect(responsible).toHaveTextContent('KASØKaren Søgaard');
  });

  it('says nothing about Fokus when the student has none', async () => {
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );

    await historyHeading('Mads Hansen');
    expect(screen.queryByRole('list', { name: 'Fokus' })).toBeNull();
  });

  it('moves to the entry of the point chosen in a graph', async () => {
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );
    await historyHeading('Mads Hansen');

    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
    await user.click(
      screen.getByRole('button', {
        name: 'Trivsel: Ingen farve, 12. august 2026',
      }),
    );

    const [december, august] = screen.getAllByRole('article');
    expect(august).toHaveFocus();
    expect(scrolled.mock.contexts).toContain(august);

    await user.click(
      screen.getByRole('button', { name: 'Parathed: Rød, 9. december 2026' }),
    );
    expect(december).toHaveFocus();
  });

  it('moves to the entry of a point chosen with Enter or Space', async () => {
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );
    await historyHeading('Mads Hansen');
    const [december, august, march] = screen.getAllByRole('article');

    screen
      .getByRole('button', { name: 'Trivsel: Grøn, 10. marts 2026' })
      .focus();
    await user.keyboard('{Enter}');
    expect(march).toHaveFocus();

    screen
      .getByRole('button', { name: 'Parathed: Ingen farve, 12. august 2026' })
      .focus();
    await user.keyboard(' ');
    expect(august).toHaveFocus();
    expect(december).not.toHaveFocus();
  });

  it('ends the graphs on a vurdering dated after today, not at "i dag"', async () => {
    // Only a computer whose clock was ahead can have saved it.
    const later: HistoryEntry = {
      id: 12,
      heldOn: '2026-12-11',
      semester: 3,
      ...entry('green', 'Gemt med et forkert ur.'),
    };
    vi.mocked(api.studentHistory).mockResolvedValue({
      ...historyOf(mads, [...entries, later]),
      period: { start: '2025-12-11', end: '2026-12-11' },
    });
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );

    await historyHeading('Mads Hansen');
    expect(screen.getByText('11-12-2026')).toBeInTheDocument();
    expect(screen.queryByText('i dag')).toBeNull();
  });

  it('says so when the student has no vurderinger', async () => {
    vi.mocked(api.studentHistory).mockResolvedValue(historyOf(mads, []));
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );

    await historyHeading('Mads Hansen');
    expect(screen.getByText('Ingen vurderinger endnu')).toBeVisible();
    expect(
      screen.queryByRole('list', { name: 'Trivsel i alle vurderingerne' }),
    ).toBeNull();
  });

  it('says so when the history cannot be read, and tries again', async () => {
    vi.mocked(api.studentHistory).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );

    expect(
      await screen.findByText(/kan ikke læse elevens historik/),
    ).toBeVisible();
    expect(screen.getByText('C:\\elevgennemgang.sqlite')).toBeVisible();
    // The row that opened the history is gone with the overview.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Elevens historik' }),
    ).toHaveFocus();

    const firstProblem = screen.getByRole('alert');
    vi.mocked(api.studentHistory).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));
    // A new alert is announced again, so the user hears that it failed.
    await waitFor(() => {
      expect(screen.getByRole('alert')).not.toBe(firstProblem);
    });
    expect(screen.getByRole('button', { name: 'Prøv igen' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));
    expect(await historyHeading('Mads Hansen')).toHaveFocus();
  });
});

describe('opening a history from the overview', () => {
  it('opens from anywhere on the row and goes back to the same row', async () => {
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    const swatch = await screen.findByRole('img', {
      name: 'Trivsel: Gul, 9. december 2026',
    });

    await user.click(swatch);
    await historyHeading('Mads Hansen');
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Overblik' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Mads Hansen' })).toHaveFocus();
  });

  it('goes back to the same row when the overview could first not be read', async () => {
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );
    await historyHeading('Mads Hansen');

    vi.mocked(api.overview).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));
    await screen.findByText(/kan ikke læse overblikket/);
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    expect(await screen.findByRole('table')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Mads Hansen' })).toHaveFocus();
  });

  it('goes back with Escape', async () => {
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );
    await historyHeading('Mads Hansen');

    await user.keyboard('{Escape}');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Overblik' }),
    ).toBeVisible();
  });

  it('goes back with Escape from the navigation too', async () => {
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );
    await historyHeading('Mads Hansen');

    screen.getByRole('button', { name: 'Elever' }).focus();
    await user.keyboard('{Escape}');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Overblik' }),
    ).toBeVisible();
  });

  it('keeps the overview as the current place in the navigation', async () => {
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mads Hansen' }),
    );
    await historyHeading('Mads Hansen');

    const nav = screen.getByRole('navigation', { name: 'Hovedmenu' });
    expect(
      within(nav).getByRole('button', { name: 'Overblik' }),
    ).toHaveAttribute('aria-current', 'page');
    await user.click(within(nav).getByRole('button', { name: 'Elever' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Elever' }),
    ).toBeVisible();
  });
});

describe('opening a history from Elever', () => {
  it('opens a former student and goes back to them, with the former students shown', async () => {
    const user = await showApp();
    await user.click(screen.getByRole('button', { name: 'Elever' }));
    await user.click(
      await screen.findByRole('checkbox', { name: 'Vis tidligere elever' }),
    );
    const former = screen.getByRole('region', { name: 'Tidligere elever' });
    await user.click(
      within(former).getByRole('button', { name: 'Se historik' }),
    );

    await historyHeading('Peter Jensen');
    expect(
      screen.getByText(
        'Startede august 2025 · Tidligere elev siden 02-11-2026',
      ),
    ).toBeVisible();
    // The graphs end on the day the student left, not today.
    expect(screen.getByText('02-11-2026')).toBeInTheDocument();
    expect(screen.queryByText('i dag')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));

    const back = await screen.findByRole('region', {
      name: 'Tidligere elever',
    });
    expect(
      within(back).getByRole('button', { name: 'Se historik' }),
    ).toHaveFocus();
  });
});

describe('opening a history from the review screen', () => {
  it('opens the current student with Se historik and goes back to their Trivsel text', async () => {
    const user = await showApp(reviewWithMads);
    await user.click(screen.getByRole('button', { name: /^Mads Hansen/ }));

    await user.click(screen.getByRole('button', { name: /Se historik/ }));
    await historyHeading('Mads Hansen');
    expect(api.studentHistory).toHaveBeenCalledWith(1);
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Mads Hansen' }),
    ).toBeVisible();
    expect(summary()).toHaveFocus();
  });

  it('opens with Alt+H while typing, and keeps what was typed', async () => {
    const user = await showApp(reviewWithMads);
    vi.mocked(api.saveEntry).mockResolvedValue({
      list: reviewWithMads.list,
      stored: true,
    });
    await user.type(summary(), 'Trives');

    await user.keyboard('{Alt>}h{/Alt}');
    await historyHeading('Bo Berg');
    await user.keyboard('{Escape}');

    expect(
      await screen.findByRole('textbox', { name: 'Opsummering af trivsel' }),
    ).toHaveValue('Trives');
    expect(summary()).toHaveFocus();
    expect(api.saveEntry).toHaveBeenCalledWith(
      3,
      TODAY,
      true,
      entry('green', 'Trives'),
      TODAY,
    );
  });
});
