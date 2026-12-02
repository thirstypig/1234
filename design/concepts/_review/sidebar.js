export function formatDate(iso) {
  return new Date(iso).toLocaleString();
}

// The comments Worker refuses longer comments (workers/comments/src/rules.ts, MAX_TEXT), so the boxes stop here.
export const MAX_COMMENT = 2000;
// From here the counter turns to the warning colour.
export const NEAR_LIMIT = 1800;
export const POST_FAILED = 'Couldn\u2019t send your comment. Please try again.';
const COUNT_COLOR = '#555';

// One look for every button the overlay draws (comment panel, pin composer and viewer, password screen; 2026-12-02):
// at least 44px tall for a finger, purple like the Feedback tab. Inline styles, because the mockups have no stylesheet
// of ours. gate.js keeps its own copy of the primary look so the password screen loads no other script.
const BUTTON_BASE = 'box-sizing:border-box;min-height:44px;padding:10px 16px;border:2px solid #5b2a86;border-radius:8px;font:700 15px/1.2 sans-serif;cursor:pointer;';
export const BUTTON_PRIMARY = `${BUTTON_BASE}background:#5b2a86;color:#fff;`;
export const BUTTON_SECONDARY = `${BUTTON_BASE}background:#fff;color:#5b2a86;`;
// A square icon button (the ✕ that closes the panel).
export const BUTTON_ICON = `${BUTTON_SECONDARY}min-width:44px;padding:0;font-size:18px;`;

// Applies one of the styles above plus any layout (margins) the caller needs.
export function styleButton(button, look, extra = '') {
  button.style.cssText = look + extra;
  return button;
}
const WARN_COLOR = '#b3261e';

export function countLabel(n, max = MAX_COMMENT) {
  return `${n.toLocaleString('en-US')} / ${max.toLocaleString('en-US')}`;
}

// Caps a comment box at MAX_COMMENT and keeps a "1,840 / 2,000" counter beside it. Returns the update function
// (call it after setting the box's value from code).
export function attachCounter(textarea, counter, max = MAX_COMMENT) {
  textarea.maxLength = max;
  const update = () => {
    const n = textarea.value.length;
    counter.textContent = countLabel(n, max);
    const near = n >= Math.min(NEAR_LIMIT, max);
    counter.style.color = near ? WARN_COLOR : COUNT_COLOR;
    counter.style.fontWeight = near ? '700' : '400';
    counter.toggleAttribute('data-near-limit', near);
  };
  textarea.addEventListener('input', update);
  update();
  return update;
}

// What to tell the reviewer after a POST: null when it worked, else the Worker's own message if it sent one.
// `res` is the fetch Response, or null when the request never reached the Worker.
export async function postError(res) {
  if (res && res.ok) return null;
  try {
    const body = res ? await res.json() : null;
    if (body && typeof body.error === 'string' && body.error.trim()) return body.error.trim();
  } catch { /* not JSON */ }
  return POST_FAILED;
}

// An inline error line under a comment box; set with show(message) (textContent only) or show(null) to clear.
export function createErrorLine(id) {
  const line = document.createElement('p');
  if (id) line.id = id;
  line.className = 'review-comment-error';
  line.setAttribute('role', 'alert');
  line.hidden = true;
  line.style.cssText = `margin:6px 0 0;font-size:13px;line-height:1.4;color:${WARN_COLOR};font-weight:700;`;
  return line;
}

export function showError(line, message) {
  line.textContent = message || '';
  line.hidden = !message;
}

function clampPercent(value) {
  return Math.min(100, Math.max(0, value));
}

export function positionFromClick({ pageX, pageY, fullWidth, fullHeight }) {
  return {
    xPercent: clampPercent(Math.round((pageX / fullWidth) * 100)),
    yPercent: clampPercent(Math.round((pageY / fullHeight) * 100)),
  };
}

export function renderPins(container, comments, onPinClick) {
  container.innerHTML = '';
  for (const comment of comments) {
    if (comment.xPercent === undefined || comment.yPercent === undefined) continue;
    const pin = document.createElement('div');
    pin.className = 'review-pin';
    pin.title = `${comment.text} — ${formatDate(comment.createdAt)}`;
    pin.style.cssText = `position:absolute;left:${comment.xPercent}%;top:${comment.yPercent}%;width:20px;height:20px;border-radius:50% 50% 50% 0;background:#e0524d;transform:translate(-50%,-100%) rotate(-45deg);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.4);cursor:pointer;z-index:9997;pointer-events:auto;`;
    if (onPinClick) {
      pin.addEventListener('click', () => onPinClick(comment));
    }
    container.appendChild(pin);
  }
}

