import type { ErrorKind, FileErrorKind } from '../../api';

/** What the user can do about a file problem. */
export type ProblemAction = 'retry' | 'findFile' | 'chooseAgain';

interface ProblemText {
  /** What happened, whether the data is safe, and what to do (DESIGN.md). */
  message: string;
  /** The first action is the main one. */
  actions: readonly { action: ProblemAction; label: string }[];
}

const RETRY = { action: 'retry', label: 'Prøv igen' } as const;
const FIND_FILE = { action: 'findFile', label: 'Find filen' } as const;
const CHOOSE_AGAIN = {
  action: 'chooseAgain',
  label: 'Vælg en anden fil',
} as const;

const FILE_PROBLEMS: Record<FileErrorKind, ProblemText> = {
  notFound: {
    message:
      'Elevgennemgang kan ikke finde filen med jeres elever og vurderinger. Den kan være flyttet, omdøbt eller ligge på et USB-stik, der ikke er sat i.',
    actions: [RETRY, FIND_FILE],
  },
  notElevgennemgang: {
    message: 'Den valgte fil er ikke fra Elevgennemgang. Filen er ikke ændret.',
    actions: [CHOOSE_AGAIN],
  },
  newerVersion: {
    message:
      'Filen er lavet med en nyere udgave af Elevgennemgang. Filen er ikke ændret. Luk programmet, og åbn det igen, når computeren er på nettet. Så henter det selv den nyeste udgave.',
    actions: [CHOOSE_AGAIN],
  },
  migrationFailed: {
    message:
      'Filen kunne ikke gøres klar til denne udgave af Elevgennemgang. Jeres elever og vurderinger er ikke ændret.',
    actions: [RETRY, CHOOSE_AGAIN],
  },
  cannotWrite: {
    message:
      'Elevgennemgang kan ikke gemme i filen. Måske er filen skrivebeskyttet, eller mappen er låst. Intet er ændret.',
    actions: [{ action: 'chooseAgain', label: 'Brug en anden fil' }],
  },
  cannotOpen: {
    message:
      'Elevgennemgang kan ikke åbne filen. Filen er ikke ændret. Prøv igen, eller find filen.',
    actions: [RETRY, FIND_FILE],
  },
  unexpected: {
    message:
      'Der skete en uventet fejl. Filen er ikke ændret. Prøv igen, eller find filen.',
    actions: [RETRY, FIND_FILE],
  },
};

/** What to tell the user about a file problem. Opening a file gives only
 * file error kinds; any other kind is shown as unexpected. */
export function fileProblem(kind: ErrorKind): ProblemText {
  return isFileErrorKind(kind) ? FILE_PROBLEMS[kind] : FILE_PROBLEMS.unexpected;
}

function isFileErrorKind(kind: ErrorKind): kind is FileErrorKind {
  return Object.hasOwn(FILE_PROBLEMS, kind);
}
