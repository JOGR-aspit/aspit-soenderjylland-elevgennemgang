import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as api from '../../api';
import type { ActionPointList, Entry, ReviewPage } from '../../api';
import { coloursOf } from '../../components/scales';
import {
  answerAfterSave,
  entry,
  LAST_YEAR,
  point,
  rating,
  reviewPageOf,
  reviewStudent,
  type StoredFor,
} from '../../test/fixtures';
import { MainShell } from '../MainShell';

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api')>();
  return {
    ...actual,
    listStaff: vi.fn(() => Promise.resolve([])),
    reviewPage: vi.fn(),
    saveEntry: vi.fn(),
    actionPointList: vi.fn(),
    studentHistory: vi.fn(),
    overview: vi.fn(() => Promise.resolve({ students: [], anyFormer: false })),
    onWindowClose: vi.fn(() => Promise.resolve(() => undefined)),
  };
});

const TODAY = '2026-12-09';
/** In the order they were added, as the core sends them. */
const students = [
  { id: 1, name: 'Mads Hansen', semester: 3 },
  { id: 2, name: 'Anna Berg', semester: 3 },
  { id: 3, name: 'Peter Jensen', semester: 3 },
  { id: 4, name: 'Åse Bøgh', semester: 1 },
  { id: 5, name: 'Ny Elev', semester: null },
];

/** What the fake core holds as each student's latest vurdering. */
let entries: Map<number, Entry>;

/** The date of each student's latest vurdering: today, except Anna's,
 * whose latest is from August. */
const latestOn = (id: number) => (id === 2 ? '2026-08-12' : TODAY);

/** The review screen, where the students who have started are: those with
 * a vurdering dated today open in the editor. */
function page(): ReviewPage {
  const started = students.flatMap(({ id, name, semester }) =>
    semester === null ? [] : [reviewStudent(id, name, semester)],
  );
  const stored: Record<number, StoredFor> = {};
  for (const [id, written] of entries) {
    stored[id] = { latest: { heldOn: latestOn(id), ...written } };
  }
  return reviewPageOf(started, stored, TODAY);
}

/** The list as the core builds it: only students whose latest vurdering
 * has action points. */
function list(): ActionPointList {
  return {
    students: students.flatMap(({ id, name, semester }) => {
      const entry = entries.get(id);
      return entry && entry.actionPoints.length > 0
        ? [
            {
              id,
              name,
              semester,
              heldOn: latestOn(id),
              colours: coloursOf(entry),
              actionPoints: entry.actionPoints,
            },
          ]
        : [];
    }),
  };
}

beforeEach(() => {
  entries = new Map<number, Entry>([
    [
      1,
      entry(
        'green',
        'Trives.',
        ['Ring til mor', 'Tal med Søren om praktik'],
        rating('yellow'),
      ),
    ],
    [2, entry('red', '', ['Book et møde'])],
    [3, entry('yellow', 'Sover dårligt.')],
    [4, entry(null, '', ['Følg op'])],
    [5, entry('yellow', '', ['Byd velkommen'])],
  ]);
  vi.mocked(api.reviewPage).mockReset();
  vi.mocked(api.reviewPage).mockImplementation(() => Promise.resolve(page()));
  vi.mocked(api.saveEntry).mockReset();
  vi.mocked(api.saveEntry).mockImplementation(
    (studentId, heldOn, _stored, written, on) => {
      entries.set(studentId, written);
      return Promise.resolve(
        answerAfterSave(page().list, studentId, heldOn, written, on),
      );
    },
  );
  vi.mocked(api.actionPointList).mockReset();
  vi.mocked(api.actionPointList).mockImplementation(() =>
    Promise.resolve(list()),
  );
  vi.mocked(api.studentHistory).mockImplementation((id) =>
    Promise.resolve({
      student: {
        id,
        name: students.find((each) => each.id === id)?.name ?? '',
        start: { term: 'august', year: 2025 },
        semester: 3,
        archivedOn: null,
        current: true,
        focus: [],
      },
      entries: [],
      period: LAST_YEAR,
      today: TODAY,
    }),
  );
});

