// Input rules for comment writes. Pure, so the review e2e test (tests/e2e/deploy.spec.ts) can check every
// thread key the built review copy produces against the same patterns the Worker enforces.

// The Concept C site's threads (public/_review/site-key.js, commentKeyFor): '<lang>' or '<lang>/<path>', path
// segments lowercase words joined by hyphens, at most three deep ('en/questions/answers', the questions page's
// answers thread, is the deepest today). 'root' is what commentKeyFor returns for '/'.
export const SITE_CONCEPT = 'C-site';
export const SITE_PAGE = /^(?:root|(?:en|zh-hans|zh-hant)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,3})$/;

// The five concept mockups (design/concepts/_review/inject.js): 'homepage-<lang>' from
// Concept<X>-homepage-<lang>.html, e.g. 'homepage-EN', 'homepage-zh-Hant'.
export const MOCKUP_PAGE = /^homepage-[A-Za-z]+(?:-[A-Za-z]+)*$/;

// Far longer than any real key (the longest today is 37 characters).
export const MAX_PAGE = 120;

export function pageAllowed(concept: string, page: string): boolean {
  return page.length <= MAX_PAGE && (concept === SITE_CONCEPT ? SITE_PAGE : MOCKUP_PAGE).test(page);
}

// Dr. Woo's answers (src/features/drafts/answers-client.ts) post one answer per comment, but an answer can be long.
export const ANSWERS_PAGE = 'en/questions/answers';
export const MAX_TEXT = 2_000;
export const MAX_ANSWER_TEXT = 20_000;

export function maxTextFor(concept: string, page: string): number {
  return concept === SITE_CONCEPT && page === ANSWERS_PAGE ? MAX_ANSWER_TEXT : MAX_TEXT;
}

// Pins are percentages of the page (sidebar.js positionFromClick clamps to 0–100). Both or neither.
export function pinProblem(x: unknown, y: unknown): string | null {
  if (x === undefined && y === undefined) return null;
  const ok = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
  return ok(x) && ok(y) ? null : 'xPercent and yPercent must both be numbers from 0 to 100';
}
