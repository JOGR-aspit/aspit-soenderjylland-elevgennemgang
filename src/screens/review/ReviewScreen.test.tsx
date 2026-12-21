import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as api from '../../api';
import type {
  DatedEntry,
  Entry,
  ReviewList,
  SaveAnswer,
  ReviewPage,
  ReviewStudent,
  StudentEntries,
} from '../../api';
import { SAVE_DELAY_MS } from '../../components/useSaver';
import {
  colours,
  entry,
  answerAfterSave,
  NO_COLOURS,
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
    reviewPage: vi.fn(),
    saveEntry: vi.fn(),
    changeEntryDate: vi.fn(),
    listStaff: vi.fn(() => Promise.resolve([])),
    setFocus: vi.fn(() => Promise.resolve()),
    overview: vi.fn(() => Promise.resolve({ students: [], anyFormer: false })),
    onWindowClose: vi.fn(() => Promise.resolve(() => undefined)),
    closeWindow: vi.fn(() => Promise.resolve()),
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

const TODAY = '2026-12-09';

/** A vurdering dated today, which opens in the editor. */
const today = (written: Entry): DatedEntry => ({ heldOn: TODAY, ...written });

/** A vurdering from 12 August. */
const august = (written: Entry): DatedEntry => ({
  heldOn: '2026-08-12',
  ...written,
});

const pageWith = (
  students: ReviewStudent[],
  stored: Record<number, StoredFor> = {},
) => reviewPageOf(students, stored, TODAY);

/** Answers saves as the core does: with the student list, the student's
 * colours taken from a saved vurdering dated today. */
function answerSaves(list: ReviewList) {
  let current = list;
  vi.mocked(api.saveEntry).mockImplementation(
    (studentId, heldOn, _stored, written, on) => {
      const answer = answerAfterSave(current, studentId, heldOn, written, on);
      current = answer.list;
      return Promise.resolve(answer);
    },
  );
}

async function showReview(page: ReviewPage, onUseAnotherFile = vi.fn()) {
  vi.mocked(api.reviewPage).mockResolvedValue(page);
  answerSaves(page.list);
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
      onUseAnotherFile={onUseAnotherFile}
    />,
  );
  await screen.findByRole('heading', { level: 1 });
  return user;
}

/** Shows the review and starts a new vurdering for the first student. */
async function showEditor(page: ReviewPage) {
  const user = await showReview(page);
  await user.keyboard(alt('n'));
  return user;
}

/** The vurderinger saved for a student, oldest first. */
function savedFor(studentId: number): Entry[] {
  return vi
    .mocked(api.saveEntry)
    .mock.calls.filter(([id]) => id === studentId)
    .map(([, , , written]) => written);
}

const currentStudent = () =>
  screen
    .getAllByRole('heading', { level: 2 })
    .find((heading) => heading.closest('section[aria-labelledby]'));

const wellbeingText = () =>
  screen.getByRole('textbox', { name: 'Opsummering af trivsel' });

const readinessText = () =>
  screen.getByRole('textbox', { name: 'Opsummering af parathed' });

const startButton = () =>
  screen.getByRole('button', { name: 'Start ny vurdering' });

/** A colour in the picker of one scale. */
const colourIn = (scale: 'Trivsel' | 'Parathed', name: string) =>
  within(screen.getByRole('group', { name: scale })).getByRole('radio', {
    name,
  });

const rowOf = (name: string) =>
  screen.getByRole('button', { name: new RegExp(`^${name}`) });

const alt = (key: string) => `{Alt>}${key}{/Alt}`;

const mads = reviewStudent(1, 'Mads Hansen', 3);
const aase = reviewStudent(2, 'Åse Bøgh', 3);
const bo = reviewStudent(3, 'Bo Berg', 1);
const zenia = reviewStudent(4, 'Zenia Holm', 3);

beforeEach(() => {
  vi.mocked(api.saveEntry).mockReset();
  vi.mocked(api.changeEntryDate).mockReset();
  vi.mocked(api.closeWindow).mockClear();
  vi.mocked(api.onWindowClose).mockImplementation(() =>
    Promise.resolve(() => undefined),
  );
});

/** Captures the check the shell runs when the user closes the window. */
function captureWindowClose() {
  const close = { check: () => Promise.resolve(false) };
  vi.mocked(api.onWindowClose).mockImplementation((check) => {
    close.check = check;
    return Promise.resolve(() => undefined);
  });
  return close;
}

describe('the review screen', () => {
  it('lists every current student by semester without starting anything, and opens the first without a Trivsel colour today', async () => {
    await showReview(
      pageWith([zenia, mads, bo, aase], {
        3: { latest: today(entry('green', 'Trives.')) },
      }),
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Gennemgang' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /Start ny gennemgang/ }),
    ).toBeNull();
    const list = screen.getByRole('navigation', {
      name: 'Elever i gennemgangen',
    });
    expect(
      within(list)
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(['1. semester', '3. semester']);
    const third = within(list).getByRole('region', { name: '3. semester' });
    expect(
      within(third)
        .getAllByRole('button')
        .map((row) => row.textContent),
    ).toEqual(['Mads Hansen', 'Zenia Holm', 'Åse Bøgh']);
    expect(
      within(list).getByText(
        'I dag har 1 af 4 elever fået en farve for trivsel',
      ),
    ).toBeVisible();
    expect(currentStudent()).toHaveTextContent('Mads Hansen');
    expect(rowOf('Mads Hansen')).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('3. semester', { selector: 'p' })).toBeVisible();
    expect(startButton()).toHaveFocus();
  });

  it("shows a student's latest vurdering read-only, with their strips and Fokus, and stores nothing", async () => {
    vi.mocked(api.listStaff).mockResolvedValueOnce([
      { id: 1, name: 'Karen Søgaard', initials: 'KASØ', photo: null },
    ]);
    const user = await showReview(
      pageWith([mads], {
        1: {
          latest: august(
            entry(
              'yellow',
              'Sover dårligt.',
              ['Ring til mor'],
              rating('green', 'Klar til praktik.'),
            ),
          ),
          strip: [
            null,
            null,
            null,
            null,
            null,
            { heldOn: '2026-08-12', colours: colours('yellow', 'green') },
          ],
          focus: [1],
        },
      }),
    );

    const latest = screen.getByRole('region', { name: 'Seneste vurdering' });
    expect(within(latest).getByText('12. august 2026')).toBeVisible();
    expect(within(latest).getByText('Trivsel: Gul')).toBeVisible();
    expect(within(latest).getByText('Sover dårligt.')).toBeVisible();
    expect(within(latest).getByText('Parathed: Grøn')).toBeVisible();
    expect(within(latest).getByText('Klar til praktik.')).toBeVisible();
    expect(within(latest).getByText('Ring til mor')).toBeVisible();
    expect(
      screen.getByRole('list', { name: 'Trivsel i de seneste vurderinger' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: /^Fokus:/ }),
    ).toHaveAccessibleName('Fokus: Karen Søgaard');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(
      screen.getByText('Vurderingen får dagens dato, 9. december 2026.'),
    ).toBeVisible();
    expect(screen.getByText('Alt+N')).toBeVisible();

    await user.keyboard(alt('1'));
    await user.keyboard(alt('4'));

    expect(api.saveEntry).not.toHaveBeenCalled();
    expect(screen.queryByRole('group', { name: 'Trivsel' })).toBeNull();
  });

  it('says so for a student without vurderinger', async () => {
    await showReview(pageWith([mads]));

    expect(
      within(
        screen.getByRole('region', { name: 'Seneste vurdering' }),
      ).getByText('Ingen vurderinger endnu'),
    ).toBeVisible();
    expect(startButton()).toBeVisible();
  });

  it('says so when there is no student to review', async () => {
    await showReview(pageWith([]));

    expect(
      screen.getByRole('heading', { name: 'Der er ingen elever at gennemgå' }),
    ).toBeVisible();
    expect(screen.getByText('Tilføj elever under Elever.')).toBeVisible();
  });

  it('says so when every student has a Trivsel colour today', async () => {
    await showReview(
      pageWith([mads, bo], {
        1: { latest: today(entry('green', '')) },
        3: { latest: today(entry('red', '')) },
      }),
    );

    expect(
      screen.getByText('I dag har alle 2 elever fået en farve for trivsel'),
    ).toBeVisible();
    expect(currentStudent()).toHaveTextContent('Bo Berg');
  });
});

