// Cache-busting for the review copy's overlay scripts (2026-12-02). GitHub Pages serves /_review/*.js with
// max-age=600 and no versioned names, so after a deploy reviewers could run a mix of old and new scripts for
// ten minutes. scripts/assemble.sh (review branch only) runs this on dist/ after everything is copied in:
// every reference to a /_review/*.js file in an HTML page, and every ES-module import between the review
// scripts, gets ?v=<short commit sha>. All references get the same stamp, so each module still loads once.
// The live build never runs it (it has no dist/_review and no review script tags).
import { execFileSync } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The short commit sha, or a base-36 timestamp when git isn't available. */
export function reviewVersion() {
  try {
    const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (/^[0-9a-f]{4,40}$/.test(sha)) return sha;
  } catch { /* no git */ }
  return Date.now().toString(36);
}

// A quoted /_review/<name>.js with nothing after .js, so an already stamped URL is left alone.
const HTML_REF = /(["'])(\/_review\/[\w.-]+\.js)\1/g;
// import ... from './x.js' | import './x.js' | import('./x.js'), relative or /_review/ absolute.
const JS_IMPORT = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])((?:\.\/|\/_review\/)[\w.-]+\.js)\2/g;

export function stampHtml(html, v) {
  return html.replace(HTML_REF, (_, q, url) => `${q}${url}?v=${v}${q}`);
}

export function stampModule(js, v) {
  return js.replace(JS_IMPORT, (_, kw, q, url) => `${kw}${q}${url}?v=${v}${q}`);
}

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

export async function stampDist(dist, v) {
  let files = 0;
  for await (const file of walk(dist)) {
    const rel = file.slice(dist.length + 1).split('\\').join('/');
    let fn = null;
    if (file.endsWith('.html')) fn = stampHtml;
    else if (rel.startsWith('_review/') && file.endsWith('.js')) fn = stampModule;
    if (!fn) continue;
    const before = await readFile(file, 'utf8');
    const after = fn(before, v);
    if (after !== before) { await writeFile(file, after); files += 1; }
  }
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = process.argv[2] ?? 'dist';
  const v = reviewVersion();
  const n = await stampDist(dist, v);
  console.log(`stamped review script URLs with ?v=${v} in ${n} files`);
}
