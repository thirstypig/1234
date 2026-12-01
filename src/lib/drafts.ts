import drafts from '../content/drafts/en.json';
import { makeT } from '../i18n/t';
import { PAGES, pathFor } from '../i18n/locales';

export const DRAFT_STATUSES = ['draft', 'english-approved', 'translating'] as const;
export type DraftStatus = (typeof DRAFT_STATUSES)[number];
export type DraftBlock =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  // copyKeys reuses en.json strings word for word, e.g. the aftercare tips; tips nests sub-items under a key.
  | { type: 'ul'; copyKeys: string[]; tips?: Record<string, string[]> }
  | { type: 'faq'; items: { q: string; a?: string; copyKey?: string }[] }; // copyKey reuses en.json text, e.g. 'faq.a1'
export type DraftSection = { heading: string; blocks: DraftBlock[] };
export type DraftPage = {
  slug: string; batch: 1 | 2; status: DraftStatus; title: string; metaTitle: string;
  description: string; summary: string; check: string; lead: string; sections: DraftSection[]; questions: string[];
};
export type DraftQuestion = { id: string; topic: string; text: string; for: 'practice' | 'attorney'; forNow: string };
export type DraftData = { pages: DraftPage[]; questions: DraftQuestion[]; documents: string[] };

export const DRAFTS = drafts as DraftData;

export const MARKER = /\[(PRACTICE|ATTORNEY): (Q\d+)\]/g;
const NEAR_MISS = /\[(practice|attorney)\s*:[^\]]*\]/gi;

export function splitMarkers(text: string): { text: string; marker?: { kind: 'PRACTICE' | 'ATTORNEY'; id: string } }[] {
  const out: ReturnType<typeof splitMarkers> = [];
  let last = 0;
  for (const m of text.matchAll(MARKER)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[0], marker: { kind: m[1] as 'PRACTICE' | 'ATTORNEY', id: m[2] } });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export function stripMarkers(text: string): string {
  return text.replace(MARKER, '');
}

export function pageText(p: DraftPage): string {
  const parts: string[] = [p.slug, p.title, p.metaTitle, p.description, p.summary, p.check, p.lead];
  for (const s of p.sections) {
    parts.push(s.heading);
    for (const b of s.blocks) {
      if (b.type === 'p') parts.push(b.text);
      else if (b.type === 'ul') { if ('items' in b) parts.push(...b.items); }
      else for (const i of b.items) parts.push(i.q, ...(i.a ? [i.a] : []));
    }
  }
  parts.push(...p.questions);
  return parts.join('\n');
}

export function validateDrafts(d: DraftData): string[] {
  const errs: string[] = [];
  const t = makeT('en');
  const qIds = new Set(d.questions.map((q) => q.id));
  const used = new Set<string>();
  const slugs = new Set<string>();
  for (const p of d.pages) {
    if (slugs.has(p.slug)) errs.push(`Duplicate slug "${p.slug}"`);
    slugs.add(p.slug);
    if (!(DRAFT_STATUSES as readonly string[]).includes(p.status)) errs.push(`${p.slug}: unknown status "${p.status}"`);
    for (const id of p.questions) {
      used.add(id);
      if (!qIds.has(id)) errs.push(`${p.slug}: lists question "${id}" that does not exist`);
    }
    const text = pageText(p);
    for (const m of text.matchAll(MARKER)) {
      if (!qIds.has(m[2])) errs.push(`${p.slug}: marker "${m[0]}" has no question ${m[2]}`);
      else if (!p.questions.includes(m[2])) errs.push(`${p.slug}: marker "${m[0]}" is not in the page's questions`);
    }
    // Markers become "to confirm" links only in p/ul text and faq answers; elsewhere they would render as plain text.
    const unmarked: [string, string][] = [
      ['slug', p.slug], ['title', p.title], ['metaTitle', p.metaTitle], ['description', p.description],
      ['summary', p.summary], ['check', p.check], ['lead', p.lead],
      ...p.sections.map((s, i): [string, string] => [`sections[${i}].heading`, s.heading]),
      // A "to confirm" link inside an FAQ <summary> would be a control inside a control.
      ...p.sections.flatMap((s, i) => s.blocks.flatMap((b, j) => b.type === 'faq'
        ? b.items.map((it, k): [string, string] => [`sections[${i}].blocks[${j}].items[${k}].q`, it.q]) : [])),
    ];
    for (const [field, value] of unmarked) {
      for (const m of value.matchAll(MARKER)) errs.push(`${p.slug}: marker "${m[0]}" is not allowed in ${field} (only in p and ul text and faq answers)`);
    }
    for (const m of text.matchAll(NEAR_MISS)) {
      if (!/^\[(PRACTICE|ATTORNEY): Q\d+\]$/.test(m[0])) errs.push(`${p.slug}: malformed marker "${m[0]}"`);
    }
    const checkKey = (key: string) => {
      try { t(key); } catch { errs.push(`${p.slug}: copyKey "${key}" not found in copy/en.json`); }
    };
    for (const s of p.sections) for (const b of s.blocks) {
      if (b.type === 'faq') {
        for (const i of b.items) if (i.copyKey) checkKey(i.copyKey);
      } else if (b.type === 'ul' && 'copyKeys' in b) {
        b.copyKeys.forEach(checkKey);
        for (const [key, tips] of Object.entries(b.tips ?? {})) {
          if (!b.copyKeys.includes(key)) errs.push(`${p.slug}: tips key "${key}" is not in the list's copyKeys`);
          tips.forEach(checkKey);
        }
      }
    }
  }
  for (const id of qIds) if (!used.has(id)) errs.push(`Question "${id}" is used by no page`);
  errs.push(...draftPathCollisions(d));
  return errs;
}

