// @ts-check
import { defineConfig } from 'astro/config';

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
  vite: { define: { 'import.meta.env.REVIEW_COPY': JSON.stringify(review) } },
});