async function showApp() {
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

async function openList(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Handlinger' }));
  return screen.findByRole('heading', { level: 1, name: /^Handlinger/ });
}

/** The students in the list, top to bottom. */
const listedNames = () =>
  screen
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent.replace(/ \d{2}-\d{2}-\d{4}$/, ''));

const pointsOf = (name: string) =>
  within(screen.getByRole('list', { name }))
    .getAllByRole('listitem')
    .map((point) => point.textContent);

/** A student's group heading, which ends with the vurdering's date. */
const headingOf = (name: string) =>
  screen.getByRole('heading', {
    level: 2,
    name: new RegExp(`${name} \\d{2}-\\d{2}-\\d{4}$`),
  });

/** The student open on the review screen. */
const currentStudent = () =>
  screen
    .getAllByRole('heading', { level: 2 })
    .find((heading) => heading.closest('section[aria-labelledby]'));

const reviewTitle = () =>
  screen.findByRole('heading', { level: 1, name: 'Gennemgang' });

const alt = (key: string) => `{Alt>}${key}{/Alt}`;

describe('the action point list', () => {
  it("shows the action points of each student's latest vurdering, in Gennemgang's order, each with its date", async () => {
    const user = await showApp();

    const title = await openList(user);

    expect(title).toHaveTextContent(/^Handlinger$/);
    expect(screen.getByText('5 handlinger for 4 elever')).toBeVisible();
    expect(screen.getByText('Fra hver elevs seneste vurdering')).toBeVisible();
    expect(listedNames()).toEqual([
      'Åse Bøgh',
      'Anna Berg',
      'Mads Hansen',
      'Ny Elev',
    ]);
    expect(pointsOf('Mads Hansen')).toEqual([
      'Ring til mor',
      'Tal med Søren om praktik',
    ]);
    expect(pointsOf('Ny Elev')).toEqual(['Byd velkommen']);
    expect(
      within(headingOf('Mads Hansen'))
        .getAllByRole('img')
        .map((swatch) => swatch.getAttribute('aria-label')),
    ).toEqual([
      'Trivsel: Grøn, 9. december 2026',
      'Parathed: Gul, 9. december 2026',
    ]);
    expect(
      within(headingOf('Åse Bøgh')).getByRole('img', {
        name: 'Trivsel: Ingen farve, 9. december 2026',
      }),
    ).toBeVisible();
    expect(headingOf('Mads Hansen')).toHaveTextContent('09-12-2026');
    expect(headingOf('Anna Berg')).toHaveTextContent('12-08-2026');
    expect(
      within(headingOf('Anna Berg')).getByRole('img', {
        name: 'Trivsel: Rød, 12. august 2026',
      }),
    ).toBeVisible();
    expect(screen.queryByText('1. semester')).not.toBeInTheDocument();
  });

  it('sits between Overblik and Elever in the navigation', async () => {
    const user = await showApp();

    await openList(user);

    const nav = screen.getByRole('navigation', { name: 'Hovedmenu' });
    expect(
      within(nav)
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['Gennemgang', 'Overblik', 'Handlinger', 'Elever']);
    expect(
      within(nav).getByRole('button', { name: 'Handlinger' }),
    ).toHaveAttribute('aria-current', 'page');
  });

  it('is read once what was typed on the review screen is saved', async () => {
    const user = await showApp();
    await reviewTitle();
    expect(currentStudent()).toHaveTextContent('Åse Bøgh');

    await user.type(
      screen.getByRole('textbox', { name: 'Ny handling' }),
      'Ring hjem',
    );
    await openList(user);

    expect(pointsOf('Åse Bøgh')).toEqual(['Følg op', 'Ring hjem']);
    const saved = vi.mocked(api.saveEntry).mock.invocationCallOrder;
    const read = vi.mocked(api.actionPointList).mock.invocationCallOrder;
    expect(saved[0]).toBeLessThan(read[0] ?? 0);
  });

  it('opens the review at a chosen student with the cursor in their first action point, and shows a correction on return', async () => {
    const user = await showApp();
    await openList(user);

    await user.click(screen.getByRole('button', { name: 'Mads Hansen' }));

    await reviewTitle();
    expect(currentStudent()).toHaveTextContent('Mads Hansen');
    const first = screen.getByRole('textbox', { name: 'Handling 1' });
    expect(first).toHaveFocus();
    expect(first).toHaveValue('Ring til mor');

    await user.clear(first);
    await user.type(first, 'Ring til far');
    await openList(user);

    expect(pointsOf('Mads Hansen')).toEqual([
      'Ring til far',
      'Tal med Søren om praktik',
    ]);
  });

  it("opens a student's latest vurdering of an earlier day in the editor at its first action point", async () => {
    const user = await showApp();
    await openList(user);

    await user.click(screen.getByRole('button', { name: 'Anna Berg' }));

    await reviewTitle();
    expect(currentStudent()).toHaveTextContent('Anna Berg');
    expect(
      screen.getByRole('region', { name: 'Vurdering fra 12. august 2026' }),
    ).toBeVisible();
    const first = screen.getByRole('textbox', { name: 'Handling 1' });
    expect(first).toHaveFocus();
    expect(first).toHaveValue('Book et møde');
    await user.type(first, ' i morgen');
    await waitFor(() => {
      expect(api.saveEntry).toHaveBeenLastCalledWith(
        2,
        '2026-08-12',
        true,
        entry('red', '', ['Book et møde i morgen']),
        TODAY,
      );
    });
  });

  it('opens the chosen latest vurdering in place of a new one with nothing typed', async () => {
    const user = await showApp();
    await user.click(await screen.findByRole('button', { name: /^Anna Berg/ }));
    await user.keyboard(alt('n'));
    expect(
      await screen.findByRole('region', { name: 'Ny vurdering' }),
    ).toBeVisible();
    await openList(user);

    await user.click(screen.getByRole('button', { name: 'Anna Berg' }));

    await reviewTitle();
    expect(
      screen.getByRole('region', { name: 'Vurdering fra 12. august 2026' }),
    ).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Handling 1' })).toHaveFocus();
  });

  it('shows the name of a student who has not started as text, since Gennemgang does not show them', async () => {
    const user = await showApp();
    await openList(user);

    expect(
      within(headingOf('Ny Elev')).queryByRole('button'),
    ).not.toBeInTheDocument();
    expect(within(headingOf('Ny Elev')).getByText('Ny Elev')).toBeVisible();
    expect(
      within(headingOf('Mads Hansen')).getByRole('button', {
        name: 'Mads Hansen',
      }),
    ).toBeVisible();
  });

  it('puts the cursor in the Trivsel text as usual once another student opens, and does not go back to the chosen one', async () => {
    const user = await showApp();
    await openList(user);
    await user.click(screen.getByRole('button', { name: 'Anna Berg' }));
    await reviewTitle();

    await user.keyboard(alt('{ArrowDown}'));
    expect(currentStudent()).toHaveTextContent('Mads Hansen');
    expect(
      screen.getByRole('textbox', { name: 'Opsummering af trivsel' }),
    ).toHaveFocus();
    await user.keyboard(alt('{ArrowUp}'));
    expect(currentStudent()).toHaveTextContent('Anna Berg');
    expect(
      screen.getByRole('textbox', { name: 'Opsummering af trivsel' }),
    ).toHaveFocus();

    await user.keyboard(alt('{ArrowDown}'));
    await user.keyboard(alt('h'));
    await screen.findByRole('heading', { level: 1, name: 'Mads Hansen' });
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));

    await reviewTitle();
    expect(currentStudent()).toHaveTextContent('Mads Hansen');
    expect(
      screen.getByRole('textbox', { name: 'Opsummering af trivsel' }),
    ).toHaveFocus();
  });

  it('says so when there are no vurderinger yet', async () => {
    vi.mocked(api.reviewPage).mockResolvedValue(reviewPageOf([]));
    vi.mocked(api.actionPointList).mockResolvedValue(null);
    const user = await showApp();

    const title = await openList(user);

    expect(title).toHaveTextContent(/^Handlinger$/);
    expect(
      screen.getByRole('heading', { name: 'Ingen vurderinger endnu' }),
    ).toBeVisible();
    expect(
      screen.queryByText('Fra hver elevs seneste vurdering'),
    ).not.toBeInTheDocument();
  });

  it("says so when no student's latest vurdering has action points", async () => {
    vi.mocked(api.actionPointList).mockResolvedValue({ students: [] });
    const user = await showApp();

    const title = await openList(user);

    expect(title).toHaveTextContent(/^Handlinger$/);
    expect(
      screen.getByRole('heading', { name: 'Ingen handlinger' }),
    ).toBeVisible();
    expect(
      screen.getByText('Handlingerne skrives for hver elev under Gennemgang.'),
    ).toBeVisible();
    expect(screen.queryByText(/ for \d+ elev/)).not.toBeInTheDocument();
  });

  it('says so and tries again when the list cannot be read', async () => {
    vi.mocked(api.actionPointList).mockRejectedValueOnce(
      new api.ApiError('unexpected'),
    );
    const user = await showApp();

    await openList(user);

    expect(await screen.findByText(/kan ikke læse handlingerne/)).toBeVisible();
    expect(screen.getByText('C:\\elevgennemgang.sqlite')).toBeVisible();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    await waitFor(() => {
      expect(listedNames()).toHaveLength(4);
    });
    // The button that had focus is gone with the problem.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Handlinger' }),
    ).toHaveFocus();
  });
});

