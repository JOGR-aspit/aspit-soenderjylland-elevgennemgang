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
import { coloursOf } from '../../components/scales';
import { SAVE_DELAY_MS } from '../../components/useSaver';
import { colours, entry, NO_COLOURS, point, rating } from '../../test/fixtures';
import { MainShell } from '../MainShell';

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api')>();
  return {
    ...actual,
    reviewPage: vi.fn(),
    startReview: vi.fn(),
    changeReviewDate: vi.fn(),
    saveEntry: vi.fn(),
    listStaff: vi.fn(() => Promise.resolve([])),
    setFocus: vi.fn(() => Promise.resolve()),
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
const limits = { textMaxChars: 2000, actionPointMaxChars: 300 };

/** A participant with a Trivsel colour, if given, and no Parathed. */
function participant(
  id: number,
  name: string,
  semester: number | null,
  colour: Colour | null = null,
): ReviewStudent {
  return {
    id,
    name,
    semester,
    colours: colours(colour),
    lacksWellbeing: false,
    rated: colour !== null,
  };
}

function reviewOf(
  students: ReviewStudent[],
  { heldOn = TODAY, earliestDate = null as string | null, id = 1 } = {},
): Review {
  const coloured = students.filter(
    ({ colours }) => colours.wellbeing !== null,
  ).length;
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
  focus?: number[];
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
        focus: entries[id]?.focus ?? [],
      })),
    },
  };
}

/** Answers saves as the core does: with the review's student list, the
 * student's colours and marker taken from the saved entry. */
function answerSaves(review: Review) {
  let current = review;
  vi.mocked(api.saveEntry).mockImplementation((_review, studentId, entry) => {
    const hasContent =
      entry.wellbeing.text.trim() !== '' ||
      entry.readiness.colour !== null ||
      entry.readiness.text.trim() !== '' ||
      entry.actionPoints.length > 0;
    const students = current.students.map((student) =>
      student.id === studentId
        ? {
            ...student,
            colours: coloursOf(entry),
            lacksWellbeing: entry.wellbeing.colour === null && hasContent,
            rated: entry.wellbeing.colour !== null,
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

const wellbeingText = () =>
  screen.getByRole('textbox', { name: 'Opsummering af trivsel' });

const readinessText = () =>
  screen.getByRole('textbox', { name: 'Opsummering af parathed' });

/** A colour in the picker of one scale. */
const colourIn = (scale: 'Trivsel' | 'Parathed', name: string) =>
  within(screen.getByRole('group', { name: scale })).getByRole('radio', {
    name,
  });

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
    expect(wellbeingText()).toHaveFocus();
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

    await user.type(wellbeingText(), 'Trives.');
    await user.click(
      screen.getByRole('button', { name: 'Start ny gennemgang' }),
    );

    await screen.findByRole('dialog', { name: 'Start ny gennemgang' });
    expect(savedFor(1)).toEqual([entry(null, 'Trives.')]);
  });

  it('does not start while something typed is not saved', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));

    await user.type(wellbeingText(), 'Trives.');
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
        reviewOf([
          zenia,
          mads,
          { ...bo, colours: colours('green'), rated: true },
          aase,
          later,
        ]),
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
    expect(
      within(list).getByText('1 af 5 elever har en farve for trivsel'),
    ).toBeVisible();
    expect(currentStudent()).toHaveTextContent('Mads Hansen');
    expect(rowOf('Mads Hansen')).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('3. semester', { selector: 'p' })).toBeVisible();
    expect(wellbeingText()).toHaveFocus();
  });

  it('shows the previous entry next to the new one, or says there is none', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads, zenia]), {
        1: {
          previous: {
            heldOn: '2026-08-12',
            ...entry(
              'yellow',
              'Sover dårligt.',
              ['Ring til mor'],
              rating('green', 'Klar til praktik.'),
            ),
          },
        },
      }),
    );

    const previous = screen.getByRole('region', { name: 'Forrige vurdering' });
    expect(within(previous).getByText('12. august 2026')).toBeVisible();
    expect(within(previous).getByText('Trivsel: Gul')).toBeVisible();
    expect(
      within(previous)
        .getAllByRole('img')
        .map((swatch) => swatch.getAttribute('title')),
    ).toEqual([
      'Trivsel: Gul, 12. august 2026',
      'Parathed: Grøn, 12. august 2026',
    ]);
    expect(within(previous).getByText('Sover dårligt.')).toBeVisible();
    expect(within(previous).getByText('Parathed: Grøn')).toBeVisible();
    expect(within(previous).getByText('Klar til praktik.')).toBeVisible();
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
          { ...mads, colours: colours('green'), rated: true },
          { ...bo, colours: colours('red'), rated: true },
        ]),
      ),
    );

    expect(
      screen.getByText('Alle 2 elever har en farve for trivsel'),
    ).toBeVisible();
    expect(currentStudent()).toHaveTextContent('Bo Berg');
  });
});