export function questionPages(d: DraftData, id: string): DraftPage[] {
  return d.pages.filter((p) => p.questions.includes(id));
}

export function mostImportant(d: DraftData): DraftQuestion {
  const num = (q: DraftQuestion) => Number(q.id.replace(/\D/g, ''));
  return [...d.questions].sort(
    (a, b) => questionPages(d, b.id).length - questionPages(d, a.id).length || num(a) - num(b),
  )[0];
}

/** The questions page: review copy only, like the draft pages. */
export const QUESTIONS_PATH = '/en/questions/';
const QUESTIONS_SLUG = 'questions';

/** One route per draft page plus the questions page, all at /en/<slug>/; none in production. */
export function draftStaticPaths(review: boolean, d: DraftData = DRAFTS): { params: { draft: string } }[] {
  if (!review) return [];
  return [...d.pages.map((p) => ({ params: { draft: p.slug } })), { params: { draft: QUESTIONS_SLUG } }];
}

export function draftPath(slug: string): string {
  return `/en/${slug}/`;
}

/** Draft slugs (and the questions page) that would land on a live page's English URL. */
export function draftPathCollisions(d: DraftData): string[] {
  const live = new Set<string>(PAGES.map((p) => pathFor('en', p)));
  const errs: string[] = [];
  for (const slug of [...d.pages.map((p) => p.slug), QUESTIONS_SLUG]) {
    if (live.has(draftPath(slug))) errs.push(`${slug}: ${draftPath(slug)} is already a live page`);
  }
  const slugs = d.pages.map((p) => p.slug);
  if (slugs.includes(QUESTIONS_SLUG)) errs.push(`${QUESTIONS_SLUG}: slug is reserved for the questions page`);
  return errs;
}

export type NavLink = { href: string; label: string };

/** Every draft page, in en.json order (the Review tab's "New pages" list); empty in production. */
export function draftNav(review: boolean, d: DraftData = DRAFTS): NavLink[] {
  if (!review) return [];
  return d.pages.map((p) => ({ href: draftPath(p.slug), label: p.title }));
}

/** The review footer's "For parents" draft pages, in this order. The location pages and Dr. Woo's page
 *  are reached from the Visit and Practice columns instead. A slug with no draft (it went live) drops out. */
export const PARENT_DRAFTS = ['faq', 'first-visit', 'cost-insurance', 'lens-care', 'myopia-in-children', 'ortho-k-vs-options'] as const;

/** Review copy, English only: the "For parents" draft links; empty in production and on Chinese pages. */
export function parentDraftNav(review: boolean, d: DraftData = DRAFTS): NavLink[] {
  if (!review) return [];
  return PARENT_DRAFTS.flatMap((slug) => {
    const p = d.pages.find((x) => x.slug === slug);
    return p ? [{ href: draftPath(slug), label: p.title }] : [];
  });
}

/** Review copy, English only: the draft location page a footer "Visit" heading links to; undefined otherwise. */
export function draftLocationHref(review: boolean, slug: 'alhambra' | 'walnut', d: DraftData = DRAFTS): string | undefined {
  return review && d.pages.some((p) => p.slug === slug) ? draftPath(slug) : undefined;
}

/** Review copy's extra header link (desktop nav and the mobile Menu sheet). */
export function draftHeaderNav(review: boolean, d: DraftData = DRAFTS): NavLink[] {
  if (!review || !d.pages.some((p) => p.slug === 'faq')) return [];
  return [{ href: draftPath('faq'), label: 'FAQ' }];
}

/** The "to confirm" highlight's accessible name, e.g. "To confirm: Price and what it includes (question 3)". */
export function gapLabel(id: string, d: DraftData = DRAFTS): string {
  const q = d.questions.find((x) => x.id === id);
  const n = id.replace(/\D/g, '');
  return q ? `To confirm: ${q.topic} (question ${n})` : `To confirm (question ${n})`;
}
