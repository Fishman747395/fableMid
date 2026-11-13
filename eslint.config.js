// The linter: only what is a real bug is an error (a name that does not exist, a duplicate key, unreachable code...).
// Style is not checked here; unused names are only warnings.
//   npx eslint .
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['**/node_modules/**', 'vendor/**', 'backups/**', 'assets/**', '_to_delete/**', 'videos10secforcloud/**'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.node } },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-useless-escape': 'off',
      'no-control-regex': 'off',
      'no-prototype-builtins': 'off',
      'no-cond-assign': ['error', 'except-parens'],
      'no-unused-private-class-members': 'warn',
      'no-useless-assignment': 'warn',
      'preserve-caught-error': 'off',
      'no-irregular-whitespace': ['error', { skipRegExps: true, skipStrings: true, skipTemplates: true }],
    },
  },
  // the page: the browser's names; shared/ runs in both
  { files: ['client/**/*.js'], languageOptions: { globals: { ...globals.browser } } },
  { files: ['shared/**/*.js'], languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  { files: ['tools/**/*.{js,cjs,mjs}'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
];