describe('starting a new vurdering', () => {
  it('opens an empty editor dated today with the latest vurdering beside it, and the cursor in the Trivsel text', async () => {
    const user = await showReview(
      pageWith([mads], {
        1: { latest: august(entry('yellow', 'Sover dårligt.')) },
      }),
    );

    await user.click(startButton());

    const editor = screen.getByRole('region', { name: 'Ny vurdering' });
    expect(within(editor).getByText('9. december 2026')).toBeVisible();
    expect(wellbeingText()).toHaveFocus();
    expect(wellbeingText()).toHaveValue('');
    const previous = screen.getByRole('region', { name: 'Forrige vurdering' });
    expect(within(previous).getByText('12. august 2026')).toBeVisible();
    expect(within(previous).getByText('Sover dårligt.')).toBeVisible();
    expect(
      screen.queryByRole('region', { name: 'Seneste vurdering' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Start ny vurdering' }),
    ).toBeNull();
    expect(api.saveEntry).not.toHaveBeenCalled();
  });

  it('starts with Alt+N, and says there is nothing before a first vurdering', async () => {
    const user = await showReview(pageWith([mads]));

    await user.keyboard(alt('n'));

    expect(wellbeingText()).toHaveFocus();
    expect(
      within(
        screen.getByRole('region', { name: 'Forrige vurdering' }),
      ).getByText('Ingen tidligere vurdering'),
    ).toBeVisible();
  });

  it('stores the vurdering at the first change, named by the student and its date', async () => {
    const user = await showEditor(pageWith([mads]));

    await user.keyboard(alt('2'));

    await waitFor(() => {
      expect(api.saveEntry).toHaveBeenLastCalledWith(
        1,
        TODAY,
        false,
        entry('yellow', ''),
        TODAY,
      );
    });
    expect(
      within(rowOf('Mads Hansen')).getByRole('img', {
        name: 'Trivsel: Gul, 9. december 2026',
      }),
    ).toBeVisible();
  });

  it('stores nothing when the user moves on without a change, and keeps the editor open for the student', async () => {
    const user = await showEditor(pageWith([mads, zenia]));

    await user.keyboard(alt('{ArrowDown}'));
    expect(currentStudent()).toHaveTextContent('Zenia Holm');
    expect(startButton()).toHaveFocus();
    await user.keyboard(alt('{ArrowUp}'));

    expect(api.saveEntry).not.toHaveBeenCalled();
    expect(wellbeingText()).toHaveFocus();
    expect(
      screen.getByRole('region', { name: 'Forrige vurdering' }),
    ).toBeVisible();
  });

  it('opens a student whose latest vurdering is dated today with it in the editor, and offers no new one', async () => {
    const user = await showReview(
      pageWith([mads], {
        1: {
          latest: today(entry('red', 'I dag.', ['Ring til mor'])),
          previous: august(entry('green', 'August.')),
        },
      }),
    );

    expect(wellbeingText()).toHaveValue('I dag.');
    expect(wellbeingText()).toHaveFocus();
    expect(colourIn('Trivsel', 'Rød')).toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Handling 1' })).toHaveValue(
      'Ring til mor',
    );
    expect(
      within(
        screen.getByRole('region', { name: 'Forrige vurdering' }),
      ).getByText('August.'),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Start ny vurdering' }),
    ).toBeNull();

    await user.keyboard(alt('n'));
    await user.type(wellbeingText(), ' Rettet.');

    await waitFor(() => {
      expect(api.saveEntry).toHaveBeenLastCalledWith(
        1,
        TODAY,
        true,
        entry('red', 'I dag. Rettet.', ['Ring til mor']),
        TODAY,
      );
    });
  });
});

describe('correcting the latest vurdering', () => {
  const october = (written: Entry): DatedEntry => ({
    heldOn: '2026-10-01',
    ...written,
  });

  it('opens the latest vurdering of an earlier day in the editor with Redigér vurdering, with the one before it beside it', async () => {
    const user = await showReview(
      pageWith([mads], {
        1: {
          latest: october(entry('yellow', 'Oktober.', ['Ring til mor'])),
          previous: august(entry('green', 'August.')),
        },
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Redigér vurdering' }));

    const editor = screen.getByRole('region', {
      name: 'Vurdering fra 1. oktober 2026',
    });
    // The title names the date, so it is not repeated after it.
    expect(within(editor).queryByText('1. oktober 2026')).toBeNull();
    expect(wellbeingText()).toHaveValue('Oktober.');
    expect(wellbeingText()).toHaveFocus();
    expect(
      within(
        screen.getByRole('region', { name: 'Forrige vurdering' }),
      ).getByText('August.'),
    ).toBeVisible();

    await user.type(wellbeingText(), ' Rettet.');

    await waitFor(() => {
      expect(api.saveEntry).toHaveBeenLastCalledWith(
        1,
        '2026-10-01',
        true,
        entry('yellow', 'Oktober. Rettet.', ['Ring til mor']),
        TODAY,
      );
    });
  });

  it('offers no Redigér vurdering for a student without vurderinger', async () => {
    await showReview(pageWith([mads]));

    expect(
      screen.queryByRole('button', { name: 'Redigér vurdering' }),
    ).toBeNull();
  });

  it('starts a new vurdering from the open latest once what was typed is saved, with the latest as typed beside it', async () => {
    const user = await showReview(
      pageWith([mads], { 1: { latest: october(entry('yellow', 'Oktober.')) } }),
    );
    await user.click(screen.getByRole('button', { name: 'Redigér vurdering' }));
    await user.type(wellbeingText(), ' Rettet.');

    await user.click(startButton());

    expect(savedFor(1)).toEqual([entry('yellow', 'Oktober. Rettet.')]);
    expect(
      await screen.findByRole('region', { name: 'Ny vurdering' }),
    ).toBeVisible();
    expect(wellbeingText()).toHaveValue('');
    expect(wellbeingText()).toHaveFocus();
    expect(
      within(
        screen.getByRole('region', { name: 'Forrige vurdering' }),
      ).getByText('Oktober. Rettet.'),
    ).toBeVisible();
  });

  it('starts a new vurdering after everything in the latest was cleared, with the one before it beside it', async () => {
    const user = await showReview(
      pageWith([mads], {
        1: {
          latest: october(entry('yellow', '')),
          previous: august(entry('green', 'August.')),
        },
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Redigér vurdering' }));
    // Choosing the chosen colour again clears it, which empties the vurdering.
    await user.keyboard(alt('2'));
    await waitFor(() => {
      expect(savedFor(1)).toEqual([entry(null, '')]);
    });

    await user.click(startButton());

    expect(
      await screen.findByRole('region', { name: 'Ny vurdering' }),
    ).toBeVisible();
    expect(
      within(
        screen.getByRole('region', { name: 'Forrige vurdering' }),
      ).getByText('August.'),
    ).toBeVisible();
  });

  it('starts nothing, and says why, while what was typed in the latest cannot be saved', async () => {
    const user = await showReview(
      pageWith([mads], { 1: { latest: october(entry('yellow', 'Oktober.')) } }),
    );
    await user.click(screen.getByRole('button', { name: 'Redigér vurdering' }));
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
    await user.type(wellbeingText(), ' Rettet.');

    await user.keyboard(alt('n'));

    expect(await screen.findByText(/skrevet om eleven/)).toHaveTextContent(
      'Det, du har skrevet om eleven, er ikke gemt endnu. Vælg Prøv igen øverst, før du starter en ny vurdering.',
    );
    expect(
      screen.getByRole('region', { name: 'Vurdering fra 1. oktober 2026' }),
    ).toBeVisible();
    expect(wellbeingText()).toHaveValue('Oktober. Rettet.');
  });

  it("offers no new vurdering while today's is in the editor", async () => {
    await showReview(
      pageWith([mads], { 1: { latest: today(entry('green', 'I dag.')) } }),
    );

    expect(
      screen.queryByRole('button', { name: 'Start ny vurdering' }),
    ).toBeNull();
  });
});

describe('correcting the date of the vurdering in the editor', () => {
  const dateField = (dialog: HTMLElement) =>
    within(dialog).getByLabelText('Dato for vurderingen');

  it("moves today's vurdering to an earlier date, after which a new one can be started", async () => {
    const user = await showReview(
      pageWith([mads], {
        1: {
          latest: today(entry('green', 'Skrevet efter samtalen.')),
          previous: august(entry('red', 'August.')),
        },
      }),
    );
    vi.mocked(api.changeEntryDate).mockResolvedValueOnce({
      outcome: 'invalidDate',
      problem: 'notAfterPrevious',
      previous: '2026-08-12',
    });

    await user.click(screen.getByRole('button', { name: 'Ret dato' }));
    const dialog = screen.getByRole('dialog', { name: 'Ret dato' });
    expect(dateField(dialog)).toHaveValue(TODAY);
    expect(dateField(dialog)).toHaveAttribute('max', TODAY);
    fireEvent.change(dateField(dialog), { target: { value: '2026-08-01' } });
    await user.click(within(dialog).getByRole('button', { name: 'Gem dato' }));

    expect(dateField(dialog)).toHaveAccessibleDescription(
      'Datoen skal ligge efter 12. august 2026, hvor elevens forrige vurdering er fra.',
    );

    const moved = pageWith([mads], {
      1: {
        latest: {
          heldOn: '2026-12-04',
          ...entry('green', 'Skrevet efter samtalen.'),
        },
        previous: august(entry('red', 'August.')),
      },
    });
    vi.mocked(api.changeEntryDate).mockResolvedValueOnce({
      outcome: 'changed',
      list: moved.list,
      entries: moved.entries[0] as StudentEntries,
    });
    fireEvent.change(dateField(dialog), { target: { value: '2026-12-04' } });
    await user.click(within(dialog).getByRole('button', { name: 'Gem dato' }));

    expect(api.changeEntryDate).toHaveBeenLastCalledWith(
      1,
      TODAY,
      '2026-12-04',
      TODAY,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByRole('region', { name: 'Vurdering fra 4. december 2026' }),
    ).toBeVisible();
    expect(
      within(rowOf('Mads Hansen')).getByRole('img', {
        name: 'Trivsel: Ingen farve, 9. december 2026',
      }),
    ).toBeVisible();
    expect(startButton()).toBeVisible();

    await user.type(wellbeingText(), ' Rettet.');
    await waitFor(() => {
      expect(api.saveEntry).toHaveBeenLastCalledWith(
        1,
        '2026-12-04',
        true,
        entry('green', 'Skrevet efter samtalen. Rettet.'),
        TODAY,
      );
    });
  });

  it('is not offered before a new vurdering is stored', async () => {
    const user = await showEditor(pageWith([mads]));

    expect(screen.queryByRole('button', { name: 'Ret dato' })).toBeNull();
    await user.keyboard(alt('1'));

    expect(
      await screen.findByRole('button', { name: 'Ret dato' }),
    ).toBeVisible();
  });

  it('is no longer offered once everything in the vurdering is cleared, which deletes it', async () => {
    const user = await showReview(
      pageWith([mads], { 1: { latest: today(entry('green', '')) } }),
    );
    expect(screen.getByRole('button', { name: 'Ret dato' })).toBeVisible();

    await user.keyboard(alt('1'));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Ret dato' })).toBeNull();
    });
  });

  it('saves what was typed while the dialog was open under the date it was typed with, before the date changes', async () => {
    const user = await showReview(
      pageWith([mads], { 1: { latest: today(entry('green', 'I dag.')) } }),
    );
    const moved = pageWith([mads], {
      1: { latest: { heldOn: '2026-12-04', ...entry('green', 'I dag.') } },
    });
    vi.mocked(api.changeEntryDate).mockResolvedValue({
      outcome: 'changed',
      list: moved.list,
      entries: moved.entries[0] as StudentEntries,
    });
    await user.click(screen.getByRole('button', { name: 'Ret dato' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ret dato' });

    // A modal dialog keeps the editor out of reach in the app; the test
    // types there anyway, as the user can between "Ret dato" and the dialog.
    await user.type(wellbeingText(), ' Mere.');
    fireEvent.change(dateField(dialog), { target: { value: '2026-12-04' } });
    await user.click(within(dialog).getByRole('button', { name: 'Gem dato' }));

    expect(api.saveEntry).toHaveBeenLastCalledWith(
      1,
      TODAY,
      true,
      entry('green', 'I dag. Mere.'),
      TODAY,
    );
    const [saved] = vi.mocked(api.saveEntry).mock.invocationCallOrder.slice(-1);
    const [changed] = vi.mocked(api.changeEntryDate).mock.invocationCallOrder;
    expect(saved).toBeLessThan(changed ?? 0);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('changes nothing while what was typed cannot be saved, and says why', async () => {
    const user = await showReview(
      pageWith([mads], { 1: { latest: today(entry('green', 'I dag.')) } }),
    );
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
    await user.type(wellbeingText(), ' Mere.');

    await user.click(screen.getByRole('button', { name: 'Ret dato' }));

    const dialog = await screen.findByRole('dialog', { name: 'Ret dato' });
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Det, du har skrevet om eleven, er ikke gemt endnu. Vælg Annuller og derefter Prøv igen øverst, før du retter datoen.',
    );
    expect(
      within(dialog).getByRole('button', { name: 'Gem dato' }),
    ).toBeDisabled();
    expect(api.changeEntryDate).not.toHaveBeenCalled();
  });
});

describe('recording a student', () => {
  it('chooses and clears a colour with Alt+1, Alt+2 and Alt+3 while typing, and saves it at once', async () => {
    const user = await showEditor(pageWith([mads]));

    await user.type(wellbeingText(), 'Trives');
    await user.keyboard(alt('2'));

    expect(colourIn('Trivsel', 'Gul')).toBeChecked();
    expect(colourIn('Parathed', 'Gul')).not.toBeChecked();
    expect(wellbeingText()).toHaveValue('Trives');
    expect(wellbeingText()).toHaveFocus();
    await waitFor(() => {
      expect(savedFor(1).at(-1)).toEqual(entry('yellow', 'Trives'));
    });

    await user.keyboard(alt('3'));
    expect(colourIn('Trivsel', 'Rød')).toBeChecked();
    await user.keyboard(alt('3'));
    expect(colourIn('Trivsel', 'Rød')).not.toBeChecked();
    await waitFor(() => {
      expect(savedFor(1).at(-1)?.wellbeing.colour).toBeNull();
    });
  });

  it('chooses and clears a Parathed colour with Alt+4, Alt+5 and Alt+6, apart from Trivsel', async () => {
    const user = await showEditor(pageWith([mads]));

    await user.keyboard(alt('1'));
    await user.keyboard(alt('6'));

    expect(colourIn('Trivsel', 'Grøn')).toBeChecked();
    expect(colourIn('Parathed', 'Rød')).toBeChecked();
    await waitFor(() => {
      expect(savedFor(1).at(-1)).toEqual(entry('green', '', [], rating('red')));
    });
    expect(
      within(rowOf('Mads Hansen'))
        .getAllByRole('img')
        .map((swatch) => swatch.getAttribute('aria-label')),
    ).toEqual([
      'Trivsel: Grøn, 9. december 2026',
      'Parathed: Rød, 9. december 2026',
    ]);

    await user.keyboard(alt('4'));
    expect(colourIn('Parathed', 'Grøn')).toBeChecked();
    await user.keyboard(alt('4'));
    expect(colourIn('Parathed', 'Grøn')).not.toBeChecked();
    expect(colourIn('Trivsel', 'Grøn')).toBeChecked();
    await waitFor(() => {
      expect(savedFor(1).at(-1)).toEqual(entry('green', ''));
    });
  });

  it('counts a student with only Parathed as lacking Trivsel', async () => {
    const user = await showEditor(pageWith([mads, zenia]));

    await user.keyboard(alt('5'));

    expect(
      await within(rowOf('Mads Hansen')).findByText('Mangler trivsel'),
    ).toBeVisible();
    expect(
      screen.getByText('I dag har 0 af 2 elever fået en farve for trivsel'),
    ).toBeVisible();
  });

  it('moves through Trivsel, Parathed and the action points with Tab', async () => {
    const user = await showEditor(pageWith([mads]));
    expect(wellbeingText()).toHaveFocus();

    await user.tab();
    expect(colourIn('Parathed', 'Grøn')).toHaveFocus();
    await user.tab();
    expect(readinessText()).toHaveFocus();
    await user.keyboard('Søger praktik.');
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Ny handling' })).toHaveFocus();

    await user.tab({ shift: true });
    await user.tab({ shift: true });
    await user.tab({ shift: true });
    expect(wellbeingText()).toHaveFocus();
    await user.tab({ shift: true });
    expect(colourIn('Trivsel', 'Rød')).toHaveFocus();
    await waitFor(() => {
      expect(savedFor(1).at(-1)).toEqual(
        entry(null, '', [], rating(null, 'Søger praktik.')),
      );
    });
  });

  it('lets AltGr+2 type "@" and AltGr+4 "$" without changing a colour', async () => {
    await showEditor(pageWith([mads]));

    const notPrevented = fireEvent.keyDown(wellbeingText(), {
      key: '@',
      code: 'Digit2',
      altKey: true,
      ctrlKey: true,
    });

    const dollar = fireEvent.keyDown(wellbeingText(), {
      key: '$',
      code: 'Digit4',
      altKey: true,
      ctrlKey: true,
    });

    expect(notPrevented).toBe(true);
    expect(dollar).toBe(true);
    expect(colourIn('Trivsel', 'Gul')).not.toBeChecked();
    expect(colourIn('Parathed', 'Grøn')).not.toBeChecked();
    expect(api.saveEntry).not.toHaveBeenCalled();
  });

  it('chooses a colour with the mouse too, and clears it by choosing it again', async () => {
    const user = await showEditor(pageWith([mads]));
    const green = colourIn('Parathed', 'Grøn');

    await user.click(green);
    expect(green).toBeChecked();
    await user.click(green);
    expect(green).not.toBeChecked();
  });

  it('keeps one empty action point field: Enter moves on, Backspace removes an empty one', async () => {
    const user = await showEditor(pageWith([mads]));

    await user.click(readinessText());
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Ny handling' })).toHaveFocus();
    await user.keyboard('Ring til mor{Enter}Tal med Søren{Enter}Følg op');

    const points = () =>
      screen
        .getAllByRole('textbox', { name: /handling/i })
        .map((field) => (field as HTMLInputElement).value);
    expect(points()).toEqual(['Ring til mor', 'Tal med Søren', 'Følg op', '']);

    const second = screen.getByRole('textbox', { name: 'Handling 2' });
    await user.clear(second);
    await user.keyboard('{Backspace}');
    expect(points()).toEqual(['Ring til mor', 'Følg op', '']);
    expect(screen.getByRole('textbox', { name: 'Handling 1' })).toHaveFocus();

    await waitFor(() => {
      expect(savedFor(1).at(-1)?.actionPoints).toEqual([
        { text: 'Ring til mor', staff: [] },
        { text: 'Følg op', staff: [] },
      ]);
    });
  });

  it('removes an emptied action point when it is left', async () => {
    const user = await showReview(
      pageWith([mads], {
        1: { latest: today(entry('red', '', ['Ring til mor', 'Følg op'])) },
      }),
    );

    await user.clear(screen.getByRole('textbox', { name: 'Handling 1' }));
    await user.tab();

    expect(
      screen
        .getAllByRole('textbox', { name: /handling/i })
        .map((field) => (field as HTMLInputElement).value),
    ).toEqual(['Følg op', '']);
  });

  it('marks a vurdering with text but no Trivsel colour in the list', async () => {
    const user = await showEditor(pageWith([mads, zenia]));

    await user.type(wellbeingText(), 'Ikke drøftet færdig.');
    await user.keyboard(alt('{ArrowDown}'));

    expect(
      await within(rowOf('Mads Hansen')).findByText('Mangler trivsel'),
    ).toBeVisible();
  });

  it('stops typing at the limit and says so under the scale name', async () => {
    const user = await showReview(
      pageWith([mads], { 1: { latest: today(entry(null, 'x'.repeat(1999))) } }),
    );

    await user.type(wellbeingText(), 'yz');

    expect(wellbeingText()).toHaveValue(`${'x'.repeat(1999)}y`);
    expect(wellbeingText()).toHaveAccessibleDescription('Højst 2.000 tegn.');
    expect(readinessText()).not.toHaveAccessibleDescription();
  });

  it('stops the Parathed text at the limit too', async () => {
    const user = await showReview(
      pageWith([mads], {
        1: {
          latest: today(entry(null, '', [], rating(null, 'x'.repeat(1999)))),
        },
      }),
    );

    await user.type(readinessText(), 'yz');

    expect(readinessText()).toHaveValue(`${'x'.repeat(1999)}y`);
    expect(readinessText()).toHaveAccessibleDescription('Højst 2.000 tegn.');
    expect(wellbeingText()).not.toHaveAccessibleDescription();
  });
});

describe('an action point at its limit', () => {
  it('stops typing and says so beside the label', async () => {
    const user = await showReview(
      pageWith([mads], {
        1: { latest: today(entry('red', '', ['x'.repeat(299)])) },
      }),
    );
    const field = screen.getByRole('textbox', { name: 'Handling 1' });

    await user.type(field, 'yz');

    expect(field).toHaveValue(`${'x'.repeat(299)}y`);
    expect(field).toHaveAccessibleDescription(
      'En handling kan højst have 300 tegn.',
    );
  });
});

describe('moving between students', () => {
  it('moves with Alt+↓ and Alt+↑, saves the student being left at once, and stops at the ends', async () => {
    const user = await showEditor(pageWith([mads, zenia]));

    await user.keyboard(alt('{ArrowUp}'));
    expect(currentStudent()).toHaveTextContent('Mads Hansen');

    await user.type(wellbeingText(), 'Trives.');
    await user.keyboard(alt('{ArrowDown}'));
    expect(savedFor(1)).toEqual([entry(null, 'Trives.')]);
    expect(currentStudent()).toHaveTextContent('Zenia Holm');
    expect(startButton()).toHaveFocus();

    await user.keyboard(alt('{ArrowDown}'));
    expect(currentStudent()).toHaveTextContent('Zenia Holm');

    await user.keyboard(alt('{ArrowUp}'));
    expect(currentStudent()).toHaveTextContent('Mads Hansen');
    expect(wellbeingText()).toHaveValue('Trives.');
    expect(wellbeingText()).toHaveFocus();
  });

  it('opens a student clicked in the list, with the cursor where they start', async () => {
    const user = await showReview(
      pageWith([mads, zenia], { 4: { latest: today(entry('green', '')) } }),
    );

    await user.click(rowOf('Zenia Holm'));

    expect(currentStudent()).toHaveTextContent('Zenia Holm');
    expect(wellbeingText()).toHaveFocus();
  });

  it('runs a meeting of five students with the keyboard only, with and without Parathed, skipping one', async () => {
    const students = [
      reviewStudent(1, 'Anna Andersen', 1),
      reviewStudent(2, 'Bo Berg', 1),
      reviewStudent(3, 'Carl Clausen', 2),
      reviewStudent(4, 'Dorte Dahl', 2),
      reviewStudent(5, 'Erik Eriksen', 3),
    ];
    const user = await showReview(pageWith(students));

    /** Alt+N, Trivsel, then Parathed if given, then one action point. */
    const record = async (
      colourKey: string,
      text: string,
      readiness: [string, string] | null,
      actionPoint: string,
    ) => {
      await user.keyboard(alt('n'));
      await user.keyboard(alt(colourKey));
      await user.keyboard(text);
      if (readiness) await user.keyboard(alt(readiness[0]));
      await user.tab();
      await user.tab();
      if (readiness) await user.keyboard(readiness[1]);
      await user.tab();
      await user.keyboard(`${actionPoint}{Enter}`);
      await user.keyboard(alt('{ArrowDown}'));
    };
    await record('1', 'Trives.', ['4', 'Klar til praktik.'], 'Følg op');
    await record('2', 'Træt.', null, 'Ring hjem');
    // Carl is not discussed this time.
    await user.keyboard(alt('{ArrowDown}'));
    await record('3', 'Mistrives.', ['6', 'Ikke klar.'], 'Tal med UU');
    await user.keyboard(alt('n'));
    await user.keyboard(alt('2'));
    await user.keyboard('Bedre.');

    await waitFor(() => {
      expect(savedFor(5).at(-1)).toEqual(entry('yellow', 'Bedre.'));
    });
    expect(savedFor(1).at(-1)).toEqual(
      entry(
        'green',
        'Trives.',
        ['Følg op'],
        rating('green', 'Klar til praktik.'),
      ),
    );
    expect(savedFor(2).at(-1)).toEqual(entry('yellow', 'Træt.', ['Ring hjem']));
    expect(savedFor(3)).toEqual([]);
    expect(savedFor(4).at(-1)).toEqual(
      entry('red', 'Mistrives.', ['Tal med UU'], rating('red', 'Ikke klar.')),
    );
    expect(
      screen.getByText('I dag har 4 af 5 elever fået en farve for trivsel'),
    ).toBeVisible();

    // Back at a student, their editor shows what was typed.
    await user.click(rowOf('Bo Berg'));
    expect(wellbeingText()).toHaveValue('Træt.');
    await user.click(rowOf('Carl Clausen'));
    expect(startButton()).toHaveFocus();
  });
});

describe('saving', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends typed text within a second, without a save action', async () => {
    const page = pageWith([mads], { 1: { latest: today(entry(null, 'x')) } });
    vi.mocked(api.reviewPage).mockResolvedValue(page);
    answerSaves(page.list);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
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
    await screen.findByRole('heading', { level: 1 });

    await user.type(wellbeingText(), ' Trives');
    expect(screen.getByText('Gemmer …')).toBeVisible();
    expect(api.saveEntry).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(SAVE_DELAY_MS));

    expect(savedFor(1)).toEqual([entry(null, 'x Trives')]);
    expect(await screen.findByText('Gemt')).toBeVisible();

    await user.type(readinessText(), 'Klar');
    expect(api.saveEntry).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DELAY_MS));

    expect(savedFor(1).at(-1)).toEqual(
      entry(null, 'x Trives', [], rating(null, 'Klar')),
    );
  });
});

describe('saving whether the vurdering is stored', () => {
  it('tells the core a new vurdering is stored once a save says so, and no longer once it is cleared', async () => {
    const user = await showEditor(pageWith([mads]));

    await user.keyboard(alt('1'));
    await waitFor(() => {
      expect(api.saveEntry).toHaveBeenCalledTimes(1);
    });
    await user.keyboard(alt('1'));
    await waitFor(() => {
      expect(api.saveEntry).toHaveBeenCalledTimes(2);
    });
    await user.keyboard(alt('2'));
    await waitFor(() => {
      expect(api.saveEntry).toHaveBeenCalledTimes(3);
    });

    expect(
      vi.mocked(api.saveEntry).mock.calls.map(([, , stored]) => stored),
    ).toEqual([false, true, false]);
  });
});

describe('a save that fails', () => {
  it('keeps the typed text, shows Ikke gemt, and retries on the next change', async () => {
    const user = await showEditor(pageWith([mads, zenia]));
    const answer = vi.mocked(api.saveEntry).getMockImplementation();
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));

    await user.type(wellbeingText(), 'Trives.');
    await user.keyboard(alt('{ArrowDown}'));

    expect(await screen.findByText('Ikke gemt')).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Elevgennemgang kan ikke gemme i filen.',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'C:\\elevgennemgang.sqlite',
    );
    await user.keyboard(alt('{ArrowUp}'));
    expect(wellbeingText()).toHaveValue('Trives.');

    // The file can be written again: the next change, here for another
    // student, also sends Mads's vurdering.
    if (answer) vi.mocked(api.saveEntry).mockImplementation(answer);
    await user.keyboard(alt('{ArrowDown}'));
    await user.keyboard(alt('n'));
    await user.keyboard(alt('1'));

    await waitFor(() => {
      expect(screen.queryByText('Ikke gemt')).toBeNull();
    });
    expect(savedFor(1).at(-1)).toEqual(entry(null, 'Trives.'));
    expect(savedFor(4).at(-1)?.wellbeing.colour).toBe('green');
  });

  it('tries again from the banner', async () => {
    const user = await showEditor(pageWith([mads]));
    const answer = vi.mocked(api.saveEntry).getMockImplementation();
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
    await user.keyboard(alt('2'));
    expect(await screen.findByText('Ikke gemt')).toBeVisible();

    if (answer) vi.mocked(api.saveEntry).mockImplementation(answer);
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    await waitFor(() => {
      expect(screen.queryByText('Ikke gemt')).toBeNull();
    });
    expect(savedFor(1).at(-1)?.wellbeing.colour).toBe('yellow');
  });
});

