import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as api from '../../api';
import type {
  Colour,
  Overview,
  OverviewStudent,
  StaffMember,
  Swatch,
} from '../../api';
import { LAST_YEAR } from '../../test/fixtures';
import { MainShell } from '../MainShell';

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api')>();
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

type Place = Colour | 'none';

const colourOf = (place: Place | undefined) =>
  place === undefined || place === 'none' ? null : place;

/** A student's vurderinger in the last 12 months as the core sends them,
 * oldest first: their Trivsel colours, or 'none' for no colour, dated from
 * `dates`. Parathed is given in the same order, or left without a colour. */
function swatches(
  trivsel: Place[],
  parathed: Place[] = [],
  dates: string[] = DATES,
): Swatch[] {
  return trivsel.map((place, index) => ({
    heldOn: dates[index] ?? '',
    colours: {
      wellbeing: colourOf(place),
      readiness: colourOf(parathed[index]),
    },
  }));
}

function student(
  id: number,
  name: string,
  semester: number | null,
  shown: Swatch[],
  dropped: Partial<OverviewStudent['dropped']> = {},
): OverviewStudent {
  const latest = shown.at(-1);
  return {
    id,
    name,
    semester,
    swatches: shown,
    latestOn: latest ? latest.heldOn : null,
    dropped: { wellbeing: null, readiness: null, ...dropped },
    focus: [],
    actionPoints: [],
  };
}

const mads = student(
  1,
  'Mads Hansen',
  3,
  swatches(['green', 'yellow', 'red'], ['green', 'green', 'none']),
  { wellbeing: { from: 'yellow', to: 'red' } },
);
const aase = student(
  2,
  'Åse Bøgh',
  3,
  swatches(['green', 'none', 'green'], ['yellow', 'none', 'red']),
  { readiness: { from: 'yellow', to: 'red' } },
);
const bo = student(3, 'Bo Berg', 1, swatches(['yellow'], [], ['2026-11-02']));
const zenia = student(4, 'Zenia Holm', null, []);

/** Staff as the staff list sends them; two have photos. */
const karen: StaffMember = {
  id: 1,
  name: 'Karen Søgaard',
  initials: 'KASØ',
  photo: null,
};
const boRavn: StaffMember = {
  id: 2,
  name: 'Bo Ravn',
  initials: 'BORA',
  photo: 'cGhvdG8tYm8=',
};
const anne: StaffMember = {
  id: 3,
  name: 'Anne Holm',
  initials: 'AH',
  photo: null,
};
const oeste: StaffMember = {
  id: 4,
  name: 'Øste Lund',
  initials: 'ØL',
  photo: 'cGhvdG8tw7hzdGU=',
};
const STAFF = [karen, boRavn, anne, oeste];

function overviewOf(
  students: OverviewStudent[],
  { anyFormer = false } = {},
): Overview {
  return {
    students,
    period: { start: '2025-12-09', end: '2026-12-09' },
    anyFormer,
  };
}

