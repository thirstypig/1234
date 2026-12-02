// The review copy's feedback log (/_review/comments.html): every comment in the site's thread family,
// from the Worker's GET /comments/all, open ones first, addressed ones with their date. Behind the review
// gate. Review copy only: scripts/assemble.sh deletes dist/_review from the live build.
import { installGate } from './gate.js';
import { SITE_CONCEPT } from './site-key.js';
import { approvalRows, logRows, summary } from './log-model.js';

const API_BASE = 'https://1234-review-comments.jimmyc316.workers.dev';

function cell(label, child, cls) {
  const td = document.createElement('td');
  td.dataset.label = label;
  if (cls) td.className = cls;
  if (typeof child === 'string') td.textContent = child;
  else td.append(...child);
  return td;
}

function span(text, cls) {
  const s = document.createElement('span');
  s.className = cls;
  s.textContent = text;
  return s;
}

function render(rows) {
  const body = document.getElementById('log-body');
  body.replaceChildren();
  for (const r of rows) {
    const tr = document.createElement('tr');
    tr.dataset.status = r.addressed ? 'addressed' : 'open';
    if (r.addressed) tr.className = 'addressed';
    const link = document.createElement('a');
    link.href = r.href;
    link.textContent = r.href;
    const pageBits = [link];
    if (r.pinned) pageBits.push(document.createElement('br'), span('Pinned on the page', 'pin'));
    const status = r.addressed
      ? [span(`Addressed ${r.addressedOn}`, 'badge done'), ...(r.note ? [span(r.note, 'note')] : [])]
      : [span('Open', 'badge open')];
    tr.append(cell('Page', pageBits), cell('Comment', r.text, 'text'), cell('Made', r.made), cell('Status', status));
    body.append(tr);
  }
}

// Approvals (2026-12-02): every draft page or guide Dr. Woo approved, from the Worker's GET /approvals. Loaded on its
// own, so the comments still show if this fails (the section then says so quietly).
async function loadApprovals() {
  const section = document.getElementById('approvals');
  const state = document.getElementById('approvals-state');
  const list = document.getElementById('approvals-list');
  section.hidden = false;
  try {
    const res = await fetch(`${API_BASE}/approvals`);
    if (!res.ok) throw new Error(String(res.status));
    const rows = approvalRows(await res.json());
    if (!rows.length) {
      state.textContent = 'Nothing approved yet.';
      return;
    }
    list.replaceChildren(...rows.map((r) => {
      const li = document.createElement('li');
      li.dataset.approval = r.key;
      const title = document.createElement(r.href ? 'a' : 'span');
      if (r.href) title.href = r.href;
      title.textContent = r.title;
      li.append(span('✓ Approved', 'badge done'), ' ', title, ' ', span(`by ${r.approver}, ${r.approvedOn}${r.postedOn ? ` · posted ${r.postedOn}` : ''}`, 'when'));
      return li;
    }));
    state.textContent = `${rows.length} approved`;
    list.hidden = false;
  } catch {
    state.textContent = 'Approvals could not be loaded right now.';
  }
}

async function init() {
  installGate(document);
  loadApprovals();
  const state = document.getElementById('log-state');
  try {
    const res = await fetch(`${API_BASE}/comments/all?concept=${encodeURIComponent(SITE_CONCEPT)}`);
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    const rows = logRows(Array.isArray(data?.comments) ? data.comments : []);
    if (!rows.length) {
      state.textContent = 'No comments yet.';
      return;
    }
    const { total, open, addressed } = summary(rows);
    const counts = document.getElementById('log-counts');
    counts.textContent = `${total} comment${total === 1 ? '' : 's'}: ${open} open, ${addressed} addressed`;
    counts.hidden = false;
    render(rows);
    state.hidden = true;
    document.getElementById('log-table').hidden = false;
  } catch {
    state.textContent = 'The comments could not be loaded. Please try again in a minute.';
  }
}

init();
