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
  Colour,
  Entry,
  PreviousEntry,
  Review,
  ReviewPage,
  ReviewStudent,
  Strip,
} from '../../api';
import { SAVE_DELAY_MS } from '../../components/useSaver';
import { MainShell } from '../MainShell';

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api')>();
  return {
    ...actual,
    reviewPage: vi.fn(),
    startReview: vi.fn(),
    changeReviewDate: vi.fn(),
    saveEntry: vi.fn(),
    overview: vi.fn(() =>
      Promise.resolve({ dates: [], students: [], anyFormer: false }),
    ),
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
const limits = { summaryMaxChars: 2000, actionPointMaxChars: 300 };

function participant(
  id: number,
  name: string,
  semester: number | null,
  colour: Colour | null = null,
): ReviewStudent {
  return { id, name, semester, colour, lacksColour: false };
}

function reviewOf(
  students: ReviewStudent[],
  { heldOn = TODAY, earliestDate = null as string | null, id = 1 } = {},
): Review {
  const coloured = students.filter(({ colour }) => colour !== null).length;
  return {
    id,
    heldOn,
    earliestDate,
    students,
    progress: {
      coloured,
      total: students.length,
      complete: students.length > 0 && coloured === students.length,
    },
  };
}

interface Entries {
  entry?: Entry;
  previous?: PreviousEntry;
  strip?: Strip;
}

function pageWith(
  review: Review | null,
  entries: Record<number, Entries> = {},
  canStart = true,
): ReviewPage {
  return {
    today: TODAY,
    canStart,
    limits,
    earliestStartDate: review?.heldOn ?? null,
    latest: review && {
      review,
      entries: review.students.map(({ id }) => ({
        studentId: id,
        entry: entries[id]?.entry ?? null,
        previous: entries[id]?.previous ?? null,
        strip: entries[id]?.strip ?? [],
      })),
    },
  };
}

/** Answers saves as the core does: with the review's student list, the
 * student's colour and marker taken from the saved entry. */
function answerSaves(review: Review) {
  let current = review;
  vi.mocked(api.saveEntry).mockImplementation((_review, studentId, entry) => {
    const hasText =
      entry.summary.trim() !== '' || entry.actionPoints.length > 0;
    const students = current.students.map((student) =>
      student.id === studentId
        ? {
            ...student,
            colour: entry.colour,
            lacksColour: entry.colour === null && hasText,
          }
        : student,
    );
    current = reviewOf(students, current);
    return Promise.resolve(current);
  });
}

async function showReview(page: ReviewPage, onUseAnotherFile = vi.fn()) {
  vi.mocked(api.reviewPage).mockResolvedValue(page);
  if (page.latest) answerSaves(page.latest.review);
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

/** The entries saved for a student, oldest first. */
function savedFor(studentId: number): Entry[] {
  return vi
    .mocked(api.saveEntry)
    .mock.calls.filter(([, id]) => id === studentId)
    .map(([, , entry]) => entry);
}

const currentStudent = () =>
  screen
    .getAllByRole('heading', { level: 2 })
    .find((heading) => heading.closest('section[aria-labelledby]'));

const summary = () => screen.getByRole('textbox', { name: 'Opsummering' });

const rowOf = (name: string) =>
  screen.getByRole('button', { name: new RegExp(`^${name}`) });

const alt = (key: string) => `{Alt>}${key}{/Alt}`;

const mads = participant(1, 'Mads Hansen', 3);
const aase = participant(2, 'Åse Bøgh', 3);
const bo = participant(3, 'Bo Berg', 1);
const zenia = participant(4, 'Zenia Holm', 3);

beforeEach(() => {
  vi.mocked(api.saveEntry).mockReset();
  vi.mocked(api.startReview).mockReset();
  vi.mocked(api.changeReviewDate).mockReset();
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

describe('starting a review', () => {
  it('confirms the date in large text before the first review starts', async () => {
    const user = await showReview(pageWith(null));
    const started = reviewOf([mads, bo]);
    vi.mocked(api.startReview).mockResolvedValue({
      outcome: 'started',
      page: pageWith(started),
    });
    answerSaves(started);

    expect(screen.getByText('Ingen gennemgange endnu')).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: 'Start ny gennemgang' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Start ny gennemgang' });
    expect(within(dialog).getByLabelText('Dato for gennemgangen')).toHaveValue(
      TODAY,
    );
    expect(
      within(dialog).getByText('Start en ny gennemgang den 9. december 2026?'),
    ).toBeVisible();
    expect(within(dialog).queryByText(/kan den forrige ikke/)).toBeNull();

    await user.click(
      within(dialog).getByRole('button', { name: 'Start gennemgangen' }),
    );

    expect(api.startReview).toHaveBeenCalledWith(TODAY);
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Gennemgang 9. december 2026',
      }),
    ).toBeVisible();
    expect(currentStudent()).toHaveTextContent('Bo Berg');
    expect(summary()).toHaveFocus();
  });

  it('cannot start a review without students who can take part', async () => {
    await showReview(pageWith(null, {}, false));

    const start = screen.getByRole('button', { name: 'Start ny gennemgang' });
    expect(start).toBeDisabled();
    expect(start).toHaveAccessibleDescription(
      'Der er ingen elever at gennemgå. Tilføj elever under Elever.',
    );
  });

  it('shows why a date cannot be used, and cancelling starts nothing', async () => {
    const user = await showReview(pageWith(null));
    vi.mocked(api.startReview).mockResolvedValue({
      outcome: 'invalidDate',
      problem: 'afterToday',
      earliest: null,
    });

    await user.click(
      screen.getByRole('button', { name: 'Start ny gennemgang' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Start ny gennemgang' });
    const date = within(dialog).getByLabelText('Dato for gennemgangen');
    fireEvent.change(date, { target: { value: '2026-12-10' } });
    expect(
      within(dialog).getByText('Start en ny gennemgang den 10. december 2026?'),
    ).toBeVisible();
    await user.click(
      within(dialog).getByRole('button', { name: 'Start gennemgangen' }),
    );

    expect(date).toHaveAccessibleDescription(
      'Datoen kan ikke ligge efter i dag.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Annuller' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Ingen gennemgange endnu')).toBeVisible();
    expect(api.startReview).toHaveBeenCalledTimes(1);
  });

  it('says that the latest review can no longer be changed once a new one starts', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads], { heldOn: '2026-08-12' })),
    );

    await user.click(
      screen.getByRole('button', { name: 'Start ny gennemgang' }),
    );

    const dialog = screen.getByRole('dialog', { name: 'Start ny gennemgang' });
    expect(
      within(dialog).getByText(
        'Når den nye gennemgang er startet, kan den forrige ikke længere rettes.',
      ),
    ).toBeVisible();
    expect(
      within(dialog).getByLabelText('Dato for gennemgangen'),
    ).toHaveAttribute('min', '2026-08-12');
  });
});

