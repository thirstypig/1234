// Answer boxes on /en/questions/ (review copy only; bundled into that page by QuestionsPage.astro).
// Drafts live in this browser's localStorage; "Send answers" posts each new or edited answer to the
// comments Worker as its own comment, and the Worker's thread says which questions are answered.
import { COMMENTS_API } from '../../lib/review-api';
import {
  ANSWERS_CONCEPT, ANSWERS_PAGE, answerComment, answeredCount, answeredDate, changedAnswers, mergeSent, parseAnswered,
  type SentAnswers, type WorkerComment,
} from '../../lib/answers';

const DRAFTS_KEY = '1234-review-answer-drafts';
const SENT_KEY = '1234-review-answers-sent';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    const v = raw ? JSON.parse(raw) : null;
    return v && typeof v === 'object' ? v : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const boxes = [...document.querySelectorAll<HTMLTextAreaElement>('textarea[data-answer]')];
if (boxes.length) init();

function init() {
  const ids = boxes.map((b) => b.dataset.answer!);
  const byId = new Map(boxes.map((b) => [b.dataset.answer!, b]));
  const drafts: Record<string, string> = readJson(DRAFTS_KEY, {});
  let localSent: SentAnswers = readJson(SENT_KEY, {});
  let sent: SentAnswers = localSent;
  let sending = false;
  const count = document.querySelector<HTMLElement>('[data-answer-count]');
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-answer-send]')];
  const panels = [...document.querySelectorAll<HTMLElement>('[data-answer-panel]')];
  const panelOf = (el: Element) => el.closest<HTMLElement>('[data-answer-panel]') ?? panels[0];

  for (const b of boxes) if (typeof drafts[b.dataset.answer!] === 'string') b.value = drafts[b.dataset.answer!];

  function render() {
    if (count) count.textContent = `${answeredCount(ids, sent)} of ${ids.length} answered`;
    for (const id of ids) {
      const status = document.querySelector<HTMLElement>(`[data-answer-status="${id}"]`);
      if (!status) continue;
      const s = sent[id];
      const box = byId.get(id)!;
      const edited = s && box.value.trim() !== '' && box.value.trim() !== s.text.trim();
      status.classList.toggle('is-answered', Boolean(s));
      status.textContent = s
        ? `Answered ${answeredDate(s.at)}.${edited ? ' You’ve changed it since; press “Send answers” to send the new version.' : ''}`
        : box.value.trim() ? 'Saved on this device. Not sent yet.' : 'Not answered yet.';
    }
  }

  // Messages show next to the button that was pressed (or the top one); the other panel is cleared.
  function say(panel: HTMLElement, msg: string, error = '') {
    for (const p of panels) {
      const m = p.querySelector<HTMLElement>('[data-answer-msg]');
      const e = p.querySelector<HTMLElement>('[data-answer-error]');
      if (m) m.textContent = p === panel ? msg : '';
      if (e) {
        e.hidden = !(p === panel && error);
        e.querySelector('span')!.textContent = p === panel ? error : '';
      }
    }
  }

  let storageWarned = false;
  for (const b of boxes) {
    b.addEventListener('input', () => {
      drafts[b.dataset.answer!] = b.value;
      if (!writeJson(DRAFTS_KEY, drafts) && !storageWarned) {
        storageWarned = true;
        say(panelOf(b), '', 'This browser isn’t letting the page save drafts, so please send your answers before closing it.');
      }
      render();
    });
  }

  async function load() {
    const url = `${COMMENTS_API}/comments?concept=${encodeURIComponent(ANSWERS_CONCEPT)}&page=${encodeURIComponent(ANSWERS_PAGE)}`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const body = await res.json();
      const server = parseAnswered(Array.isArray(body?.comments) ? (body.comments as WorkerComment[]) : []);
      sent = mergeSent(server, localSent);
      // On a new device, show what was already sent; never overwrite a draft typed here.
      for (const [id, s] of Object.entries(sent)) {
        const box = byId.get(id);
        if (box && typeof drafts[id] !== 'string' && !box.value) box.value = s.text;
      }
    } catch {
      say(panels[0], '', 'We couldn’t check which answers have already been sent. Your drafts are safe on this device. Please reload the page in a minute to try again.');
    }
    render();
  }

  async function send(panel: HTMLElement) {
    if (sending) return;
    const todo = changedAnswers(ids, Object.fromEntries(boxes.map((b) => [b.dataset.answer!, b.value])), sent);
    if (!todo.length) {
      say(panel, ids.some((id) => byId.get(id)!.value.trim())
        ? 'Nothing new to send: every answer here has already been sent.'
        : 'There’s nothing to send yet. Type an answer in any box below, then press “Send answers.”');
      return;
    }
    sending = true;
    for (const b of buttons) { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
    say(panel, `Sending ${todo.length} ${todo.length === 1 ? 'answer' : 'answers'}…`);
    let done = 0;
    let failed = false;
    for (const id of todo) {
      const box = byId.get(id)!;
      const text = box.value.trim();
      try {
        const res = await fetch(`${COMMENTS_API}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ concept: ANSWERS_CONCEPT, page: ANSWERS_PAGE, text: answerComment(id, box.dataset.topic ?? '', text, Boolean(sent[id])) }),
        });
        if (!res.ok) throw new Error(String(res.status));
        const created = await res.json().catch(() => null);
        const at = typeof created?.createdAt === 'string' ? created.createdAt : new Date().toISOString();
        localSent = { ...localSent, [id]: { text, at } };
        sent = { ...sent, [id]: { text, at } };
        writeJson(SENT_KEY, localSent);
        done++;
        render();
      } catch {
        failed = true;
        break;
      }
    }
    sending = false;
    for (const b of buttons) { b.disabled = false; b.removeAttribute('aria-busy'); }
    render();
    const n = (k: number) => `${k} ${k === 1 ? 'answer' : 'answers'}`;
    if (failed) {
      const left = todo.length - done;
      say(panel, done ? `Sent ${n(done)}.` : '',
        `We couldn’t send ${n(left)}. Your text is still here and saved on this device. Please check your internet connection and press “Send answers” again.`);
    } else {
      say(panel, `Sent ${n(done)}. Thank you!`);
    }
  }

  // A yellow "to confirm" link jumps to #Qn with the question at the top; on a phone a long question
  // can push its answer box below the fold, so bring the whole box into view.
  function revealBox() {
    const box = byId.get(decodeURIComponent(location.hash.slice(1)));
    if (!box) return;
    const r = box.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight - 100) box.scrollIntoView({ block: 'nearest' });
  }

  for (const b of buttons) b.addEventListener('click', () => send(panelOf(b)));
  window.addEventListener('hashchange', () => requestAnimationFrame(revealBox));
  if (document.readyState === 'complete') requestAnimationFrame(revealBox);
  else window.addEventListener('load', () => requestAnimationFrame(revealBox), { once: true });
  render();
  load();
}
