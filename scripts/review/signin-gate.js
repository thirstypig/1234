// The review copy's sign-in screen (2026-12-23): served as /_review/gate.js in place of the old shared-word screen
// (scripts/sync-review.mjs copies it over the one from design/concepts/_review/, which is never edited). It keeps the
// page hidden until Nodding marks it unlocked; Nodding draws the "Sign in" screen, checks the reviewer on its server,
// and stays covered if it can't be reached. Reviewers are added in Nodding's admin (site ortho-1234). Like the
// screen before it, hiding a page is not security: the server-side sign-in protects comments, answers and approvals.
export const HIDE_RULE = 'html:not([data-nodding-unlocked]) body{visibility:hidden!important}';

export function installGate(rootDocument) {
  if (rootDocument.getElementById('nodding-signin-gate')) return;
  const style = rootDocument.createElement('style');
  style.id = 'nodding-signin-gate';
  style.textContent = HIDE_RULE;
  rootDocument.head.appendChild(style);
}
