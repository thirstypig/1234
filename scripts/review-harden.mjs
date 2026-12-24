// Review copy only (scripts/assemble.sh, SITE_MODE=review): hides the pages copied from design/ (the concept
// gallery, the five concept homepages, every component preview page, the legacy image catalog) the same way the
// Astro pages are hidden: a `noindex, nofollow` robots tag, the review gate, Nodding's sign-in hiding rule in the head
// and Nodding itself, which unhides the page once a reviewer is signed in (2026-12-23). The sources under
// design/concepts/ are never edited (CLAUDE.md); this rewrites only the copies in dist/.
// The gate is loaded the way the legacy catalog already loads it: /_review/gate-only.js (installGate from gate.js).
// Pages that already load a gate (the EN concept homepages load /_review/inject.js) keep theirs.
//   node scripts/review-harden.mjs dist/concepts
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROBOTS_TAG = '<meta name="robots" content="noindex, nofollow">';
export const GATE_TAG = '<script type="module" src="/_review/gate-only.js"></script>';
// In the head, so a page never shows before it hides (the gate scripts are modules, which run late). Same rule as
// scripts/review/signin-gate.js (its test checks).
export const HIDE_STYLE = '<style id="nodding-signin-gate">html:not([data-nodding-unlocked]) body{visibility:hidden!important}</style>';
export const NODDING_TAG = '<script src="https://nodding.pasadenaworks.com/v1/nodding.js" data-site="ortho-1234" defer></script>';
export const HIDE_LOAD = /<style\b[^>]*\bid\s*=\s*["']?nodding-signin-gate\b/i;
export const NODDING_LOAD = /<script\b[^>]*\bsrc\s*=\s*["']?https:\/\/nodding\.pasadenaworks\.com\/v1\/nodding\.js/i;
export const REFRESH = /<meta\b[^>]*http-equiv\s*=\s*["']?refresh\b/i;
// Every review script that installs the gate (site-review.js, inject.js and gate-only.js import gate.js).
export const GATE_SCRIPT = /\/_review\/(?:site-review|inject|gate-only|gate)\.js/;
// ...actually loaded: a <script src> or a module import, not just mentioned in text.
export const GATE_LOAD = new RegExp(
  `<script\\b[^>]*\\bsrc\\s*=\\s*["']?(?:${GATE_SCRIPT.source})|\\bimport\\b[^;'"]*["'](?:${GATE_SCRIPT.source})`,
);
const ROBOTS_META = /<meta\b[^>]*\bname\s*=\s*["']?robots\b[^>]*>/gi;
const HEAD_OPEN = /<head(?:\s[^>]*)?>/i;
const HTML_OPEN = /<html(?:\s[^>]*)?>/i;

export function hardenHtml(html) {
  let out = html;
  let first = true;
  if (ROBOTS_META.test(out)) {
    ROBOTS_META.lastIndex = 0;
    out = out.replace(ROBOTS_META, () => (first ? ((first = false), ROBOTS_TAG) : ''));
  } else if (HEAD_OPEN.test(out)) {
    out = out.replace(HEAD_OPEN, (m) => m + ROBOTS_TAG);
  } else if (HTML_OPEN.test(out)) {
    out = out.replace(HTML_OPEN, (m) => `${m}<head>${ROBOTS_TAG}</head>`);
  } else {
    out = ROBOTS_TAG + out;
  }
  // A redirect page draws nothing before it forwards: the robots tag is enough.
  if (REFRESH.test(out)) return out;
  if (!HIDE_LOAD.test(out)) out = out.replace(ROBOTS_TAG, ROBOTS_TAG + HIDE_STYLE);
  const atEnd = (html, tag) => {
    const body = html.toLowerCase().lastIndexOf('</body>');
    const end = body >= 0 ? body : html.toLowerCase().lastIndexOf('</html>');
    return end >= 0 ? html.slice(0, end) + tag + html.slice(end) : html + tag;
  };
  if (!GATE_LOAD.test(out)) out = atEnd(out, GATE_TAG);
  if (!NODDING_LOAD.test(out)) out = atEnd(out, NODDING_TAG);
  return out;
}

function* htmlFiles(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* htmlFiles(p);
    else if (/\.html?$/i.test(e.name)) yield p;
  }
}

export function hardenDir(dir) {
  let changed = 0;
  for (const f of htmlFiles(dir)) {
    const before = readFileSync(f, 'utf8');
    const after = hardenHtml(before);
    if (after !== before) {
      writeFileSync(f, after);
      changed++;
    }
  }
  return changed;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) throw new Error('usage: review-harden.mjs <dir>');
  console.log(`review-harden: ${hardenDir(dir)} page(s) in ${dir} given noindex, nofollow, the gate and Nodding`);
}
