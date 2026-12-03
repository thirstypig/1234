// The Review tab's "Next for you:" line (2026-12-02, review copy only): one starting point for Dr. Woo, from live data.
// Answering comes first (pages can't be approved while their questions are open), then approving, then nothing.
// Kept apart from review-links.ts so the tab's script doesn't bundle the drafts.

export type NextForYou =
  | { kind: 'answer' | 'approve'; lead: 'Next for you:'; action: string; start?: true }
  | { kind: 'done'; text: string };

/** `unanswered`: Dr. Woo's questions still open; `unapproved`: draft pages and guides not yet approved. null = couldn't
 *  be read (Worker unreachable): no line at all rather than a wrong one. `startLeft` (2026-12-03): how many of the
 *  "Start here" questions are still open; while any are, the line points at those first. */
export function nextForYou(unanswered: number | null, unapproved: number | null, startLeft = 0): NextForYou | null {
  if (unanswered === null) return null;
  if (startLeft > 0) return { kind: 'answer', lead: 'Next for you:', action: `answer ${startLeft === 1 ? 'the last “Start here” question' : `the ${startLeft} “Start here” questions`}`, start: true };
  if (unanswered > 0) return { kind: 'answer', lead: 'Next for you:', action: `answer ${unanswered} question${unanswered === 1 ? '' : 's'}` };
  if (unapproved === null) return null;
  if (unapproved > 0) return { kind: 'approve', lead: 'Next for you:', action: `approve ${unapproved} page${unapproved === 1 ? '' : 's'}` };
  return { kind: 'done', text: 'Nothing waiting — thank you.' };
}
