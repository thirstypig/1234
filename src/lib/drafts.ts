import drafts from '../content/drafts/en.json';
import guidesZhHant from '../content/drafts/zh-hant.json';
import guidesZhHans from '../content/drafts/zh-hans.json';
import guideWordsZh from '../content/drafts/guide-words.json';
import catalog from '../../assets/legacy/catalog.json';
import art from '../../assets/client/art.json';
import { makeT } from '../i18n/t';
import { LOCALES, PAGES, pathFor, type Lang } from '../i18n/locales';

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
  /** A guide's planned publication date, ISO (guides only); the index lists each track in this order. */
  plannedDate?: string;
  /** A line under the title, e.g. "Reviewed by Dr. Paul T. Woo, Optometrist, [PRACTICE: Q27]"; markers allowed. */
  byline?: string;
  /** Pictures shown after the lead (2026-12-01). See DraftImage. */
  images?: DraftImage[];
};
/** A picture on a draft page or guide. `src` is "legacy:<file>" (an approved old-site photo, via legacyImage),
 *  "art:<file>" (the practice's own poster or flyer art, via clientArt) or "proposal:<file>" (a new drawing for
 *  Dr. Woo to approve: assets/client/guide-art-*.svg, "proposal": true in art.json, review copy only via
 *  @proposal-art). Alt text is `altKey` (a key in the live copy files, read in each language) or `alt` per
 *  language. `langs` limits the picture to some of the page's languages (a Chinese-only flyer, say). */
export type DraftImage = { src: string; altKey?: string; alt?: Partial<Record<Lang, string>>; langs?: Lang[] };
export type DraftImageSource = { kind: 'legacy' | 'art' | 'proposal'; file: string };
const PROPOSAL_ART = /^guide-art-[a-z0-9-]+\.svg$/;

export function parseImageSrc(src: string): DraftImageSource | null {
  const m = /^(legacy|art|proposal):([A-Za-z0-9._-]+)$/.exec(src);
  return m ? { kind: m[1] as DraftImageSource['kind'], file: m[2] } : null;
}

/** The languages a draft page renders in: guides in all three, the nine draft pages in English only. */
export const pageLangs = (p: DraftPage): Lang[] => (p.guide ? ['en', ...GUIDE_LANGS] : ['en']);

/** A page's pictures in one language, each with its alt text resolved. */
export function imagesIn(p: DraftPage, lang: Lang): { source: DraftImageSource; alt: string }[] {
  const t = makeT(lang);
  return (p.images ?? []).filter((i) => !i.langs || i.langs.includes(lang)).map((i) => ({
    source: parseImageSrc(i.src)!,
    alt: i.altKey ? t(i.altKey) : (i.alt?.[lang] ?? ''),
  }));
}

/** Whether a page shows a proposed drawing in any language (its `check` must then ask Dr. Woo to approve it). */
export const hasProposalArt = (p: DraftPage) => (p.images ?? []).some((i) => parseImageSrc(i.src)?.kind === 'proposal');

function validateImages(p: DraftPage): string[] {
  const errs: string[] = [];
  const langs = pageLangs(p);
  for (const img of p.images ?? []) {
    const src = parseImageSrc(img.src);
    if (!src) { errs.push(`${p.slug}: image "${img.src}" must be legacy:<file>, art:<file> or proposal:<file>`); continue; }
    if (src.kind === 'legacy') {
      const e = (catalog as { file: string; tag: string | null; approved: boolean }[]).find((c) => c.file === src.file);
      if (!e) errs.push(`${p.slug}: legacy image "${src.file}" is not in the catalog`);
      else if (e.tag === 'patient-photo') errs.push(`${p.slug}: "${src.file}" is a patient photo; patient photos stay on Stories and Community`);
      else if (e.tag !== 'practice-photo' && !e.approved) errs.push(`${p.slug}: legacy image "${src.file}" is not approved`);
    } else {
      const e = (art as { file: string; proposal?: boolean }[]).find((a) => a.file === src.file);
      if (!e) errs.push(`${p.slug}: "${src.file}" is not listed in assets/client/art.json`);
      else if (src.kind === 'art' && e.proposal) errs.push(`${p.slug}: "${src.file}" is a proposal; use proposal:${src.file}`);
      else if (src.kind === 'proposal' && (!e.proposal || !PROPOSAL_ART.test(src.file))) errs.push(`${p.slug}: "${src.file}" is not a proposed guide drawing (guide-art-*.svg, "proposal": true)`);
    }
    const shown = img.langs ?? langs;
    for (const l of shown) {
      if (!langs.includes(l)) { errs.push(`${p.slug}: image "${img.src}" lists ${l}, a language the page doesn't render in`); continue; }
      if (img.altKey) {
        try { makeT(l)(img.altKey); } catch { errs.push(`${p.slug}: image "${img.src}" altKey "${img.altKey}" not found in copy/${l}.json`); }
      } else if (!img.alt?.[l]?.trim()) errs.push(`${p.slug}: image "${img.src}" has no ${l} alt text`);
    }
  }
  if (hasProposalArt(p) && !/Proposed drawing/.test(p.check)) errs.push(`${p.slug}: shows a proposed drawing, so its check line must ask Dr. Woo to approve it ("Proposed drawing: …")`);
  return errs;
}
/** The guides' three tracks, in the order /en/guides/ shows them. Family eye health covers only what the
 *  practice treats (eye-surface problems such as dry eye, adult eye exams, Ortho-K at the ages the live site gives). */