describe('recording a student', () => {
  it('chooses and clears a colour with Alt+1, Alt+2 and Alt+3 while typing, and saves it at once', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));

    await user.type(wellbeingText(), 'Trives');
    await user.keyboard(alt('2'));

    expect(colourIn('Trivsel', 'Gul')).toBeChecked();
    expect(colourIn('Parathed', 'Gul')).not.toBeChecked();
    expect(wellbeingText()).toHaveValue('Trives');
    expect(wellbeingText()).toHaveFocus();
    await waitFor(() => {
      expect(savedFor(1).at(-1)).toEqual(entry('yellow', 'Trives'));
    });
    expect(
      within(rowOf('Mads Hansen')).getByRole('img', {
        name: 'Trivsel: Gul, 9. december 2026',
      }),
    ).toBeVisible();

    await user.keyboard(alt('3'));
    expect(colourIn('Trivsel', 'Rød')).toBeChecked();
    await user.keyboard(alt('3'));
    expect(colourIn('Trivsel', 'Rød')).not.toBeChecked();
    await waitFor(() => {
      expect(savedFor(1).at(-1)?.wellbeing.colour).toBeNull();
    });
  });

  it('chooses and clears a Parathed colour with Alt+4, Alt+5 and Alt+6, apart from Trivsel', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));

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
    const user = await showReview(pageWith(reviewOf([mads, zenia])));

    await user.keyboard(alt('5'));

    expect(
      await within(rowOf('Mads Hansen')).findByText('Mangler trivsel'),
    ).toBeVisible();
    expect(
      screen.getByText('0 af 2 elever har en farve for trivsel'),
    ).toBeVisible();
  });

  it('moves through Trivsel, Parathed and the action points with Tab', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));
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
    await showReview(pageWith(reviewOf([mads])));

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
    const user = await showReview(pageWith(reviewOf([mads])));
    const green = colourIn('Parathed', 'Grøn');

    await user.click(green);
    expect(green).toBeChecked();
    await user.click(green);
    expect(green).not.toBeChecked();
  });

  it('keeps one empty action point field: Enter moves on, Backspace removes an empty one', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));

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
      pageWith(reviewOf([mads]), {
        1: {
          entry: entry('red', '', ['Ring til mor', 'Følg op']),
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

  it('marks an entry with text but no Trivsel colour in the list', async () => {
    const user = await showReview(pageWith(reviewOf([mads, zenia])));

    await user.type(wellbeingText(), 'Ikke drøftet færdig.');
    await user.keyboard(alt('{ArrowDown}'));

    expect(
      await within(rowOf('Mads Hansen')).findByText('Mangler trivsel'),
    ).toBeVisible();
  });

  it('stops typing at the limit and says so under the scale name', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads]), {
        1: {
          entry: entry(null, 'x'.repeat(1999)),
        },
      }),
    );

    await user.type(wellbeingText(), 'yz');

    expect(wellbeingText()).toHaveValue(`${'x'.repeat(1999)}y`);
    expect(wellbeingText()).toHaveAccessibleDescription('Højst 2.000 tegn.');
    expect(readinessText()).not.toHaveAccessibleDescription();
  });

  it('stops the Parathed text at the limit too', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads]), {
        1: {
          entry: entry(null, '', [], rating(null, 'x'.repeat(1999))),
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
      pageWith(reviewOf([mads]), {
        1: {
          entry: entry('red', '', ['x'.repeat(299)]),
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

    await user.type(wellbeingText(), 'Trives.');
    await user.keyboard(alt('{ArrowDown}'));
    expect(savedFor(1)).toEqual([entry(null, 'Trives.')]);
    expect(currentStudent()).toHaveTextContent('Zenia Holm');
    expect(wellbeingText()).toHaveFocus();
    expect(wellbeingText()).toHaveValue('');

    await user.keyboard(alt('{ArrowDown}'));
    expect(currentStudent()).toHaveTextContent('Zenia Holm');

    await user.keyboard(alt('{ArrowUp}'));
    expect(currentStudent()).toHaveTextContent('Mads Hansen');
    expect(wellbeingText()).toHaveValue('Trives.');
  });

  it('opens a student clicked in the list, with the cursor in the summary', async () => {
    const user = await showReview(pageWith(reviewOf([mads, zenia])));

    await user.click(rowOf('Zenia Holm'));

    expect(currentStudent()).toHaveTextContent('Zenia Holm');
    expect(wellbeingText()).toHaveFocus();
  });

  it('runs a full review of five students with the keyboard only, with and without Parathed, leaving one without an entry', async () => {
    const students = [
      participant(1, 'Anna Andersen', 1),
      participant(2, 'Bo Berg', 1),
      participant(3, 'Carl Clausen', 2),
      participant(4, 'Dorte Dahl', 2),
      participant(5, 'Erik Eriksen', 3),
    ];
    const user = await showReview(pageWith(reviewOf(students)));

    /** Trivsel, then Parathed if given, then one action point. */
    const record = async (
      colourKey: string,
      text: string,
      readiness: [string, string] | null,
      point: string,
    ) => {
      await user.keyboard(alt(colourKey));
      await user.keyboard(text);
      if (readiness) await user.keyboard(alt(readiness[0]));
      await user.tab();
      await user.tab();
      if (readiness) await user.keyboard(readiness[1]);
      await user.tab();
      await user.keyboard(`${point}{Enter}`);
      await user.keyboard(alt('{ArrowDown}'));
    };
    await record('1', 'Trives.', ['4', 'Klar til praktik.'], 'Følg op');
    await record('2', 'Træt.', null, 'Ring hjem');
    // Carl is not discussed this time.
    await user.keyboard(alt('{ArrowDown}'));
    await record('3', 'Mistrives.', ['6', 'Ikke klar.'], 'Tal med UU');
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
      screen.getByText('4 af 5 elever har en farve for trivsel'),
    ).toBeVisible();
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

    await user.type(wellbeingText(), 'Trives');
    expect(screen.getByText('Gemmer …')).toBeVisible();
    expect(api.saveEntry).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(SAVE_DELAY_MS));

    expect(savedFor(1)).toEqual([entry(null, 'Trives')]);
    expect(await screen.findByText('Gemt')).toBeVisible();

    await user.type(readinessText(), 'Klar');
    expect(api.saveEntry).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(SAVE_DELAY_MS));

    expect(savedFor(1).at(-1)).toEqual(
      entry(null, 'Trives', [], rating(null, 'Klar')),
    );
  });
});

