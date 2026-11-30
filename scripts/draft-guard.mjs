// Production deploy guard: finds review-only draft pages and open-question
// markers in a built site. `node scripts/draft-guard.mjs dist` prints each
// leak and exits 1, or exits 0 silently.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const MARKER = /\[(PRACTICE|ATTORNEY):/;
const TEXT_FILE = /\.(html|htm|xml|txt|json|js|mjs|css|md|webmanifest|svg)$/;
const DRAFT_LINK = /\/en\/drafts\//;
const DRAFT_PATH = /(^|\/)drafts\//;

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

export function findDraftLeaks(distDir) {
  const leaks = [];
  for (const file of walk(distDir)) {
    const rel = relative(distDir, file).split(sep).join('/');
    const isHtml = /\.html?$/.test(rel);
    const isSitemap = /(^|\/)sitemap[^/]*\.xml$/.test(rel);
    if (isHtml && DRAFT_PATH.test(rel)) {
      leaks.push(`${rel}: draft page`);
      continue;
    }
    if (!TEXT_FILE.test(rel)) continue;
    const text = readFileSync(file, 'utf8');
    if (MARKER.test(text)) leaks.push(`${rel}: open-question marker`);
    else if (isHtml && DRAFT_LINK.test(text)) leaks.push(`${rel}: link to a draft page`);
    else if (isSitemap && /\/drafts\//.test(text)) leaks.push(`${rel}: draft URL in sitemap`);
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