const GUIDE_TRACKS_BASE = [
  { id: 'ortho-k', title: 'Ortho-K', line: 'How overnight Ortho-K lenses work, and what to expect from day to day.' },
  { id: 'children', title: 'Children’s vision', line: 'Eye exams, how vision develops, and the signs parents notice at home.' },
  { id: 'family', title: 'Family eye health', line: 'Eye-surface problems such as dry eye, and eye care for the adults in the family.' },
] as const;
export const GUIDE_TRACKS = GUIDE_TRACKS_BASE;
export type GuideTrack = (typeof GUIDE_TRACKS_BASE)[number]['id'];

// live (2026-12-02): a question about wording already on a live page (e.g. Q80, the Home hero) names those pages
// instead of a draft page; it counts as used, and the questions page lists the pages under "Asked about".
// The live page itself is not changed or highlighted (the live build stays identical).
export type LiveRef = { href: string; label: string };
// choices (2026-12-08): multiple-choice groups for Dr. Woo, shown above the answer box on /en/questions/.
// An option marked recommended needs the group's `why`. Recommend only what the site should SAY (wording,
// what to publish); never recommend a fact only the practice knows (a price, a plan, a time).
export type ChoiceOption = { label: string; recommended?: boolean };
export type ChoiceGroup = { ask: string; options: ChoiceOption[]; why?: string; multi?: boolean };
export type DraftQuestion = { id: string; topic: string; text: string; for: 'practice' | 'attorney'; forNow: string; live?: LiveRef[]; choices?: ChoiceGroup[]; notePrompt?: string };
/** startHere (2026-12-03): the practice questions Dr. Woo should answer first, in order. Picked from the Google
 *  listing's search terms (optometrist, eye doctor, Alhambra; cost and insurance; Ortho-K lenses): together they clear
 *  every open question on four clinic pages. Shown as "Start here" on /en/questions/ and in the Review tab. */
export type DraftData = { pages: DraftPage[]; questions: DraftQuestion[]; documents: string[]; startHere?: string[] };

export const DRAFTS = drafts as DraftData;

/** Guides are the only drafts with Chinese versions (2026-12-01): src/content/drafts/zh-hant.json and zh-hans.json
 *  hold one entry per English guide, keyed by the same slug, with only the words readers see. Track, plannedDate,
 *  questions, summary and check come from the English entry. */
export const GUIDE_LANGS = ['zh-hant', 'zh-hans'] as const;
export type GuideLang = (typeof GUIDE_LANGS)[number];
export type GuideTranslation = Pick<DraftPage, 'slug' | 'title' | 'metaTitle' | 'description' | 'lead' | 'byline' | 'sections'>;
export type GuideTranslations = Record<GuideLang, GuideTranslation[]>;
export const TRANSLATIONS: GuideTranslations = {
  'zh-hant': (guidesZhHant as { guides: GuideTranslation[] }).guides,
  'zh-hans': (guidesZhHans as { guides: GuideTranslation[] }).guides,
};
const NO_TRANSLATIONS: GuideTranslations = { 'zh-hant': [], 'zh-hans': [] };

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

