import { FlatCompat } from '@eslint/eslintrc';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

export default [
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts', 'coverage/**'] },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    rules: {
      // Unused values are worth a warning, but underscore-prefixed ones are deliberate.
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      // The UI text uses typographic quotes; straight ones in JSX text are only a warning.
      'react/no-unescaped-entities': 'warn',
      // Several effects intentionally re-run only when `open` changes.
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
];