// onSubmit(text) may return (or resolve to) an error message: the composer then stays open with the text and
// shows it. Anything else counts as sent (the caller closes the composer).
export function createPinComposer({ xPercent, yPercent }, { onSubmit, onCancel }) {
  const composer = document.createElement('div');
  composer.className = 'review-pin-composer';
  composer.style.cssText = `position:absolute;left:${xPercent}%;top:${yPercent}%;transform:translate(-10px,10px);background:#fff;border:1px solid #ccc;border-radius:6px;padding:10px;box-shadow:0 2px 8px rgba(0,0,0,0.3);z-index:10000;width:220px;font-family:sans-serif;pointer-events:auto;`;

  const textarea = document.createElement('textarea');
  textarea.style.cssText = 'width:100%;height:60px;box-sizing:border-box;';
  textarea.placeholder = 'Comment for this spot...';
  textarea.setAttribute('aria-label', 'Comment for this spot');

  const counter = document.createElement('p');
  counter.className = 'review-comment-count';
  counter.style.cssText = 'margin:2px 0 0;font-size:12px;text-align:right;';
  attachCounter(textarea, counter);
  const error = createErrorLine();

  const saveButton = document.createElement('button');
  saveButton.className = 'review-pin-composer-save';
  saveButton.textContent = 'Save';
  styleButton(saveButton, BUTTON_PRIMARY, 'margin-top:8px;');
  saveButton.addEventListener('click', async () => {
    const text = textarea.value.trim();
    if (!text || saveButton.disabled) return;
    showError(error, null);
    saveButton.disabled = true;
    try {
      const problem = await onSubmit(text);
      if (typeof problem === 'string' && problem) showError(error, problem);
    } finally {
      saveButton.disabled = false;
    }
  });

  const cancelButton = document.createElement('button');
  cancelButton.className = 'review-pin-composer-cancel';
  cancelButton.textContent = 'Cancel';
  styleButton(cancelButton, BUTTON_SECONDARY, 'margin-top:8px;margin-left:8px;');
  cancelButton.addEventListener('click', () => onCancel());

  composer.append(textarea, counter, error, saveButton, cancelButton);
  return composer;
}

export function createPinViewer(comment, { onClose }) {
  const viewer = document.createElement('div');
  viewer.className = 'review-pin-viewer';
  viewer.style.cssText = `position:absolute;left:${comment.xPercent}%;top:${comment.yPercent}%;transform:translate(-10px,10px);background:#fff;border:1px solid #ccc;border-radius:6px;padding:10px;box-shadow:0 2px 8px rgba(0,0,0,0.3);z-index:10000;width:220px;font-family:sans-serif;pointer-events:auto;`;

  const date = document.createElement('div');
  date.style.cssText = 'font-size:12px;color:#777;';
  date.textContent = formatDate(comment.createdAt);

  const text = document.createElement('div');
  text.style.cssText = 'margin-top:4px;';
  text.textContent = comment.text;

  const closeButton = document.createElement('button');
  closeButton.className = 'review-pin-viewer-close';
  closeButton.textContent = 'Close';
  styleButton(closeButton, BUTTON_SECONDARY, 'margin-top:8px;');
  closeButton.addEventListener('click', () => onClose());

  viewer.append(date, text, closeButton);
  return viewer;
}

export function renderSidebar(container, comments) {
  container.innerHTML = '';
  if (comments.length === 0) {
    const empty = document.createElement('p');
    empty.textContent = 'No comments yet.';
    container.appendChild(empty);
    return;
  }
  for (const comment of comments) {
    const item = document.createElement('div');
    item.className = 'review-comment';
    const date = document.createElement('div');
    date.className = 'review-comment-date';
    date.textContent = formatDate(comment.createdAt);
    if (comment.xPercent !== undefined && comment.yPercent !== undefined) {
      const badge = document.createElement('span');
      badge.className = 'review-comment-pin-badge';
      badge.textContent = ' 📍 pinned';
      date.appendChild(badge);
    }
    const text = document.createElement('div');
    text.className = 'review-comment-text';
    text.textContent = comment.text;
    item.appendChild(date);
    item.appendChild(text);
    container.appendChild(item);
  }
}