describe('starting a new review while one is open', () => {
  it('saves what was typed in the open review first', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));

    await user.type(summary(), 'Trives.');
    await user.click(
      screen.getByRole('button', { name: 'Start ny gennemgang' }),
    );

    await screen.findByRole('dialog', { name: 'Start ny gennemgang' });
    expect(savedFor(1)).toEqual([
      { colour: null, summary: 'Trives.', actionPoints: [] },
    ]);
  });

  it('does not start while something typed is not saved', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));

    await user.type(summary(), 'Trives.');
    await user.click(
      screen.getByRole('button', { name: 'Start ny gennemgang' }),
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Start ny gennemgang',
    });
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Noget af det, du har skrevet, er ikke gemt endnu.',
    );
    expect(
      within(dialog).getByRole('button', { name: 'Start gennemgangen' }),
    ).toBeDisabled();
    expect(api.startReview).not.toHaveBeenCalled();
  });

  it('cannot start when no student can take part', async () => {
    await showReview(pageWith(reviewOf([mads]), {}, false));

    const start = screen.getByRole('button', { name: 'Start ny gennemgang' });
    expect(start).toBeDisabled();
    expect(start).toHaveAccessibleDescription(
      'Der er ingen elever at gennemgå. Tilføj elever under Elever.',
    );
  });
});

