// The review copy's "Review" tab (src/components/ReviewTab.astro): opens and closes the panel (button,
// Esc, click outside, focus to the title and back), and on first open shows "N of 24 answered" for
// /en/questions/, read the way the answer form reads it (src/features/drafts/answers-client.ts): the
// Worker's answers thread merged with this browser's own sent record, plus the questions James marked answered
// (email or phone answers, GET /approvals). If the Worker can't be reached the count stays hidden.
// Above the list, one "Next for you:" line (2026-12-02, nextForYou in src/lib/review-next.ts), and a "More below"
// fade at the panel's bottom edge while the list runs past it. Review copy only: ReviewTab.astro imports this
// behind import.meta.env.REVIEW_COPY. Every word is set with textContent.
import { COMMENTS_API } from '../../lib/review-api';
import { ANSWERS_SENT_KEY, answersUrl, mergeSent, parseAnswered, type SentAnswers, type WorkerComment } from '../../lib/answers';
import { approvedCount, parseApprovalsDoc, type ApprovalsDoc } from '../../lib/approvals';
import { nextForYou } from '../../lib/review-next';

const tab = document.getElementById('review-tab') as HTMLButtonElement | null;
const panel = document.getElementById('review-tab-panel');
if (tab && panel) init(tab, panel);

function localSent(): SentAnswers {
  try {
    const v = JSON.parse(localStorage.getItem(ANSWERS_SENT_KEY) ?? 'null');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

const parseIds = (el: HTMLElement | null, attr: 'ids' | 'keys' | 'startIds'): string[] => {
  try { const v = JSON.parse(el?.dataset[attr] ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

/** Answered question ids from the Worker's answers thread and this browser's sent record; null if unreachable. */
async function loadAnswered(): Promise<Set<string> | null> {
  try {
    const res = await fetch(answersUrl(COMMENTS_API));
    if (!res.ok) throw new Error(String(res.status));
    const body = await res.json();
    const server = parseAnswered(Array.isArray(body?.comments) ? (body.comments as WorkerComment[]) : []);
    return new Set(Object.keys(mergeSent(server, localSent())));
  } catch {
    return null;
  }
}

async function loadApprovalsDoc(): Promise<ApprovalsDoc | null> {
  try {
    const res = await fetch(`${COMMENTS_API}/approvals`);
    if (!res.ok) throw new Error(String(res.status));
    return parseApprovalsDoc(await res.json());
  } catch {
    return null;
  }
}

type Live = { answered: Set<string> | null; doc: ApprovalsDoc | null };

/** Answered ids, James's marks included; null if the answers thread couldn't be read. */
const answeredSet = (live: Live) => live.answered ? new Set([...live.answered, ...Object.keys(live.doc?.answered ?? {})]) : null;

function showCount(panel: HTMLElement, live: Live) {
  const el = panel.querySelector<HTMLElement>('[data-review-tab-count]');
  const ids = parseIds(el, 'ids');
  const answered = answeredSet(live);
  if (!el || !ids.length || !answered) { if (el) el.hidden = true; return; }
  el.textContent = `${ids.filter((id) => answered.has(id)).length} of ${ids.length} answered`;
  el.hidden = false;
}

// Approvals (2026-12-02): "X of Y approved" and a ✓ beside each approved draft page and guide, from the Worker's
// GET /approvals. Hidden if the Worker can't be reached. A banner on the same page that approves something
// dispatches review:approvals-changed, which updates the tab without another request.
function showApprovals(panel: HTMLElement, doc: ApprovalsDoc | null) {
  const count = panel.querySelector<HTMLElement>('[data-review-tab-approved]');
  const keys = parseIds(count, 'keys');
  if (count) {
    count.hidden = !doc || !keys.length;
    if (doc && keys.length) count.textContent = `${approvedCount(keys, doc.approvals)} of ${keys.length} approved`;
  }
  if (!doc) return;
  for (const li of panel.querySelectorAll<HTMLElement>('[data-approval-key]')) {
    const mark = li.querySelector<HTMLElement>('[data-approval-mark]');
    if (mark) mark.hidden = !doc.approvals[li.dataset.approvalKey!];
  }
}

/** "Next for you: answer the 12 “Start here” questions" (→ /en/questions/#start-here) → "answer 54 questions" (a link to
 *  the questions page) → "Next for you: approve 33 pages" →
 *  "Nothing waiting — thank you." Hidden when the Worker couldn't be read. */
function showNext(panel: HTMLElement, live: Live) {
  const el = panel.querySelector<HTMLElement>('[data-review-tab-next]');
  if (!el) return;
  const ids = parseIds(panel.querySelector<HTMLElement>('[data-review-tab-count]'), 'ids');
  const keys = parseIds(panel.querySelector<HTMLElement>('[data-review-tab-approved]'), 'keys');
  const answered = answeredSet(live);
  const unanswered = answered ? ids.filter((id) => !answered.has(id)).length : null;
  const startLeft = answered ? parseIds(el, 'startIds').filter((id) => !answered.has(id)).length : 0;
  const unapproved = live.doc ? keys.length - approvedCount(keys, live.doc.approvals) : null;
  const next = nextForYou(unanswered, unapproved, startLeft);
  el.replaceChildren();
  el.dataset.next = next?.kind ?? '';
  if (!next) { el.hidden = true; return; }
  if (next.kind === 'done') {
    el.textContent = next.text;
  } else {
    const lead = document.createElement('strong');
    lead.textContent = next.lead;
    let action: HTMLElement;
    if (next.kind === 'answer') {
      action = document.createElement('a');
      (action as HTMLAnchorElement).href = (el.dataset.questionsHref ?? '/en/questions/') + (next.start ? '#start-here' : '');
    } else {
      action = document.createElement('span');
    }
    action.textContent = next.action;
    el.append(lead, ' ', action);
  }
  el.hidden = false;
}

// "More below": a fade with a small label at the panel's bottom edge while the list runs past it; gone at the end.
// It only repeats what scrolling shows (aria-hidden), so nothing is said only by the fade.
function updateMore(panel: HTMLElement) {
  if (panel.hidden) return;
  const more = panel.scrollHeight - panel.clientHeight - panel.scrollTop > 4;
  panel.toggleAttribute('data-rt-more', more);
}

// Phones: the panel must end above the sticky call bar (SiteFooter.astro) whether or not the bar is showing right
// now (it slides away while the hero's call button is on screen, .c-sn-bar--armed). Reserve the bar's real height
// plus its sticky offset from the bottom, for ReviewTab.astro's max-height. offsetHeight ignores the slide transform;
// above 767px the bar is display:none (0) and the rule doesn't apply.
function reserveStickyBar(panel: HTMLElement) {
  const bar = document.querySelector<HTMLElement>('[data-sticky-bar]');
  const height = bar?.offsetHeight ?? 0;
  if (!bar || !height) { panel.style.removeProperty('--rt-bar-space'); return; }
  const offset = parseFloat(getComputedStyle(bar).bottom) || 0;
  panel.style.setProperty('--rt-bar-space', `${Math.ceil(height + offset)}px`);
}

function init(tab: HTMLButtonElement, panel: HTMLElement) {
  const live: Live = { answered: null, doc: null };
  document.addEventListener('review:approvals-changed', (e) => {
    live.doc = parseApprovalsDoc((e as CustomEvent).detail);
    showApprovals(panel, live.doc);
    showNext(panel, live);
    updateMore(panel);
  });
  const title = panel.querySelector<HTMLElement>('#review-tab-title');
  let loaded = false;

  async function load() {
    const [answered, doc] = await Promise.all([loadAnswered(), loadApprovalsDoc()]);
    live.answered = answered;
    live.doc = doc;
    showCount(panel, live);
    showApprovals(panel, doc);
    showNext(panel, live);
    updateMore(panel);
  }

  const isOpen = () => tab.getAttribute('aria-expanded') === 'true';
  function open() {
    tab.setAttribute('aria-expanded', 'true');
    reserveStickyBar(panel);
    panel.hidden = false;
    // The Feedback sidebar (public/_review/site-review.js) closes when this panel opens.
    document.dispatchEvent(new CustomEvent('review-tab:open'));
    title?.focus();
    updateMore(panel);
    if (!loaded) { loaded = true; load(); }
  }
  function close(returnFocus: boolean) {
    tab.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    if (returnFocus) tab.focus();
  }

  tab.addEventListener('click', () => (isOpen() ? close(true) : open()));
  window.addEventListener('resize', () => { if (isOpen()) { reserveStickyBar(panel); updateMore(panel); } });
  panel.addEventListener('scroll', () => updateMore(panel), { passive: true });
  // Opening "New pages" or "Each guide" makes the list longer (toggle doesn't bubble: listen in the capture phase).
  panel.addEventListener('toggle', () => updateMore(panel), true);
  panel.querySelector('[data-review-tab-close]')?.addEventListener('click', () => close(true));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { e.preventDefault(); close(true); }
  });
  document.addEventListener('pointerdown', (e) => {
    const t = e.target as Node;
    if (isOpen() && !panel.contains(t) && !tab.contains(t)) close(false);
  });
  // Tabbing out of the panel closes it, so it never sits over the page while the keyboard is elsewhere.
  panel.addEventListener('focusout', (e) => {
    const next = e.relatedTarget as Node | null;
    if (next && !panel.contains(next) && next !== tab) close(false);
  });
}
