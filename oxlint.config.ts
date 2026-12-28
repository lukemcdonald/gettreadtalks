import type { OxlintConfig } from 'oxlint';

import landmines from '@interfere/landmines/configs/recommended.json' with { type: 'json' };
import { defineConfig } from 'oxlint';
import core from 'ultracite/oxlint/core';
import next from 'ultracite/oxlint/next';
import react from 'ultracite/oxlint/react';

const siteImports = {
  paths: [
    {
      importNames: ['default', 'forwardRef', 'memo', 'useCallback', 'useMemo'],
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
      message: 'Use the @/ alias instead of climbing two or more directories.',
    },
  ],
};

// Some landmines rules skip `vi`, `it`, `describe` and `waitFor` when a local file re-exports them.
const vitestGlobals = {
  allowImportNames: ['Mock'],
  message: 'Use the Vitest globals: describe, it, expect, vi and the hooks.',
  name: 'vitest',
};

export default defineConfig({
  extends: [core, next, react, landmines as OxlintConfig],
  ignorePatterns: [
    ...(core.ignorePatterns ?? []),
    '.agents/**',
    '.claude/**',
    '.pnpm-store/**',
    'convex/**/_generated/**',
    'src/components/ui/primitives/**',
    // Coss support files. Restored by pnpm update:ui.
    'src/hooks/use-composer-editor.ts',
    'src/hooks/use-media-query.ts',
    'src/lib/composer-*.ts',
    'src/lib/utils.ts',
  ],
  overrides: [
    {
      files: ['src/**'],
      rules: {
        'no-restricted-imports': ['error', siteImports],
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
    {
      files: ['src/test/**'],
      rules: {
        'no-restricted-imports': [
          'error',
          { ...siteImports, paths: [...siteImports.paths, vitestGlobals] },
        ],
      },
    },
    {
      files: ['convex/**/test.*.ts'],
      rules: {
        'no-restricted-imports': ['error', { paths: [vitestGlobals] }],
      },
    },
    {
      files: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              ...siteImports.paths,
              vitestGlobals,
              {
                allowImportNames: ['waitFor'],
                message: 'Import test tools other than waitFor from @/test.',
                name: '@testing-library/react',
              },
            ],
            patterns: [
              ...siteImports.patterns,
              {
                group: [
                  '../test',
                  '@/convex/test.*',
                  '@/test/*',
                  '@testing-library/*',
                  '!@testing-library/react',
                  'msw',
                  'msw/*',
                ],
                message: 'Import test tools from @/test.',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['convex/**/*.test.ts', 'convex/**/*.test.tsx'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [vitestGlobals],
            patterns: [
              {
                group: [
                  '@/test',
                  '@testing-library/*',
                  '**/src/test',
                  '**/test.factory',
                  '**/test.mcp',
                  '**/test.msw',
                  'convex-test',
                  'msw',
                  'msw/*',
                ],
                message: 'Import test tools from convex/test.setup.',
              },
            ],
          },
        ],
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