async function showOverview(shown: Overview) {
  vi.mocked(api.overview).mockResolvedValue(shown);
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

function withoutVurderinger(shown: OverviewStudent): OverviewStudent {
  return {
    ...shown,
    swatches: [],
    latestOn: null,
    dropped: { wellbeing: null, readiness: null },
  };
}

const fokusIn = (row: HTMLElement) =>
  within(row).queryByRole('list', { name: 'Fokus' });

const actionPointsIn = (row: HTMLElement) =>
  within(row).queryByRole('list', { name: 'Handlinger' });

/** Each action point in the row with the names of its responsible staff,
 * as their chips' tooltips give them. */
const listedIn = (row: HTMLElement) =>
  within(actionPointsIn(row) as HTMLElement)
    .getAllByRole('listitem')
    .filter((item) => item.parentElement === actionPointsIn(row))
    .map((item) => ({
      text: item.firstChild?.textContent,
      staff: [...item.querySelectorAll('ul [title]')].map((chip) =>
        chip.getAttribute('title'),
      ),
    }));

/** A student's latest action points, with responsible staff by ID. */
const ACTION_POINTS = [
  { text: 'Ring til forældre om fremmøde', staff: [4, 1] },
  { text: 'Tal med Søren om praktik', staff: [] },
  { text: 'Følg op på skemaet', staff: [2] },
];

beforeEach(() => {
  vi.mocked(api.overview).mockReset();
  vi.mocked(api.listStaff).mockResolvedValue([]);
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

  it('lists the current students by semester, each with their colours of the last 12 months and latest date', async () => {
    await showOverview(overviewOf([zenia, aase, mads, bo]));

    expect(
      screen.getByRole('table', { name: 'Overblik over trivsel' }),
    ).toBeVisible();
    expect(
      screen.getAllByRole('columnheader').map((header) => header.textContent),
    ).toEqual(['Elev', 'Fokus', 'Seneste vurdering', 'Handlinger']);
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(['1. semester', '3. semester', 'Starter senere']);
    const names = within(screen.getByRole('table'))
      .getAllByRole('button')
      .map((name) => name.textContent);
    expect(names).toEqual(['Bo Berg', 'Mads Hansen', 'Åse Bøgh', 'Zenia Holm']);
    expect(
      within(rowOf('Mads Hansen')).getByRole('list', {
        name: 'Trivsel de seneste 12 måneder',
      }),
    ).toBeVisible();
    expect(swatchesIn(rowOf('Mads Hansen'))).toEqual([
      'Trivsel: Grøn, 10. marts 2026',
      'Trivsel: Gul, 12. august 2026',
      'Trivsel: Rød, 9. december 2026',
    ]);
    expect(swatchesIn(rowOf('Bo Berg'))).toEqual([
      'Trivsel: Gul, 2. november 2026',
    ]);
    expect(within(rowOf('Mads Hansen')).getByText('09-12-2026')).toBeVisible();
    expect(within(rowOf('Bo Berg')).getByText('02-11-2026')).toBeVisible();
  });

  it('shows the months of the period above the graphs, ending today', async () => {
    await showOverview(overviewOf([mads]));

    const end = screen.getByText('i dag');
    expect(end.closest('thead')).not.toBeNull();
    expect(end.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('gives each point a tooltip with its scale, colour and date', async () => {
    await showOverview(overviewOf([mads]));

    const [first] = within(rowOf('Mads Hansen')).getAllByRole('img');
    expect(first).toHaveAttribute('title', 'Trivsel: Grøn, 10. marts 2026');
  });

  it('draws one graph per student after Fokus, with an empty swatch where a vurdering has no colour', async () => {
    await showOverview(overviewOf([aase, bo, zenia]));

    // Fokus, the graph, the date of the latest, the drop marker and the
    // action points.
    expect(rowOf('Bo Berg').querySelectorAll('td')).toHaveLength(5);
    expect(swatchesIn(rowOf('Åse Bøgh'))).toEqual([
      'Trivsel: Grøn, 10. marts 2026',
      'Trivsel: Ingen farve, 12. august 2026',
      'Trivsel: Grøn, 9. december 2026',
    ]);
    expect(swatchesIn(rowOf('Zenia Holm'))).toEqual([]);
    expect(rowOf('Zenia Holm').querySelectorAll('td')[2]).toBeEmptyDOMElement();
  });

  it('draws an empty graph for a student without vurderinger in the last 12 months, with the date of their latest', async () => {
    await showOverview(
      overviewOf([{ ...withoutVurderinger(mads), latestOn: '2025-06-10' }]),
    );

    expect(
      within(rowOf('Mads Hansen')).getByRole('list', {
        name: 'Trivsel de seneste 12 måneder',
      }),
    ).toBeEmptyDOMElement();
    expect(within(rowOf('Mads Hansen')).getByText('10-06-2025')).toBeVisible();
    expect(screen.queryByText('Ingen vurderinger endnu.')).toBeNull();
  });

  it('marks a student who dropped and says what changed', async () => {
    await showOverview(overviewOf([mads, aase]));

    expect(within(rowOf('Mads Hansen')).getByText('Faldet')).toBeVisible();
    expect(
      within(rowOf('Mads Hansen')).getByTitle(
        'Trivslen er faldet fra Gul til Rød',
      ),
    ).toBeVisible();
    expect(
      within(rowOf('Mads Hansen')).getByText('Faldet').closest('td'),
    ).toHaveTextContent('Trivslen er faldet fra Gul til Rød');
    expect(within(rowOf('Åse Bøgh')).queryByText('Faldet')).toBeNull();
  });
});

describe('Fokus in the overview', () => {
  it('shows everyone with Fokus on a student in a column after the name, sorted by name', async () => {
    vi.mocked(api.listStaff).mockResolvedValue(STAFF);
    await showOverview(
      overviewOf([
        { ...mads, focus: [4, 1, 2, 3] },
        { ...aase, focus: [] },
      ]),
    );

    const [first] = rowOf('Mads Hansen').querySelectorAll('td');
    const fokus = fokusIn(rowOf('Mads Hansen'));
    expect(first).toContainElement(fokus);
    expect(
      within(fokus as HTMLElement)
        .getAllByRole('listitem')
        .map((item) => item.firstElementChild?.getAttribute('title')),
    ).toEqual(['Anne Holm', 'Bo Ravn', 'Karen Søgaard', 'Øste Lund']);
    expect(fokusIn(rowOf('Åse Bøgh'))).toBeNull();
    expect(rowOf('Åse Bøgh').querySelector('td')).toBeEmptyDOMElement();
  });

  it('shows a staff member with a photo as the photo alone, and one without as the placeholder and initials', async () => {
    vi.mocked(api.listStaff).mockResolvedValue(STAFF);
    await showOverview(overviewOf([{ ...mads, focus: [1, 2] }]));

    const [bo, kar] = within(
      fokusIn(rowOf('Mads Hansen')) as HTMLElement,
    ).getAllByRole('listitem');
    const photoChip = bo?.firstElementChild;
    expect(photoChip).toHaveAttribute('title', 'Bo Ravn');
    expect(photoChip?.querySelector('img')).toHaveAttribute(
      'src',
      'data:image/jpeg;base64,cGhvdG8tYm8=',
    );
    expect(within(bo as HTMLElement).queryByText('BORA')).toBeNull();
    expect(within(bo as HTMLElement).getByText('Bo Ravn')).toBeInTheDocument();

    const initialsChip = kar?.firstElementChild;
    expect(initialsChip).toHaveAttribute('title', 'Karen Søgaard');
    expect(initialsChip?.querySelector('img')).toBeNull();
    expect(within(kar as HTMLElement).getByText('KASØ')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(
      within(kar as HTMLElement).getByText('Karen Søgaard'),
    ).toBeInTheDocument();
  });

  it('leaves out a staff member the staff list no longer has', async () => {
    vi.mocked(api.listStaff).mockResolvedValue([karen]);
    await showOverview(overviewOf([{ ...mads, focus: [2, 1] }]));

    expect(
      within(fokusIn(rowOf('Mads Hansen')) as HTMLElement)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['KASØKaren Søgaard']);
  });

  it('keeps the column and its heading empty without staff in the file', async () => {
    await showOverview(overviewOf([{ ...mads, focus: [1] }, aase]));

    expect(screen.getByRole('columnheader', { name: 'Fokus' })).toBeVisible();
    expect(fokusIn(rowOf('Mads Hansen'))).toBeNull();
    expect(fokusIn(rowOf('Åse Bøgh'))).toBeNull();
  });

  it('shows the Fokus already chosen before the first vurdering', async () => {
    vi.mocked(api.listStaff).mockResolvedValue(STAFF);
    await showOverview(
      overviewOf([{ ...withoutVurderinger(mads), focus: [1] }]),
    );

    expect(screen.getByText('Ingen vurderinger endnu.')).toBeVisible();
    expect(fokusIn(rowOf('Mads Hansen'))).toHaveTextContent(
      'KASØKaren Søgaard',
    );
  });
});

describe('action points in the overview', () => {
  it('shows the latest action points in a column at the end, each on a line of its own with its responsible staff sorted by name', async () => {
    vi.mocked(api.listStaff).mockResolvedValue(STAFF);
    await showOverview(
      overviewOf([{ ...mads, actionPoints: ACTION_POINTS }, aase]),
    );

    const cells = rowOf('Mads Hansen').querySelectorAll('td');
    expect(cells[cells.length - 1]).toContainElement(
      actionPointsIn(rowOf('Mads Hansen')),
    );
    expect(listedIn(rowOf('Mads Hansen'))).toEqual([
      {
        text: 'Ring til forældre om fremmøde',
        staff: ['Karen Søgaard', 'Øste Lund'],
      },
      { text: 'Tal med Søren om praktik', staff: [] },
      { text: 'Følg op på skemaet', staff: ['Bo Ravn'] },
    ]);
    const [first] = within(
      actionPointsIn(rowOf('Mads Hansen')) as HTMLElement,
    ).getAllByRole('list', { name: 'Ansvarlige' });
    // Compact chips: Øste Lund's photo alone, Karen Søgaard's initials.
    expect(first).toHaveTextContent('KASØKaren SøgaardØste Lund');
    expect(actionPointsIn(rowOf('Åse Bøgh'))).toBeNull();
    // The last cell, after Fokus, the graph, the date and the drop marker.
    expect(rowOf('Åse Bøgh').querySelectorAll('td')[4]).toBeEmptyDOMElement();
  });

  it('shows the action points without chips when the file has no staff', async () => {
    await showOverview(overviewOf([{ ...mads, actionPoints: ACTION_POINTS }]));

    expect(listedIn(rowOf('Mads Hansen'))).toEqual(
      ACTION_POINTS.map(({ text }) => ({ text, staff: [] })),
    );
    expect(
      within(rowOf('Mads Hansen')).queryByRole('list', { name: 'Ansvarlige' }),
    ).toBeNull();
  });

  it('keeps the column and its heading when no student has action points', async () => {
    await showOverview(overviewOf([mads, aase]));

    expect(
      screen.getByRole('columnheader', { name: 'Handlinger' }),
    ).toBeVisible();
    expect(screen.queryByRole('list', { name: 'Handlinger' })).toBeNull();
  });

  it('shows Fokus and action points for a student who has not started', async () => {
    vi.mocked(api.listStaff).mockResolvedValue(STAFF);
    await showOverview(
      overviewOf([
        mads,
        {
          ...zenia,
          focus: [3],
          actionPoints: [{ text: 'Send velkomstbrev', staff: [3] }],
        },
      ]),
    );

    const row = rowOf('Zenia Holm');
    expect(row.closest('tbody')).toHaveTextContent('Starter senere');
    expect(fokusIn(row)).toHaveTextContent('AHAnne Holm');
    expect(listedIn(row)).toEqual([
      { text: 'Send velkomstbrev', staff: ['Anne Holm'] },
    ]);
  });

  it('leaves Fokus and the action points as they were when the scale changes', async () => {
    vi.mocked(api.listStaff).mockResolvedValue(STAFF);
    const user = await showOverview(
      overviewOf([{ ...mads, focus: [1, 2], actionPoints: ACTION_POINTS }]),
    );
    const before = {
      fokus: fokusIn(rowOf('Mads Hansen'))?.outerHTML,
      actionPoints: actionPointsIn(rowOf('Mads Hansen'))?.outerHTML,
    };
    expect(before.fokus).toContain('Karen Søgaard');
    expect(before.actionPoints).toContain('Følg op på skemaet');

    await user.click(
      within(
        screen.getByRole('radiogroup', { name: 'Vis farver for' }),
      ).getByRole('radio', { name: 'Parathed' }),
    );

    expect(screen.getByRole('table')).toHaveAccessibleName(
      'Overblik over parathed',
    );
    expect({
      fokus: fokusIn(rowOf('Mads Hansen'))?.outerHTML,
      actionPoints: actionPointsIn(rowOf('Mads Hansen'))?.outerHTML,
    }).toEqual(before);
  });

  it('opens the history from an action point or an avatar, and goes back to the row', async () => {
    vi.mocked(api.listStaff).mockResolvedValue(STAFF);
    vi.mocked(api.studentHistory).mockResolvedValue({
      student: {
        id: 1,
        name: 'Mads Hansen',
        start: { term: 'august', year: 2025 },
        semester: 3,
        archivedOn: null,
        current: true,
        focus: [],
      },
      entries: [],
      period: LAST_YEAR,
      today: '2026-12-09',
    });
    const user = await showOverview(
      overviewOf([{ ...mads, focus: [2], actionPoints: ACTION_POINTS }, aase]),
    );

    await user.click(
      within(rowOf('Mads Hansen')).getByText('Følg op på skemaet'),
    );
    await screen.findByRole('heading', { level: 1, name: 'Mads Hansen' });
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));
    await screen.findByRole('heading', { level: 1, name: 'Overblik' });
    expect(screen.getByRole('button', { name: 'Mads Hansen' })).toHaveFocus();

    await user.click(
      within(fokusIn(rowOf('Mads Hansen')) as HTMLElement).getByTitle(
        'Bo Ravn',
      ),
    );
    await screen.findByRole('heading', { level: 1, name: 'Mads Hansen' });
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));
    await screen.findByRole('heading', { level: 1, name: 'Overblik' });
    expect(screen.getByRole('button', { name: 'Mads Hansen' })).toHaveFocus();
  });

  it('shows what changed since, the next time the overview opens', async () => {
    vi.mocked(api.listStaff).mockResolvedValue([karen, boRavn]);
    const user = await showOverview(overviewOf([{ ...mads, focus: [1, 2] }]));
    expect(actionPointsIn(rowOf('Mads Hansen'))).toBeNull();

    // On Gennemgang an action point is typed with Karen and Bo responsible;
    // then Karen is renamed and Bo deleted under Medarbejdere.
    vi.mocked(api.overview).mockResolvedValue(
      overviewOf([
        {
          ...mads,
          focus: [1],
          actionPoints: [{ text: 'Ring hjem', staff: [1] }],
        },
      ]),
    );
    vi.mocked(api.listStaff).mockResolvedValue([
      { ...karen, name: 'Karen Holst' },
    ]);
    await user.click(screen.getByRole('button', { name: 'Elever' }));
    await screen.findByRole('heading', { level: 1, name: 'Elever' });
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    await screen.findByRole('heading', { level: 1, name: 'Overblik' });

    expect(await screen.findByText('Ring hjem')).toBeVisible();
    expect(listedIn(rowOf('Mads Hansen'))).toEqual([
      { text: 'Ring hjem', staff: ['Karen Holst'] },
    ]);
    expect(fokusIn(rowOf('Mads Hansen'))).toHaveTextContent('KASØKaren Holst');
    expect(api.overview).toHaveBeenCalledTimes(2);
  });
});

describe('switching the overview between Trivsel and Parathed', () => {
  const toggle = () =>
    screen.getByRole('radiogroup', { name: 'Vis farver for' });

  it('starts on Trivsel and switches without reading again', async () => {
    const user = await showOverview(overviewOf([mads, aase]));

    expect(
      within(toggle()).getByRole('radio', { name: 'Trivsel' }),
    ).toBeChecked();
    await user.click(within(toggle()).getByRole('radio', { name: 'Parathed' }));

    expect(
      screen.getByRole('table', { name: 'Overblik over parathed' }),
    ).toBeVisible();
    expect(swatchesIn(rowOf('Mads Hansen'))).toEqual([
      'Parathed: Grøn, 10. marts 2026',
      'Parathed: Grøn, 12. august 2026',
      'Parathed: Ingen farve, 9. december 2026',
    ]);
    expect(within(rowOf('Mads Hansen')).queryByText('Faldet')).toBeNull();
    expect(
      within(rowOf('Åse Bøgh')).getByTitle(
        'Paratheden er faldet fra Gul til Rød',
      ),
    ).toBeVisible();
    expect(api.overview).toHaveBeenCalledTimes(1);
  });

  it('keeps the scale across a visit to a history', async () => {
    vi.mocked(api.studentHistory).mockResolvedValue({
      student: {
        id: 1,
        name: 'Mads Hansen',
        start: { term: 'august', year: 2025 },
        semester: 3,
        archivedOn: null,
        current: true,
        focus: [],
      },
      entries: [],
      period: LAST_YEAR,
      today: '2026-12-09',
    });
    const user = await showOverview(overviewOf([mads, aase]));
    await user.click(within(toggle()).getByRole('radio', { name: 'Parathed' }));

    await user.click(screen.getByRole('button', { name: 'Mads Hansen' }));
    await screen.findByRole('heading', { level: 1, name: 'Mads Hansen' });
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));

    expect(
      await screen.findByRole('table', { name: 'Overblik over parathed' }),
    ).toBeVisible();
    expect(
      within(toggle()).getByRole('radio', { name: 'Parathed' }),
    ).toBeChecked();
  });

  it('says when no student has a colour on the scale shown', async () => {
    const user = await showOverview(
      overviewOf([
        student(1, 'Mads Hansen', 3, swatches(['green', 'red', 'none'])),
      ]),
    );
    expect(screen.queryByText(/Ingen elever har fået en farve/)).toBeNull();

    await user.click(within(toggle()).getByRole('radio', { name: 'Parathed' }));

    expect(
      screen.getByText(
        'Ingen elever har fået en farve for parathed i de seneste 12 måneder.',
      ),
    ).toBeVisible();
  });
});

