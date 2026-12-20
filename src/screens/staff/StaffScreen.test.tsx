import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as api from '../../api';
import type {
  Entry,
  ReviewPage,
  StaffMember,
  Student,
  StudentList,
} from '../../api';
import { colours } from '../../test/fixtures';
import { MainShell } from '../MainShell';

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api')>();
  return {
    ...actual,
    reviewPage: vi.fn(),
    startReview: vi.fn(),
    saveEntry: vi.fn(),
    onWindowClose: vi.fn(() => Promise.resolve(() => undefined)),
    listStudents: vi.fn(() => Promise.resolve(studentList([]))),
    studentHistory: vi.fn(),
    listStaff: vi.fn(),
    addStaff: vi.fn(),
    updateStaff: vi.fn(),
    pickPicturePath: vi.fn(),
    setStaffPhoto: vi.fn(),
    removeStaffPhoto: vi.fn(),
    staffDeletionWarning: vi.fn(),
    deleteStaff: vi.fn(),
  };
});

function studentList(current: Student[]): StudentList {
  return {
    current,
    former: [],
    startTerms: {
      suggested: { term: 'august', year: 2026 },
      firstYear: 2000,
      lastYear: 2027,
    },
  };
}

const NO_REVIEW: ReviewPage = {
  today: '2026-12-09',
  latest: null,
  earliestStartDate: null,
  canStart: true,
  limits: { textMaxChars: 2000, actionPointMaxChars: 300 },
};

/** A review of Mads and Åse, neither with an entry yet. */
const REVIEW: ReviewPage = {
  ...NO_REVIEW,
  latest: {
    review: {
      id: 1,
      heldOn: '2026-12-09',
      earliestDate: null,
      students: [1, 2].map((id) => ({
        id,
        name: id === 1 ? 'Mads Hansen' : 'Åse Bøgh',
        semester: 3,
        colours: colours(null),
        lacksWellbeing: false,
        rated: false,
      })),
      progress: { coloured: 0, total: 2, complete: false },
    },
    entries: [1, 2].map((studentId) => ({
      studentId,
      entry: null,
      previous: null,
      strip: [],
      focus: [],
    })),
  },
};

function member(
  id: number,
  name: string,
  initials: string,
  photo: string | null = null,
): StaffMember {
  return { id, name, initials, photo };
}

/** The start of a base64 JPEG, as the core sends a photo. */
const PHOTO = '/9j/4AAQSkZJRgABAQ';

const karen = member(1, 'Karen Søgaard', 'KASØ');
const bo = member(2, 'Bo Berg', 'BB');

