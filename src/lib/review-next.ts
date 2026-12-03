// The Review tab's "Next for you:" line (2026-12-02, review copy only): one starting point for Dr. Woo, from live data.
// Answering comes first (pages can't be approved while their questions are open), then approving, then nothing.
// Kept apart from review-links.ts so the tab's script doesn't bundle the drafts.

export type NextForYou =
  | { kind: 'answer' | 'approve'; lead: 'Next for you:'; action: string }
  | { kind: 'done'; text: string };

/** `unanswered`: Dr. Woo's questions still open; `unapproved`: draft pages and guides not yet approved. null = couldn't
 *  be read (Worker unreachable): no line at all rather than a wrong one. */
export function nextForYou(unanswered: number | null, unapproved: number | null): NextForYou | null {
  if (unanswered === null) return null;
  if (unanswered > 0) return { kind: 'answer', lead: 'Next for you:', action: `answer ${unanswered} question${unanswered === 1 ? '' : 's'}` };
  if (unapproved === null) return null;
  if (unapproved > 0) return { kind: 'approve', lead: 'Next for you:', action: `approve ${unapproved} page${unapproved === 1 ? '' : 's'}` };
  return { kind: 'done', text: 'Nothing waiting — thank you.' };
}
