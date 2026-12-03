// Review overlay for the Concept C preview site: the password gate plus a collapsible
// feedback sidebar with page pins. Reuses the concept mockups' gate and sidebar helpers,
// which scripts/assemble.sh copies into /_review/ next to this file. Comments go to the
// same Worker as the mockups (workers/comments/), keyed by commentKeyFor().
import { installGate } from './gate.js';
import { renderSidebar, renderPins, positionFromClick, createPinComposer, createPinViewer, attachCounter, postError, POST_FAILED, showError, BUTTON_PRIMARY, BUTTON_SECONDARY, BUTTON_ICON } from './sidebar.js';
import { commentKeyFor } from './site-key.js';
import { openComments } from './log-model.js';

const API_BASE = 'https://1234-review-comments.jimmyc316.workers.dev';
const OPEN_KEY = '1234-review-sidebar-open';
const LOG_PATH = '/_review/comments.html';
// The instructions start open and stay closed once the reviewer closes them.
const HELP_KEY = '1234-review-help-closed';

async function loadComments({ concept, page }) {
  try {
    const res = await fetch(`${API_BASE}/comments?concept=${encodeURIComponent(concept)}&page=${encodeURIComponent(page)}`);
    if (!res.ok) return [];
    return (await res.json()).comments ?? [];
  } catch {
    return [];
  }
}

