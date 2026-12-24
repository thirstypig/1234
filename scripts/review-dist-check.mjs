// Review copy check (scripts/assemble.sh, SITE_MODE=review): every HTML page in the assembled dist/ must carry
// `<meta name="robots" content="noindex, nofollow">`, load the review gate (one of the /_review/ scripts that install
// it; see GATE_SCRIPT in review-harden.mjs), and carry Nodding's sign-in hiding rule and Nodding, which unhides the page
// for a signed-in reviewer (2026-12-23). Redirect-only pages (meta refresh, e.g. "/" -> /en/) need
// the robots tag but not the gate: they draw nothing before they forward.
//   node scripts/review-dist-check.mjs dist   — prints each problem and exits 1, or prints a one-line summary.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GATE_LOAD, HIDE_LOAD, NODDING_LOAD, REFRESH } from './review-harden.mjs';
const ROBOTS_META = /<meta\b[^>]*\bname\s*=\s*["']?robots\b[^>]*>/gi;
const CONTENT = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;

export function robotsOk(html) {
  const tags = html.match(ROBOTS_META) ?? [];
  return tags.some((t) => {
    const m = t.match(CONTENT);
    const tokens = (m ? m[1] ?? m[2] ?? m[3] : '').toLowerCase().split(/[\s,]+/);
    return tokens.includes('noindex') && tokens.includes('nofollow');
  });
}

export function pageProblems(html) {
  const out = [];
  if (!robotsOk(html)) out.push('no noindex, nofollow robots tag');
  if (REFRESH.test(html)) return out;
  if (!GATE_LOAD.test(html)) out.push('no review gate');
  if (!HIDE_LOAD.test(html)) out.push('no sign-in hiding rule');
  if (!NODDING_LOAD.test(html)) out.push('no Nodding');
  return out;
}

function* htmlFiles(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* htmlFiles(p);
    else if (/\.html?$/i.test(e.name)) yield p;
  }
}

export function checkReviewDist(dir) {
  const problems = [];
  let pages = 0;
  for (const f of htmlFiles(dir)) {
    pages++;
    const rel = relative(dir, f).split(sep).join('/');
    for (const p of pageProblems(readFileSync(f, 'utf8'))) problems.push(`${rel}: ${p}`);
  }
  return { pages, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] || 'dist';
  const { pages, problems } = checkReviewDist(dir);
  if (problems.length || pages === 0) {
    console.error(pages === 0 ? `review-dist-check: no HTML pages in ${dir}` : 'Review copy pages that are not hidden:');
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(`review-dist-check: all ${pages} HTML pages in ${dir} have noindex, nofollow, the review gate, the sign-in rule and Nodding`);
}
