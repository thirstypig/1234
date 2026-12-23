// The review copy's "To do" tab (src/components/ReviewTab.astro): opens and closes the panel (button, Esc, click
// outside, focus to the title and back), and shows "N of 56 answered", "X of 33 approved" and a ✓ beside each approved
// page, from Nodding (src/lib/nodding.ts). Signed out, it asks for the email sign-in instead; if Nodding can't be
// reached the counts stay hidden. Nodding's own Feedback tab sits just above this one and is hidden while the panel
// is open. Above the list, one "Next for you:" line (nextForYou in src/lib/review-next.ts), and a "More below"
// fade at the panel's bottom edge while the list runs past it. Review copy only: ReviewTab.astro imports this
// behind import.meta.env.REVIEW_COPY. Every word is set with textContent.
import { itemStates, latestAnswers, onNoddingChange, whenNodding, type BannerWords, type Nodding } from '../../lib/nodding';
import { nextForYou } from '../../lib/review-next';

const tab = document.getElementById('review-tab') as HTMLButtonElement | null;
const panel = document.getElementById('review-tab-panel');
if (tab && panel) init(tab, panel);

const parseIds = (el: HTMLElement | null, attr: 'ids' | 'keys' | 'startIds'): string[] => {
  try { const v = JSON.parse(el?.dataset[attr] ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

/** What Nodding said: answered question ids, and each page's state by approval key. Null: not read (signed out, or offline). */
type Live = { answered: Set<string>; items: Record<string, BannerWords> } | null;
const isApproved = (live: NonNullable<Live>, key: string) => ['approved', 'posted'].includes(live.items[key]?.state);

function showCount(el: HTMLElement | null, text: string | null) {
  if (!el) return;
  el.hidden = text === null;
  el.textContent = text ?? '';
}

function showCounts(panel: HTMLElement, live: Live) {
  const questions = panel.querySelector<HTMLElement>('[data-review-tab-count]');
  const ids = parseIds(questions, 'ids');
  showCount(questions, live && `${ids.filter((id) => live.answered.has(id)).length} of ${ids.length} answered`);
  const approvals = panel.querySelector<HTMLElement>('[data-review-tab-approved]');
  const keys = parseIds(approvals, 'keys');
  showCount(approvals, live && `${keys.filter((k) => isApproved(live, k)).length} of ${keys.length} approved`);
  for (const li of panel.querySelectorAll<HTMLElement>('[data-approval-key]')) {
    li.querySelector<HTMLElement>('[data-approval-mark]')!.hidden = !live || !isApproved(live, li.dataset.approvalKey!);
  }
}

/** "Next for you: answer the 12 “Start here” questions" (→ /en/questions/#start-here) → "answer 54 questions" (a link to
 *  the questions page) → "Next for you: approve 33 pages" →
 *  "Nothing waiting — thank you." Hidden when Nodding wasn't read. */
function showNext(panel: HTMLElement, live: Live) {
  const el = panel.querySelector<HTMLElement>('[data-review-tab-next]');
  if (!el) return;
  const ids = parseIds(panel.querySelector<HTMLElement>('[data-review-tab-count]'), 'ids');
  const keys = parseIds(panel.querySelector<HTMLElement>('[data-review-tab-approved]'), 'keys');
  const open = (list: string[]) => (live ? list.filter((id) => !live.answered.has(id)).length : 0);
  const unanswered = live ? open(ids) : null;
  const startLeft = open(parseIds(el, 'startIds'));
  const unapproved = live ? keys.filter((k) => !isApproved(live, k)).length : null;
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
  const title = panel.querySelector<HTMLElement>('#review-tab-title');
  const signIn = panel.querySelector<HTMLElement>('[data-review-tab-signin]')!;
  let nodding: Nodding | null = null;
  let loaded = false;
  let latest = 0;

  async function load() {
    if (!nodding) return;
    loaded = true;
    const mine = ++latest; // a slower, older reply must not replace a newer one
    let live: Live = null;
    if (nodding.signedIn()) {
      try {
        const [items, questions] = await Promise.all([nodding.items(), nodding.questions()]);
        live = { answered: new Set(Object.keys(latestAnswers(questions))), items: itemStates(items) };
      } catch { loaded = false; /* no counts rather than wrong ones; read again when next opened */ }
      if (mine !== latest) return;
    }
    signIn.hidden = nodding.signedIn();
    showCounts(panel, live);
    showNext(panel, live);
    updateMore(panel);
  }

  const isOpen = () => tab.getAttribute('aria-expanded') === 'true';
  function open() {
    tab.setAttribute('aria-expanded', 'true');
    reserveStickyBar(panel);
    panel.hidden = false;
    document.documentElement.toggleAttribute('data-todo-open', true); // hides Nodding's tab and panel (ReviewTab.astro)
    title?.focus();
    updateMore(panel);
    if (!loaded) load();
  }
  function close(returnFocus: boolean) {
    tab.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    document.documentElement.toggleAttribute('data-todo-open', false);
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

  whenNodding((n) => {
    nodding = n;
    signIn.querySelector('button')!.addEventListener('click', () => n.signIn());
    // Closed, the panel reads again when it is next opened.
    onNoddingChange(n, () => { if (isOpen()) load(); else loaded = false; });
    if (isOpen()) load();
  }, () => { /* no counts */ });
}