describe('an overview without reviews or students', () => {
  it('lists the students with empty graphs before the first vurdering', async () => {
    await showOverview(overviewOf([mads, zenia].map(withoutVurderinger)));

    expect(screen.getByText('Ingen vurderinger endnu.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Mads Hansen' })).toBeVisible();
    expect(
      within(screen.getByRole('table')).queryAllByRole('img'),
    ).toHaveLength(0);
    expect(
      screen.getAllByRole('columnheader').map((header) => header.textContent),
    ).toEqual(['Elev', 'Fokus', 'Seneste vurdering', 'Handlinger']);
    // The toggle is there with the table, with nothing to switch yet.
    expect(
      screen.getByRole('radiogroup', { name: 'Vis farver for' }),
    ).toBeVisible();
    expect(screen.queryByText(/Ingen elever har fået en farve/)).toBeNull();
  });

  it('says nothing about vurderinger once a student has one', async () => {
    await showOverview(overviewOf([withoutVurderinger(mads), bo]));

    expect(screen.queryByText('Ingen vurderinger endnu.')).toBeNull();
  });

  it('says there are no students yet and leads to Elever', async () => {
    const user = await showOverview(overviewOf([]));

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

describe('when the staff list cannot be read with the overview', () => {
  it('shows the read problem and no table, and tries again', async () => {
    vi.mocked(api.overview).mockResolvedValue(
      overviewOf([{ ...mads, focus: [1] }]),
    );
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
    await screen.findByRole('heading', { level: 1, name: 'Gennemgang' });
    vi.mocked(api.listStaff).mockRejectedValue(new api.ApiError('cannotOpen'));
    await user.click(screen.getByRole('button', { name: 'Overblik' }));

    expect(await screen.findByText(/kan ikke læse overblikket/)).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByRole('button', { name: 'Prøv igen' })).toBeVisible();

    vi.mocked(api.listStaff).mockResolvedValue([karen]);
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));
    expect(await screen.findByRole('table')).toBeVisible();
    expect(fokusIn(rowOf('Mads Hansen'))).toHaveTextContent(
      'KASØKaren Søgaard',
    );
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