export function validateDrafts(d: DraftData, tr: GuideTranslations = d === DRAFTS ? TRANSLATIONS : NO_TRANSLATIONS): string[] {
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
    if (p.guide && !isIsoDate(p.plannedDate)) errs.push(`${p.slug}: a guide needs a plannedDate (YYYY-MM-DD)`);
    if (!p.guide && p.plannedDate) errs.push(`${p.slug}: only guides have a plannedDate`);
    errs.push(...validateImages(p));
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
        for (const i of b.items) if (!linkTargets('en').has(i.href)) errs.push(`${p.slug}: link "${i.href}" is not a live English page`);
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
  for (const q of d.questions) {
    if (q.live === undefined) continue;
    if (!Array.isArray(q.live) || q.live.length === 0) { errs.push(`${q.id}: "live" must list at least one live page`); continue; }
    used.add(q.id);
    for (const l of q.live) {
      if (!l || !l.label) errs.push(`${q.id}: a live page needs a label`);
      if (!LOCALES.some((lang) => linkTargets(lang).has(l?.href))) errs.push(`${q.id}: "${l?.href}" is not a live page`);
    }
  }
  for (const q of d.questions) errs.push(...validateChoices(q));
  for (const id of qIds) if (!used.has(id)) errs.push(`Question "${id}" is used by no page`);
  const start = d.startHere ?? [];
  for (const id of start) {
    const sq = d.questions.find((x) => x.id === id);
    if (!sq) errs.push(`startHere: "${id}" is not a question`);
    else if (sq.for !== 'practice') errs.push(`startHere: ${id} is for the attorney; Dr. Woo can't answer it`);
  }
  if (new Set(start).size !== start.length) errs.push('startHere: a question is listed twice');
  if (start.length && !startHere(d).pages.length) errs.push('startHere: the questions clear no page; add the rest of a page\'s questions');
  errs.push(...draftPathCollisions(d));
  errs.push(...validateGuideTranslations(d, tr));
  return errs;
}

const isIsoDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** The marker ids in reading order, so a translation can be checked against its English guide. */
const markerIds = (text: string) => [...text.matchAll(MARKER)].map((m) => m[2]);
const shape = (p: { sections: DraftSection[] }) => p.sections.map((s) => s.blocks.map((b) => b.type + ('items' in b ? `:${b.items.length}` : '')).join(',')).join('|');

/** Every guide has both Chinese versions, each with the same sections, block kinds, item counts and markers
 *  (in the same order) as the English, links to that language's live pages, and markers only where English allows them. */
export function validateGuideTranslations(d: DraftData, tr: GuideTranslations): string[] {
  const errs: string[] = [];
  const guides = d.pages.filter((p) => p.guide);
  for (const lang of GUIDE_LANGS) {
    for (const t of tr[lang]) if (!guides.some((g) => g.slug === t.slug)) errs.push(`${lang}: translation "${t.slug}" has no English guide`);
    for (const g of guides) {
      const t = tr[lang].find((x) => x.slug === g.slug);
      if (!t) { errs.push(`${g.slug}: no ${lang} translation`); continue; }
      const page = { ...g, ...t };
      if (shape(t) !== shape(g)) errs.push(`${g.slug} (${lang}): sections, block kinds or item counts differ from the English`);
      if (markerIds(pageText(page)).join(' ') !== markerIds(pageText(g)).join(' ')) errs.push(`${g.slug} (${lang}): markers differ from the English (${markerIds(pageText(page)).join(' ')} vs ${markerIds(pageText(g)).join(' ')})`);
      for (const [field, value] of [['title', t.title], ['metaTitle', t.metaTitle], ['description', t.description], ['lead', t.lead]] as const) {
        if (!value) errs.push(`${g.slug} (${lang}): missing ${field}`);
        else for (const m of value.matchAll(MARKER)) errs.push(`${g.slug} (${lang}): marker "${m[0]}" is not allowed in ${field}`);
      }
      for (const s of t.sections) for (const b of s.blocks) if (b.type === 'links') {
        for (const i of b.items) if (!linkTargets(lang).has(i.href)) errs.push(`${g.slug} (${lang}): link "${i.href}" is not a live ${lang} page`);
      }
    }
  }
  return errs;
}

/** A guide in one language: the English entry, with the translation's words for zh-hant / zh-hans. */
export function guideIn(slug: string, lang: Lang, d: DraftData = DRAFTS, tr: GuideTranslations = TRANSLATIONS): DraftPage | undefined {
  const g = d.pages.find((p) => p.guide && p.slug === slug);
  if (!g || lang === 'en') return g;
  const t = tr[lang].find((x) => x.slug === slug);
  return t ? { ...g, ...t } : undefined;
}

// Where a draft's links may point: that language's live pages, plus its contact page's Call section (where "Book" goes).
const linkTargets = (lang: Lang) => new Set<string>([...PAGES.map((p) => pathFor(lang, p)), `/${lang}/contact/#call`]);

