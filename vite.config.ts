import { svelteDevtools } from '@sveltejs/vite-devtools-svelte';
import { page_data } from '@mdsvex/plugin-page-data';
import { external_links } from '@mdsvex/plugin-external-links';
import { toc } from '@mdsvex/plugin-toc';
import { anchors } from '@mdsvex/plugin-anchors';
import { figures } from '@mdsvex/plugin-figures';
import { code_blocks } from '@mdsvex/plugin-code-blocks';
import { steps } from '@mdsvex/plugin-steps';
import { callouts } from '@mdsvex/plugin-callouts';
import { mdsvex } from 'mdsvex';
import { enhancedImages } from '@sveltejs/enhanced-img';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
  plugins: [
    svelteDevtools(),
    mdsvex({
      heading_ids: true,
      unwrap_images: true,
      plugins: [
        callouts(),
        steps(),
        code_blocks(),
        figures(),
        anchors(),
        toc(),
        external_links(),
        page_data()
      ]
    }),
    enhancedImages(),
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
        experimental: { async: true }
      },
      adapter: adapter(),
      csrf: { trustedOrigins: ['*'] },
      experimental: { remoteFunctions: true }
    })
  ],
  test: {
    expect: { requireAssertions: true },
    projects: [
      {
        extends: './vite.config.ts',
        test: {
          name: 'client',
          browser: {
            enabled: true,
            provider: playwright(),
            instances: [{ browser: 'chromium', headless: true }]
          },
          include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
          exclude: ['src/lib/server/**']
        }
      },

      {
        extends: './vite.config.ts',
        test: {
          name: 'server',
          environment: 'node',
          include: ['src/**/*.{test,spec}.{js,ts}'],
          exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
        }
      }
    ]
  },
  devtools: { apply: 'serve', clientAuth: true },
  environments: {
    ssr: {
      optimizeDeps: {
        exclude: ['@lucide/svelte', '@sveltejs/kit', 'bits-ui', 'svelte']
      }
    }
  }
});
