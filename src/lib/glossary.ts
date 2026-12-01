// "Eye care terms" (2026-12-01, docs/copy-review.md N-31): the glossary page and the term pop-ups, review copy only
// until Dr. Woo approves the definitions. Content: src/content/review/glossary.json (Claude's draft; each term's
// `note` is for Dr. Woo and shows only in the review area, never on the page). Review-only text lives under
// src/content/review/ so the live Chinese font subset never carries it (scripts/fonts/chars.mjs REVIEW_ONLY).
// The matcher is pure and shared by the unit tests and the browser script (src/features/glossary/glossary-client.ts).
import type { Lang } from '../i18n/locales';
import RAW from '../content/review/glossary.json' with { type: 'json' };

export const GLOSSARY_SLUG = 'eye-care-terms';
export const GLOSSARY_LANGS: Lang[] = ['en', 'zh-hant', 'zh-hans'];

export interface TermText { term: string; aka: string[]; short: string; full: string }
export interface Term {
  id: string;
  en: TermText;
  'zh-hant': TermText;
  'zh-hans': TermText;
  matches: Record<Lang, string[]>;
  note?: string;
  where?: string[];
}
export interface Glossary {
  meta: {
    title: Record<Lang, string>;
    lead: Record<Lang, string>;
    disclaimer: Record<Lang, string>;
    matchRules: { exclude: Record<Lang, string[]> };
  };
  faq: Record<Lang, { question: string; answer: string }>;
  terms: Term[];
}

export const GLOSSARY = RAW as unknown as Glossary;

/** Terms whose definitions need Dr. Woo's explicit approval before the glossary can go live (treatment wording). */
export const NEEDS_APPROVAL = ['atropine', 'hyperopic-reserve'];

export function glossaryPath(lang: Lang, id?: string): string {
  return `/${lang}/${GLOSSARY_SLUG}/${id ? `#${id}` : ''}`;
}

const COLLATORS: Record<Lang, Intl.Collator> = {
  en: new Intl.Collator('en', { sensitivity: 'base' }),
  // Chinese readers expect stroke order (Traditional) and pinyin (Simplified).
  'zh-hant': new Intl.Collator('zh-Hant-TW-u-co-stroke'),
  'zh-hans': new Intl.Collator('zh-Hans-CN-u-co-pinyin'),
};

/** The terms in reading order for one language. */
export function sortedTerms(lang: Lang, g: Glossary = GLOSSARY): Term[] {
  return [...g.terms].sort((a, b) => COLLATORS[lang].compare(a[lang].term, b[lang].term));
}

/** Problems with the glossary data; empty when it is fine. Runs in the unit tests (and so before every deploy). */
export function validateGlossary(g: Glossary = GLOSSARY): string[] {
  const errs: string[] = [];
  const ids = new Set<string>();
  const seen: Record<string, Map<string, string>> = { en: new Map(), 'zh-hant': new Map(), 'zh-hans': new Map() };
  for (const t of g.terms) {
    if (!/^[a-z0-9-]+$/.test(t.id)) errs.push(`${t.id}: id must be kebab-case`);
    if (ids.has(t.id)) errs.push(`${t.id}: duplicate id`);
    ids.add(t.id);
    for (const lang of GLOSSARY_LANGS) {
      const x = t[lang];
      if (!x || !x.term || !x.short || !x.full) { errs.push(`${t.id}: missing ${lang} text`); continue; }
      const max = lang === 'en' ? 140 : 60;
      if ([...x.short].length > max) errs.push(`${t.id}: ${lang} short is over ${max} characters`);
      for (const m of t.matches[lang] ?? []) {
        const key = lang === 'en' ? m.toLowerCase() : m;
        if (seen[lang].has(key)) errs.push(`${t.id}: ${lang} match "${m}" is also ${seen[lang].get(key)}'s`);
        seen[lang].set(key, t.id);
        if ([...m].length < 2) errs.push(`${t.id}: ${lang} match "${m}" is too short`);
      }
    }
  }
  for (const lang of GLOSSARY_LANGS) {
    for (const ex of g.meta.matchRules.exclude[lang] ?? []) {
      if (seen[lang].has(lang === 'en' ? ex.toLowerCase() : ex)) errs.push(`exclude "${ex}" is also a ${lang} match`);
    }
  }
  return errs;
}

export interface Hit { start: number; end: number; id: string; text: string }

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Builds the matcher for one language: `find(text, used)` returns the hits in `text`, longest string first at
 * each position, skipping exclude strings (they consume their text, so 角膜 never fires inside 角膜塑型) and any
 * term id already in `used` (first occurrence per page). English matches whole words, ignoring case; Chinese
 * matches plain substrings. `used` is updated with the ids it returns.
 */
export function termMatcher(lang: Lang, g: Glossary = GLOSSARY) {
  const map = new Map<string, string | null>();
  const norm = (s: string) => (lang === 'en' ? s.toLowerCase() : s);
  for (const t of g.terms) for (const m of t.matches[lang] ?? []) map.set(norm(m), t.id);
  for (const ex of g.meta.matchRules.exclude[lang] ?? []) map.set(norm(ex), null);
  const strings = [...map.keys()].sort((a, b) => b.length - a.length);
  if (!strings.length) return { find: (_text: string, _used: Set<string>): Hit[] => [] };
  const alt = strings.map(escape).join('|');
  const re = lang === 'en' ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${alt})(?![\\p{L}\\p{N}])`, 'giu') : new RegExp(`(?:${alt})`, 'gu');
  return {
    find(text: string, used: Set<string>): Hit[] {
      const hits: Hit[] = [];
      re.lastIndex = 0;
      for (let m = re.exec(text); m; m = re.exec(text)) {
        const id = map.get(norm(m[0]));
        if (id && !used.has(id)) {
          used.add(id);
          hits.push({ start: m.index, end: m.index + m[0].length, id, text: m[0] });
        }
      }
      return hits;
    },
  };
}
