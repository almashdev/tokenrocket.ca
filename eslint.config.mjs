import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// The database driver is imported in one module only (CLAUDE.md, "Repo layout"); everything else goes through the repo.
export default tseslint.config(
  { ignores: ['.next/**', 'node_modules/**', 'packages/**', 'next-env.d.ts', 'public/vendor/**', 'src/lib/db/types.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      'no-restricted-imports': ['error', { paths: [{ name: 'postgres', message: 'Only src/lib/db/repo.ts talks to the database driver.' }, { name: '@almash/kit', message: 'Import kit modules by path, for example @almash/kit/seo.' }] }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-console': ['error', { allow: ['warn', 'error'] }]
    }
  },
  { files: ['src/lib/db/repo.ts', 'scripts/**'], rules: { 'no-restricted-imports': 'off' } },
  { files: ['scripts/**', 'emails/check.ts', 'tests/**'], rules: { 'no-console': 'off' } },
  { files: ['**/*.mjs'], languageOptions: { globals: { URL: 'readonly', console: 'readonly', process: 'readonly' } } }
);