describe('the colour history strips', () => {
  const strip = (scale: 'Trivsel' | 'Parathed') =>
    screen.getByRole('list', { name: `${scale} i de seneste vurderinger` });
  const swatches = (scale: 'Trivsel' | 'Parathed') =>
    within(strip(scale))
      .getAllByRole('img')
      .map((swatch) => swatch.getAttribute('aria-label'));
  const places = (scale: 'Trivsel' | 'Parathed') =>
    within(strip(scale)).getAllByRole('listitem', { hidden: true });

  const march = { heldOn: '2026-03-10', colours: colours('green', 'red') };
  const augustSwatch = { heldOn: '2026-08-12', colours: NO_COLOURS };

  it("shows the student's six most recent vurderinger without the editor", async () => {
    await showReview(
      pageWith([mads], {
        1: {
          latest: august(entry(null, 'August.')),
          strip: [null, null, null, null, march, augustSwatch],
        },
      }),
    );

    expect(places('Trivsel')).toHaveLength(6);
    expect(swatches('Trivsel')).toEqual([
      'Trivsel: Grøn, 10. marts 2026',
      'Trivsel: Ingen farve, 12. august 2026',
    ]);
    expect(swatches('Parathed')).toEqual([
      'Parathed: Rød, 10. marts 2026',
      'Parathed: Ingen farve, 12. august 2026',
    ]);
  });

  it('ends with a new vurdering, which follows the colours as they are chosen', async () => {
    const user = await showReview(
      pageWith([mads], {
        1: {
          latest: august(entry(null, 'August.')),
          strip: [null, null, null, null, march, augustSwatch],
          stripBeforeNew: [null, null, null, march, augustSwatch],
        },
      }),
    );

    await user.keyboard(alt('n'));

    expect(places('Trivsel')).toHaveLength(6);
    expect(swatches('Trivsel')).toEqual([
      'Trivsel: Grøn, 10. marts 2026',
      'Trivsel: Ingen farve, 12. august 2026',
      'Trivsel: Ingen farve, 9. december 2026',
    ]);

    // The saves have not answered yet; the swatches change all the same.
    vi.mocked(api.saveEntry).mockImplementation(
      () => new Promise<SaveAnswer>(() => undefined),
    );
    await user.keyboard(alt('2'));
    await user.keyboard(alt('4'));

    expect(swatches('Trivsel').at(-1)).toBe('Trivsel: Gul, 9. december 2026');
    expect(swatches('Parathed').at(-1)).toBe(
      'Parathed: Grøn, 9. december 2026',
    );
  });

  it("puts the colours chosen in today's vurdering in its place", async () => {
    const user = await showReview(
      pageWith([mads], {
        1: {
          latest: today(entry('red', 'I dag.')),
          strip: [
            null,
            null,
            null,
            march,
            augustSwatch,
            { heldOn: TODAY, colours: colours('red') },
          ],
        },
      }),
    );

    await user.keyboard(alt('1'));

    expect(swatches('Trivsel')).toEqual([
      'Trivsel: Grøn, 10. marts 2026',
      'Trivsel: Ingen farve, 12. august 2026',
      'Trivsel: Grøn, 9. december 2026',
    ]);
  });

  it('lets the overview count a colour only once it is saved', async () => {
    const user = await showEditor(pageWith([mads]));
    let finishSave: (() => void) | undefined;
    vi.mocked(api.saveEntry).mockImplementationOnce(
      (studentId, heldOn, _stored, written, on) =>
        new Promise((resolve) => {
          finishSave = () => {
            resolve(
              answerAfterSave(
                pageWith([mads]).list,
                studentId,
                heldOn,
                written,
                on,
              ),
            );
          };
        }),
    );

    await user.keyboard(alt('3'));
    await user.click(screen.getByRole('button', { name: 'Overblik' }));
    expect(api.overview).not.toHaveBeenCalled();

    finishSave?.();
    await waitFor(() => {
      expect(api.overview).toHaveBeenCalled();
    });
  });
});