describe('the review screen', () => {
  it('groups the students by semester on the review date and opens the first without a colour', async () => {
    const later = participant(5, 'Ny Elev', null);
    await showReview(
      pageWith(
        reviewOf([zenia, mads, { ...bo, colour: 'green' }, aase, later]),
      ),
    );

    const list = screen.getByRole('navigation', {
      name: 'Elever i gennemgangen',
    });
    expect(
      within(list)
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual([
      '1. semester',
      '3. semester',
      'Ikke startet på gennemgangens dato',
    ]);
    const third = within(list).getByRole('region', { name: '3. semester' });
    expect(
      within(third)
        .getAllByRole('button')
        .map((row) => row.textContent),
    ).toEqual(['Mads Hansen', 'Zenia Holm', 'Åse Bøgh']);
    expect(within(list).getByText('1 af 5 elever har en farve')).toBeVisible();
    expect(currentStudent()).toHaveTextContent('Mads Hansen');
    expect(rowOf('Mads Hansen')).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('3. semester', { selector: 'p' })).toBeVisible();
    expect(summary()).toHaveFocus();
  });

  it('shows the previous entry next to the new one, or says there is none', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads, zenia]), {
        1: {
          previous: {
            heldOn: '2026-08-12',
            colour: 'yellow',
            summary: 'Sover dårligt.',
            actionPoints: ['Ring til mor'],
          },
        },
      }),
    );

    const previous = screen.getByRole('region', { name: 'Forrige vurdering' });
    expect(within(previous).getByText('12. august 2026 · Gul')).toBeVisible();
    expect(
      within(previous).getByRole('img', { name: 'Gul, 12. august 2026' }),
    ).toBeVisible();
    expect(within(previous).getByText('Sover dårligt.')).toBeVisible();
    expect(within(previous).getByText('Ring til mor')).toBeVisible();

    await user.keyboard(alt('{ArrowDown}'));

    expect(
      within(
        screen.getByRole('region', { name: 'Forrige vurdering' }),
      ).getByText('Ingen tidligere gennemgang'),
    ).toBeVisible();
  });

  it('says so when every student has a colour', async () => {
    await showReview(
      pageWith(
        reviewOf([
          { ...mads, colour: 'green' },
          { ...bo, colour: 'red' },
        ]),
      ),
    );

    expect(screen.getByText('Alle 2 elever har en farve')).toBeVisible();
    expect(currentStudent()).toHaveTextContent('Bo Berg');
  });
});

