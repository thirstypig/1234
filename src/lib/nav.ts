// The site navigation (review copy 2026-12-01, docs/copy-review.md N-30; live since the owner approved it): five
// groups in the header and two link columns in the footer. Pure: SiteHeader and SiteFooter render what these return.
// Review-only items (draft pages, guides, glossary) appear only when `review` is true (REVIEW in the components):
// draft pages are English only, so they join the English menus only; the guides and the glossary have Chinese
// versions and join every language. A group left with no items disappears (Learn, on the live site), and a group
// with one item renders as a plain link.
// Words: live labels in src/content/nav.json; the review-only ones (draft, guide and glossary labels) in
// src/content/review/nav.json, which scripts/fonts/chars.mjs keeps out of the live Chinese font subset.
import { pathFor, type Lang } from '../i18n/locales';
import { DRAFTS, draftPath, guidePath, guidesNav, type DraftData } from './drafts';
import { glossaryPath } from './glossary';
import LIVE_WORDS from '../content/nav.json' with { type: 'json' };
import REVIEW_WORDS from '../content/review/nav.json' with { type: 'json' };

type Live = (typeof LIVE_WORDS)['en'];
type Rev = (typeof REVIEW_WORDS)['en'];
export type NavWords = Omit<Live, 'groups' | 'items'> & Omit<Rev, 'groups' | 'items'> & {
  groups: Live['groups'] & Rev['groups'];
  items: Live['items'] & Rev['items'];
};
const live = LIVE_WORDS as Record<Lang, Live>;
const rev = REVIEW_WORDS as Record<Lang, Rev>;
export const WORDS = Object.fromEntries((Object.keys(live) as Lang[]).map((l) => [l, {
  ...live[l], ...rev[l], groups: { ...live[l].groups, ...rev[l].groups }, items: { ...live[l].items, ...rev[l].items },
}])) as Record<Lang, NavWords>;
export type ItemKey = keyof NavWords['items'];
export type GroupKey = keyof NavWords['groups'];

export interface NavItem { key: ItemKey; href: string; label: string }
export interface NavGroup { key: GroupKey; label: string; items: NavItem[] }

type Source = { page: Parameters<typeof pathFor>[1] } | { draft: string } | { guides: true } | { terms: true };
const GROUPS: { key: GroupKey; items: [ItemKey, Source][] }[] = [
  { key: 'orthoK', items: [['howItWorks', { page: 'ortho-k' }], ['options', { draft: 'ortho-k-vs-options' }], ['firstVisit', { draft: 'first-visit' }], ['cost', { draft: 'cost-insurance' }], ['lensCare', { draft: 'lens-care' }]] },
  { key: 'eyeCare', items: [['eyeExams', { page: 'eye-exams' }], ['myopia', { draft: 'myopia-in-children' }], ['eyeSurface', { page: 'eye-surface' }]] },
  { key: 'learn', items: [['faq', { draft: 'faq' }], ['guides', { guides: true }], ['terms', { terms: true }]] },
  { key: 'about', items: [['drWoo', { page: 'about' }], ['stories', { page: 'testimonials' }], ['community', { page: 'community' }]] },
  { key: 'locations', items: [['alhambra', { draft: 'alhambra' }], ['walnut', { draft: 'walnut' }], ['contact', { page: 'contact' }]] },
];

function resolve(src: Source, lang: Lang, review: boolean, d: DraftData): string | null {
  if ('page' in src) return pathFor(lang, src.page);
  if (!review) return null;
  if ('draft' in src) return lang === 'en' && d.pages.some((p) => p.slug === src.draft) ? draftPath(src.draft, d) : null;
  if ('guides' in src) return guidesNav(true, d) ? guidePath(lang) : null;
  return glossaryPath(lang);
}

/** The header's groups, in order. Review-only items (draft pages, guides, glossary) appear only when `review`. */
export function navGroups(lang: Lang, review: boolean, d: DraftData = DRAFTS): NavGroup[] {
  const w = WORDS[lang];
  return GROUPS.map((g) => ({
    key: g.key,
    label: w.groups[g.key],
    items: g.items.flatMap(([key, src]) => {
      const href = resolve(src, lang, review, d);
      return href ? [{ key, href, label: w.items[key] }] : [];
    }),
  })).filter((g) => g.items.length > 0);
}

/** A group's label as a plain link (one item): the group name, except Locations, whose one live item is the
 *  contact page, so the link says "Contact". */
export const soloLabel = (g: NavGroup) => (g.key === 'locations' ? g.items[0].label : g.label);

/** The footer's two link columns: "Ortho-K and eye care" (Ortho-K + Eye care) and "Learn and about us" (Learn +
 *  About us; titled "About us" when Learn is empty, as on the live site). */
export function footerColumns(lang: Lang, review: boolean, d: DraftData = DRAFTS): { care: NavItem[]; learn: NavItem[]; learnTitle: string } {
  const g = Object.fromEntries(navGroups(lang, review, d).map((x) => [x.key, x.items])) as Partial<Record<GroupKey, NavItem[]>>;
  const w = WORDS[lang];
  return { care: [...(g.orthoK ?? []), ...(g.eyeCare ?? [])], learn: [...(g.learn ?? []), ...(g.about ?? [])], learnTitle: g.learn ? w.learnCol : w.groups.about };
}

/** The phone numbers as the site shows and dials them. */
export const PHONE_MAIN = { label: '(626) 282-5388', tel: 'tel:+16262825388' };
export const PHONE_TOLL_FREE = { label: '(800) 991-8881', tel: 'tel:+18009918881' };
/** Google Maps directions to an address as the site writes it (street line, city line). */
export const directionsHref = (street: string, city: string) =>
  'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(`${street}, ${city}`);
