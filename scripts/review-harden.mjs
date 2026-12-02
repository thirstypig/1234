// Review copy only (scripts/assemble.sh, SITE_MODE=review): hides the pages copied from design/ (the concept
// gallery, the five concept homepages, every component preview page, the legacy image catalog) the same way the
// Astro pages are hidden: a `noindex, nofollow` robots tag and the review password gate. The sources under
// design/concepts/ are never edited (CLAUDE.md); this rewrites only the copies in dist/.
// The gate is loaded the way the legacy catalog already loads it: /_review/gate-only.js (installGate from gate.js).
// Pages that already load a gate (the EN concept homepages load /_review/inject.js) keep theirs.
//   node scripts/review-harden.mjs dist/concepts
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROBOTS_TAG = '<meta name="robots" content="noindex, nofollow">';
export const GATE_TAG = '<script type="module" src="/_review/gate-only.js"></script>';
// Every review script that installs the gate (site-review.js, inject.js, gate-only.js, comments-log.js import gate.js).
export const GATE_SCRIPT = /\/_review\/(?:site-review|inject|gate-only|gate|comments-log)\.js/;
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
  if (!GATE_LOAD.test(out)) {
    const body = out.toLowerCase().lastIndexOf('</body>');
    const end = body >= 0 ? body : out.toLowerCase().lastIndexOf('</html>');
    out = end >= 0 ? out.slice(0, end) + GATE_TAG + out.slice(end) : out + GATE_TAG;
  }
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
  console.log(`review-harden: ${hardenDir(dir)} page(s) in ${dir} given noindex, nofollow and the gate`);
}
