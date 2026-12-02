// Flesch-Kincaid grade level for the site's English copy (2026-12-01, owner target: grade 8 or lower).
// A dev tool, not a build step: `node scripts/readability.mjs` prints a grade per page for the live copy,
// the draft pages and the eye care guides. Markers like "[PRACTICE: Q12]" and URLs are stripped first.
// The syllable count is the usual heuristic (vowel groups, minus a silent final e), so treat a grade
// as ±1, good for spotting the hard pages and checking a rewrite, not as an exact score.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Words the heuristic gets wrong and that the site uses a lot.
const FIXED = { 'ortho-k': 3, ortho: 2, woo: 1, alhambra: 3, walnut: 2, eye: 1, eyes: 1, every: 2, area: 3, idea: 3, being: 2, create: 2, real: 1, poem: 2, lenses: 2, glasses: 2, uses: 2, causes: 2, closes: 2 };

export function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z-]/g, '');
  if (!w) return 0;
  if (FIXED[w] !== undefined) return FIXED[w];
  if (w.includes('-')) return w.split('-').reduce((n, part) => n + syllables(part), 0);
  if (w.length <= 3) return 1;
  let s = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = s.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function clean(text) {
  return text
    .replace(/\[(?:PRACTICE|ATTORNEY): Q\d+\]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\(\d{3}\) \d{3}-\d{4}/g, 'phone')
    .replace(/\d+[–-]\d+/g, 'range')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Words, sentences and syllables in a block of text. Each list item or block counts as its own sentence. */
export function counts(texts) {
  let words = 0, sentences = 0, syl = 0;
  for (const raw of texts) {
    const t = clean(raw);
    if (!t) continue;
    const ws = t.match(/[A-Za-z][A-Za-z'’-]*/g) ?? [];
    if (!ws.length) continue;
    words += ws.length;
    syl += ws.reduce((n, w) => n + syllables(w.replace(/['’]s?$/, '')), 0);
    sentences += Math.max(1, (t.match(/[.!?](?=\s|$)/g) ?? []).length);
  }
  return { words, sentences, syl };
}

/** Flesch-Kincaid grade of a list of text blocks, rounded to one decimal; null when there are no words. */
export function fkGrade(texts) {
  const { words, sentences, syl } = counts(Array.isArray(texts) ? texts : [texts]);
  if (!words) return null;
  return Math.round((0.39 * (words / sentences) + 11.8 * (syl / words) - 15.59) * 10) / 10;
}

/** The body text of a draft page or guide entry (lead + section blocks; not titles, headings or links). */
export function entryTexts(e) {
  const out = [e.lead];
  for (const s of e.sections ?? []) for (const b of s.blocks ?? []) {
    if (b.type === 'p') out.push(b.text);
    // copyKeys / copyKey blocks reuse live copy word for word: those are scored with the live pages.
    else if (b.type === 'ul') out.push(...(b.items ?? []));
    else if (b.type === 'faq') for (const i of b.items) out.push(i.q, i.a ?? '');
  }
  return out.filter(Boolean);
}

/** Live English body copy per page: every string under these copy sections with four or more words, except
 *  image alt text and the owner-approved claims (claims.*), which stay word for word. */
export const LIVE_PAGES = {
  home: ['home', 'how', 'doctor'],
  'ortho-k': ['ortho', 'faq', 'steps', 'services', 'aftercare'],
  about: ['about'],
  contact: ['contact'],
  community: ['community'],
};

/** [key, text] for every body string a live page shows (see LIVE_PAGES). */
export function liveStrings(copy, sections) {
  const out = [];
  const walk = (v, path) => {
    if (typeof v === 'string') {
      const last = path.split('.').pop();
      if (!/alt$/i.test(last) && v.split(/\s+/).length >= 4) out.push([path, v]);
    } else if (v && typeof v === 'object') for (const [k, c] of Object.entries(v)) walk(c, `${path}.${k}`);
  };
  for (const s of sections) walk(copy[s], s);
  return out;
}

export function lookup(obj, key) {
  return key.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj);
}

function report() {
  const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
  const copy = read('src/content/copy/en.json');
  const old = read('src/content/old-pages.json');
  const drafts = read('src/content/drafts/en.json');
  const rows = [];
  for (const [page, sections] of Object.entries(LIVE_PAGES)) rows.push(['live', page, fkGrade(liveStrings(copy, sections).map(([, t]) => t))]);
  for (const [slug, langs] of Object.entries(old)) rows.push(['live', slug, fkGrade(langs.en.filter((b) => b.type === 'p' || b.type === 'li').map((b) => b.text))]);
  for (const e of drafts.pages) rows.push([e.guide ? 'guide' : 'draft', e.slug, fkGrade(entryTexts(e))]);
  for (const [kind, name, g] of rows) console.log(`${kind}\t${name}\t${g}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) report();
