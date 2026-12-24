// Review-copy-only links: the review footer's external VIPOK link. It returns nothing unless `review` is true, so the
// live build renders none of it; scripts/draft-guard.mjs fails the production deploy if it leaks.
// (The review copy's own "To do" tab lived here until 2026-12-23; Nodding draws the To do tab now.)
import type { NavLink } from './drafts';

export const VIPOK_URL = 'https://www.vipok.com';

/** "VIPOK lenses ↗" in the review footer's Practice column. Review copy only, and it stays off the live site
 *  even after the new footer is approved: the attorney is still reviewing Dr. Woo's VIPOK disclosure
 *  (docs/copy-review.md N-7; the link itself waits on N-28). */
export function vipokLink(review: boolean): NavLink | null {
  return review ? { href: VIPOK_URL, label: 'VIPOK lenses' } : null;
}