describe('recording a student', () => {
  it('chooses and clears a colour with Alt+1, Alt+2 and Alt+3 while typing, and saves it at once', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));

    await user.type(summary(), 'Trives');
    await user.keyboard(alt('2'));

    expect(screen.getByRole('radio', { name: 'Gul' })).toBeChecked();
    expect(summary()).toHaveValue('Trives');
    expect(summary()).toHaveFocus();
    await waitFor(() => {
      expect(savedFor(1).at(-1)).toEqual({
        colour: 'yellow',
        summary: 'Trives',
        actionPoints: [],
      });
    });
    expect(
      within(rowOf('Mads Hansen')).getByRole('img', {
        name: 'Gul, 9. december 2026',
      }),
    ).toBeVisible();

    await user.keyboard(alt('3'));
    expect(screen.getByRole('radio', { name: 'Rød' })).toBeChecked();
    await user.keyboard(alt('3'));
    expect(screen.getByRole('radio', { name: 'Rød' })).not.toBeChecked();
    await waitFor(() => {
      expect(savedFor(1).at(-1)?.colour).toBeNull();
    });
  });

  it('lets AltGr+2 type "@" without changing the colour', async () => {
    await showReview(pageWith(reviewOf([mads])));

    const notPrevented = fireEvent.keyDown(summary(), {
      key: '@',
      code: 'Digit2',
      altKey: true,
      ctrlKey: true,
    });

    expect(notPrevented).toBe(true);
    expect(screen.getByRole('radio', { name: 'Gul' })).not.toBeChecked();
    expect(api.saveEntry).not.toHaveBeenCalled();
  });

  it('chooses a colour with the mouse too, and clears it by choosing it again', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));
    const green = screen.getByRole('radio', { name: 'Grøn' });

    await user.click(green);
    expect(green).toBeChecked();
    await user.click(green);
    expect(green).not.toBeChecked();
  });

  it('keeps one empty action point field: Enter moves on, Backspace removes an empty one', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));

    await user.click(summary());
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
        'Ring til mor',
        'Følg op',
      ]);
    });
  });

  it('removes an emptied action point when it is left', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads]), {
        1: {
          entry: {
            colour: 'red',
            summary: '',
            actionPoints: ['Ring til mor', 'Følg op'],
          },
        },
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

  it('marks an entry with text but no colour in the list', async () => {
    const user = await showReview(pageWith(reviewOf([mads, zenia])));

    await user.type(summary(), 'Ikke drøftet færdig.');
    await user.keyboard(alt('{ArrowDown}'));

    expect(
      await within(rowOf('Mads Hansen')).findByText('Mangler farve'),
    ).toBeVisible();
  });

  it('stops typing at the limit and says so beside the label', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads]), {
        1: {
          entry: { colour: null, summary: 'x'.repeat(1999), actionPoints: [] },
        },
      }),
    );

    await user.type(summary(), 'yz');

    expect(summary()).toHaveValue(`${'x'.repeat(1999)}y`);
    expect(summary()).toHaveAccessibleDescription(
      'Opsummeringen kan højst have 2.000 tegn.',
    );
  });
});

describe('an action point at its limit', () => {
  it('stops typing and says so beside the label', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads]), {
        1: {
          entry: {
            colour: 'red',
            summary: '',
            actionPoints: ['x'.repeat(299)],
          },
        },
      }),
    );
    const point = screen.getByRole('textbox', { name: 'Handling 1' });

    await user.type(point, 'yz');

    expect(point).toHaveValue(`${'x'.repeat(299)}y`);
    expect(point).toHaveAccessibleDescription(
      'En handling kan højst have 300 tegn.',
    );
  });
});

