import type { Plugin } from 'vite';

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

const root = import.meta.dirname;

/**
 * Convex Auth hashes passwords with wasm modules it imports as
 * `WebAssembly.Module`, the way the Convex runtime loads them. Vite has no
 * such loader, so compile the bytes inline.
 */
function wasmModulePlugin(): Plugin {
  return {
    async load(id) {
      if (!id.endsWith('.wasm')) {
        return null;
      }

      const file = await readFile(id);
      const bytes = file.toString('base64');

      return `const bytes = Uint8Array.from(atob(${JSON.stringify(bytes)}), (char) => char.charCodeAt(0));
export default new WebAssembly.Module(bytes);`;
    },
    enforce: 'pre',
    name: 'wasm-module',
  };
}

export default defineConfig({
  plugins: [wasmModulePlugin()],
  resolve: {
    alias: [
      {
        find: '@/convex',
        replacement: path.join(root, 'convex'),
      },
      {
        find: '@',
        replacement: path.join(root, 'src'),
      },
      {
        find: 'server-only',
        replacement: path.join(root, 'node_modules/server-only/empty.js'),
      },
    ],
  },
  test: {
    globals: true,
    restoreMocks: true,
    unstubEnvs: true,
    projects: [
      {
        test: {
          env: {
            AI_GATEWAY_API_KEY: 'test-gateway-key',
            CONVEX_CLOUD_URL: 'https://test-deployment.convex.cloud',
            CONVEX_SITE_URL: 'https://test-deployment.convex.site',
            TRANSCRIPTS_API_TOKEN: 'test-transcripts-token',
          },
          environment: 'edge-runtime',
          server: {
            deps: { inline: ['@convex-dev/mcp', 'password-hash-wasm'] },
          },
          include: ['convex/**/*.test.ts'],
          name: 'convex',
          setupFiles: ['src/test/network.setup.ts'],
        },
      },
      {
        test: {
          environment: 'node',
          include: ['src/**/*.test.ts'],
          name: 'node',
          setupFiles: ['src/test/network.setup.ts'],
        },
      },
      {
        test: {
          environment: 'happy-dom',
          environmentOptions: {
            happyDOM: {
              settings: {
                fetch: { disableSameOriginPolicy: true },
                // A click on a target="_blank" link would load that page over
                // the network; tests only check the link, never the page.
                navigation: { disableChildPageNavigation: true },
              },
            },
          },
          include: ['src/**/*.test.tsx'],
          name: 'components',
          setupFiles: ['src/test/network.setup.ts', 'src/test/setup.ts'],
        },
      },
    ],
  },
});
