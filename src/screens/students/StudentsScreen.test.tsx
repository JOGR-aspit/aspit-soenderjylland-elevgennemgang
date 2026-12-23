import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as api from '../../api';
import type { StaffMember, StartTerm, Student, StudentList } from '../../api';
import { MainShell } from '../MainShell';

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api')>();
  return {
    ...actual,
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
    listStudents: vi.fn(),
    addStudent: vi.fn(),
    updateStudent: vi.fn(),
    archiveStudent: vi.fn(),
    restoreStudent: vi.fn(),
    listStaff: vi.fn(() => Promise.resolve([])),
    setFocus: vi.fn(() => Promise.resolve()),
  };
});

const august = (year: number): StartTerm => ({ term: 'august', year });
const january = (year: number): StartTerm => ({ term: 'january', year });

let nextId = 1;
/** A current student, or a former one when `archivedOn` is given. */
function student(
  name: string,
  start: StartTerm,
  semester: number | null,
  archivedOn?: string,
  focus: number[] = [],
): Student {
  const id = nextId++;
  return archivedOn === undefined
    ? { id, name, start, semester, current: true, archivedOn: null, focus }
    : { id, name, start, semester, current: false, archivedOn, focus };
}

function studentList(current: Student[], former: Student[] = []): StudentList {
  return {
    current,
    former,
    startTerms: { suggested: august(2026), firstYear: 2000, lastYear: 2027 },
  };
}

const file = {
  path: 'C:\\Users\\lærer\\elevgennemgang.sqlite',
  fileName: 'elevgennemgang.sqlite',
  backupProblem: null,
};

/** The app opens on Gennemgang; the user chooses Elever. */
async function showStudents(list: StudentList) {
  vi.mocked(api.listStudents).mockResolvedValue(list);
  const user = userEvent.setup();
  render(
    <MainShell
      version="0.3.0"
      database={file}
      theme="light"
      onThemeChange={vi.fn()}
      onUseAnotherFile={vi.fn()}
    />,
  );
  await user.click(await screen.findByRole('button', { name: 'Elever' }));
  return user;
}

/** The text of each row in a group, in the order shown. */
function rowsIn(group: HTMLElement) {
  return within(group)
    .getAllByRole('listitem')
    .map((row) => row.textContent);
}

function rowOf(name: string) {
  const row = screen
    .getAllByRole('listitem')
    .find((item) => item.textContent.startsWith(name));
  if (!row) throw new Error(`no row for ${name}`);
  return row;
}

function buttonIn(name: string, label: string) {
  return within(rowOf(name)).getByRole('button', { name: label });
}

async function openAddDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Tilføj elev' }));
  return screen.getByRole('dialog', { name: 'Tilføj elev' });
}

function startIn(dialog: HTMLElement) {
  const months = within(dialog).getByRole('radiogroup', { name: 'Måned' });
  const checked = within(months)
    .getAllByRole('radio')
    .find((radio) => (radio as HTMLInputElement).checked);
  const year = within(dialog).getByRole('combobox', { name: 'År' });
  return `${checked?.getAttribute('value') ?? ''} ${(year as HTMLSelectElement).value}`;
}

beforeEach(() => {
  nextId = 1;
});

