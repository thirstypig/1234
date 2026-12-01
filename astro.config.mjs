// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';

// SITE_MODE=review builds the password-gated review copy; anything else is the live site.
// Keep in step with src/lib/site-mode.ts.
const review = process.env.SITE_MODE === 'review';
const site = review ? 'https://1234.pasadenaworks.com' : 'https://www.1234orthok.com';

// https://astro.build/config
export default defineConfig({
  site,
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Client scripts can test import.meta.env.REVIEW_COPY; in the live build it is the constant false,
  // so review-only code behind it (the questions page's answer form) is dropped from the bundle.
  // '@proposal-art' (review-copy logo proposals) is the real module only in the review build; the live
  // build gets an empty stub, because Vite emits every file an eager glob matches, rendered or not.
  // '@site-font' (2026-12-01) is the Chinese font subset: the review build gets chiron-goround-tc-review.woff2
  // (with the review-only drafts' characters, e.g. the Chinese guides), the live build the live subset, so the
  // review font is never emitted into the live dist (scripts/draft-guard.mjs checks).
  vite: {
    define: { 'import.meta.env.REVIEW_COPY': JSON.stringify(review) },
    resolve: {
      alias: [
        { find: '@proposal-art', replacement: fileURLToPath(new URL(review ? './src/lib/proposal-art.ts' : './src/lib/proposal-art.off.ts', import.meta.url)) },
        // A regex, so '@site-font?url' (BaseLayout's preload) resolves too; '$1' keeps the query.
        { find: /^@site-font(\?.*)?$/, replacement: `${fileURLToPath(new URL(review ? './src/assets/fonts/chiron-goround-tc-review.woff2' : './src/assets/fonts/chiron-goround-tc.woff2', import.meta.url))}$1` },
      ],
    },
  },
});
