import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist', 'coverage', 'src-tauri/target', 'src-tauri/gen']),
  {
    files: ['**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      reactHooks.configs.flat['recommended-latest'],
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // ARCHITECTURE.md: all calls to the Rust core go through src/api.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportExpression[source.value=/^@tauri-apps\\//]',
          message:
            'Only src/api talks to the Rust core. Add a function to src/api and call that.',
        },
        // ARCHITECTURE.md: the interface does not recompute business rules.
        // Whether a student is current came back as a mistake four times.
        ...[
          "BinaryExpression[operator=/^[=!]==?$/][left.property.name='archivedOn'][right.raw='null']",
          "BinaryExpression[operator=/^[=!]==?$/][right.property.name='archivedOn'][left.raw='null']",
          "UnaryExpression[operator='!'][argument.property.name='archivedOn']",
          "LogicalExpression[operator='&&'][left.property.name='archivedOn']",
          "ConditionalExpression[test.property.name='archivedOn']",
          "IfStatement[test.property.name='archivedOn']",
        ].map((selector) => ({
          selector,
          message:
            'The core says whether a student is current: use student.current, and archivedOn only for the date.',
        })),
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@tauri-apps/*'],
              message:
                'Only src/api talks to the Rust core. Add a function to src/api and call that.',
            },
          ],
        },
      ],
      // Size and complexity: warnings with limits high enough that only outliers show.
      'max-lines': [
        'warn',
        { max: 300, skipBlankLines: true, skipComments: true },
      ],
      'max-lines-per-function': [
        'warn',
        { max: 150, skipBlankLines: true, skipComments: true },
      ],
      complexity: ['warn', 15],
    },
  },
  {
    files: ['src/api/**'],
    rules: { 'no-restricted-imports': 'off', 'no-restricted-syntax': 'off' },
  },
  {
    files: ['**/*.test.{ts,tsx}'],
    rules: { 'max-lines': 'off', 'max-lines-per-function': 'off' },
  },
]);