export function questionPages(d: DraftData, id: string): DraftPage[] {
  return d.pages.filter((p) => p.questions.includes(id));
}

/** "Start here" (startHere above): the questions in order, and the draft pages (not guides) whose open questions are
 *  all among them, in the order they are cleared (by each page's last question in the list). Each page lists the
 *  questions first shown with it (`questions`) and those already shown with an earlier page (`shared`). */
export type StartHerePage = { page: DraftPage; questions: DraftQuestion[]; shared: DraftQuestion[] };
export function startHere(d: DraftData): { questions: DraftQuestion[]; pages: StartHerePage[] } {
  const ids = d.startHere ?? [];
  const questions = ids.map((id) => d.questions.find((q) => q.id === id)).filter((q): q is DraftQuestion => !!q);
  const last = (p: DraftPage) => Math.max(...p.questions.map((id) => ids.indexOf(id)));
  const seen = new Set<string>();
  const pages = d.pages
    .filter((p) => !p.guide && p.questions.length > 0 && p.questions.every((id) => ids.includes(id)))
    .sort((a, b) => last(a) - last(b))
    .map((page) => {
      const mine = questions.filter((q) => page.questions.includes(q.id));
      const entry = { page, questions: mine.filter((q) => !seen.has(q.id)), shared: mine.filter((q) => seen.has(q.id)) };
      for (const q of mine) seen.add(q.id);
      return entry;
    });
  return { questions, pages };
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

/** The guides index and one route per guide, in each language (/<lang>/guides/, /<lang>/guides/<slug>/); none in production. */
export function guideStaticPaths(review: boolean, d: DraftData = DRAFTS): { params: { lang: Lang; guide: string | undefined } }[] {
  if (!review) return [];
  return (['en', ...GUIDE_LANGS] as Lang[]).flatMap((lang) => [
    { params: { lang, guide: undefined } },
    ...d.pages.filter((p) => p.guide).map((p) => ({ params: { lang, guide: p.slug } })),
  ]);
}

/** A guide's address in one language, or the index's with no slug. */
export function guidePath(lang: Lang, slug?: string): string {
  return slug ? `/${lang}/guides/${slug}/` : `/${lang}/guides/`;
}

/** The language switcher's targets on a guide or the index: the same guide (or index) in each language. */
export function guideLangPaths(slug?: string): Record<Lang, string> {
  return { en: guidePath('en', slug), 'zh-hans': guidePath('zh-hans', slug), 'zh-hant': guidePath('zh-hant', slug) };
}

export function draftPath(slug: string, d: DraftData = DRAFTS): string {
  return d.pages.some((p) => p.slug === slug && p.guide) ? `${GUIDES_PATH}${slug}/` : `/en/${slug}/`;
}

/** The guides, in en.json order. */
export function guidePages(d: DraftData = DRAFTS): DraftPage[] {
  return d.pages.filter((p) => p.guide);
}

/** The guides index's groups: each track with its guides in plannedDate order, in GUIDE_TRACKS order; empty tracks left out. */
export function guideGroups(d: DraftData = DRAFTS) {
  return GUIDE_TRACKS.map((t) => ({
    ...t,
    guides: guidePages(d).filter((p) => p.track === t.id).sort((a, b) => (a.plannedDate ?? '').localeCompare(b.plannedDate ?? '')),
  })).filter((g) => g.guides.length);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "Planned for January 5, 2027" in English, or the Chinese form from guide-words.json, from the ISO date (no time zone involved). */
export function plannedLabel(iso: string, lang: Lang): string {
  const [y, m, dd] = iso.split('-').map(Number);
  if (lang === 'en') return `${GUIDE_WORDS.en.planned} ${MONTHS.at(m - 1)} ${dd}, ${y}`;
  return ZH_WORDS[lang].date.replace('{prefix}', ZH_WORDS[lang].planned).replace('{y}', String(y)).replace('{m}', String(m)).replace('{d}', String(dd));
}

/** The words guide pages and the index show in each language. */
type GuideWords = { title: string; lead: string; description: string; status: string; toConfirm: string; question: string; planned: string; proposedDrawing: string; proposalTag: string; proposedLogo: string; tracks: Record<GuideTrack, { title: string; line: string }> };
type ZhWords = GuideWords & { date: string };
// The Chinese words live in src/content/drafts/guide-words.json, so the live font subset (which skips
// src/content/drafts/ and src/features/drafts/) never picks them up; see scripts/fonts/chars.mjs.
const ZH_WORDS = guideWordsZh as Record<GuideLang, ZhWords>;
export const GUIDE_WORDS: Record<Lang, GuideWords> = {
  en: {
    title: GUIDES_TITLE,
    lead: 'Plain answers to common questions about Ortho-K, children’s vision and eye health for the whole family. Each guide is reviewed by Dr. Paul T. Woo, Optometrist.',
    description: 'Plain answers about Ortho-K, children’s eye exams and eye health for the whole family, from 1234 Ortho-K Vision Care in Alhambra and Walnut, CA.',
    status: 'Draft · not published yet · up for review',
    toConfirm: 'to confirm',
    question: 'question',
    planned: 'Planned for',
    proposedDrawing: 'Proposed drawing',
    proposalTag: 'PROPOSAL',
    proposedLogo: ' (proposed logo)',
    tracks: Object.fromEntries(GUIDE_TRACKS_BASE.map((t) => [t.id, { title: t.title, line: t.line }])) as Record<GuideTrack, { title: string; line: string }>,
  },
  'zh-hant': ZH_WORDS['zh-hant'],
  'zh-hans': ZH_WORDS['zh-hans'],
};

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

/** Review copy, English only: the draft location page a footer "Visit" heading links to; undefined otherwise. */
export function draftLocationHref(review: boolean, slug: 'alhambra' | 'walnut', d: DraftData = DRAFTS): string | undefined {
  return review && d.pages.some((p) => p.slug === slug) ? draftPath(slug) : undefined;
}

/** The "to confirm" highlight's accessible name, e.g. "To confirm: Price and what it includes (question 3)". */
export function gapLabel(id: string, d: DraftData = DRAFTS): string {
  const q = d.questions.find((x) => x.id === id);
  const n = id.replace(/\D/g, '');
  return q ? `To confirm: ${q.topic} (question ${n})` : `To confirm (question ${n})`;
}

/** Multiple-choice groups: practice questions only, 1–6 options, unique asks and labels, at most one recommended
 *  option per group and a `why` with it (none on a `multi` pick-all-that-apply group). "→" and line breaks are reserved by composeAnswer (src/lib/answers.ts). */
export function validateChoices(q: DraftQuestion): string[] {
  const errs: string[] = [];
  if (q.notePrompt !== undefined && (typeof q.notePrompt !== 'string' || !q.notePrompt.trim() || q.choices === undefined))
    errs.push(`${q.id}: "notePrompt" must be text, on a question with choices`);
  if (q.choices === undefined) return errs;
  const bad = (t: string) => !t || !t.trim() || t.includes('→') || t.includes('\n');
  if (q.for !== 'practice') errs.push(`${q.id}: choices are for Dr. Woo's questions only`);
  if (!Array.isArray(q.choices) || !q.choices.length) return [...errs, `${q.id}: "choices" must list at least one group`];
  const asks = new Set<string>();
  for (const g of q.choices) {
    if (bad(g?.ask)) errs.push(`${q.id}: a choice group needs an "ask" without "→" or line breaks`);
    else if (asks.has(g.ask)) errs.push(`${q.id}: the ask "${g.ask}" is listed twice`);
    asks.add(g?.ask);
    const opts = Array.isArray(g?.options) ? g.options : [];
    if (opts.length < 2 || opts.length > 6) errs.push(`${q.id}: "${g?.ask}" needs 2 to 6 options`);
    const labels = new Set<string>();
    for (const o of opts) {
      if (bad(o?.label)) errs.push(`${q.id}: an option in "${g?.ask}" needs a label without "→" or line breaks`);
      else if (labels.has(o.label)) errs.push(`${q.id}: the option "${o.label}" is listed twice`);
      labels.add(o?.label);
    }
    const rec = opts.filter((o) => o?.recommended).length;
    if (rec > 1) errs.push(`${q.id}: "${g?.ask}" recommends more than one option`);
    if (rec && !g.why?.trim()) errs.push(`${q.id}: "${g?.ask}" recommends an option but gives no "why"`);
    if (!rec && g?.why) errs.push(`${q.id}: "${g?.ask}" has a "why" but recommends nothing`);
    if (g?.multi !== undefined && g.multi !== true) errs.push(`${q.id}: "${g?.ask}": "multi" is true or left out`);
    if (g?.multi && rec) errs.push(`${q.id}: "${g?.ask}" is pick-all-that-apply, so it can't recommend one option`);
  }
  return errs;
}
