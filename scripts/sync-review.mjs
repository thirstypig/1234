// Copies the review scripts from the concepts folder so /_review/*.js resolve in dev and build, then puts Nodding's
// sign-in screen (scripts/review/signin-gate.js) in place of their old password screen as /_review/gate.js, and writes the
// review copy's SEO plan page from the drafts file (scripts/review/seo-plan.mjs).
import { cp, readdir, readFile, writeFile } from 'node:fs/promises';
import { renderSeoPlan, SEO_PLAN_FILE } from './review/seo-plan.mjs';
const SRC = 'design/concepts/_review';
for (const f of await readdir(SRC)) {
  if (f.endsWith('.js')) await cp(`${SRC}/${f}`, `public/_review/${f}`);
}
await cp('scripts/review/signin-gate.js', 'public/_review/gate.js');
const drafts = JSON.parse(await readFile('src/content/drafts/en.json', 'utf8'));
await writeFile(SEO_PLAN_FILE, renderSeoPlan(drafts));
// The review registry (src/content/review/registry.json, committed; scripts/review/registry.mjs): rewritten when stale,
// so a build always matches the drafts. The unit tests fail on a stale committed copy, which the Worker bundles.
const { buildRegistry, serialize, REGISTRY_FILE } = await import('./review/registry.mjs');
const registry = serialize(buildRegistry());
if ((await readFile(REGISTRY_FILE, 'utf8').catch(() => '')) !== registry) await writeFile(REGISTRY_FILE, registry);
