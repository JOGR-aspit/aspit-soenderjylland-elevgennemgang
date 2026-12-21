import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as api from '../../api';
import type { ReviewPage, Student } from '../../api';
import { NO_COLOURS } from '../../test/fixtures';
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
    studentHistory: vi.fn(),
    deleteStudent: vi.fn(),
    pickPdfPath: vi.fn(),
    savePdf: vi.fn(),
  };
});

const TODAY = '2026-12-09';

const mads: Student = {
  id: 1,
  name: 'Mads Hansen',
  start: { term: 'august', year: 2025 },
  semester: 3,
  archivedOn: null,
  current: true,
  focus: [],
};

const review: ReviewPage = {
  today: TODAY,
  earliestStartDate: TODAY,
  canStart: true,
  limits: { textMaxChars: 2000, actionPointMaxChars: 300 },
  latest: {
    review: {
      id: 3,
      heldOn: TODAY,
      earliestDate: null,
      students: [
        {
          id: 1,
          name: 'Mads Hansen',
          semester: 3,
          colours: NO_COLOURS,
          lacksWellbeing: false,
          rated: false,
        },
      ],
      progress: { coloured: 0, total: 1, complete: false },
    },
    entries: [
      { studentId: 1, entry: null, previous: null, strip: [], focus: [] },
    ],
  },
};

const COPY = 'C:\\Data\\elevgennemgang-sikkerhedskopier\\kopi.sqlite';

beforeEach(() => {
  vi.mocked(api.reviewPage).mockResolvedValue(review);
  vi.mocked(api.studentHistory).mockResolvedValue({
    student: mads,
    entries: [],
    today: TODAY,
  });
  vi.mocked(api.listStudents).mockResolvedValue({
    current: [],
    former: [],
    startTerms: {
      suggested: { term: 'august', year: 2026 },
      firstYear: 2000,
      lastYear: 2027,
    },
  });
  vi.mocked(api.deleteStudent).mockReset();
  vi.mocked(api.deleteStudent).mockResolvedValue(undefined);
  vi.mocked(api.saveEntry).mockReset();
  vi.mocked(api.pickPdfPath).mockReset();
  vi.mocked(api.savePdf).mockReset();
});

/** The app on the review screen, then Mads's history. */
async function showHistory() {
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
  await screen.findByRole('heading', { level: 2, name: 'Mads Hansen' });
  await user.click(screen.getByRole('button', { name: /Se historik/ }));
  await screen.findByRole('heading', { level: 1, name: 'Mads Hansen' });
  return user;
}

async function openDeleteDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Slet eleven helt' }));
  return screen.findByRole('dialog', { name: 'Slet Mads Hansen helt?' });
}

const confirmButton = (dialog: HTMLElement) =>
  within(dialog).getByRole('button', { name: 'Slet eleven for altid' });

const nameField = (dialog: HTMLElement) =>
  within(dialog).getByRole('textbox', {
    name: 'Skriv elevens navn for at bekræfte',
  });