describe('the student list', () => {
  it('shows Elever as the current place in the navigation', async () => {
    await showStudents(studentList([]));

    const nav = await screen.findByRole('navigation', { name: 'Hovedmenu' });
    expect(within(nav).getByRole('button', { name: 'Elever' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Elever' }),
    ).toBeVisible();
  });

  it('groups current students by semester, semester 1 first, and students who start later last', async () => {
    await showStudents(
      studentList([
        student('Søren Lund', august(2025), 3),
        student('Ny Elev', august(2027), null),
        student('Bo Berg', august(2026), 1),
      ]),
    );

    await screen.findByRole('region', { name: '1. semester' });
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(['1. semester', '3. semester', 'Starter senere']);
    expect(
      rowsIn(screen.getByRole('region', { name: '1. semester' }))[0],
    ).toMatch(/^Bo BergStartede august 2026/);
    expect(
      rowsIn(screen.getByRole('region', { name: 'Starter senere' }))[0],
    ).toMatch(/^Ny ElevStarter august 2027/);
  });

  it('sorts names the Danish way, with Æ, Ø and Å after Z', async () => {
    await showStudents(
      studentList([
        student('Åse Holm', january(2025), 4),
        student('Ærø Dam', january(2025), 4),
        student('Zenia Berg', january(2025), 4),
        student('Øjvind Krag', january(2025), 4),
        student('Anna Smed', january(2025), 4),
      ]),
    );

    const group = await screen.findByRole('region', { name: '4. semester' });
    expect(rowsIn(group).map((row) => row.split('Startede')[0])).toEqual([
      'Anna Smed',
      'Zenia Berg',
      'Ærø Dam',
      'Øjvind Krag',
      'Åse Holm',
    ]);
  });

  it('says so when there are no students yet', async () => {
    await showStudents(studentList([]));

    expect(await screen.findByText('Ingen elever endnu')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Tilføj elev' })).toBeVisible();
  });

  it('shows a problem when the list cannot be read, and tries again', async () => {
    vi.mocked(api.listStudents).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    const user = await showStudents(
      studentList([student('Bo Berg', august(2026), 1)]),
    );

    expect(
      await screen.findByText(
        'Elevgennemgang kan ikke læse elevlisten fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText('C:\\Users\\lærer\\elevgennemgang.sqlite'),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    expect(
      await screen.findByRole('region', { name: '1. semester' }),
    ).toBeVisible();
    // The button that had focus is gone with the problem.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Elever' }),
    ).toHaveFocus();
  });
});

describe('adding students', () => {
  it('starts in the current term and keeps the form open for the next student', async () => {
    const user = await showStudents(studentList([]));
    const mads = student('Mads Hansen', january(2025), 4);
    const peter = student('Peter Jensen', january(2025), 4);
    vi.mocked(api.addStudent)
      .mockResolvedValueOnce({ outcome: 'saved', list: studentList([mads]) })
      .mockResolvedValueOnce({
        outcome: 'saved',
        list: studentList([mads, peter]),
      });

    const dialog = await openAddDialog(user);
    const name = within(dialog).getByRole('textbox', { name: 'Navn' });
    expect(name).toHaveFocus();
    expect(startIn(dialog)).toBe('august 2026');

    await user.click(within(dialog).getByRole('radio', { name: 'Januar' }));
    await user.selectOptions(
      within(dialog).getByRole('combobox', { name: 'År' }),
      '2025',
    );
    await user.type(name, 'Mads Hansen{Enter}');

    expect(api.addStudent).toHaveBeenLastCalledWith(
      { name: 'Mads Hansen', start: january(2025) },
      { allowSameName: false },
    );
    expect(
      await within(dialog).findByText('Mads Hansen er tilføjet.'),
    ).toBeVisible();
    expect(name).toHaveValue('');
    expect(name).toHaveFocus();
    expect(startIn(dialog)).toBe('january 2025');

    await user.type(name, 'Peter Jensen{Enter}');
    expect(api.addStudent).toHaveBeenLastCalledWith(
      { name: 'Peter Jensen', start: january(2025) },
      { allowSameName: false },
    );
    expect(
      await within(dialog).findByText('Peter Jensen er tilføjet.'),
    ).toBeVisible();

    await user.click(within(dialog).getByRole('button', { name: 'Luk' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      rowsIn(screen.getByRole('region', { name: '4. semester' })),
    ).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Tilføj elev' })).toHaveFocus();
  });

  it('closes with Escape', async () => {
    const user = await showStudents(studentList([]));
    await openAddDialog(user);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the problem with the name under the field', async () => {
    const user = await showStudents(studentList([]));
    vi.mocked(api.addStudent)
      .mockResolvedValueOnce({
        outcome: 'invalidName',
        problem: 'missing',
        maxChars: 100,
      })
      .mockResolvedValueOnce({
        outcome: 'invalidName',
        problem: 'tooLong',
        maxChars: 100,
      });
    const dialog = await openAddDialog(user);
    const name = within(dialog).getByRole('textbox', { name: 'Navn' });

    await user.click(within(dialog).getByRole('button', { name: 'Gem' }));
    expect(name).toHaveAccessibleDescription('Skriv elevens navn.');
    expect(name).toBeInvalid();

    await user.type(name, 'x'.repeat(101));
    expect(name).not.toBeInvalid();
    await user.keyboard('{Enter}');
    expect(name).toHaveAccessibleDescription(
      'Navnet er for langt. Det må højst være 100 tegn.',
    );
    expect(screen.getByRole('dialog')).toBeVisible();
  });

  it('warns about a name another student has, and saves it when the user says so', async () => {
    const user = await showStudents(studentList([]));
    const second = student('Mads Hansen', august(2026), 1);
    vi.mocked(api.addStudent)
      .mockResolvedValueOnce({
        outcome: 'sameName',
        others: [student('Mads Hansen', august(2024), 5)],
      })
      .mockResolvedValueOnce({ outcome: 'saved', list: studentList([second]) });
    const dialog = await openAddDialog(user);

    await user.type(
      within(dialog).getByRole('textbox', { name: 'Navn' }),
      'mads hansen{Enter}',
    );

    // The other student is named as stored, which is how the staff know them.
    expect(
      await within(dialog).findByText(
        'Der er allerede en elev, der hedder Mads Hansen. Eleven startede august 2024.',
      ),
    ).toBeVisible();
    await user.click(
      within(dialog).getByRole('button', { name: 'Gem alligevel' }),
    );

    expect(api.addStudent).toHaveBeenLastCalledWith(
      { name: 'mads hansen', start: august(2026) },
      { allowSameName: true },
    );
    expect(
      await within(dialog).findByText('mads hansen er tilføjet.'),
    ).toBeVisible();
  });

  it('drops the warning when the name changes', async () => {
    const user = await showStudents(studentList([]));
    vi.mocked(api.addStudent).mockResolvedValueOnce({
      outcome: 'sameName',
      others: [
        student('Mads Hansen', august(2024), 5),
        student('Mads Hansen', january(2025), 4, '2026-06-20'),
      ],
    });
    const dialog = await openAddDialog(user);
    const name = within(dialog).getByRole('textbox', { name: 'Navn' });

    await user.type(name, 'Mads Hansen{Enter}');
    expect(
      await within(dialog).findByText(
        'Der er allerede 2 elever, der hedder Mads Hansen. De startede august 2024 og januar 2025.',
      ),
    ).toBeVisible();
    await user.type(name, ' Bø');

    expect(
      within(dialog).queryByText(/Der er allerede/),
    ).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Gem' })).toBeVisible();
  });
});

describe('changing a student', () => {
  it('saves a new name and start term, and keeps focus on the student', async () => {
    const mads = student('Mads Hansen', august(2025), 3);
    const user = await showStudents(studentList([mads]));
    vi.mocked(api.updateStudent).mockResolvedValue({
      outcome: 'saved',
      list: studentList([
        { ...mads, name: 'Mads Hansen-Bø', start: january(2026), semester: 2 },
      ]),
    });

    await user.click(
      await screen.findByRole('button', {
        name: 'Redigér',
        description: 'Mads Hansen',
      }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Redigér elev' });
    const name = within(dialog).getByRole('textbox', { name: 'Navn' });
    expect(name).toHaveValue('Mads Hansen');
    expect(startIn(dialog)).toBe('august 2025');

    await user.type(name, '-Bø');
    await user.click(within(dialog).getByRole('radio', { name: 'Januar' }));
    await user.selectOptions(
      within(dialog).getByRole('combobox', { name: 'År' }),
      '2026',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Gem' }));

    expect(api.updateStudent).toHaveBeenCalledWith(
      mads.id,
      { name: 'Mads Hansen-Bø', start: january(2026) },
      { allowSameName: false },
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const group = await screen.findByRole('region', { name: '2. semester' });
    expect(rowsIn(group)[0]).toMatch(/^Mads Hansen-BøStartede januar 2026/);
    expect(buttonIn('Mads Hansen-Bø', 'Redigér')).toHaveFocus();
  });
});

describe('changing a student', () => {
  it("offers the student's own start year even when it is outside the usual years", async () => {
    // A start year after "next year" happens when the computer's clock was
    // set back after the student was added.
    const later = student('Alma Vestergaard', august(2029), null);
    const user = await showStudents(studentList([later]));

    await user.click(
      await screen.findByRole('button', {
        name: 'Redigér',
        description: 'Alma Vestergaard',
      }),
    );

    const dialog = screen.getByRole('dialog', { name: 'Redigér elev' });
    expect(startIn(dialog)).toBe('august 2029');
    expect(
      within(dialog).getByRole('option', { name: '2029' }),
    ).toBeInTheDocument();
  });
});

describe('former students', () => {
  it('moves a student to the former students at once, and back again', async () => {
    const mads = student('Mads Hansen', august(2025), 3);
    const bo = student('Bo Berg', august(2025), 3);
    const formerMads: Student = {
      ...mads,
      archivedOn: '2026-12-09',
      current: false,
    };
    const user = await showStudents(studentList([mads, bo]));
    vi.mocked(api.archiveStudent).mockResolvedValue(
      studentList([bo], [formerMads]),
    );
    vi.mocked(api.restoreStudent).mockResolvedValue(studentList([mads, bo]));

    await user.click(
      await screen.findByRole('button', {
        name: 'Flyt til tidligere elever',
        description: 'Mads Hansen',
      }),
    );

    expect(api.archiveStudent).toHaveBeenCalledWith(mads.id);
    expect(
      await screen.findByText('Mads Hansen er flyttet til tidligere elever.'),
    ).toBeVisible();
    expect(rowsIn(screen.getByRole('region', { name: '3. semester' }))).toEqual(
      [expect.stringMatching(/^Bo Berg/)],
    );
    expect(buttonIn('Bo Berg', 'Flyt til tidligere elever')).toHaveFocus();
    expect(
      screen.queryByRole('region', { name: 'Tidligere elever' }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('checkbox', { name: 'Vis tidligere elever' }),
    );
    const former = screen.getByRole('region', { name: 'Tidligere elever' });
    expect(rowsIn(former)).toEqual([
      expect.stringMatching(
        /^Mads HansenStartede august 2025Tidligere elev siden 09-12-2026/,
      ),
    ]);

    await user.click(
      within(former).getByRole('button', { name: 'Flyt tilbage' }),
    );

    expect(api.restoreStudent).toHaveBeenCalledWith(mads.id);
    expect(
      await screen.findByText(
        'Mads Hansen er flyttet tilbage til de nuværende elever.',
      ),
    ).toBeVisible();
    expect(
      rowsIn(screen.getByRole('region', { name: '3. semester' })),
    ).toHaveLength(2);
    expect(within(former).getByText('Ingen tidligere elever')).toBeVisible();
  });
});

describe('when saving fails', () => {
  it('keeps the form and what was typed, and says nothing was saved', async () => {
    const user = await showStudents(studentList([]));
    const mads = student('Mads Hansen', august(2026), 1);
    vi.mocked(api.addStudent)
      .mockRejectedValueOnce(new api.ApiError('cannotWrite'))
      .mockResolvedValueOnce({ outcome: 'saved', list: studentList([mads]) });
    const dialog = await openAddDialog(user);
    const name = within(dialog).getByRole('textbox', { name: 'Navn' });

    await user.type(name, 'Mads Hansen{Enter}');

    expect(
      await within(dialog).findByText(
        'Elevgennemgang kan ikke gemme i filen. Eleven er ikke gemt endnu. Vælg Gem for at prøve igen.',
      ),
    ).toBeVisible();
    expect(name).toHaveValue('Mads Hansen');
    expect(screen.getByText('Ikke gemt')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Elevgennemgang kan ikke gemme i filen. Det, du har skrevet, er ikke gemt endnu. Lad programmet stå åbent, og vælg Prøv igen.',
      ),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Gem' }));

    expect(
      await within(dialog).findByText('Mads Hansen er tilføjet.'),
    ).toBeVisible();
    expect(screen.getByText('Gemt')).toBeInTheDocument();
    expect(
      screen.queryByText(/Lad programmet stå åbent/),
    ).not.toBeInTheDocument();
  });

  it('tries a failed move again from the banner', async () => {
    const mads = student('Mads Hansen', august(2025), 3);
    const user = await showStudents(studentList([mads]));
    vi.mocked(api.archiveStudent)
      .mockRejectedValueOnce(new api.ApiError('cannotWrite'))
      .mockResolvedValueOnce(
        studentList(
          [],
          [{ ...mads, archivedOn: '2026-12-09', current: false }],
        ),
      );

    await user.click(
      await screen.findByRole('button', { name: 'Flyt til tidligere elever' }),
    );
    expect(await screen.findByText('Ikke gemt')).toBeInTheDocument();
    expect(rowOf('Mads Hansen')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    expect(api.archiveStudent).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('Gemt')).toBeInTheDocument();
    expect(screen.getByText('Ingen nuværende elever')).toBeVisible();
  });
});

const staffMember = (id: number, name: string, initials: string) => ({
  id,
  name,
  initials,
  photo: null,
});
const karen: StaffMember = staffMember(1, 'Karen Søgaard', 'KASØ');
const bo: StaffMember = staffMember(2, 'Bo Ravn', 'BORA');
const lene: StaffMember = staffMember(3, 'Lene Dahl', 'LEDA');
const ole: StaffMember = staffMember(4, 'Ole Bak', 'OLBA');

describe('Fokus', () => {
  beforeEach(() => {
    vi.mocked(api.setFocus).mockClear();
  });

  it("shows each student's Fokus, current and former, sorted by name", async () => {
    vi.mocked(api.listStaff).mockResolvedValue([karen, bo, lene]);
    const user = await showStudents(
      studentList(
        [student('Mads Hansen', august(2025), 3, undefined, [1, 2])],
        [student('Laura Due', january(2023), 8, '2026-11-02', [3])],
      ),
    );
    await user.click(screen.getByLabelText('Vis tidligere elever'));

    expect(
      within(rowOf('Mads Hansen')).getByRole('button', {
        name: 'Fokus: Bo Ravn og Karen Søgaard',
      }),
    ).toHaveTextContent(/FokusBORA.*KASØ/);
    expect(
      within(rowOf('Laura Due')).getByRole('button', {
        name: 'Fokus: Lene Dahl',
      }),
    ).toBeVisible();
  });

  it('tells two staff with the same name apart by their initials in the picker', async () => {
    const otherKaren = staffMember(5, 'Karen Søgaard', 'KASG');
    vi.mocked(api.listStaff).mockResolvedValue([karen, otherKaren, bo]);
    const user = await showStudents(
      studentList([student('Mads Hansen', august(2025), 3)]),
    );

    await user.click(
      within(rowOf('Mads Hansen')).getByRole('button', { name: /^Fokus/ }),
    );

    const picker = screen.getByRole('dialog', { name: 'Fokus på Mads Hansen' });
    for (const name of [
      'Bo Ravn',
      'Karen Søgaard (KASØ)',
      'Karen Søgaard (KASG)',
    ]) {
      expect(within(picker).getByRole('checkbox', { name })).toBeVisible();
    }
    await user.click(
      within(picker).getByRole('checkbox', { name: 'Karen Søgaard (KASG)' }),
    );
    await waitFor(() => {
      expect(api.setFocus).toHaveBeenCalledWith(expect.any(Number), [5]);
    });
  });

  it('opens the picker, saves each tick at once, and goes back to the button', async () => {
    vi.mocked(api.listStaff).mockResolvedValue([karen, bo]);
    const user = await showStudents(
      studentList([student('Mads Hansen', august(2025), 3, undefined, [1])]),
    );
    const button = within(rowOf('Mads Hansen')).getByRole('button', {
      name: /^Fokus/,
    });

    await user.click(button);
    const picker = screen.getByRole('dialog', { name: 'Fokus på Mads Hansen' });
    const boBox = within(picker).getByRole('checkbox', { name: 'Bo Ravn' });
    expect(boBox).toHaveFocus();
    expect(
      within(picker).getByRole('checkbox', { name: 'Karen Søgaard' }),
    ).toBeChecked();

    await user.keyboard(' ');
    expect(api.setFocus).toHaveBeenLastCalledWith(1, [1, 2]);
    expect(boBox).toBeChecked();
    await user.click(
      within(picker).getByRole('checkbox', { name: 'Karen Søgaard' }),
    );
    expect(api.setFocus).toHaveBeenLastCalledWith(1, [2]);

    await user.click(within(picker).getByRole('button', { name: 'Luk' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const after = within(rowOf('Mads Hansen')).getByRole('button', {
      name: 'Fokus: Bo Ravn',
    });
    expect(after).toHaveFocus();
  });

  it('says that no one is chosen, and how to add staff when there are none', async () => {
    vi.mocked(api.listStaff).mockResolvedValue([]);
    const user = await showStudents(
      studentList([student('Mads Hansen', august(2025), 3)]),
    );
    const button = within(rowOf('Mads Hansen')).getByRole('button', {
      name: 'Fokus: ingen valgt',
    });
    expect(button).toHaveTextContent('Ingen fokus');

    await user.click(button);

    expect(
      within(screen.getByRole('dialog')).getByText(
        /Der er ingen medarbejdere endnu\. Du tilføjer dem under Indstillinger, Medarbejdere\./,
      ),
    ).toBeVisible();
  });

  it('shows the first three chips and the number of the rest, and names everyone', async () => {
    vi.mocked(api.listStaff).mockResolvedValue([karen, bo, lene, ole]);
    await showStudents(
      studentList([
        student('Mads Hansen', august(2025), 3, undefined, [1, 2, 3, 4]),
      ]),
    );

    const button = within(rowOf('Mads Hansen')).getByRole('button', {
      name: 'Fokus: Bo Ravn, Karen Søgaard, Lene Dahl og Ole Bak',
    });
    expect(button).toHaveTextContent('+1');
    expect(button).not.toHaveTextContent('OLBA');
  });

  it('keeps a tick on screen when an earlier move answers with the list from before it', async () => {
    vi.mocked(api.listStaff).mockResolvedValue([karen]);
    const mads = student('Mads Hansen', august(2025), 3);
    const peter = student('Peter Jensen', august(2025), 3);
    const user = await showStudents(studentList([mads, peter]));
    let answerMove: (list: StudentList) => void = () => undefined;
    vi.mocked(api.archiveStudent).mockReturnValueOnce(
      new Promise((resolve) => {
        answerMove = resolve;
      }),
    );
    await user.click(buttonIn('Peter Jensen', 'Flyt til tidligere elever'));

    await user.click(
      within(rowOf('Mads Hansen')).getByRole('button', { name: /^Fokus/ }),
    );
    await user.keyboard(' ');
    await user.keyboard('{Escape}');
    answerMove(
      studentList(
        [mads],
        [{ ...peter, current: false, archivedOn: '2026-12-09' }],
      ),
    );

    await waitFor(() => {
      expect(screen.queryByText('Peter Jensen')).toBeNull();
    });
    expect(
      within(rowOf('Mads Hansen')).getByRole('button', { name: /^Fokus/ }),
    ).toHaveAccessibleName('Fokus: Karen Søgaard');
    await waitFor(() => {
      expect(api.setFocus).toHaveBeenCalledWith(mads.id, [1]);
    });
  });

  it('keeps the tick and shows the save banner when Fokus cannot be saved', async () => {
    vi.mocked(api.listStaff).mockResolvedValue([karen]);
    vi.mocked(api.setFocus).mockRejectedValueOnce(
      new api.ApiError('cannotWrite'),
    );
    const user = await showStudents(
      studentList([student('Mads Hansen', august(2025), 3)]),
    );
    await user.click(
      within(rowOf('Mads Hansen')).getByRole('button', { name: /^Fokus/ }),
    );

    await user.keyboard(' ');

    expect(await screen.findByText('Ikke gemt')).toBeVisible();
    expect(
      within(screen.getByRole('dialog')).getByRole('checkbox', {
        name: 'Karen Søgaard',
      }),
    ).toBeChecked();
  });
});
