import type { OxlintConfig } from 'oxlint';

import landmines from '@interfere/landmines/configs/recommended.json' with { type: 'json' };
import { defineConfig } from 'oxlint';
import core from 'ultracite/oxlint/core';
import next from 'ultracite/oxlint/next';
import react from 'ultracite/oxlint/react';

export default defineConfig({
  extends: [core, next, react, landmines as OxlintConfig],
  ignorePatterns: [
    ...(core.ignorePatterns ?? []),
    '.agents/**',
    '.claude/**',
    '.pnpm-store/**',
    'convex/**/_generated/**',
    'src/components/ui/primitives/**',
    // Coss composer support files. Restored by pnpm update:ui.
    'src/hooks/use-composer-editor.ts',
    'src/lib/composer-*.ts',
  ],
  overrides: [
    {
      files: ['src/**'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {
                importNames: [
                  'default',
                  'forwardRef',
                  'memo',
                  'useCallback',
                  'useMemo',
                ],
                message:
                  'React Compiler is on: no memo/useMemo/useCallback, ref is a prop (no forwardRef), and import types by name instead of React.*.',
                name: 'react',
              },
              {
                message: 'Use Link from @/components/ui/link.',
                name: 'next/link',
              },
            ],
            patterns: [
              {
                group: ['../../**', '../../*'],
                message:
                  'Use the @/ alias instead of climbing two or more directories.',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['src/configs/sentry/index.ts'],
      rules: {
        'no-restricted-imports': 'off',
      },
    },
    {
      files: ['**/*.test.ts', '**/*.test.tsx'],
      rules: {
        'unicorn/consistent-function-scoping': 'off',
      },
    },
  ],
  rules: {
    'func-style': 'off',
    'import/no-cycle': 'off',
    'import/no-duplicates': 'off',
    'no-empty-function': 'off',
    'no-use-before-define': 'off',
    'node/global-require': 'off',
    'oxc/no-barrel-file': 'off',
    'promise/prefer-await-to-then': 'off',
    'react-perf/jsx-no-new-function-as-prop': 'off',
    'react/function-component-definition': 'off',
    'react/jsx-no-constructed-context-values': 'off',
    'react/style-prop-object': 'off',
    'sort-keys': 'off',
    'unicorn/filename-case': 'off',
    'unicorn/prefer-module': 'off',
  },
});
