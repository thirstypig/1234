// Review-copy proposals (2026-11-30): wording and logos the owner sees on the review copy before
// anything goes live. Copy is in src/content/proposals/en.json (English only); the logo files are
// reached through '@proposal-art' (src/lib/proposal-art.ts), which the live build swaps for an empty
// stub so no proposal image is ever emitted. scripts/draft-guard.mjs fails the production deploy if
// any proposal string, logo file or the logo page leaks.
import proposals from '../content/proposals/en.json';
import type { NavLink } from './drafts';

export const PROPOSALS = proposals;
export type HeroCopy = { eyebrow: string; title: string; mark: string; lead: string; introTitle: string; introLead: string };

/** The proposed Home hero and intro (review copy, /en/ only); null everywhere else, so callers keep the live copy. */
export function heroProposal(enabled: boolean): HeroCopy | null {
  return enabled ? PROPOSALS.hero : null;
}

/** Proposed simpler wording for live English copy (2026-12-01, grade-8 reading level), shown on the review
 *  copy only. `copy` maps a copy key (src/content/copy/en.json) to its proposed text; makeT (src/i18n/t.ts)
 *  applies it when REVIEW and the page is English. `oldPages` maps an Eye Exams / Eye Surface block's live
 *  text to its proposed text. Owner-approved claims, the notices and patient reviews are never proposed. */
export function copyProposals(enabled: boolean): Record<string, string> {
  return enabled ? PROPOSALS.copy : {};
}

/** An old-site page block's text, or its proposed rewrite on the review copy's English page. */
export function oldPageText(enabled: boolean, slug: string, text: string): string {
  if (!enabled) return text;
  const map = (PROPOSALS.oldPages as Record<string, Record<string, string>>)[slug];
  return map?.[text] ?? text;
}

/** Every proposed live-copy string, hero included: the review copy highlights them, the Review tab counts them. */
export function proposedLiveTexts(p = PROPOSALS): string[] {
  const hero = Object.values(p.hero);
  const old = Object.values(p.oldPages as Record<string, Record<string, string>>).flatMap((m) => Object.values(m));
  return [...hero, ...Object.values(p.copy), ...old];
}

/** The review-only logo options page. */
export const LOGO_OPTIONS_PATH = `/en/${PROPOSALS.logos.slug}/`;

/** Route params for the logo options page: one page on the review copy, none in production. */
export function logoOptionsStaticPaths(review: boolean): { params: { view: undefined } }[] {
  return review ? [{ params: { view: undefined } }] : [];
}

/** The logo options link, for the review copy's "Review" tab (src/lib/review-links.ts); empty otherwise. */
export function proposalNav(enabled: boolean): NavLink[] {
  return enabled ? [{ href: LOGO_OPTIONS_PATH, label: PROPOSALS.logos.navLabel }] : [];
}

/** Every proposal string the live site must never contain (draft-guard.mjs reads the same file). */
export function proposalStrings(p = PROPOSALS): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(p);
  return out;
}
