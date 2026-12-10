// @vitest-environment node
import { fileURLToPath } from 'node:url';

import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Checks the lint rule that keeps every call to the Rust core in src/api
// (ARCHITECTURE.md), by linting code as if it were in a real project file.
const eslint = new ESLint({
  cwd: fileURLToPath(new URL('..', import.meta.url)),
});

async function restrictedImports(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).filter(
    (message) =>
      message.ruleId === 'no-restricted-imports' ||
      message.ruleId === 'no-restricted-syntax',
  );
}

describe(
  'the rule that only src/api talks to the Rust core',
  { timeout: 60_000 },
  () => {
    it.each([
      "import { invoke } from '@tauri-apps/api/core';\nvoid invoke('open_database');\n",
      "import { core } from '@tauri-apps/api';\nvoid core.invoke('open_database');\n",
      "import { open } from '@tauri-apps/plugin-dialog';\nvoid open();\n",
      "export const load = () => import('@tauri-apps/api/core');\n",
    ])('fails outside src/api: %s', async (code) => {
      expect(await restrictedImports(code, 'src/App.tsx')).toHaveLength(1);
    });

    it('allows src/api to import invoke', async () => {
      const code =
        "import { invoke } from '@tauri-apps/api/core';\nexport const call = () => invoke('open_database');\n";

      expect(await restrictedImports(code, 'src/api/index.ts')).toHaveLength(0);
    });
  },
);

describe(
  'the rule that the core says whether a student is current',
  { timeout: 60_000 },
  () => {
    const CURRENT_MESSAGE = /student\.current/;

    async function currentProblems(code: string) {
      const [result] = await eslint.lintText(code, {
        filePath: 'src/App.tsx',
      });
      return (result?.messages ?? []).filter((message) =>
        CURRENT_MESSAGE.test(message.message),
      );
    }

    const student = 'declare const student: { archivedOn: string | null };\n';

    it.each([
      'student.archivedOn === null',
      'student.archivedOn !== null',
      'null === student.archivedOn',
      'student.archivedOn == null',
      '!student.archivedOn',
      "student.archivedOn && 'tidligere'",
      "student.archivedOn ? 'tidligere' : 'nuværende'",
    ])('fails when the interface works it out: %s', async (check) => {
      expect(
        await currentProblems(`${student}export const x = ${check};\n`),
      ).toHaveLength(1);
    });

    it('fails when an if statement works it out', async () => {
      const code = `${student}export function x() {\n  if (student.archivedOn) return 1;\n  return 2;\n}\n`;

      expect(await currentProblems(code)).toHaveLength(1);
    });

    it('allows reading the date a former student left', async () => {
      const code = `${student}export const left = student.archivedOn ?? '';\n`;

      expect(await currentProblems(code)).toHaveLength(0);
    });
  },
);