describe('responsible staff on Handlinger', () => {
  const staffMember = (id: number, name: string, initials: string) => ({
    id,
    name,
    initials,
    photo: null,
  });
  const karen = staffMember(1, 'Karen Søgaard', 'KASØ');
  const bo = staffMember(2, 'Bo Ravn', 'BORA');

  beforeEach(() => {
    vi.mocked(api.listStaff).mockResolvedValue([karen, bo]);
    entries.set(1, {
      ...entry('green', 'Trives.'),
      actionPoints: [
        point('Ring til mor', [1, 2]),
        point('Tal med Søren om praktik'),
      ],
    });
    entries.set(2, {
      ...entry('red', ''),
      actionPoints: [point('Book et møde', [1])],
    });
  });

  const byStaffMember = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('radio', { name: 'Medarbejder' }));
  };

  /** The action points under a group's heading, as their text reads. */
  const pointsUnder = (heading: string) => {
    const group = screen
      .getByRole('heading', { level: 2, name: new RegExp(`^${heading}`) })
      .closest('li');
    if (!group) throw new Error(`no group for ${heading}`);
    return within(group)
      .getAllByRole('listitem')
      .filter((item) => item.parentElement?.getAttribute('aria-label') === null)
      .map((item) => item.textContent);
  };

  it("shows each action point's responsible staff by student", async () => {
    const user = await showApp();
    await openList(user);

    expect(screen.getByRole('radio', { name: 'Elev' })).toBeChecked();
    const ringTilMor = within(screen.getByRole('list', { name: 'Mads Hansen' }))
      .getAllByRole('listitem')
      .find((item) => item.textContent.startsWith('Ring til mor'));
    expect(
      within(ringTilMor as HTMLElement).getByRole('list', {
        name: 'Ansvarlige',
      }),
    ).toHaveTextContent(/BORA.*KASØ/);
  });

  it('lists the action points per staff member by name, then those without anyone', async () => {
    const user = await showApp();
    await openList(user);

    await byStaffMember(user);

    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual([
      'Bo Ravn1 handling',
      'Karen Søgaard2 handlinger',
      'Uden ansvarlig3 handlinger',
    ]);
    expect(pointsUnder('Karen Søgaard')).toEqual([
      'Anna Berg Book et møde',
      'Mads Hansen Ring til mor sammen med BORABo Ravn',
    ]);
    expect(pointsUnder('Uden ansvarlig')).toEqual([
      'Åse Bøgh Følg op',
      'Mads Hansen Tal med Søren om praktik',
      'Ny Elev Byd velkommen',
    ]);
    // Ny Elev has not started, so Gennemgang does not show them.
    expect(
      screen.queryByRole('button', { name: 'Ny Elev' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Handlinger' }),
    ).toBeVisible();
    expect(screen.getByText('5 handlinger for 4 elever')).toBeVisible();
  });

  it("opens the review at a student chosen in a staff member's list", async () => {
    const user = await showApp();
    await openList(user);
    await byStaffMember(user);

    const boGroup = screen
      .getByRole('heading', { level: 2, name: /^Bo Ravn/ })
      .closest('li') as HTMLElement;
    await user.click(
      within(boGroup).getByRole('button', { name: 'Mads Hansen' }),
    );

    await reviewTitle();
    expect(currentStudent()).toHaveTextContent('Mads Hansen');
    expect(screen.getByRole('textbox', { name: 'Handling 1' })).toHaveFocus();
  });

  it('keeps the choice across visits to other screens while the window is open', async () => {
    const user = await showApp();
    await openList(user);
    await byStaffMember(user);

    await user.click(screen.getByRole('button', { name: 'Elever' }));
    await screen.findByRole('heading', { level: 1, name: 'Elever' });
    await openList(user);

    expect(screen.getByRole('radio', { name: 'Medarbejder' })).toBeChecked();
  });

  it("keeps the choice across a visit to a student's history", async () => {
    const user = await showApp();
    await openList(user);
    await byStaffMember(user);
    const boGroup = screen
      .getByRole('heading', { level: 2, name: /^Bo Ravn/ })
      .closest('li') as HTMLElement;
    await user.click(
      within(boGroup).getByRole('button', { name: 'Mads Hansen' }),
    );
    await reviewTitle();

    await user.keyboard(alt('h'));
    await screen.findByRole('heading', { level: 1, name: 'Mads Hansen' });
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));
    await reviewTitle();
    await openList(user);

    expect(screen.getByRole('radio', { name: 'Medarbejder' })).toBeChecked();
  });

  it('opens by student again after a restart', async () => {
    const user = await showApp();
    await openList(user);
    await byStaffMember(user);
    cleanup();

    const again = await showApp();
    await openList(again);

    expect(screen.getByRole('radio', { name: 'Elev' })).toBeChecked();
  });

  it('puts every action point under Uden ansvarlig when no one is responsible', async () => {
    entries.set(1, entry('green', '', ['Ring til mor']));
    entries.set(2, entry('red', '', ['Book et møde']));
    const user = await showApp();
    await openList(user);

    await byStaffMember(user);

    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(['Uden ansvarlig4 handlinger']);
  });

  it('shows the names and initials the staff list has when the screen opens', async () => {
    vi.mocked(api.listStaff).mockResolvedValue([
      staffMember(1, 'Karen Møller', 'KAMØ'),
      bo,
    ]);
    const user = await showApp();
    await openList(user);
    await byStaffMember(user);

    expect(
      screen.getByRole('heading', { level: 2, name: /^Karen Møller/ }),
    ).toBeVisible();
    expect(screen.queryByText('KASØ')).toBeNull();
  });
});