async function showApp(staff: StaffMember[] = [], page = NO_REVIEW) {
  vi.mocked(api.reviewPage).mockResolvedValue(page);
  vi.mocked(api.listStaff).mockResolvedValue(staff);
  vi.mocked(api.saveEntry).mockImplementation(() =>
    Promise.resolve(REVIEW.latest?.review ?? Promise.reject(new Error())),
  );
  const user = userEvent.setup();
  render(
    <MainShell
      database={{
        path: 'C:\\elevgennemgang.sqlite',
        fileName: 'elevgennemgang.sqlite',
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

type User = Awaited<ReturnType<typeof showApp>>;

/** Opens the staff list from the settings menu. jsdom has no popover API,
 * so the menu's panel counts as hidden. */
async function openStaff(user: User) {
  await user.click(
    screen.getByRole('button', { name: 'Medarbejdere', hidden: true }),
  );
  return screen.findByRole('heading', { level: 1, name: 'Medarbejdere' });
}

async function showStaff(staff: StaffMember[]) {
  const user = await showApp(staff);
  await openStaff(user);
  return user;
}

const rows = () =>
  within(screen.getByRole('list', { name: 'Medarbejdere' })).getAllByRole(
    'listitem',
  );

function rowOf(name: string) {
  const row = rows().find((item) => item.textContent.includes(name));
  if (!row) throw new Error(`no row for ${name}`);
  return row;
}

const settingsButton = () =>
  screen.getByRole('button', { name: 'Indstillinger' });

async function openAddDialog(user: User) {
  await user.click(screen.getByRole('button', { name: 'Tilføj medarbejder' }));
  return screen.getByRole('dialog', { name: 'Tilføj medarbejder' });
}

const nameField = (dialog: HTMLElement) =>
  within(dialog).getByRole('textbox', { name: 'Navn' });
const initialsField = (dialog: HTMLElement) =>
  within(dialog).getByRole('textbox', { name: 'Initialer' });

beforeEach(() => {
  vi.mocked(api.addStaff).mockReset();
  vi.mocked(api.updateStaff).mockReset();
  vi.mocked(api.pickPicturePath).mockReset();
  vi.mocked(api.setStaffPhoto).mockReset();
  vi.mocked(api.removeStaffPhoto).mockReset();
});

/** Mads as Elever and his history show him, with Karen as Fokus. */
const MADS: Student = {
  id: 1,
  name: 'Mads Hansen',
  start: { term: 'august', year: 2025 },
  semester: 3,
  current: true,
  archivedOn: null,
  focus: [1],
};

/** Mads's entry, with Karen responsible for its action point. */
const MADS_ENTRY: Entry = {
  wellbeing: { colour: 'green', text: '' },
  readiness: { colour: null, text: '' },
  actionPoints: [{ text: 'Ring til mor', staff: [1] }],
};

/** The review, with Karen as Mads's Fokus and responsible for his action
 * point. */
const WITH_KAREN: ReviewPage = {
  ...REVIEW,
  latest: REVIEW.latest && {
    ...REVIEW.latest,
    entries: REVIEW.latest.entries.map((each) =>
      each.studentId === 1 ? { ...each, entry: MADS_ENTRY, focus: [1] } : each,
    ),
  },
};

/** The avatar's picture in a row, if it shows a photo. */
const photoIn = (row: HTMLElement) => row.querySelector('img');

describe('the staff list', () => {
  it('opens from Indstillinger in place of the screen, which the navigation still marks', async () => {
    const user = await showApp([karen]);

    const heading = await openStaff(user);

    expect(heading).toHaveFocus();
    const nav = screen.getByRole('navigation', { name: 'Hovedmenu' });
    expect(
      within(nav).getByRole('button', { name: 'Gennemgang' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      screen.queryByRole('heading', { level: 1, name: 'Gennemgang' }),
    ).toBeNull();
  });

  it('goes back with Tilbage to the screen it came from, with focus on Indstillinger', async () => {
    const user = await showApp([karen]);
    await user.click(screen.getByRole('button', { name: 'Elever' }));
    await screen.findByRole('heading', { level: 1, name: 'Elever' });
    await openStaff(user);

    await user.click(screen.getByRole('button', { name: 'Tilbage' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Elever' }),
    ).toBeVisible();
    expect(settingsButton()).toHaveFocus();
  });

  it('goes back with Escape', async () => {
    const user = await showStaff([karen]);

    await user.keyboard('{Escape}');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Gennemgang' }),
    ).toBeVisible();
    expect(settingsButton()).toHaveFocus();
  });

  it('saves what was typed first, and the review comes back at the same student with it', async () => {
    const user = await showApp([karen], REVIEW);
    await user.click(screen.getByRole('button', { name: /^Åse Bøgh/ }));
    await user.keyboard('Trives.');

    await openStaff(user);
    expect(api.saveEntry).toHaveBeenCalledWith(
      1,
      2,
      expect.objectContaining({
        wellbeing: { colour: null, text: 'Trives.' },
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));

    const text = await screen.findByRole('textbox', {
      name: 'Opsummering af trivsel',
    });
    expect(text).toHaveValue('Trives.');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Åse Bøgh' }),
    ).toBeVisible();
    expect(settingsButton()).toHaveFocus();
  });

  it('puts the cursor in the Trivsel text of a review started after coming back', async () => {
    const user = await showApp([karen], REVIEW);
    await openStaff(user);
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));
    await screen.findByRole('heading', { level: 2, name: 'Mads Hansen' });
    expect(settingsButton()).toHaveFocus();
    const next: ReviewPage = {
      ...REVIEW,
      latest: REVIEW.latest && {
        ...REVIEW.latest,
        review: { ...REVIEW.latest.review, id: 2 },
      },
    };
    vi.mocked(api.startReview).mockResolvedValueOnce({
      outcome: 'started',
      page: next,
    });

    await user.click(
      screen.getByRole('button', { name: 'Start ny gennemgang' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Start ny gennemgang',
    });
    await user.click(
      within(dialog).getByRole('button', { name: 'Start gennemgangen' }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('textbox', { name: 'Opsummering af trivsel' }),
      ).toHaveFocus();
    });
  });

  it('lists the staff by name the Danish way, with their initials', async () => {
    await showStaff([
      member(3, 'Åse Ørum', 'ÅØ'),
      member(4, 'Zenia Holm', 'ZH'),
      bo,
    ]);

    const shown = rows().map((row) => row.textContent);
    expect(shown[0]).toContain('Bo Berg');
    expect(shown[0]).toContain('BB');
    expect(shown[1]).toContain('Zenia Holm');
    expect(shown[2]).toContain('Åse Ørum');
  });

  it('says so when there are no staff yet', async () => {
    await showStaff([]);

    expect(
      screen.getByRole('heading', { name: 'Ingen medarbejdere endnu' }),
    ).toBeVisible();
    expect(
      screen.getByText('Vælg Tilføj medarbejder for at komme i gang.'),
    ).toBeVisible();
  });

  it('shows a problem when the list cannot be read, and tries again', async () => {
    const user = await showApp([]);
    vi.mocked(api.listStaff).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    await openStaff(user);

    expect(
      await screen.findByText(/kan ikke læse listen over medarbejdere/),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    expect(
      await screen.findByRole('heading', { name: 'Ingen medarbejdere endnu' }),
    ).toBeVisible();
  });
});

describe('adding and changing staff', () => {
  it('keeps the dialog open with empty fields and the cursor in Navn after each', async () => {
    const user = await showStaff([]);
    vi.mocked(api.addStaff).mockResolvedValueOnce({
      outcome: 'saved',
      staff: [karen],
    });
    const dialog = await openAddDialog(user);
    expect(nameField(dialog)).toHaveFocus();

    await user.keyboard('Karen Søgaard');
    await user.tab();
    await user.keyboard('kasø{Enter}');

    expect(api.addStaff).toHaveBeenCalledWith({
      name: 'Karen Søgaard',
      initials: 'kasø',
    });
    expect(
      await within(dialog).findByText('Karen Søgaard er tilføjet.'),
    ).toBeVisible();
    expect(nameField(dialog)).toHaveValue('');
    expect(initialsField(dialog)).toHaveValue('');
    expect(nameField(dialog)).toHaveFocus();
    expect(rowOf('Karen Søgaard')).toHaveTextContent('KASØ');
  });

  it('shows the problem with the name under its field', async () => {
    const user = await showStaff([]);
    vi.mocked(api.addStaff).mockResolvedValueOnce({
      outcome: 'invalidName',
      problem: 'tooLong',
      maxChars: 100,
    });
    const dialog = await openAddDialog(user);

    await user.keyboard('x{Enter}');

    expect(nameField(dialog)).toHaveAccessibleDescription(
      'Navnet er for langt. Det må højst være 100 tegn.',
    );
    await user.keyboard('y');
    expect(nameField(dialog)).not.toHaveAccessibleDescription();
  });

  it('shows the problem with the initials under their field', async () => {
    const user = await showStaff([]);
    vi.mocked(api.addStaff)
      .mockResolvedValueOnce({
        outcome: 'invalidInitials',
        problem: 'invalid',
        minLetters: 2,
        maxLetters: 4,
      })
      .mockResolvedValueOnce({
        outcome: 'invalidInitials',
        problem: 'missing',
        minLetters: 2,
        maxLetters: 4,
      });
    const dialog = await openAddDialog(user);
    await user.keyboard('Karen Søgaard');
    await user.tab();

    await user.keyboard('K1{Enter}');
    expect(initialsField(dialog)).toHaveAccessibleDescription(
      'Initialerne skal være 2 til 4 bogstaver, uden tal og mellemrum.',
    );

    await user.clear(initialsField(dialog));
    await user.keyboard('{Enter}');
    expect(initialsField(dialog)).toHaveAccessibleDescription(
      'Skriv medarbejderens initialer.',
    );
  });

  it('names the staff member who already has the initials', async () => {
    const user = await showStaff([karen]);
    vi.mocked(api.addStaff).mockResolvedValueOnce({
      outcome: 'sameInitials',
      other: karen,
    });
    const dialog = await openAddDialog(user);
    await user.keyboard('Kasper Sønder');
    await user.tab();

    await user.keyboard('kasø{Enter}');

    expect(initialsField(dialog)).toHaveAccessibleDescription(
      'Karen Søgaard har allerede initialerne KASØ.',
    );
    expect(within(dialog).getByRole('button', { name: 'Gem' })).toBeVisible();
  });

  it('saves a new name and initials, and keeps focus on the staff member', async () => {
    const user = await showStaff([karen, bo]);
    vi.mocked(api.updateStaff).mockResolvedValueOnce({
      outcome: 'saved',
      staff: [member(1, 'Karen Møller', 'KAMØ'), bo],
    });
    await user.click(
      within(rowOf('Karen Søgaard')).getByRole('button', { name: 'Redigér' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Redigér medarbejder' });
    expect(nameField(dialog)).toHaveValue('Karen Søgaard');
    expect(initialsField(dialog)).toHaveValue('KASØ');

    await user.clear(nameField(dialog));
    await user.keyboard('Karen Møller');
    await user.clear(initialsField(dialog));
    await user.keyboard('kamø{Enter}');

    expect(api.updateStaff).toHaveBeenCalledWith(1, {
      name: 'Karen Møller',
      initials: 'kamø',
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(
      within(rowOf('Karen Møller')).getByRole('button', { name: 'Redigér' }),
    ).toHaveFocus();
    expect(rowOf('Karen Møller')).toHaveTextContent('KAMØ');
  });

  it('shows the new name and initials on the review screen, in a history and on Elever', async () => {
    const renamed = [member(1, 'Karen Møller', 'KAMØ'), bo];
    vi.mocked(api.updateStaff).mockResolvedValueOnce({
      outcome: 'saved',
      staff: renamed,
    });
    vi.mocked(api.studentHistory).mockResolvedValueOnce({
      student: MADS,
      reviews: [
        { reviewId: 1, heldOn: '2026-12-09', semester: 3, entry: MADS_ENTRY },
      ],
      today: '2026-12-09',
    });
    vi.mocked(api.listStudents).mockResolvedValueOnce(studentList([MADS]));
    const user = await showApp([karen, bo], WITH_KAREN);
    await openStaff(user);
    await user.click(
      within(rowOf('Karen Søgaard')).getByRole('button', { name: 'Redigér' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Redigér medarbejder' });
    await user.clear(nameField(dialog));
    await user.keyboard('Karen Møller');
    await user.clear(initialsField(dialog));
    await user.keyboard('KAMØ{Enter}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    vi.mocked(api.listStaff).mockResolvedValue(renamed);

    await user.click(screen.getByRole('button', { name: 'Tilbage' }));
    expect(
      await screen.findByRole('button', { name: 'Fokus: Karen Møller' }),
    ).toHaveTextContent('KAMØ');
    expect(
      screen.getByRole('button', { name: 'Ansvarlig: Karen Møller' }),
    ).toHaveTextContent('KAMØ');

    await user.click(screen.getByRole('button', { name: /^Se historik/ }));
    await screen.findByRole('heading', { level: 1, name: 'Mads Hansen' });
    expect(screen.getByRole('list', { name: 'Fokus' })).toHaveTextContent(
      'KAMØKaren Møller',
    );
    expect(
      within(screen.getByRole('article')).getByRole('list', {
        name: 'Ansvarlige',
      }),
    ).toHaveTextContent('KAMØKaren Møller');

    await user.click(screen.getByRole('button', { name: 'Elever' }));
    expect(
      await screen.findByRole('button', { name: 'Fokus: Karen Møller' }),
    ).toHaveTextContent('KAMØ');
    expect(screen.queryByText(/Søgaard|KASØ/)).toBeNull();
  });

  it('keeps the form and what was typed, and says nothing was saved', async () => {
    const user = await showStaff([]);
    vi.mocked(api.addStaff).mockRejectedValueOnce(
      new api.ApiError('cannotWrite'),
    );
    const dialog = await openAddDialog(user);
    await user.keyboard('Karen Søgaard');
    await user.tab();

    await user.keyboard('KASØ{Enter}');

    expect(
      await within(dialog).findByText(/Medarbejderen er ikke gemt endnu/),
    ).toBeVisible();
    expect(nameField(dialog)).toHaveValue('Karen Søgaard');
    expect(initialsField(dialog)).toHaveValue('KASØ');
    expect(screen.getByText('Ikke gemt')).toBeVisible();
  });

  it('closes with Escape and stays on the staff list', async () => {
    const user = await showStaff([karen]);
    await openAddDialog(user);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Medarbejdere' }),
    ).toBeVisible();
  });
});

describe('photos', () => {
  it('chooses a picture, which then shows round in the row', async () => {
    const user = await showStaff([karen, bo]);
    vi.mocked(api.pickPicturePath).mockResolvedValueOnce('C:\\billeder\\k.jpg');
    vi.mocked(api.setStaffPhoto).mockResolvedValueOnce({
      outcome: 'saved',
      staff: [member(1, 'Karen Søgaard', 'KASØ', PHOTO), bo],
    });
    expect(photoIn(rowOf('Karen Søgaard'))).toBeNull();

    await user.click(
      within(rowOf('Karen Søgaard')).getByRole('button', {
        name: 'Vælg billede',
      }),
    );

    expect(api.pickPicturePath).toHaveBeenCalledWith({
      title: 'Vælg et billede af Karen Søgaard',
      fileType: 'Billeder',
    });
    expect(api.setStaffPhoto).toHaveBeenCalledWith(1, 'C:\\billeder\\k.jpg');
    const row = rowOf('Karen Søgaard');
    await waitFor(() => {
      expect(photoIn(row)).toHaveAttribute(
        'src',
        `data:image/jpeg;base64,${PHOTO}`,
      );
    });
    expect(
      within(row).getByRole('button', { name: 'Skift billede' }),
    ).toHaveFocus();
    expect(
      within(row).getByRole('button', { name: 'Fjern billede' }),
    ).toBeVisible();
    expect(
      within(rowOf('Bo Berg')).queryByRole('button', { name: 'Fjern billede' }),
    ).toBeNull();
  });

  it("shows the photo in the staff member's chips on the other screens", async () => {
    const withPhoto = [member(1, 'Karen Søgaard', 'KASØ', PHOTO), bo];
    vi.mocked(api.pickPicturePath).mockResolvedValueOnce('C:\\billeder\\k.jpg');
    vi.mocked(api.setStaffPhoto).mockResolvedValueOnce({
      outcome: 'saved',
      staff: withPhoto,
    });
    const user = await showApp([karen, bo], WITH_KAREN);
    await openStaff(user);
    await user.click(
      within(rowOf('Karen Søgaard')).getByRole('button', {
        name: 'Vælg billede',
      }),
    );
    await waitFor(() => {
      expect(photoIn(rowOf('Karen Søgaard'))).not.toBeNull();
    });
    vi.mocked(api.listStaff).mockResolvedValue(withPhoto);

    await user.click(screen.getByRole('button', { name: 'Tilbage' }));

    const src = `data:image/jpeg;base64,${PHOTO}`;
    expect(
      photoIn(await screen.findByRole('button', { name: /^Fokus: Karen/ })),
    ).toHaveAttribute('src', src);
    expect(
      photoIn(screen.getByRole('button', { name: /^Ansvarlig: Karen/ })),
    ).toHaveAttribute('src', src);
  });

  it('says so in the row when the file dialog cannot open', async () => {
    const user = await showStaff([karen]);
    vi.mocked(api.pickPicturePath).mockRejectedValueOnce(
      new api.ApiError('unexpected'),
    );

    await user.click(screen.getByRole('button', { name: 'Vælg billede' }));

    expect(
      await within(rowOf('Karen Søgaard')).findByText(
        'Vinduet til at vælge et billede kunne ikke åbnes. Billedet er ikke ændret. Prøv igen.',
      ),
    ).toBeVisible();
    expect(api.setStaffPhoto).not.toHaveBeenCalled();
  });

  it('changes nothing when the user cancels the file dialog', async () => {
    const user = await showStaff([karen]);
    vi.mocked(api.pickPicturePath).mockResolvedValueOnce(null);

    await user.click(screen.getByRole('button', { name: 'Vælg billede' }));

    expect(api.setStaffPhoto).not.toHaveBeenCalled();
  });

  it('says so in the row when the picture cannot be used, and keeps the photo', async () => {
    const user = await showStaff([member(1, 'Karen Søgaard', 'KASØ', PHOTO)]);
    vi.mocked(api.pickPicturePath).mockResolvedValueOnce('C:\\noter.txt');
    vi.mocked(api.setStaffPhoto).mockResolvedValueOnce({
      outcome: 'unusable',
      maxMegabytes: 20,
    });

    await user.click(screen.getByRole('button', { name: 'Skift billede' }));

    expect(
      await within(rowOf('Karen Søgaard')).findByText(
        'Billedet kan ikke bruges. Vælg et JPG- eller PNG-billede på højst 20 MB.',
      ),
    ).toBeVisible();
    expect(photoIn(rowOf('Karen Søgaard'))).not.toBeNull();
  });

  it('removes the photo, and the placeholder shows', async () => {
    const user = await showStaff([member(1, 'Karen Søgaard', 'KASØ', PHOTO)]);
    vi.mocked(api.removeStaffPhoto).mockResolvedValueOnce([karen]);

    await user.click(screen.getByRole('button', { name: 'Fjern billede' }));

    expect(api.removeStaffPhoto).toHaveBeenCalledWith(1);
    await waitFor(() => {
      expect(photoIn(rowOf('Karen Søgaard'))).toBeNull();
    });
    expect(screen.getByRole('button', { name: 'Vælg billede' })).toHaveFocus();
  });

  it('shows the save banner when the photo cannot be stored', async () => {
    const user = await showStaff([karen]);
    vi.mocked(api.pickPicturePath).mockResolvedValueOnce('C:\\k.jpg');
    vi.mocked(api.setStaffPhoto).mockRejectedValueOnce(
      new api.ApiError('cannotWrite'),
    );

    await user.click(screen.getByRole('button', { name: 'Vælg billede' }));

    expect(await screen.findByText('Ikke gemt')).toBeVisible();
    expect(photoIn(rowOf('Karen Søgaard'))).toBeNull();
  });
});

describe('deleting a staff member', () => {
  const warning = (changes: Partial<api.StaffDeletionWarning> = {}) => ({
    focus: [],
    latestHeldOn: '2026-12-09',
    latestActionPoints: [],
    otherActionPoints: 0,
    tiesAnyone: false,
    ...changes,
  });

  beforeEach(() => {
    vi.mocked(api.staffDeletionWarning).mockReset();
    vi.mocked(api.deleteStaff).mockReset();
  });

  async function askToDelete(user: User, name: string) {
    await user.click(
      within(rowOf(name)).getByRole('button', { name: 'Redigér' }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Slet medarbejderen' }),
    );
    return screen.findByRole('dialog', { name: /^Slet / });
  }

  it('asks first, naming the students with Fokus and the action points that lose the name', async () => {
    vi.mocked(api.staffDeletionWarning).mockResolvedValue(
      warning({
        focus: [
          { id: 2, name: 'Åse Bøgh' },
          { id: 1, name: 'Mads Hansen' },
        ],
        latestActionPoints: [
          { studentId: 1, studentName: 'Mads Hansen', text: 'Ring til mor' },
          { studentId: 3, studentName: 'Bo Berg', text: 'Følg op' },
        ],
        otherActionPoints: 12,
        tiesAnyone: true,
      }),
    );
    const user = await showStaff([karen, bo]);

    const question = await askToDelete(user, 'Karen Søgaard');

    expect(question).toHaveAccessibleName('Slet Karen Søgaard (KASØ)?');
    expect(api.staffDeletionWarning).toHaveBeenCalledWith(1);
    expect(
      await within(question).findByText('Karen Søgaard har fokus på:'),
    ).toBeVisible();
    expect(
      within(
        within(question).getByRole('list', {
          name: 'Karen Søgaard har fokus på:',
        }),
      )
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Mads Hansen', 'Åse Bøgh']);
    const points = within(question).getByRole('list', {
      name: 'Karen Søgaard er ansvarlig for disse handlinger fra gennemgangen 9. december 2026:',
    });
    expect(
      within(points)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Bo Berg: Følg op', 'Mads Hansen: Ring til mor']);
    expect(
      within(question).getByText(
        'Navnet fjernes også fra 12 andre handlinger.',
      ),
    ).toBeVisible();
    expect(within(question).getByText('Det kan ikke fortrydes.')).toBeVisible();
    const buttons = within(question).getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual([
      'Annuller',
      'Slet medarbejderen',
    ]);
  });

  it('asks a plain question when the staff member has no Fokus and no action points', async () => {
    vi.mocked(api.staffDeletionWarning).mockResolvedValue(warning());
    const user = await showStaff([karen]);

    const question = await askToDelete(user, 'Karen Søgaard');

    expect(
      await within(question).findByText(
        'Karen Søgaard har ikke fokus på nogen elever og er ikke ansvarlig for nogen handlinger.',
      ),
    ).toBeVisible();
    expect(within(question).queryByRole('list')).toBeNull();
  });

  it('deletes nothing with Annuller or Escape', async () => {
    vi.mocked(api.staffDeletionWarning).mockResolvedValue(warning());
    const user = await showStaff([karen]);
    const question = await askToDelete(user, 'Karen Søgaard');
    await within(question).findByText(/har ikke fokus/);

    await user.click(
      within(question).getByRole('button', { name: 'Annuller' }),
    );
    expect(
      screen.getByRole('dialog', { name: 'Redigér medarbejder' }),
    ).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: 'Slet medarbejderen' }),
    );
    await screen.findByRole('dialog', { name: /^Slet / });
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: /^Slet / })).toBeNull();
    expect(
      screen.getByRole('dialog', { name: 'Redigér medarbejder' }),
    ).toBeVisible();
    expect(api.deleteStaff).not.toHaveBeenCalled();
  });

  it('deletes on confirmation, closes both dialogs and says so', async () => {
    vi.mocked(api.staffDeletionWarning).mockResolvedValue(warning());
    vi.mocked(api.deleteStaff).mockResolvedValue([bo]);
    const user = await showStaff([karen, bo]);
    const question = await askToDelete(user, 'Karen Søgaard');
    await within(question).findByText(/har ikke fokus/);

    await user.click(
      within(question).getByRole('button', { name: 'Slet medarbejderen' }),
    );

    expect(api.deleteStaff).toHaveBeenCalledWith(1);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(screen.queryByText('Karen Søgaard')).toBeNull();
    expect(screen.getByText('Medarbejderen er slettet.')).toBeVisible();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Medarbejdere' }),
    ).toHaveFocus();
  });

  it('keeps the question open and says nothing is deleted when the deletion fails', async () => {
    vi.mocked(api.staffDeletionWarning).mockResolvedValue(warning());
    vi.mocked(api.deleteStaff)
      .mockRejectedValueOnce(new api.ApiError('cannotWrite'))
      .mockResolvedValueOnce([bo]);
    const user = await showStaff([karen, bo]);
    const question = await askToDelete(user, 'Karen Søgaard');
    await within(question).findByText(/har ikke fokus/);
    const confirm = within(question).getByRole('button', {
      name: 'Slet medarbejderen',
    });

    await user.click(confirm);

    expect(
      await within(question).findByText(
        'Elevgennemgang kan ikke slette medarbejderen i filen. Medarbejderen er ikke slettet. Vælg Slet medarbejderen for at prøve igen.',
      ),
    ).toBeVisible();
    expect(rowOf('Karen Søgaard')).toBeVisible();
    await user.click(confirm);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('forgets the staff member in what the review screen remembers, so a later save does not send them', async () => {
    const withKaren: ReviewPage = {
      ...REVIEW,
      latest: REVIEW.latest && {
        ...REVIEW.latest,
        entries: REVIEW.latest.entries.map((each) =>
          each.studentId === 1
            ? {
                ...each,
                entry: {
                  wellbeing: { colour: 'green', text: '' },
                  readiness: { colour: null, text: '' },
                  actionPoints: [{ text: 'Ring til mor', staff: [1, 2] }],
                },
              }
            : each,
        ),
      },
    };
    vi.mocked(api.staffDeletionWarning).mockResolvedValue(warning());
    vi.mocked(api.deleteStaff).mockResolvedValue([bo]);
    const user = await showApp([karen, bo], withKaren);
    await openStaff(user);
    const question = await askToDelete(user, 'Karen Søgaard');
    await within(question).findByText(/har ikke fokus/);
    await user.click(
      within(question).getByRole('button', { name: 'Slet medarbejderen' }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    await user.click(screen.getByRole('button', { name: 'Tilbage' }));
    await user.click(
      await screen.findByRole('textbox', { name: 'Opsummering af trivsel' }),
    );
    await user.keyboard('Trives.');

    await waitFor(() => {
      expect(api.saveEntry).toHaveBeenLastCalledWith(
        1,
        1,
        expect.objectContaining({
          actionPoints: [{ text: 'Ring til mor', staff: [2] }],
        }),
      );
    });
  });
});
