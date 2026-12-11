import tsParser from '@typescript-eslint/parser';

export default [
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts'] },
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    languageOptions: { parser: tsParser, parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } } },
    rules: {
      'no-debugger': 'error', 'no-dupe-else-if': 'error', 'no-duplicate-case': 'error',
      'no-fallthrough': 'error', 'no-unreachable': 'error', 'valid-typeof': 'error',
    },
  },
];
