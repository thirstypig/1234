// Review-copy-only links: the review footer's external VIPOK link and the "Review" tab's list
// (src/components/ReviewTab.astro). Every function returns nothing unless `review` is true, so the
// live build renders none of it; scripts/draft-guard.mjs fails the production deploy if any leaks.
import { DRAFTS, QUESTIONS_PATH, draftNav, guidesNav, type DraftData, type NavLink } from './drafts';
import { proposalNav } from './proposals';

export const VIPOK_URL = 'https://www.vipok.com';

/** "VIPOK lenses ↗" in the review footer's Practice column. Review copy only, and it stays off the live site
 *  even after the new footer is approved: the attorney is still reviewing Dr. Woo's VIPOK disclosure
 *  (docs/copy-review.md N-7; the link itself waits on N-28). */
export function vipokLink(review: boolean): NavLink | null {
  return review ? { href: VIPOK_URL, label: 'VIPOK lenses' } : null;
}

/** Dr. Woo's questions on /en/questions/: the ones with an answer box (the attorney's have none). */
export function practiceQuestionIds(d: DraftData = DRAFTS): string[] {
  return d.questions.filter((q) => q.for === 'practice').map((q) => q.id);
}

/** The review copy's feedback log: every comment, open and addressed (public/_review/comments.html). */
export const FEEDBACK_LOG_PATH = '/_review/comments.html';

export type ReviewTabItems = {
  questions: NavLink & { ids: string[] };
  log: NavLink & { note: string };
  logos: NavLink;
  home: NavLink & { note: string };
  pages: NavLink[];
  /** The eye care guides index, with a count (2026-12-01); null when there are no guides. */
  guides: (NavLink & { note: string }) | null;
};

/** What the review copy's "Review" tab lists for Dr. Woo; null in production. */
export function reviewTabItems(review: boolean, d: DraftData = DRAFTS): ReviewTabItems | null {
  if (!review) return null;
  return {
    questions: { href: QUESTIONS_PATH, label: 'Questions for the practice', ids: practiceQuestionIds(d) },
    logos: proposalNav(true)[0],
    home: { href: '/en/', label: 'New homepage wording', note: 'The hero at the top of the home page is a proposed rewrite.' },
    pages: draftNav(true, d),
    log: { href: FEEDBACK_LOG_PATH, label: 'Feedback log', note: 'Every comment left with the Feedback tab, and what has been addressed.' },
    guides: (() => {
      const g = guidesNav(true, d);
      const n = d.pages.filter((p) => p.guide).length;
      return g ? { ...g, note: `${n} drafted so far; two a month, each reviewed by Dr. Woo.` } : null;
    })(),
  };
}