describe('moving between students', () => {
  it('moves with Alt+↓ and Alt+↑, saves the student being left at once, and stops at the ends', async () => {
    const user = await showReview(pageWith(reviewOf([mads, zenia])));

    await user.keyboard(alt('{ArrowUp}'));
    expect(currentStudent()).toHaveTextContent('Mads Hansen');

    await user.type(summary(), 'Trives.');
    await user.keyboard(alt('{ArrowDown}'));
    expect(savedFor(1)).toEqual([
      { colour: null, summary: 'Trives.', actionPoints: [] },
    ]);
    expect(currentStudent()).toHaveTextContent('Zenia Holm');
    expect(summary()).toHaveFocus();
    expect(summary()).toHaveValue('');

    await user.keyboard(alt('{ArrowDown}'));
    expect(currentStudent()).toHaveTextContent('Zenia Holm');

    await user.keyboard(alt('{ArrowUp}'));
    expect(currentStudent()).toHaveTextContent('Mads Hansen');
    expect(summary()).toHaveValue('Trives.');
  });

  it('opens a student clicked in the list, with the cursor in the summary', async () => {
    const user = await showReview(pageWith(reviewOf([mads, zenia])));

    await user.click(rowOf('Zenia Holm'));

    expect(currentStudent()).toHaveTextContent('Zenia Holm');
    expect(summary()).toHaveFocus();
  });

  it('runs a full review of five students with the keyboard only, leaving one without an entry', async () => {
    const students = [
      participant(1, 'Anna Andersen', 1),
      participant(2, 'Bo Berg', 1),
      participant(3, 'Carl Clausen', 2),
      participant(4, 'Dorte Dahl', 2),
      participant(5, 'Erik Eriksen', 3),
    ];
    const user = await showReview(pageWith(reviewOf(students)));

    const record = async (colourKey: string, text: string, point: string) => {
      await user.keyboard(alt(colourKey));
      await user.keyboard(text);
      await user.tab();
      await user.keyboard(`${point}{Enter}`);
      await user.keyboard(alt('{ArrowDown}'));
    };
    await record('1', 'Trives.', 'Følg op');
    await record('2', 'Træt.', 'Ring hjem');
    // Carl is not discussed this time.
    await user.keyboard(alt('{ArrowDown}'));
    await record('3', 'Mistrives.', 'Tal med UU');
    await user.keyboard(alt('2'));
    await user.keyboard('Bedre.');

    await waitFor(() => {
      expect(savedFor(5).at(-1)).toEqual({
        colour: 'yellow',
        summary: 'Bedre.',
        actionPoints: [],
      });
    });
    expect(savedFor(1).at(-1)).toEqual({
      colour: 'green',
      summary: 'Trives.',
      actionPoints: ['Følg op'],
    });
    expect(savedFor(2).at(-1)).toEqual({
      colour: 'yellow',
      summary: 'Træt.',
      actionPoints: ['Ring hjem'],
    });
    expect(savedFor(3)).toEqual([]);
    expect(savedFor(4).at(-1)).toEqual({
      colour: 'red',
      summary: 'Mistrives.',
      actionPoints: ['Tal med UU'],
    });
    expect(screen.getByText('4 af 5 elever har en farve')).toBeVisible();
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
    vi.mocked(api.reviewPage).mockResolvedValue(pageWith(reviewOf([mads])));
    answerSaves(reviewOf([mads]));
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

    await user.type(summary(), 'Trives');
    expect(screen.getByText('Gemmer …')).toBeVisible();
    expect(api.saveEntry).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(SAVE_DELAY_MS));

    expect(savedFor(1)).toEqual([
      { colour: null, summary: 'Trives', actionPoints: [] },
    ]);
    expect(await screen.findByText('Gemt')).toBeVisible();
  });
});

describe('a save that fails', () => {
  it('keeps the typed text, shows Ikke gemt, and retries on the next change', async () => {
    const user = await showReview(pageWith(reviewOf([mads, zenia])));
    const answer = vi.mocked(api.saveEntry).getMockImplementation();
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));

    await user.type(summary(), 'Trives.');
    await user.keyboard(alt('{ArrowDown}'));

    expect(await screen.findByText('Ikke gemt')).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Elevgennemgang kan ikke gemme i filen.',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'C:\\elevgennemgang.sqlite',
    );
    await user.keyboard(alt('{ArrowUp}'));
    expect(summary()).toHaveValue('Trives.');

    // The file can be written again: the next change, here for another
    // student, also sends Mads's entry.
    if (answer) vi.mocked(api.saveEntry).mockImplementation(answer);
    await user.keyboard(alt('{ArrowDown}'));
    await user.keyboard(alt('1'));

    await waitFor(() => {
      expect(screen.queryByText('Ikke gemt')).toBeNull();
    });
    expect(savedFor(1).at(-1)).toEqual({
      colour: null,
      summary: 'Trives.',
      actionPoints: [],
    });
    expect(savedFor(4).at(-1)?.colour).toBe('green');
  });

  it('tries again from the banner', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));
    const answer = vi.mocked(api.saveEntry).getMockImplementation();
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
    await user.keyboard(alt('2'));
    expect(await screen.findByText('Ikke gemt')).toBeVisible();

    if (answer) vi.mocked(api.saveEntry).mockImplementation(answer);
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    await waitFor(() => {
      expect(screen.queryByText('Ikke gemt')).toBeNull();
    });
    expect(savedFor(1).at(-1)?.colour).toBe('yellow');
  });
});