// Resolves to null when the Worker stored the comment, else the message to show the reviewer (the Worker's own
// error when it sent one, e.g. the 2,000-character limit). Never throws, so the page keeps working offline.
async function submitComment({ concept, page }, text, position) {
  try {
    const res = await fetch(`${API_BASE}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ concept, page, text, ...position }),
    });
    return await postError(res);
  } catch {
    return POST_FAILED;
  }
}

function readOpen() {
  try { return localStorage.getItem(OPEN_KEY) === 'true'; } catch { return false; }
}
function writeOpen(open) {
  try { localStorage.setItem(OPEN_KEY, String(open)); } catch { /* private mode */ }
}

function buildToggle() {
  const toggle = document.createElement('button');
  toggle.id = 'review-sidebar-toggle';
  toggle.type = 'button';
  toggle.textContent = 'Feedback';
  toggle.setAttribute('aria-controls', 'review-sidebar');
  // Vertical tab on the right edge, mid-height: clear of the header and of the mobile sticky Book bar.
  // Sized like the karmart review tab (2026-12-01): 19px bold, 26px × 15px padding; smaller on phones.
  // A stylesheet, not inline styles, so the phone size can apply; the green Review tab sits above it.
  const style = document.createElement('style');
  style.id = 'review-sidebar-toggle-style';
  style.textContent = '#review-sidebar-toggle{position:fixed;right:0;top:50%;transform:translateY(-50%) rotate(180deg);writing-mode:vertical-rl;padding:26px 15px;min-width:44px;background:#5b2a86;color:#fff;border:0;border-radius:0 12px 12px 0;font:700 19px/1 sans-serif;letter-spacing:.03em;cursor:pointer;z-index:9998;box-shadow:0 2px 4px rgba(0,0,0,.25),0 8px 20px rgba(0,0,0,.3)}'
    + '#review-sidebar-toggle:hover{background:#4a2270}'
    + '#review-sidebar-toggle:focus-visible{outline:3px solid #1F3563;outline-offset:2px}'
    + '@media (max-width:640px){#review-sidebar-toggle{padding:12px 6px;font-size:12px;border-radius:0 8px 8px 0;min-width:26px}}';
  document.head.appendChild(style);
  document.body.appendChild(toggle);
  return toggle;
}

function buildSidebarShell() {
  const aside = document.createElement('aside');
  aside.id = 'review-sidebar';
  aside.setAttribute('aria-label', 'Review feedback');
  aside.style.cssText = 'position:fixed;top:0;right:0;width:min(340px,100vw);height:100vh;overflow-y:auto;background:#fafafa;color:#222;border-left:1px solid #ccc;padding:16px;box-sizing:border-box;font:15px/1.5 sans-serif;z-index:9999;box-shadow:-2px 0 12px rgba(0,0,0,.15);';

  aside.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <p style="margin:0;font-weight:700;font-size:17px;">Feedback on this page</p>
      <button type="button" id="review-sidebar-close" aria-label="Close feedback" style="${BUTTON_ICON}">✕</button>
    </div>
    <details id="review-instructions" style="font-size:14px;color:#333;background:#fff;border:1px solid #ddd;border-radius:6px;padding:10px;margin:12px 0;">
      <summary style="cursor:pointer;font-weight:700;color:#5b2a86;">How to leave feedback</summary>
      <ol style="margin:8px 0 0;padding-left:20px;">
        <li><strong>A general comment:</strong> type it in the box below and press <strong>Add comment</strong>.</li>
        <li><strong>About one spot:</strong> press <strong>Pin on page</strong>, click the spot, type your comment and save it. A red pin marks it.</li>
        <li>Comments are about <strong>this page</strong>, in this language. Everyone reviewing the site can see them, with the date.</li>
        <li>When we've fixed something, its comment and pin disappear from the page. It stays in the feedback log, marked “Addressed” with the date.</li>
      </ol>
      <p style="margin:8px 0 0;"><a id="review-log-link" href="${LOG_PATH}" style="color:#5b2a86;font-weight:700;">See every comment and what's been addressed</a></p>
    </details>
    <div id="review-comment-list"></div>
    <label for="review-comment-input" style="display:block;margin-top:12px;font-weight:600;">Your comment</label>
    <textarea id="review-comment-input" maxlength="2000" aria-describedby="review-comment-count review-comment-error" style="width:100%;height:90px;box-sizing:border-box;font:inherit;"></textarea>
    <p id="review-comment-count" class="review-comment-count" style="margin:2px 0 0;font-size:13px;text-align:right;"></p>
    <p id="review-comment-error" class="review-comment-error" role="alert" hidden style="margin:6px 0 0;font-size:14px;line-height:1.4;color:#b3261e;font-weight:700;"></p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" id="review-comment-submit" style="${BUTTON_PRIMARY}">Add comment</button>
      <button type="button" id="review-pin-button" style="${BUTTON_SECONDARY}">Pin on page</button>
    </div>
    <p id="review-pin-hint" style="display:none;font-size:13px;color:#5b2a86;">Click anywhere on the page to place your pin (Esc to cancel).</p>
  `;
  document.body.appendChild(aside);
  return aside;
}

// The page's own height, for the pin layer and pin positions. Not documentElement.scrollHeight: on phones the sticky
// call bar slides away with a transform while the hero's call button is on screen (site.css .c-sn-bar--armed,
// 2026-12-02), which adds about 90px of scroll overflow below the page. A pin layer sized to that kept the extra strip
// after the bar came back, so at the end of a page the bar parked about 68px above the bottom of the screen, over the
// Review panel. body.offsetHeight counts only the page's flow, not transforms or this absolutely placed layer.
const pageHeight = () => document.body.offsetHeight;

function buildPinLayer() {
  const layer = document.createElement('div');
  layer.id = 'review-pin-layer';
  layer.style.cssText = 'position:absolute;top:0;left:0;width:100%;pointer-events:none;z-index:9996;';
  document.body.appendChild(layer);
  return layer;
}

function enablePinPlacementMode(aside, onPick) {
  const hint = aside.querySelector('#review-pin-hint');
  hint.style.display = 'block';
  document.body.style.cursor = 'crosshair';
  const stop = () => {
    hint.style.display = 'none';
    document.body.style.cursor = '';
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
  };
  const onClick = (event) => {
    if (aside.contains(event.target)) return; // clicks inside the sidebar don't place pins
    // Capture phase, and cancel the click: on the real site it would otherwise follow a link.
    event.preventDefault();
    event.stopPropagation();
    stop();
    onPick(event);
  };
  const onKey = (event) => { if (event.key === 'Escape') stop(); };
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
}

async function init() {
  installGate(document);

  const key = commentKeyFor(window.location.pathname);
  const toggle = buildToggle();
  const aside = buildSidebarShell();
  const list = aside.querySelector('#review-comment-list');
  const pinLayer = buildPinLayer();

  const setOpen = (open) => {
    aside.hidden = !open;
    toggle.hidden = open;
    toggle.setAttribute('aria-expanded', String(open));
    // The green Review tab (src/components/ReviewTab.astro) moves to the sidebar's left edge while this is set,
    // so it is never hidden under the sidebar.
    document.documentElement.toggleAttribute('data-review-feedback-open', open);
    writeOpen(open);
  };
  setOpen(readOpen());
  const help = aside.querySelector('#review-instructions');
  try { help.open = localStorage.getItem(HELP_KEY) !== 'true'; } catch { help.open = true; }
  // Record the reviewer's own choice on the summary click (it fires before the details toggles), not on the
  // toggle event, which also fires for the open state set just above.
  help.querySelector('summary').addEventListener('click', () => {
    try { localStorage.setItem(HELP_KEY, String(help.open)); } catch { /* private mode */ }
  });
  toggle.addEventListener('click', () => setOpen(true));
  aside.querySelector('#review-sidebar-close').addEventListener('click', () => setOpen(false));
  // Opening the Review panel closes this sidebar (review-tab-client.ts dispatches the event), so the two
  // switch in either direction; the Review panel already closes on any click outside it, this tab included.
  document.addEventListener('review-tab:open', () => setOpen(false));

  let openOverlay = null;
  // While a pin's composer or viewer is open, the pin layer sits above the sidebar (z-index 9999): on a phone the
  // sidebar covers most of the screen, and the composer's buttons (44px since 2026-12-02) landed under it.
  const PIN_LAYER_Z = pinLayer.style.zIndex;
  const closeOverlay = () => { openOverlay?.remove(); openOverlay = null; pinLayer.style.zIndex = PIN_LAYER_Z; };
  const showOverlay = (el) => { openOverlay = el; pinLayer.style.zIndex = '10001'; pinLayer.appendChild(el); };

  const refresh = async () => {
    // Addressed comments leave the page; the feedback log (LOG_PATH) still lists them.
    const comments = openComments(await loadComments(key));
    // Images load lazily, so size the pin layer to the page each time it's redrawn.
    pinLayer.style.height = `${pageHeight()}px`;
    renderSidebar(list, comments);
    renderPins(pinLayer, comments, (comment) => {
      closeOverlay();
      showOverlay(createPinViewer(comment, { onClose: closeOverlay }));
    });
    toggle.textContent = comments.length ? `Feedback (${comments.length})` : 'Feedback';
  };
  await refresh();

  const input = aside.querySelector('#review-comment-input');
  const submitButton = aside.querySelector('#review-comment-submit');
  const errorLine = aside.querySelector('#review-comment-error');
  const updateCount = attachCounter(input, aside.querySelector('#review-comment-count'));
  submitButton.addEventListener('click', async () => {
    if (!input.value.trim() || submitButton.disabled) return;
    showError(errorLine, null);
    submitButton.disabled = true;
    const problem = await submitComment(key, input.value);
    submitButton.disabled = false;
    // Not stored: keep the reviewer's text in the box and say why.
    if (problem) return showError(errorLine, problem);
    input.value = '';
    updateCount();
    await refresh();
  });

  aside.querySelector('#review-pin-button').addEventListener('click', () => {
    enablePinPlacementMode(aside, (event) => {
      closeOverlay();
      const position = positionFromClick({
        pageX: event.pageX,
        pageY: event.pageY,
        fullWidth: document.documentElement.scrollWidth,
        fullHeight: pageHeight(),
      });
      showOverlay(createPinComposer(position, {
        onSubmit: async (text) => {
          const problem = await submitComment(key, text, position);
          if (problem) return problem; // the composer stays open with the text and shows it
          closeOverlay();
          await refresh();
        },
        onCancel: closeOverlay,
      }));
    });
  });
}

init();
