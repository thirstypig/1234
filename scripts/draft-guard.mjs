// Production deploy guard: finds review-only draft content in a built site.
// The draft pages live at their real addresses on the review copy (/en/<slug>/, slugs from
// src/content/drafts/en.json) plus /en/questions/, so the guard fails on any of those pages, any
// link to them (including the review copy's menu links), any sitemap entry for them, any
// "to confirm" highlight (data-draft-gap), any raw [PRACTICE:/[ATTORNEY: marker and the questions
// page's answer-form script (any file naming its thread, en/questions/answers).
// `node scripts/draft-guard.mjs dist` prints each leak and exits 1, or exits 0 silently.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const MARKER = /\[(PRACTICE|ATTORNEY):/;
const GAP = /data-draft-gap/;
// The questions page's answer-form script (src/features/drafts/answers-client.ts) names its thread.
const ANSWERS = /en\/questions\/answers/;
const TEXT_FILE = /\.(html|htm|xml|txt|json|js|mjs|css|md|webmanifest|svg)$/;
const QUESTIONS_SLUG = 'questions';

export function draftSlugs() {
  const data = JSON.parse(readFileSync(new URL('../src/content/drafts/en.json', import.meta.url), 'utf8'));
  return data.pages.map((p) => p.slug);
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

export function findDraftLeaks(distDir, slugs = draftSlugs()) {
  const alt = [...slugs, QUESTIONS_SLUG].map(escape).join('|');
  const pagePath = new RegExp(`^en/(${alt})(/|\\.html?$)`);
  // href="/en/faq/", href="https://…/en/faq", href='/en/questions/#Q3' — but not /en/ortho-k/ for slug ortho-k-vs-options.
  const link = new RegExp(`href=["']?(?:https?://[^"'\\s>]*)?/en/(${alt})(?=[/"'#?\\s>]|$)`);
  const sitemapUrl = new RegExp(`/en/(${alt})(?=[/<?#\\s]|$)`);
  const leaks = [];
  for (const file of walk(distDir)) {
    const rel = relative(distDir, file).split(sep).join('/');
    const isHtml = /\.html?$/.test(rel);
    const isSitemap = /(^|\/)sitemap[^/]*\.xml$/.test(rel);
    if (isHtml && pagePath.test(rel)) {
      leaks.push(`${rel}: draft page`);
      continue;
    }
    if (!TEXT_FILE.test(rel)) continue;
    const text = readFileSync(file, 'utf8');
    if (MARKER.test(text)) leaks.push(`${rel}: open-question marker`);
    if (GAP.test(text)) leaks.push(`${rel}: "to confirm" highlight`);
    if (ANSWERS.test(text)) leaks.push(`${rel}: answer-form script`);
    if (isHtml && link.test(text)) leaks.push(`${rel}: link to a draft page`);
    if (isSitemap && sitemapUrl.test(text)) leaks.push(`${rel}: draft URL in sitemap`);
  }
  return leaks;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const leaks = findDraftLeaks(process.argv[2] || 'dist');
  if (leaks.length) {
    console.error('Draft content leaked into the production build:');
    for (const l of leaks) console.error(`  ${l}`);
    process.exit(1);
  }
}