describe('leaving and coming back', () => {
  /** Visits Elever and comes back to Gennemgang. */
  async function visitElever(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Elever' }));
    await screen.findByRole('heading', { level: 1, name: 'Elever' });
    await user.click(screen.getByRole('button', { name: 'Gennemgang' }));
    await screen.findByRole('heading', { level: 1, name: 'Gennemgang' });
  }

  it('opens the student who was open after a visit to another screen', async () => {
    const user = await showReview(pageWith([mads, zenia]));
    await user.keyboard(alt('{ArrowDown}'));

    await visitElever(user);

    expect(currentStudent()).toHaveTextContent('Zenia Holm');
    expect(startButton()).toHaveFocus();
  });

  it('keeps an open editor with nothing typed while the user visits another screen', async () => {
    const user = await showEditor(pageWith([mads]));

    await visitElever(user);

    expect(wellbeingText()).toHaveValue('');
    expect(wellbeingText()).toHaveFocus();
    expect(api.saveEntry).not.toHaveBeenCalled();
  });

  it('keeps text that could not be saved while the user visits another screen', async () => {
    const user = await showEditor(pageWith([mads]));
    const answer = vi.mocked(api.saveEntry).getMockImplementation();
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
    await user.type(wellbeingText(), 'Trives.');

    await visitElever(user);

    expect(wellbeingText()).toHaveValue('Trives.');
    if (answer) vi.mocked(api.saveEntry).mockImplementation(answer);
    await user.type(wellbeingText(), ' Godt.');
    await waitFor(() => {
      expect(savedFor(1).at(-1)?.wellbeing.text).toBe('Trives. Godt.');
    });
  });

  it('opens a vurdering stored as new as the latest once the page is read again', async () => {
    const user = await showEditor(
      pageWith([mads], { 1: { latest: august(entry('green', 'August.')) } }),
    );
    await user.keyboard(alt('3'));
    await waitFor(() => {
      expect(savedFor(1)).toHaveLength(1);
    });
    vi.mocked(api.reviewPage).mockResolvedValue(
      pageWith([mads], {
        1: {
          latest: today(entry('red', '')),
          previous: august(entry('green', 'August.')),
        },
      }),
    );

    await visitElever(user);

    expect(colourIn('Trivsel', 'Rød')).toBeChecked();
    expect(
      within(
        screen.getByRole('region', { name: 'Forrige vurdering' }),
      ).getByText('August.'),
    ).toBeVisible();
  });

  it('saves a waiting change before the window closes', async () => {
    const close = captureWindowClose();
    const user = await showEditor(pageWith([mads]));

    await user.type(wellbeingText(), 'Trives.');
    const closes = await close.check();

    expect(closes).toBe(true);
    expect(savedFor(1)).toEqual([entry(null, 'Trives.')]);
  });

  it('asks before closing while a change cannot be saved', async () => {
    const close = captureWindowClose();
    const user = await showEditor(pageWith([mads]));
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));

    await user.type(wellbeingText(), 'Trives.');
    let closes: boolean | undefined;
    await act(async () => {
      closes = await close.check();
    });

    expect(closes).toBe(false);
    const dialog = screen.getByRole('dialog', { name: 'Noget er ikke gemt' });
    expect(dialog).toHaveTextContent(
      'Noget af det, du har skrevet, er ikke gemt. Hvis du lukker nu, går det tabt.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Prøv igen' }));
    expect(
      await within(dialog).findByText('Det kan stadig ikke gemmes.'),
    ).toBeVisible();
    expect(api.closeWindow).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole('button', { name: 'Luk uden at gemme' }),
    );
    expect(api.closeWindow).toHaveBeenCalled();
  });

  it('closes the window once a retry from the question saves everything', async () => {
    const close = captureWindowClose();
    const user = await showEditor(pageWith([mads]));
    const answer = vi.mocked(api.saveEntry).getMockImplementation();
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
    await user.type(wellbeingText(), 'Trives.');
    await act(async () => {
      await close.check();
    });

    if (answer) vi.mocked(api.saveEntry).mockImplementation(answer);
    const dialog = screen.getByRole('dialog', { name: 'Noget er ikke gemt' });
    await user.click(within(dialog).getByRole('button', { name: 'Prøv igen' }));

    await waitFor(() => {
      expect(api.closeWindow).toHaveBeenCalled();
    });
    expect(savedFor(1).at(-1)?.wellbeing.text).toBe('Trives.');
  });

  it('asks before another file opens while a change cannot be saved', async () => {
    const onUseAnotherFile = vi.fn();
    const user = await showReview(pageWith([mads]), onUseAnotherFile);
    await user.keyboard(alt('n'));
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
    await user.type(wellbeingText(), 'Trives.');

    // jsdom has no popover API, so the settings panel counts as hidden.
    await user.click(
      screen.getByRole('button', { name: 'Brug en anden fil', hidden: true }),
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Noget er ikke gemt',
    });
    expect(dialog).toHaveTextContent(
      'Hvis du skifter til en anden fil nu, går det tabt.',
    );
    expect(onUseAnotherFile).not.toHaveBeenCalled();
    await user.click(
      within(dialog).getByRole('button', { name: 'Skift fil uden at gemme' }),
    );
    expect(onUseAnotherFile).toHaveBeenCalled();
  });
});

