import { defineConfig } from 'oxfmt';
import ultracite from 'ultracite/oxfmt';

export default defineConfig({
  ...ultracite,
  ignorePatterns: [
    '.agents/**',
    '.claude/**',
    '.pnpm-store/**',
    'convex/**/_generated/**',
    'convex/betterAuth/schema.ts',
    'src/components/ui/primitives/**',
    // Coss composer support files. Restored by pnpm update:ui.
    'src/hooks/use-composer-editor.ts',
    'src/lib/composer-*.ts',
  ],
  singleQuote: true,
  sortImports: {
    groups: [
      'type-import',
      ['value-builtin', 'value-external'],
      'value-internal',
      ['value-parent', 'value-sibling', 'value-index'],
      'unknown',
    ],
    ignoreCase: true,
    newlinesBetween: true,
    order: 'asc',
  },
});
