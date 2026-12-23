const STORAGE_KEY = '1234-review-unlocked';
// SHA-256 (hex) of the staging passphrase after normalize(): only the hash is in the repo, never the word
// (2026-12-02; changed 2026-12-22 to the one kept in the Nodding admin for 1234). Ask James for the passphrase. To change it, put the hex SHA-256 of the new word here,
// lowercased and with spaces removed. The gate is a courtesy screen that keeps the drafts out of search
// engines, not security: anyone can read this file and skip it.
export const PASSPHRASE_SHA256 = '0357513deb903a056e74a7e475247fc1ffe31d8be4c1d4a31f58dd47ae484100';

// Case- and space-insensitive: " Word ", "WORD" and "wo rd" all match "word".
export function normalize(phrase) {
  return String(phrase).trim().toLowerCase().replace(/\s+/g, '');
}

export async function sha256Hex(text) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function isUnlocked() {
  return localStorage.getItem(STORAGE_KEY) === 'true';
}

// Resolves true, and remembers the unlock in localStorage, when the normalized phrase hashes to `expected`.
export async function tryUnlock(phrase, expected = PASSPHRASE_SHA256) {
  let hash;
  try {
    hash = await sha256Hex(normalize(phrase));
  } catch {
    return false; // no Web Crypto (a very old browser or an insecure origin)
  }
  if (hash !== expected) return false;
  localStorage.setItem(STORAGE_KEY, 'true');
  return true;
}

export function installGate(rootDocument) {
  if (isUnlocked()) return;

  // Nodding's Feedback tab draws itself above everything, this screen included, so it is hidden by name until unlocked.
  const root = rootDocument.documentElement;
  if (!rootDocument.getElementById('review-gate-style')) {
    const style = rootDocument.createElement('style');
    style.id = 'review-gate-style';
    style.textContent = 'html.review-locked [data-nodding]{display:none!important}';
    rootDocument.head.appendChild(style);
  }
  root.classList.add('review-locked');

  const overlay = rootDocument.createElement('div');
  overlay.id = 'review-gate-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:#111;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:99999;font-family:sans-serif;gap:12px;padding:16px;box-sizing:border-box;text-align:center;';
  // Field and button at least 44px tall, the button purple.
  overlay.innerHTML = `
    <p style="margin:0;font-size:18px;">Enter the review password</p>
    <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;">
      <input type="password" id="review-gate-input" aria-label="Review password" aria-describedby="review-gate-error" style="box-sizing:border-box;min-height:44px;width:min(260px,100%);padding:10px 12px;font-size:16px;border:2px solid #ccc;border-radius:8px;" />
      <button type="button" id="review-gate-submit" style="box-sizing:border-box;min-height:44px;min-width:88px;padding:10px 20px;border:2px solid #fff;border-radius:8px;background:#5b2a86;color:#fff;font:700 16px/1.2 sans-serif;cursor:pointer;">Enter</button>
    </div>
    <p id="review-gate-error" role="alert" style="margin:0;color:#f88;display:none;">Incorrect password.</p>
    <p id="review-gate-note" style="max-width:32em;margin:12px 0 0;font-size:14px;line-height:1.5;color:#ccc;">This screen is a courtesy to keep these drafts out of search engines. It is not security.</p>
  `;
  rootDocument.body.style.overflow = 'hidden';
  rootDocument.body.appendChild(overlay);

  const submit = async () => {
    const input = rootDocument.getElementById('review-gate-input');
    if (await tryUnlock(input.value)) {
      overlay.remove();
      root.classList.remove('review-locked');
      rootDocument.body.style.overflow = '';
    } else {
      rootDocument.getElementById('review-gate-error').style.display = 'block';
    }
  };

  rootDocument.getElementById('review-gate-submit').addEventListener('click', submit);
  // A new attempt clears the old "Incorrect password." as soon as the text changes.
  rootDocument.getElementById('review-gate-input').addEventListener('input', () => {
    rootDocument.getElementById('review-gate-error').style.display = 'none';
  });
  rootDocument.getElementById('review-gate-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
  });
}