describe('changing the date', () => {
  it('moves the latest review to a corrected date, and its semesters follow', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads], { earliestDate: '2026-08-12' })),
    );
    vi.mocked(api.changeReviewDate).mockResolvedValueOnce({
      outcome: 'invalidDate',
      problem: 'beforeEarlier',
      earliest: '2026-08-12',
    });

    await user.click(screen.getByRole('button', { name: 'Ret dato' }));
    const dialog = screen.getByRole('dialog', { name: 'Ret dato' });
    const date = within(dialog).getByLabelText('Dato for gennemgangen');
    expect(date).toHaveValue(TODAY);
    expect(date).toHaveAttribute('min', '2026-08-12');
    expect(date).toHaveAttribute('max', TODAY);
    fireEvent.change(date, { target: { value: '2026-08-01' } });
    await user.click(within(dialog).getByRole('button', { name: 'Gem dato' }));

    expect(date).toHaveAccessibleDescription(
      'Datoen kan ikke ligge før 12. august 2026, hvor den forrige gennemgang blev holdt.',
    );

    vi.mocked(api.changeReviewDate).mockResolvedValueOnce({
      outcome: 'changed',
      review: reviewOf([{ ...mads, semester: 2 }], {
        heldOn: '2026-08-13',
        earliestDate: '2026-08-12',
      }),
    });
    fireEvent.change(date, { target: { value: '2026-08-13' } });
    await user.click(within(dialog).getByRole('button', { name: 'Gem dato' }));

    expect(api.changeReviewDate).toHaveBeenLastCalledWith(1, '2026-08-13');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Gennemgang 13. august 2026',
      }),
    ).toBeVisible();
    expect(screen.getByRole('region', { name: '2. semester' })).toBeVisible();
  });
});

