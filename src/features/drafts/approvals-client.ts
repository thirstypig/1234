// The status banners' script (StatusBanner.astro; review copy only, imported behind import.meta.env.REVIEW_COPY).
// Reads the Worker's approvals and the questions page's answers thread, shows each banner's state, enables
// "Approve for publishing" only when every question on the page is answered, and runs the inline confirmation
// step (no alert/confirm/prompt; every word set with textContent). Claude never approves anything: only the
// button, clicked by an approver on the list, posts an approval.
import { COMMENTS_API } from '../../lib/review-api';
import { answersUrl, type WorkerComment } from '../../lib/answers';
import {
  answeredIds, bannerText, leftLabel, moreLabel, parseApprovalsDoc, questionsLeft, statusOf, todoView, NOT_A_SIGNATURE, type ApprovalsDoc,
} from '../../lib/approvals';

export const APPROVALS_URL = `${COMMENTS_API}/approvals`;

type State = { doc: ApprovalsDoc; answered: Set<string> };

async function load(): Promise<State> {
  const [a, c] = await Promise.all([fetch(APPROVALS_URL), fetch(answersUrl(COMMENTS_API))]);
  if (!a.ok || !c.ok) throw new Error(`${a.status}/${c.status}`);
  const doc = parseApprovalsDoc(await a.json());
  const body = await c.json();
  const comments: WorkerComment[] = Array.isArray(body?.comments) ? body.comments : [];
  return { doc, answered: answeredIds(comments, doc.answered) };
}

const q = <T extends Element>(root: Element, sel: string) => root.querySelector<T>(sel);
const qa = <T extends Element>(root: Element, sel: string) => [...root.querySelectorAll<T>(sel)];

function render(el: HTMLElement, state: State) {
  const key = el.dataset.approvalItem!;
  const approval = state.doc.approvals[key];
  const status = statusOf(approval);
  const text = bannerText(approval);
  el.dataset.approvalState = status;
  q<HTMLElement>(el, '[data-approval-status]')!.textContent = text.title;
  const detail = q<HTMLElement>(el, '[data-approval-detail]')!;
  detail.textContent = text.detail;
  detail.hidden = !text.detail;
  const actions = q<HTMLElement>(el, '[data-approval-actions]');
  if (!actions) return; // compact (guides index): the state is all it shows
  const todo = q<HTMLElement>(el, '[data-approval-todo]')!;
  q<HTMLElement>(el, '[data-approval-offline]')!.hidden = true;
  if (status !== 'needs-review') {
    actions.hidden = true;
    todo.hidden = true;
    q<HTMLElement>(el, '[data-approval-confirm]')!.hidden = true;
    return;
  }
  let questions: string[] = [];
  try { questions = JSON.parse(el.dataset.approvalQuestions ?? '[]'); } catch { /* none */ }
  const left = questionsLeft({ questions }, state.answered);
  for (const btn of qa<HTMLButtonElement>(actions, '[data-approve]')) {
    btn.disabled = left.length > 0;
    const count = q<HTMLElement>(btn, '[data-approval-left]')!;
    count.textContent = left.length ? leftLabel(left.length) : '';
    count.hidden = !left.length;
  }
  todo.hidden = !left.length;
  const view = todoView(left);
  for (const li of qa<HTMLElement>(todo, '[data-approval-q]')) li.hidden = !view.shown.includes(li.dataset.approvalQ!);
  const more = q<HTMLElement>(todo, '[data-approval-more]')!;
  q<HTMLElement>(more, '[data-approval-more-text]')!.textContent = view.more ? moreLabel(view.more) : '';
  more.hidden = !view.more;
}

function offline(el: HTMLElement) {
  const msg = q<HTMLElement>(el, '[data-approval-offline]');
  if (msg) msg.hidden = false;
  for (const btn of qa<HTMLButtonElement>(el, '[data-approve]')) btn.disabled = true;
}

function wire(el: HTMLElement, state: State) {
  const actions = q<HTMLElement>(el, '[data-approval-actions]');
  if (!actions) return;
  const confirm = q<HTMLElement>(el, '[data-approval-confirm]')!;
  const confirmText = q<HTMLElement>(el, '[data-approval-confirm-text]')!;
  const yes = q<HTMLButtonElement>(el, '[data-approval-yes]')!;
  const cancel = q<HTMLButtonElement>(el, '[data-approval-cancel]')!;
  const error = q<HTMLElement>(el, '[data-approval-error]')!;
  let approver = '';
  let opener: HTMLButtonElement | null = null;

  const closeConfirm = (focusBack: boolean) => {
    confirm.hidden = true;
    actions.hidden = false;
    if (focusBack) opener?.focus();
  };

  for (const btn of qa<HTMLButtonElement>(actions, '[data-approve]')) {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      approver = btn.dataset.approve!;
      opener = btn;
      error.hidden = true;
      confirmText.textContent = `Approve “${el.dataset.approvalTitle}” for publishing as ${approver}?${el.dataset.approvalScope ?? ''} This tells James it is OK to post. ${NOT_A_SIGNATURE}`;
      actions.hidden = true;
      confirm.hidden = false;
      yes.disabled = false;
      yes.focus();
    });
  }
  cancel.addEventListener('click', () => closeConfirm(true));
  confirm.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); closeConfirm(true); } });
  yes.addEventListener('click', async () => {
    yes.disabled = true;
    error.hidden = true;
    const key = el.dataset.approvalItem!;
    try {
      const res = await fetch(APPROVALS_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item: key, approver }) });
      const body = await res.json().catch(() => ({}));
      if (res.ok && typeof body?.approvedAt === 'string') {
        state.doc.approvals[key] = { approver: body.approver ?? approver, approvedAt: body.approvedAt, ...(typeof body.postedOn === 'string' ? { postedOn: body.postedOn } : {}) };
        render(el, state);
        el.focus();
        document.dispatchEvent(new CustomEvent('review:approvals-changed', { detail: state.doc }));
        return;
      }
      if (res.status === 409 && Array.isArray(body?.left)) for (const id of body.left) state.answered.delete(id);
      closeConfirm(false);
      render(el, state);
      error.textContent = typeof body?.error === 'string' && body.error ? `Not approved: ${body.error}.` : 'Couldn’t save the approval. Please try again.';
      error.hidden = false;
    } catch {
      closeConfirm(false);
      error.textContent = 'Couldn’t save the approval. Please try again.';
      error.hidden = false;
    }
  });
}

async function init() {
  const banners = [...document.querySelectorAll<HTMLElement>('[data-approval-banner]')];
  if (!banners.length) return;
  let state: State;
  try {
    state = await load();
  } catch {
    banners.forEach(offline);
    return;
  }
  for (const el of banners) {
    render(el, state);
    wire(el, state);
  }
}

init();