describe('when the review screen cannot be read', () => {
  it('says so and tries again', async () => {
    vi.mocked(api.reviewPage).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    const user = await showReview(
      pageWith([mads], { 1: { latest: today(entry('green', '')) } }),
    );

    expect(
      await screen.findByText(
        'Elevgennemgang kan ikke læse eleverne og deres vurderinger fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.',
      ),
    ).toBeVisible();
    expect(screen.getByText('C:\\elevgennemgang.sqlite')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    expect(
      await screen.findByRole('navigation', { name: 'Elever i gennemgangen' }),
    ).toBeVisible();
    expect(wellbeingText()).toHaveFocus();
  });

  it('puts focus on the heading when there is no student to review', async () => {
    vi.mocked(api.reviewPage).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    const user = await showReview(pageWith([]));

    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    expect(
      await screen.findByText('Der er ingen elever at gennemgå'),
    ).toBeVisible();
    // The button that had focus is gone with the problem.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Gennemgang' }),
    ).toHaveFocus();
  });
});

describe('Fokus on the review screen', () => {
  const staffMember = (id: number, name: string, initials: string) => ({
    id,
    name,
    initials,
    photo: null,
  });
  const karen = staffMember(1, 'Karen Søgaard', 'KASØ');
  const ravn = staffMember(2, 'Bo Ravn', 'BORA');

  beforeEach(() => {
    vi.mocked(api.listStaff).mockResolvedValue([karen, ravn]);
    vi.mocked(api.setFocus).mockClear();
  });

  const focusButton = () => screen.getByRole('button', { name: /^Fokus:/ });

  it("shows the student's Fokus next to their semester, with its shortcut", async () => {
    await showReview(pageWith([mads, aase], { 1: { focus: [1, 2] } }));

    expect(focusButton()).toHaveAccessibleName(
      'Fokus: Bo Ravn og Karen Søgaard',
    );
    expect(screen.getByText('Alt+F')).toBeVisible();
  });

  it('opens the picker with Alt+F while typing, saves each tick, and puts the cursor back', async () => {
    const user = await showEditor(
      pageWith([mads, aase], { 1: { focus: [1] } }),
    );
    await user.keyboard('Trives');

    await user.keyboard(alt('f'));
    const picker = screen.getByRole('dialog', { name: 'Fokus på Mads Hansen' });
    expect(
      within(picker).getByRole('checkbox', { name: 'Karen Søgaard' }),
    ).toBeChecked();
    await user.click(within(picker).getByRole('checkbox', { name: 'Bo Ravn' }));
    expect(api.setFocus).toHaveBeenLastCalledWith(1, [1, 2]);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(wellbeingText()).toHaveFocus();
    expect(wellbeingText()).toHaveValue('Trives');
    expect(focusButton()).toHaveAccessibleName(
      'Fokus: Bo Ravn og Karen Søgaard',
    );
  });

  it('opens the picker with Alt+F without the editor too', async () => {
    const user = await showReview(pageWith([mads]));

    await user.keyboard(alt('f'));

    expect(
      screen.getByRole('dialog', { name: 'Fokus på Mads Hansen' }),
    ).toBeVisible();
  });

  it('opens the picker from the button and goes back to it', async () => {
    const user = await showReview(pageWith([mads]));

    await user.click(focusButton());
    await user.click(screen.getByRole('button', { name: 'Luk' }));

    expect(focusButton()).toHaveFocus();
    expect(focusButton()).toHaveAccessibleName('Fokus: ingen valgt');
  });

  it('reads nothing when moving to the next student', async () => {
    const user = await showReview(
      pageWith([mads, aase], { 2: { focus: [2] } }),
    );
    vi.mocked(api.reviewPage).mockClear();
    vi.mocked(api.listStaff).mockClear();

    await user.keyboard(alt('{ArrowDown}'));

    expect(currentStudent()).toHaveTextContent('Åse Bøgh');
    expect(api.reviewPage).not.toHaveBeenCalled();
    expect(api.listStaff).not.toHaveBeenCalled();
  });

  it("keeps each student's own Fokus when moving between students", async () => {
    const user = await showReview(
      pageWith([mads, aase], { 2: { focus: [2] } }),
    );
    await user.click(focusButton());
    await user.click(screen.getByRole('checkbox', { name: 'Karen Søgaard' }));
    await user.keyboard('{Escape}');

    await user.keyboard(alt('{ArrowDown}'));

    expect(currentStudent()).toHaveTextContent('Åse Bøgh');
    expect(focusButton()).toHaveAccessibleName('Fokus: Bo Ravn');
    await user.keyboard(alt('{ArrowUp}'));
    expect(focusButton()).toHaveAccessibleName('Fokus: Karen Søgaard');
  });
});