describe('a save that fails', () => {
  it('keeps the typed text, shows Ikke gemt, and retries on the next change', async () => {
    const user = await showReview(pageWith(reviewOf([mads, zenia])));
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
    // student, also sends Mads's entry.
    if (answer) vi.mocked(api.saveEntry).mockImplementation(answer);
    await user.keyboard(alt('{ArrowDown}'));
    await user.keyboard(alt('1'));

    await waitFor(() => {
      expect(screen.queryByText('Ikke gemt')).toBeNull();
    });
    expect(savedFor(1).at(-1)).toEqual(entry(null, 'Trives.'));
    expect(savedFor(4).at(-1)?.wellbeing.colour).toBe('green');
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
    expect(savedFor(1).at(-1)?.wellbeing.colour).toBe('yellow');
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

describe('the colour history strips', () => {
  const strip = (scale: 'Trivsel' | 'Parathed') =>
    screen.getByRole('list', { name: `${scale} i de seneste gennemgange` });
  const swatches = (scale: 'Trivsel' | 'Parathed') =>
    within(strip(scale))
      .getAllByRole('img')
      .map((swatch) => swatch.getAttribute('aria-label'));

  it("shows the student's recent colours on each scale and follows the colours as they are chosen", async () => {
    const user = await showReview(
      pageWith(reviewOf([mads]), {
        1: {
          strip: [
            null,
            { heldOn: '2026-03-10', colours: colours('green', 'red') },
            { heldOn: '2026-08-12', colours: NO_COLOURS },
          ],
        },
      }),
    );

    expect(swatches('Trivsel')).toEqual([
      'Trivsel: Grøn, 10. marts 2026',
      'Trivsel: Ingen farve, 12. august 2026',
      'Trivsel: Ingen farve, 9. december 2026',
    ]);
    expect(swatches('Parathed')).toEqual([
      'Parathed: Rød, 10. marts 2026',
      'Parathed: Ingen farve, 12. august 2026',
      'Parathed: Ingen farve, 9. december 2026',
    ]);
    expect(
      within(strip('Trivsel')).getAllByRole('listitem', { hidden: true }),
    ).toHaveLength(4);

    // The saves have not answered yet; the swatches change all the same.
    vi.mocked(api.saveEntry).mockImplementation(
      () => new Promise<Review>(() => undefined),
    );
    await user.keyboard(alt('2'));
    await user.keyboard(alt('4'));

    expect(swatches('Trivsel').at(-1)).toBe('Trivsel: Gul, 9. december 2026');
    expect(swatches('Parathed').at(-1)).toBe(
      'Parathed: Grøn, 9. december 2026',
    );
  });

  it('lets the overview count a colour only once it is saved', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));
    let finishSave: (() => void) | undefined;
    vi.mocked(api.saveEntry).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishSave = () => {
            resolve(
              reviewOf([{ ...mads, colours: colours('red'), rated: true }]),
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
  it('opens the student who was open after a visit to another screen', async () => {
    const user = await showReview(pageWith(reviewOf([mads, zenia])));
    await user.keyboard(alt('{ArrowDown}'));

    await user.click(screen.getByRole('button', { name: 'Elever' }));
    await screen.findByRole('heading', { level: 1, name: 'Elever' });
    await user.click(screen.getByRole('button', { name: 'Gennemgang' }));

    await screen.findByRole('heading', { level: 1, name: /Gennemgang 9/ });
    expect(currentStudent()).toHaveTextContent('Zenia Holm');
    expect(wellbeingText()).toHaveFocus();
  });

  it('keeps text that could not be saved while the user visits another screen', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));
    const answer = vi.mocked(api.saveEntry).getMockImplementation();
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
    await user.type(wellbeingText(), 'Trives.');

    await user.click(screen.getByRole('button', { name: 'Elever' }));
    await screen.findByRole('heading', { level: 1, name: 'Elever' });
    await user.click(screen.getByRole('button', { name: 'Gennemgang' }));
    await screen.findByRole('heading', { level: 1, name: /Gennemgang 9/ });

    expect(wellbeingText()).toHaveValue('Trives.');
    if (answer) vi.mocked(api.saveEntry).mockImplementation(answer);
    await user.type(wellbeingText(), ' Godt.');
    await waitFor(() => {
      expect(savedFor(1).at(-1)?.wellbeing.text).toBe('Trives. Godt.');
    });
  });

  it('saves a waiting change before the window closes', async () => {
    const close = captureWindowClose();
    const user = await showReview(pageWith(reviewOf([mads])));

    await user.type(wellbeingText(), 'Trives.');
    const closes = await close.check();

    expect(closes).toBe(true);
    expect(savedFor(1)).toEqual([entry(null, 'Trives.')]);
  });

  it('asks before closing while a change cannot be saved', async () => {
    const close = captureWindowClose();
    const user = await showReview(pageWith(reviewOf([mads])));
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
    const user = await showReview(pageWith(reviewOf([mads])));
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
    const user = await showReview(pageWith(reviewOf([mads])), onUseAnotherFile);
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
    expect(wellbeingText()).toHaveFocus();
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

describe('Fokus on the review screen', () => {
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
    vi.mocked(api.setFocus).mockClear();
  });

  const focusButton = () => screen.getByRole('button', { name: /^Fokus:/ });

  it("shows the student's Fokus next to their semester, with its shortcut", async () => {
    await showReview(
      pageWith(reviewOf([mads, aase]), { 1: { focus: [1, 2] } }),
    );

    expect(focusButton()).toHaveAccessibleName(
      'Fokus: Bo Ravn og Karen Søgaard',
    );
    expect(screen.getByText('Alt+F')).toBeVisible();
  });

  it('opens the picker with Alt+F while typing, saves each tick, and puts the cursor back', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads, aase]), { 1: { focus: [1] } }),
    );
    await user.click(wellbeingText());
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

  it('opens the picker from the button and goes back to it', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));

    await user.click(focusButton());
    await user.click(screen.getByRole('button', { name: 'Luk' }));

    expect(focusButton()).toHaveFocus();
    expect(focusButton()).toHaveAccessibleName('Fokus: ingen valgt');
  });

  it('reads nothing when moving to the next student', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads, aase]), { 2: { focus: [2] } }),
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
      pageWith(reviewOf([mads, aase]), { 2: { focus: [2] } }),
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
  const bo = staffMember(2, 'Bo Ravn', 'BORA');
  const lene = staffMember(3, 'Lene Dahl', 'LEDA');

  beforeEach(() => {
    vi.mocked(api.listStaff).mockResolvedValue([karen, bo, lene]);
  });

  /** An entry with action points that have responsible staff. */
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
      pageWith(reviewOf([mads]), {
        1: {
          entry: withPoints(point('Ring til mor', [1, 2]), point('Følg op')),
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
      pageWith(reviewOf([mads]), {
        1: { entry: withPoints(point('Ring til mor')), focus: [2] },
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
    const user = await showReview(pageWith(reviewOf([mads])));
    await user.click(screen.getByRole('textbox', { name: 'Ny handling' }));

    await user.keyboard(alt('a'));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(responsibleButtons()).toEqual([]);
  });

  it('lists every staff member in one group when the student has no Fokus', async () => {
    const user = await showReview(
      pageWith(reviewOf([mads]), {
        1: { entry: withPoints(point('Følg op')) },
      }),
    );

    await user.click(responsibleButtons()[0] as HTMLElement);

    const picker = screen.getByRole('dialog');
    expect(within(picker).queryByText('Elevens fokus')).toBeNull();
    expect(within(picker).getAllByRole('checkbox')).toHaveLength(3);
  });

  it('saves the responsible staff with the entry within a second', async () => {
    const user = await showReview(pageWith(reviewOf([mads])));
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
      pageWith(reviewOf([mads]), {
        1: {
          entry: withPoints(point('Ring til mor', [1]), point('Følg op')),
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

  it('runs a full review of five students with the keyboard only, choosing Fokus for two and responsible staff for three action points', async () => {
    vi.mocked(api.setFocus).mockClear();
    const students = [
      participant(1, 'Anna Andersen', 1),
      participant(2, 'Bo Berg', 1),
      participant(3, 'Carl Clausen', 2),
      participant(4, 'Dorte Dahl', 2),
      participant(5, 'Erik Eriksen', 3),
    ];
    const user = await showReview(pageWith(reviewOf(students)));
    /** Ticks the first staff member in the open picker and closes it. */
    const tickFirst = async () => {
      await user.keyboard(' ');
      await user.keyboard('{Escape}');
    };
    /** A colour, a text and action points, the first ones with the first
     * staff member responsible. */
    const record = async (
      colourKey: string,
      text: string,
      points: string[],
      responsible: number,
    ) => {
      await user.keyboard(alt(colourKey));
      await user.keyboard(text);
      await user.tab();
      await user.tab();
      await user.tab();
      for (const [index, text] of points.entries()) {
        await user.keyboard(text);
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

  it("shows the previous entry's responsible staff after each action point", async () => {
    await showReview(
      pageWith(reviewOf([mads]), {
        1: {
          previous: {
            heldOn: '2026-08-12',
            ...withPoints(point('Ring til mor', [3, 1]), point('Følg op')),
          },
        },
      }),
    );

    const previous = screen.getByRole('region', { name: 'Forrige vurdering' });
    const items = within(previous)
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