describe('deleting a student', () => {
  it('says what is deleted and what is not, and asks for the name', async () => {
    const user = await showHistory();

    const dialog = await openDeleteDialog(user);

    expect(dialog).toHaveTextContent('Mads Hansen · Startede august 2025');
    for (const line of [
      'Alle vurderinger og handlinger for Mads Hansen bliver slettet. Det kan ikke fortrydes.',
      'Programmets sikkerhedskopier bliver også slettet og erstattet af en ny kopi uden Mads Hansen.',
      "PDF'er, kopier af filen og det gamle regneark skal I selv slette.",
      'Hvis Mads Hansen er nævnt i andre elevers vurderinger, bliver det ikke slettet. Tjek dem selv.',
    ]) {
      expect(dialog).toHaveTextContent(line);
    }
    expect(nameField(dialog)).toHaveFocus();
    expect(confirmButton(dialog)).toBeDisabled();
  });

  it('deletes only once the name is typed exactly, then shows Elever', async () => {
    const user = await showHistory();
    const dialog = await openDeleteDialog(user);

    await user.type(nameField(dialog), 'mads hansen');
    expect(confirmButton(dialog)).toBeDisabled();
    await user.clear(nameField(dialog));
    await user.type(nameField(dialog), ' Mads Hansen ');
    expect(confirmButton(dialog)).toBeEnabled();
    await user.click(confirmButton(dialog));

    expect(api.deleteStudent).toHaveBeenCalledWith(1);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Elever' }),
    ).toBeVisible();
    expect(screen.getByText('Eleven er slettet.')).toHaveAttribute(
      'role',
      'status',
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Elever' }),
    ).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says nothing about a deletion once the user has moved on to another history', async () => {
    const ase: Student = { ...mads, id: 2, name: 'Åse Bøgh' };
    vi.mocked(api.listStudents).mockResolvedValue({
      current: [ase],
      former: [],
      startTerms: {
        suggested: { term: 'august', year: 2026 },
        firstYear: 2000,
        lastYear: 2027,
      },
    });
    vi.mocked(api.studentHistory).mockImplementation((id) =>
      Promise.resolve({
        student: id === ase.id ? ase : mads,
        entries: [],
        today: TODAY,
      }),
    );
    const user = await showHistory();
    const dialog = await openDeleteDialog(user);
    await user.type(nameField(dialog), 'Mads Hansen');
    await user.click(confirmButton(dialog));
    await screen.findByText('Eleven er slettet.');

    await user.click(screen.getByRole('button', { name: 'Se historik' }));
    await screen.findByRole('heading', { level: 1, name: 'Åse Bøgh' });
    await user.click(screen.getByRole('button', { name: 'Tilbage' }));

    const back = await screen.findByRole('button', { name: 'Se historik' });
    expect(back).toHaveFocus();
    expect(screen.queryByText('Eleven er slettet.')).not.toBeInTheDocument();
  });

  it('deletes nothing when cancelled', async () => {
    const user = await showHistory();
    const dialog = await openDeleteDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Annuller' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.deleteStudent).not.toHaveBeenCalled();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Mads Hansen' }),
    ).toBeVisible();
  });

  it('names a backup that could not be deleted, and can try again', async () => {
    vi.mocked(api.deleteStudent).mockRejectedValueOnce(
      new api.ApiError('backupNotDeleted', COPY),
    );
    const user = await showHistory();
    const dialog = await openDeleteDialog(user);
    await user.type(nameField(dialog), 'Mads Hansen');

    await user.click(confirmButton(dialog));

    const problem = await within(dialog).findByRole('alert');
    expect(problem).toHaveTextContent(
      'En sikkerhedskopi kunne ikke slettes, så eleven er ikke slettet. Luk det program, der bruger filen, og prøv igen.',
    );
    expect(problem).toHaveTextContent(COPY);
    expect(screen.getByRole('dialog')).toBeVisible();

    await user.click(confirmButton(dialog));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Elever' }),
    ).toBeVisible();
  });

  it('says so when the student could not be deleted in the file', async () => {
    vi.mocked(api.deleteStudent).mockRejectedValueOnce(
      new api.ApiError('cannotWrite'),
    );
    const user = await showHistory();
    const dialog = await openDeleteDialog(user);
    await user.type(nameField(dialog), 'Mads Hansen');

    await user.click(confirmButton(dialog));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Elevgennemgang kan ikke slette eleven i filen. Eleven er ikke slettet. Vælg Slet eleven for altid for at prøve igen.',
    );
  });

  it('refuses while something typed is not saved', async () => {
    vi.mocked(api.saveEntry).mockRejectedValue(new api.ApiError('cannotWrite'));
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
    await user.type(
      await screen.findByRole('textbox', { name: 'Opsummering af trivsel' }),
      'Trives',
    );
    await user.click(screen.getByRole('button', { name: /Se historik/ }));
    await screen.findByRole('heading', { level: 1, name: 'Mads Hansen' });

    const dialog = await openDeleteDialog(user);
    await user.type(nameField(dialog), 'Mads Hansen');

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Noget af det, du har skrevet, er ikke gemt endnu. Vælg Annuller og derefter Prøv igen øverst, før du sletter eleven.',
    );
    expect(confirmButton(dialog)).toBeDisabled();
  });
});

const PDF = 'C:\\Users\\lærer\\Elevgennemgang - Mads Hansen - 2026-12-09.pdf';

describe('saving a PDF of the student', () => {
  it('asks where, suggests a name, and says where it was saved', async () => {
    vi.mocked(api.pickPdfPath).mockResolvedValue(PDF);
    vi.mocked(api.savePdf).mockResolvedValue(PDF);
    const user = await showHistory();

    await user.click(screen.getByRole('button', { name: 'Gem som PDF' }));

    expect(api.pickPdfPath).toHaveBeenCalledWith({
      title: 'Gem som PDF',
      fileType: 'PDF',
      defaultName: 'Elevgennemgang - Mads Hansen - 2026-12-09.pdf',
    });
    expect(api.savePdf).toHaveBeenCalledWith(
      PDF,
      expect.objectContaining({ title: 'Mads Hansen' }),
    );
    const saved = await screen.findByText("PDF'en er gemt.");
    expect(saved.closest('[role="status"]')).toHaveTextContent(PDF);
    expect(api.deleteStudent).not.toHaveBeenCalled();
  });

  it('saves nothing when the user cancels the dialog', async () => {
    vi.mocked(api.pickPdfPath).mockResolvedValue(null);
    const user = await showHistory();

    await user.click(screen.getByRole('button', { name: 'Gem som PDF' }));

    expect(api.savePdf).not.toHaveBeenCalled();
    expect(screen.queryByText("PDF'en er gemt.")).not.toBeInTheDocument();
  });

  it('says so with the path when the PDF cannot be saved', async () => {
    vi.mocked(api.pickPdfPath).mockResolvedValue(PDF);
    vi.mocked(api.savePdf).mockRejectedValue(new api.ApiError('cannotWrite'));
    const user = await showHistory();

    await user.click(screen.getByRole('button', { name: 'Gem som PDF' }));

    const problem = await screen.findByRole('alert');
    expect(problem).toHaveTextContent(
      "PDF'en kunne ikke gemmes. Elevens oplysninger er ikke ændret. Vælg et andet sted, og prøv igen.",
    );
    expect(problem).toHaveTextContent(PDF);
  });
});
