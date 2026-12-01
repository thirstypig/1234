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
  | { type: 'faq'; items: { q: string; a?: string; copyKey?: string }[] } // copyKey reuses en.json text, e.g. 'faq.a1'
  // Links to live pages (or the contact page's Call section); hrefs are checked against PAGES.
  | { type: 'links'; items: { href: string; label: string }[] };
export type DraftSection = { heading: string; blocks: DraftBlock[] };
export type DraftPage = {
  slug: string; batch: 1 | 2 | 3; status: DraftStatus; title: string; metaTitle: string;
  description: string; summary: string; check: string; lead: string; sections: DraftSection[]; questions: string[];
  /** An eye care guide (2026-12-01; two a month): batch 3, at /en/guides/<slug>/, listed on /en/guides/ under its track. */
  guide?: true;
  /** A guide's track (guides only): which group it is listed under on /en/guides/. */
  track?: GuideTrack;
  /** A line under the title, e.g. "Reviewed by Dr. Paul T. Woo, Optometrist, [PRACTICE: Q27]"; markers allowed. */
  byline?: string;
};
/** The guides' three tracks, in the order /en/guides/ shows them. Family eye health covers only what the
 *  practice treats (eye-surface problems such as dry eye, adult eye exams, Ortho-K at the ages the live site gives). */
export const GUIDE_TRACKS = [
  { id: 'ortho-k', title: 'Ortho-K', line: 'How overnight Ortho-K lenses work, and what to expect from day to day.' },
  { id: 'children', title: 'Children’s vision', line: 'Eye exams, how vision develops, and the signs parents notice at home.' },
  { id: 'family', title: 'Family eye health', line: 'Eye-surface problems such as dry eye, and eye care for the adults in the family.' },
] as const;
export type GuideTrack = (typeof GUIDE_TRACKS)[number]['id'];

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
  const parts: string[] = [p.slug, p.title, p.metaTitle, p.description, p.summary, p.check, p.lead, ...(p.byline ? [p.byline] : [])];
  for (const s of p.sections) {
    parts.push(s.heading);
    for (const b of s.blocks) {
      if (b.type === 'p') parts.push(b.text);
      else if (b.type === 'ul') { if ('items' in b) parts.push(...b.items); }
      else if (b.type === 'links') parts.push(...b.items.map((i) => i.label));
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
    if (Boolean(p.guide) !== (p.batch === 3)) errs.push(`${p.slug}: guides, and only guides, are batch 3`);
    if (p.guide && !GUIDE_TRACKS.some((t) => t.id === p.track)) errs.push(`${p.slug}: a guide needs a track (${GUIDE_TRACKS.map((t) => t.id).join(', ')})`);
    if (!p.guide && p.track) errs.push(`${p.slug}: only guides have a track`);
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
      ...p.sections.flatMap((s, i) => s.blocks.flatMap((b, j) => b.type === 'links'
        ? b.items.map((it, k): [string, string] => [`sections[${i}].blocks[${j}].items[${k}].label`, it.label]) : [])),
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
      if (b.type === 'links') {
        for (const i of b.items) if (!LINK_TARGETS.has(i.href)) errs.push(`${p.slug}: link "${i.href}" is not a live English page`);
      } else if (b.type === 'faq') {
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

// Where a draft's links may point: live English pages, plus the contact page's Call section (where "Book" goes).
const LINK_TARGETS = new Set<string>([...PAGES.map((p) => pathFor('en', p)), '/en/contact/#call']);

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
/** The eye care guides index (2026-12-01): review copy only; each guide is at /en/guides/<slug>/. */
export const GUIDES_PATH = '/en/guides/';
export const GUIDES_SLUG = 'guides';
export const GUIDES_TITLE = 'Eye care guides';

/** One route per draft page (not guides) plus the questions page, all at /en/<slug>/; none in production. */
export function draftStaticPaths(review: boolean, d: DraftData = DRAFTS): { params: { draft: string } }[] {
  if (!review) return [];
  return [...d.pages.filter((p) => !p.guide).map((p) => ({ params: { draft: p.slug } })), { params: { draft: QUESTIONS_SLUG } }];
}

/** The guides index (/en/guides/) and one route per guide (/en/guides/<slug>/); none in production. */
export function guideStaticPaths(review: boolean, d: DraftData = DRAFTS): { params: { guide: string | undefined } }[] {
  if (!review) return [];
  return [{ params: { guide: undefined } }, ...d.pages.filter((p) => p.guide).map((p) => ({ params: { guide: p.slug } }))];
}

export function draftPath(slug: string, d: DraftData = DRAFTS): string {
  return d.pages.some((p) => p.slug === slug && p.guide) ? `${GUIDES_PATH}${slug}/` : `/en/${slug}/`;
}

/** The guides, in en.json order. */
export function guidePages(d: DraftData = DRAFTS): DraftPage[] {
  return d.pages.filter((p) => p.guide);
}

/** The guides index's groups: each track with its guides, in GUIDE_TRACKS order; empty tracks left out. */
export function guideGroups(d: DraftData = DRAFTS) {
  return GUIDE_TRACKS.map((t) => ({ ...t, guides: guidePages(d).filter((p) => p.track === t.id) })).filter((g) => g.guides.length);
}

/** Draft slugs (and the questions page) that would land on a live page's English URL. */
export function draftPathCollisions(d: DraftData): string[] {
  const live = new Set<string>(PAGES.map((p) => pathFor('en', p)));
  const errs: string[] = [];
  for (const slug of [...d.pages.map((p) => p.slug), QUESTIONS_SLUG, GUIDES_SLUG]) {
    if (live.has(draftPath(slug, d))) errs.push(`${slug}: ${draftPath(slug, d)} is already a live page`);
  }
  const slugs = d.pages.map((p) => p.slug);
  if (slugs.includes(QUESTIONS_SLUG)) errs.push(`${QUESTIONS_SLUG}: slug is reserved for the questions page`);
  if (slugs.includes(GUIDES_SLUG)) errs.push(`${GUIDES_SLUG}: slug is reserved for the guides index`);
  return errs;
}

export type NavLink = { href: string; label: string };

/** Every draft page except the guides, in en.json order (the Review tab's "New pages" list); empty in production. */
export function draftNav(review: boolean, d: DraftData = DRAFTS): NavLink[] {
  if (!review) return [];
  return d.pages.filter((p) => !p.guide).map((p) => ({ href: draftPath(p.slug, d), label: p.title }));
}

/** The guides index link (Review tab, review footer); null in production or with no guides. */
export function guidesNav(review: boolean, d: DraftData = DRAFTS): NavLink | null {
  return review && d.pages.some((p) => p.guide) ? { href: GUIDES_PATH, label: GUIDES_TITLE } : null;
}

/** The review footer's "For parents" draft pages, in this order. The location pages and Dr. Woo's page
 *  are reached from the Visit and Practice columns instead. A slug with no draft (it went live) drops out. */
export const PARENT_DRAFTS = ['faq', 'first-visit', 'cost-insurance', 'lens-care', 'myopia-in-children', 'ortho-k-vs-options'] as const;

/** Review copy, English only: the "For parents" draft links, then the guides index; empty in production and on Chinese pages. */
export function parentDraftNav(review: boolean, d: DraftData = DRAFTS): NavLink[] {
  if (!review) return [];
  const guides = guidesNav(review, d);
  return [
    ...PARENT_DRAFTS.flatMap((slug) => {
      const p = d.pages.find((x) => x.slug === slug);
      return p ? [{ href: draftPath(slug, d), label: p.title }] : [];
    }),
    ...(guides ? [guides] : []),
  ];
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
