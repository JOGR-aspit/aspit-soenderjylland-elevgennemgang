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