describe('the colour history strip', () => {
  const strip = () =>
    screen.getByRole('list', { name: 'Farver i de seneste gennemgange' });
  const swatches = () =>
    within(strip())
      .getAllByRole('img')
      .map((swatch) => swatch.getAttribute('aria-label'));

  it("shows the student's recent colours and follows the colour as it is chosen", async () => {
    const user = await showReview(
      pageWith(reviewOf([mads]), {
        1: {
          strip: [
            null,
            { heldOn: '2026-03-10', colour: 'green' },
            { heldOn: '2026-08-12', colour: null },
          ],
        },
      }),
    );

    expect(swatches()).toEqual([
      'Grøn, 10. marts 2026',
      'Ingen farve, 12. august 2026',
      'Ingen farve, 9. december 2026',
    ]);
    expect(
      within(strip()).getAllByRole('listitem', { hidden: true }),
    ).toHaveLength(4);

    // The save has not answered yet; the swatch changes all the same.
    vi.mocked(api.saveEntry).mockImplementationOnce(
      () => new Promise<Review>(() => undefined),
    );
    await user.keyboard(alt('2'));

    expect(swatches()).toEqual([
      'Grøn, 10. marts 2026',
      'Ingen farve, 12. august 2026',
      'Gul, 9. december 2026',
    ]);
  });

  it('lets the overview count a colour only once it is saved', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));
    let finishSave: (() => void) | undefined;
    vi.mocked(api.saveEntry).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishSave = () => {
            resolve(reviewOf([{ ...mads, colour: 'red' }]));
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
  it('opens the student who was open after a visit to another screen', async () => {
    const user = await showReview(pageWith(reviewOf([mads, zenia])));
    await user.keyboard(alt('{ArrowDown}'));

    await user.click(screen.getByRole('button', { name: 'Elever' }));
    await screen.findByRole('heading', { level: 1, name: 'Elever' });
    await user.click(screen.getByRole('button', { name: 'Gennemgang' }));

    await screen.findByRole('heading', { level: 1, name: /Gennemgang 9/ });
    expect(currentStudent()).toHaveTextContent('Zenia Holm');
    expect(summary()).toHaveFocus();
  });

  it('keeps text that could not be saved while the user visits another screen', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));
    const answer = vi.mocked(api.saveEntry).getMockImplementation();
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
    await user.type(summary(), 'Trives.');

    await user.click(screen.getByRole('button', { name: 'Elever' }));
    await screen.findByRole('heading', { level: 1, name: 'Elever' });
    await user.click(screen.getByRole('button', { name: 'Gennemgang' }));
    await screen.findByRole('heading', { level: 1, name: /Gennemgang 9/ });

    expect(summary()).toHaveValue('Trives.');
    if (answer) vi.mocked(api.saveEntry).mockImplementation(answer);
    await user.type(summary(), ' Godt.');
    await waitFor(() => {
      expect(savedFor(1).at(-1)?.summary).toBe('Trives. Godt.');
    });
  });

  it('saves a waiting change before the window closes', async () => {
    const close = captureWindowClose();
    const user = await showReview(pageWith(reviewOf([mads])));

    await user.type(summary(), 'Trives.');
    const closes = await close.check();

    expect(closes).toBe(true);
    expect(savedFor(1)).toEqual([
      { colour: null, summary: 'Trives.', actionPoints: [] },
    ]);
  });

  it('asks before closing while a change cannot be saved', async () => {
    const close = captureWindowClose();
    const user = await showReview(pageWith(reviewOf([mads])));
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));

    await user.type(summary(), 'Trives.');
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
    const user = await showReview(pageWith(reviewOf([mads])));
    const answer = vi.mocked(api.saveEntry).getMockImplementation();
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
    await user.type(summary(), 'Trives.');
    await act(async () => {
      await close.check();
    });

    if (answer) vi.mocked(api.saveEntry).mockImplementation(answer);
    const dialog = screen.getByRole('dialog', { name: 'Noget er ikke gemt' });
    await user.click(within(dialog).getByRole('button', { name: 'Prøv igen' }));

    await waitFor(() => {
      expect(api.closeWindow).toHaveBeenCalled();
    });
    expect(savedFor(1).at(-1)?.summary).toBe('Trives.');
  });

  it('asks before another file opens while a change cannot be saved', async () => {
    const onUseAnotherFile = vi.fn();
    const user = await showReview(pageWith(reviewOf([mads])), onUseAnotherFile);
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
    await user.type(summary(), 'Trives.');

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

describe('when the review cannot be read', () => {
  it('says so and tries again', async () => {
    vi.mocked(api.reviewPage).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    const user = await showReview(pageWith(reviewOf([mads])));

    expect(
      await screen.findByText(
        'Elevgennemgang kan ikke læse gennemgangen fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.',
      ),
    ).toBeVisible();
    expect(screen.getByText('C:\\elevgennemgang.sqlite')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: /Gennemgang 9/ }),
    ).toBeVisible();
    expect(summary()).toHaveFocus();
  });

  it('puts focus on the heading when the review has no students', async () => {
    vi.mocked(api.reviewPage).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    const user = await showReview(pageWith(reviewOf([])));

    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: /Gennemgang 9/ }),
    ).toHaveFocus();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('puts focus on the heading when there is no review yet', async () => {
    vi.mocked(api.reviewPage).mockRejectedValueOnce(
      new api.ApiError('cannotOpen'),
    );
    const user = await showReview(pageWith(null));

    await user.click(screen.getByRole('button', { name: 'Prøv igen' }));

    expect(await screen.findByText('Ingen gennemgange endnu')).toBeVisible();
    // The button that had focus is gone with the problem.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Gennemgang' }),
    ).toHaveFocus();
  });
});
