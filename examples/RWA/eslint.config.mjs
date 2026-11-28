// Type-aware lint pass for input-actions path verification. Runs alongside
// (not replacing) the workspace's oxlint — oxlint can't host type-aware
// custom rules, so this single-purpose eslint config carries just the one.
import tsParser from '@typescript-eslint/parser';
import inputActions from '@input-actions/eslint-plugin';

export default [
  {
    files: ['lib/**/*.ts', 'components/**/*.tsx', 'app/**/*.ts', 'app/**/*.tsx'],
    ignores: ['**/__tests__/**'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      'input-actions': inputActions,
    },
    rules: {
      'input-actions/valid-paths': [
        'error',
        { stateType: 'AppState', typeFile: 'lib/types.ts' },
      ],
    },
  },
];