describe('responsible staff on the review screen', () => {
  const staffMember = (id: number, name: string, initials: string) => ({
    id,
    name,
    initials,
    photo: null,
  });
  const karen = staffMember(1, 'Karen Søgaard', 'KASØ');
  const ravn = staffMember(2, 'Bo Ravn', 'BORA');
  const lene = staffMember(3, 'Lene Dahl', 'LEDA');

  beforeEach(() => {
    vi.mocked(api.listStaff).mockResolvedValue([karen, ravn, lene]);
  });

  /** A vurdering with action points that have responsible staff. */
  const withPoints = (...points: ReturnType<typeof point>[]) => ({
    ...entry('green', ''),
    actionPoints: points,
  });

  const responsibleButtons = () =>
    screen.queryAllByRole('button', { name: /ansvarlig/i });

  /** The names in a group of the picker, in the order shown. */
  const namesIn = (group: HTMLElement) =>
    within(group)
      .getAllByRole('checkbox')
      .map((box) => box.closest('label')?.textContent ?? '');

  it('gives each action point with text an Ansvarlig button, and the empty field none', async () => {
    await showReview(
      pageWith([mads], {
        1: {
          latest: today(
            withPoints(point('Ring til mor', [1, 2]), point('Følg op')),
          ),
        },
      }),
    );

    expect(
      responsibleButtons().map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Ansvarlige: Bo Ravn og Karen Søgaard', 'Vælg ansvarlige']);
    expect(responsibleButtons()[1]).toHaveAttribute(
      'title',
      'Vælg ansvarlige (Alt+A)',
    );
  });

  it("opens the picker with Alt+A, with the student's Fokus first, and puts the cursor back", async () => {
    const user = await showReview(
      pageWith([mads], {
        1: { latest: today(withPoints(point('Ring til mor'))), focus: [2] },
      }),
    );
    const first = screen.getByRole('textbox', { name: 'Handling 1' });
    await user.click(first);

    await user.keyboard(alt('a'));

    const picker = screen.getByRole('dialog', {
      name: 'Ansvarlig for: Ring til mor',
    });
    const fokus = within(picker).getByRole('group', { name: 'Elevens fokus' });
    const others = within(picker).getByRole('group', {
      name: 'Andre medarbejdere',
    });
    expect(namesIn(fokus)).toEqual([expect.stringContaining('Bo Ravn')]);
    expect(namesIn(others)).toEqual([
      expect.stringContaining('Karen Søgaard'),
      expect.stringContaining('Lene Dahl'),
    ]);
    await user.click(
      within(picker).getByRole('checkbox', { name: 'Lene Dahl' }),
    );
    await user.keyboard('{Escape}');

    expect(first).toHaveFocus();
    expect(responsibleButtons()[0]).toHaveAccessibleName(
      'Ansvarlig: Lene Dahl',
    );
  });

  it('does nothing with Alt+A in the empty field', async () => {
    const user = await showEditor(pageWith([mads]));
    await user.click(screen.getByRole('textbox', { name: 'Ny handling' }));

    await user.keyboard(alt('a'));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(responsibleButtons()).toEqual([]);
  });

  it('lists every staff member in one group when the student has no Fokus', async () => {
    const user = await showReview(
      pageWith([mads], { 1: { latest: today(withPoints(point('Følg op'))) } }),
    );

    await user.click(responsibleButtons()[0] as HTMLElement);

    const picker = screen.getByRole('dialog');
    expect(within(picker).queryByText('Elevens fokus')).toBeNull();
    expect(within(picker).getAllByRole('checkbox')).toHaveLength(3);
  });

  it('saves the responsible staff with the vurdering within a second', async () => {
    const user = await showEditor(pageWith([mads]));
    await user.click(screen.getByRole('textbox', { name: 'Ny handling' }));
    await user.keyboard('Ring til mor');
    await user.keyboard(alt('a'));
    await user.click(screen.getByRole('checkbox', { name: 'Karen Søgaard' }));
    await user.click(screen.getByRole('checkbox', { name: 'Bo Ravn' }));
    await user.keyboard('{Escape}');

    await waitFor(
      () => {
        expect(savedFor(1).at(-1)?.actionPoints).toEqual([
          point('Ring til mor', [1, 2]),
        ]);
      },
      { timeout: SAVE_DELAY_MS + 500 },
    );
  });

  it('removes an action point whose text is cleared and left, with its responsible staff', async () => {
    const user = await showReview(
      pageWith([mads], {
        1: {
          latest: today(
            withPoints(point('Ring til mor', [1]), point('Følg op')),
          ),
        },
      }),
    );
    await user.clear(screen.getByRole('textbox', { name: 'Handling 1' }));
    expect(responsibleButtons()).toHaveLength(1);

    await user.tab();

    await waitFor(() => {
      expect(savedFor(1).at(-1)?.actionPoints).toEqual([point('Følg op')]);
    });
  });

  it('runs a meeting of five students with the keyboard only, choosing Fokus for two and responsible staff for three action points', async () => {
    vi.mocked(api.setFocus).mockClear();
    const students = [
      reviewStudent(1, 'Anna Andersen', 1),
      reviewStudent(2, 'Bo Berg', 1),
      reviewStudent(3, 'Carl Clausen', 2),
      reviewStudent(4, 'Dorte Dahl', 2),
      reviewStudent(5, 'Erik Eriksen', 3),
    ];
    const user = await showReview(pageWith(students));
    /** Ticks the first staff member in the open picker and closes it. */
    const tickFirst = async () => {
      await user.keyboard(' ');
      await user.keyboard('{Escape}');
    };
    /** Alt+N, a colour, a text and action points, the first ones with the
     * first staff member responsible. */
    const record = async (
      colourKey: string,
      text: string,
      points: string[],
      responsible: number,
    ) => {
      await user.keyboard(alt('n'));
      await user.keyboard(alt(colourKey));
      await user.keyboard(text);
      await user.tab();
      await user.tab();
      await user.tab();
      for (const [index, written] of points.entries()) {
        await user.keyboard(written);
        if (index < responsible) {
          await user.keyboard(alt('a'));
          await tickFirst();
        }
        await user.keyboard('{Enter}');
      }
      await user.keyboard(alt('{ArrowDown}'));
    };

    await user.keyboard(alt('f'));
    await tickFirst();
    await record('1', 'Trives.', ['Følg op', 'Ring hjem'], 2);
    await record('2', 'Træt.', ['Tal med UU'], 1);
    await user.keyboard(alt('f'));
    await tickFirst();
    await record('3', 'Glad.', ['Ros ham'], 0);
    await record('1', 'Fint.', [], 0);
    await user.keyboard(alt('n'));
    await user.keyboard(alt('3'));

    await waitFor(() => {
      expect(savedFor(5).at(-1)?.wellbeing.colour).toBe('red');
    });
    expect(savedFor(1).at(-1)?.actionPoints).toEqual([
      point('Følg op', [2]),
      point('Ring hjem', [2]),
    ]);
    expect(savedFor(2).at(-1)?.actionPoints).toEqual([
      point('Tal med UU', [2]),
    ]);
    expect(savedFor(3).at(-1)?.actionPoints).toEqual([point('Ros ham')]);
    expect(vi.mocked(api.setFocus).mock.calls).toEqual([
      [1, [2]],
      [3, [2]],
    ]);
  });

  it('shows the responsible staff after each action point of a stored vurdering', async () => {
    await showReview(
      pageWith([mads], {
        1: {
          latest: august(
            withPoints(point('Ring til mor', [3, 1]), point('Følg op')),
          ),
        },
      }),
    );

    const latest = screen.getByRole('region', { name: 'Seneste vurdering' });
    const items = within(latest)
      .getAllByRole('listitem')
      .filter((item) => item.closest('[aria-label="Ansvarlige"]') === null);
    expect(items[0]).toHaveTextContent('Ring til mor');
    expect(
      within(items[0] as HTMLElement).getByRole('list', {
        name: 'Ansvarlige',
      }),
    ).toHaveTextContent(/KASØ.*LEDA/);
    expect(items[1]).toHaveTextContent('Følg op');
    expect(within(items[1] as HTMLElement).queryByRole('list')).toBeNull();
  });
});
