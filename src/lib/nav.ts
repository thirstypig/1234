// The review copy's navigation (2026-12-01, docs/copy-review.md N-30): five groups in the header and two link
// columns in the footer, per the senior UI/UX review. Pure: the review header and footer
// (src/features/review-nav/) render what these return. The live site keeps SiteHeader/SiteFooter until the owner
// approves this on the review copy.
// Draft pages are English only, so they join the English menus only; the guides and the glossary have Chinese
// versions and join every language. On the live site (review = false) a group with one item renders as a plain link.
import { pathFor, type Lang } from '../i18n/locales';
import { DRAFTS, draftPath, guidePath, guidesNav, type DraftData } from './drafts';
import { glossaryPath } from './glossary';
import NAV_WORDS from '../content/review/nav.json' with { type: 'json' };

export type NavWords = (typeof NAV_WORDS)['en'];
export const WORDS = NAV_WORDS as Record<Lang, NavWords>;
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

/** The footer's two link columns: "Ortho-K and eye care" (Ortho-K + Eye care) and "Learn and about us" (Learn + About us). */
export function footerColumns(lang: Lang, review: boolean, d: DraftData = DRAFTS): { care: NavItem[]; learn: NavItem[] } {
  const g = Object.fromEntries(navGroups(lang, review, d).map((x) => [x.key, x.items])) as Partial<Record<GroupKey, NavItem[]>>;
  return { care: [...(g.orthoK ?? []), ...(g.eyeCare ?? [])], learn: [...(g.learn ?? []), ...(g.about ?? [])] };
}

/** The phone numbers as the site shows and dials them. */
export const PHONE_MAIN = { label: '(626) 282-5388', tel: 'tel:+16262825388' };
export const PHONE_TOLL_FREE = { label: '(800) 991-8881', tel: 'tel:+18009918881' };
/** Google Maps directions to an address as the site writes it (street line, city line). */
export const directionsHref = (street: string, city: string) =>
  'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(`${street}, ${city}`);
