// The review copy's "Review" tab (src/components/ReviewTab.astro): opens and closes the panel (button,
// Esc, click outside, focus to the title and back), and on first open shows "N of 24 answered" for
// /en/questions/, read the way the answer form reads it (src/features/drafts/answers-client.ts): the
// Worker's answers thread merged with this browser's own sent record. If the Worker can't be reached
// the count stays hidden. Review copy only: ReviewTab.astro imports this behind import.meta.env.REVIEW_COPY.
import { COMMENTS_API } from '../../lib/review-api';
import { ANSWERS_SENT_KEY, answeredCount, answersUrl, mergeSent, parseAnswered, type SentAnswers, type WorkerComment } from '../../lib/answers';
import { approvedCount, parseApprovalsDoc, type ApprovalsDoc } from '../../lib/approvals';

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

async function loadCount(el: HTMLElement) {
  let ids: string[] = [];
  try { ids = JSON.parse(el.dataset.ids ?? '[]'); } catch { /* leave hidden */ }
  if (!ids.length) return;
  try {
    const res = await fetch(answersUrl(COMMENTS_API));
    if (!res.ok) throw new Error(String(res.status));
    const body = await res.json();
    const server = parseAnswered(Array.isArray(body?.comments) ? (body.comments as WorkerComment[]) : []);
    el.textContent = `${answeredCount(ids, mergeSent(server, localSent()))} of ${ids.length} answered`;
    el.hidden = false;
  } catch {
    el.hidden = true;
  }
}

// Approvals (2026-12-02): "X of Y approved" and a ✓ beside each approved draft page and guide, from the Worker's
// GET /approvals. Hidden if the Worker can't be reached. A banner on the same page that approves something
// dispatches review:approvals-changed, which updates the tab without another request.
function showApprovals(panel: HTMLElement, doc: ApprovalsDoc) {
  const count = panel.querySelector<HTMLElement>('[data-review-tab-approved]');
  let keys: string[] = [];
  try { keys = JSON.parse(count?.dataset.keys ?? '[]'); } catch { /* leave hidden */ }
  if (count && keys.length) {
    count.textContent = `${approvedCount(keys, doc.approvals)} of ${keys.length} approved`;
    count.hidden = false;
  }
  for (const li of panel.querySelectorAll<HTMLElement>('[data-approval-key]')) {
    const mark = li.querySelector<HTMLElement>('[data-approval-mark]');
    if (mark) mark.hidden = !doc.approvals[li.dataset.approvalKey!];
  }
}

async function loadApprovals(panel: HTMLElement) {
  try {
    const res = await fetch(`${COMMENTS_API}/approvals`);
    if (!res.ok) throw new Error(String(res.status));
    showApprovals(panel, parseApprovalsDoc(await res.json()));
  } catch {
    const count = panel.querySelector<HTMLElement>('[data-review-tab-approved]');
    if (count) count.hidden = true;
  }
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
  document.addEventListener('review:approvals-changed', (e) => showApprovals(panel, parseApprovalsDoc((e as CustomEvent).detail)));
  const title = panel.querySelector<HTMLElement>('#review-tab-title');
  const count = panel.querySelector<HTMLElement>('[data-review-tab-count]');
  let counted = false;

  const isOpen = () => tab.getAttribute('aria-expanded') === 'true';
  function open() {
    tab.setAttribute('aria-expanded', 'true');
    reserveStickyBar(panel);
    panel.hidden = false;
    // The Feedback sidebar (public/_review/site-review.js) closes when this panel opens.
    document.dispatchEvent(new CustomEvent('review-tab:open'));
    title?.focus();
    if (!counted) { counted = true; if (count) loadCount(count); loadApprovals(panel); }
  }
  function close(returnFocus: boolean) {
    tab.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    if (returnFocus) tab.focus();
  }

  tab.addEventListener('click', () => (isOpen() ? close(true) : open()));
  window.addEventListener('resize', () => { if (isOpen()) reserveStickyBar(panel); });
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
