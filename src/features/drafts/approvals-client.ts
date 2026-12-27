// The status banners' script (StatusBanner.astro; review copy only, imported behind import.meta.env.REVIEW_COPY).
// Reads the approvals and answers from Nodding (src/lib/nodding.ts), shows each banner's state, and enables "Approve
// for publishing" only when every question on the page is answered. The button opens Nodding's Feedback panel at Review,
// where the approver presses Approve; nothing here approves anything. Every word is set with textContent.
import { LATER_LABEL, leftLabel, moreLabel, questionsLeft, todoView } from '../../lib/approvals';
import { errorStatus, itemStates, latestAnswers, onNoddingChange, releasedIds, whenNodding, type BannerWords, type Nodding } from '../../lib/nodding';

type State = { items: Record<string, BannerWords>; answered: Set<string>; released: Set<string> };

const q = <T extends HTMLElement = HTMLElement>(root: Element, sel: string) => root.querySelector<T>(sel);
const SIGNED_OUT: BannerWords = { state: 'needs-review', title: 'Sign in to see its status', detail: '' };
const UNKNOWN: BannerWords = { state: 'needs-review', title: 'Not published — needs review', detail: '' };

function words(el: HTMLElement, w: BannerWords) {
  el.dataset.approvalState = w.state;
  q(el, '[data-approval-status]')!.textContent = w.title;
  const detail = q(el, '[data-approval-detail]')!;
  detail.textContent = w.detail;
  detail.hidden = !w.detail;
}

/** Shows exactly one of the banner's parts: the approve button, the sign-in button, the offline note, or none. */
function part(el: HTMLElement, name: 'actions' | 'signin' | 'offline' | null) {
  for (const p of ['actions', 'signin', 'offline']) { const e = q(el, `[data-approval-${p}]`); if (e) e.hidden = p !== name; }
  const how = q(el, '[data-approval-how]');
  if (how) how.hidden = name !== 'actions'; // it explains the approve button
  const todo = q(el, '[data-approval-todo]');
  if (todo && name !== 'actions') todo.hidden = true;
}

function render(el: HTMLElement, state: State) {
  const w = state.items[el.dataset.approvalItem!] ?? UNKNOWN;
  words(el, w);
  const todo = q(el, '[data-approval-todo]');
  if (!todo) return; // compact (guides index): the state is all it shows
  if (w.state !== 'needs-review') { part(el, null); return; }
  part(el, 'actions');
  let questions: string[] = [];
  try { questions = JSON.parse(el.dataset.approvalQuestions ?? '[]'); } catch { /* none */ }
  const left = questionsLeft({ questions }, state.answered);
  const btn = q<HTMLButtonElement>(el, '[data-approve]');
  if (btn) btn.disabled = left.length > 0;
  const english = q(el, '[data-approval-english]');
  if (english) english.hidden = left.length > 0;
  const count = q(el, '[data-approval-left]')!;
  // Questions in a round that hasn't started still hold approval back, but are never named.
  const open = left.filter((id) => state.released.has(id));
  count.textContent = open.length ? leftLabel(open.length) : left.length ? LATER_LABEL : '';
  count.hidden = !left.length;
  todo.hidden = !open.length;
  const view = todoView(open);
  for (const li of todo.querySelectorAll<HTMLElement>('[data-approval-q]')) li.hidden = !view.shown.includes(li.dataset.approvalQ!);
  const more = q(todo, '[data-approval-more]')!;
  q(more, '[data-approval-more-text]')!.textContent = view.more ? moreLabel(view.more) : '';
  more.hidden = !view.more;
}

function start(banners: HTMLElement[], nodding: Nodding) {
  let latest = 0;
  async function load() {
    const mine = ++latest; // a slower, older reply must not replace a newer one
    if (nodding.signedIn()) {
      try {
        const [items, questions] = await Promise.all([nodding.items(), nodding.questions()]);
        if (mine !== latest) return;
        const state = { items: itemStates(items), answered: new Set(Object.keys(latestAnswers(questions))), released: releasedIds(questions) };
        for (const el of banners) render(el, state);
        return;
      } catch (e) {
        if (mine !== latest) return;
        if (errorStatus(e) !== 401) { banners.forEach(offline); return; }
      }
    }
    for (const el of banners) { words(el, SIGNED_OUT); part(el, 'signin'); }
  }
  for (const el of banners) {
    q(el, '[data-approve]')?.addEventListener('click', () => nodding.open('review'));
    q(el, '[data-approval-signin] button')?.addEventListener('click', () => nodding.signIn());
  }
  onNoddingChange(nodding, load);
  load();
}

function offline(el: HTMLElement) { words(el, UNKNOWN); part(el, 'offline'); }

const banners = [...document.querySelectorAll<HTMLElement>('[data-approval-banner]')];
if (banners.length) whenNodding((n) => start(banners, n), () => banners.forEach(offline));
