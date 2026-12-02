// Pure helpers for the review copy's feedback: which comments still show on a page, and the comments
// log (public/_review/comments.html). Plain JS, no DOM, so scripts/review-log.test.mjs can test it.

// The questions page's answers thread holds Dr. Woo's answers, not feedback (workers/comments ANSWERS_PAGE).
export const ANSWERS_PAGE = 'en/questions/answers';

export const isAddressed = (c) => typeof c?.resolvedAt === 'string' && c.resolvedAt !== '';

/** What a page's sidebar and pins show: only comments not yet addressed. */
export const openComments = (comments) => (comments ?? []).filter((c) => !isAddressed(c));

/** The site address of a comment thread: 'en/about' -> '/en/about/', 'en' -> '/en/', 'root' -> '/'. */
export function pageHref(page) {
  if (!page || page === 'root') return '/';
  return `/${page}/`;
}

/** "Nov 30, 2026", in Pacific time (where the practice is), or '' for a bad date. */
export function formatDay(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles' });
}

/** The log's rows: feedback only (no answers thread), open ones first, each group newest first. */
export function logRows(comments) {
  const rows = (comments ?? [])
    .filter((c) => c && c.page !== ANSWERS_PAGE && typeof c.text === 'string')
    .map((c) => ({
      page: c.page,
      href: pageHref(c.page),
      text: c.text,
      pinned: typeof c.xPercent === 'number' && typeof c.yPercent === 'number',
      made: formatDay(c.createdAt),
      createdAt: c.createdAt,
      addressed: isAddressed(c),
      addressedOn: isAddressed(c) ? formatDay(c.resolvedAt) : '',
      note: isAddressed(c) && typeof c.resolvedNote === 'string' ? c.resolvedNote : '',
    }));
  const newest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));
  return [...rows.filter((r) => !r.addressed).sort(newest), ...rows.filter((r) => r.addressed).sort(newest)];
}

export const summary = (rows) => {
  const open = rows.filter((r) => !r.addressed).length;
  return { total: rows.length, open, addressed: rows.length - open };
};

/** The log's approvals section (2026-12-02): every approved draft page or guide from the Worker's GET /approvals,
 *  newest first, with who approved it and when, and its posted date once James marks it posted. */
export function approvalRows(data) {
  const approvals = data && typeof data.approvals === 'object' && !Array.isArray(data.approvals) ? data.approvals : {};
  return Object.entries(approvals)
    .filter(([, a]) => a && typeof a.approver === 'string' && typeof a.approvedAt === 'string')
    .map(([key, a]) => ({
      key,
      title: typeof a.title === 'string' ? a.title : key,
      href: typeof a.href === 'string' && /^\/(?![/\\])/.test(a.href) ? a.href : '',
      approver: a.approver,
      approvedOn: formatDay(a.approvedAt),
      approvedAt: a.approvedAt,
      // postedOn is a calendar date (YYYY-MM-DD); noon UTC is the same day in Pacific time.
      postedOn: typeof a.postedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.postedOn) ? formatDay(`${a.postedOn}T12:00:00Z`) : '',
    }))
    .sort((x, y) => String(y.approvedAt).localeCompare(String(x.approvedAt)));
}
