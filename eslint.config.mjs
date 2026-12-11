import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

const iconImportRestriction = {
  group: [
    '@heroicons/**',
    '@tabler/icons-react',
    'react-icons',
    'react-icons/**',
    '@fortawesome/**',
  ],
  message: 'Use Lucide for application icons.',
};

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/graphify-out/**', '.codex-tools/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,mjs}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      // Legacy boundary types are narrowed incrementally; strict tsc is the type gate.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-unsafe-function-type': 'off',
    },
  },
  {
    files: ['apps/frontend/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'off' },
  },
  {
    files: ['apps/frontend/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [iconImportRestriction],
        },
      ],
    },
  },
  {
    files: ['apps/frontend/src/{components,shared}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            iconImportRestriction,
            {
              group: ['@/features/**', '**/features/**', '@/app/**', '**/app/**'],
              message: 'Compose the feature or app dependency at the consuming boundary.',
            },
          ],
        },
      ],
    },
  },
);
