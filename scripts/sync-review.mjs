// Copies the review gate from the concepts folder so /_review/gate.js resolves in dev and build, and writes the
// review copy's SEO plan page from the drafts file (scripts/review/seo-plan.mjs).
import { cp, readdir, readFile, writeFile } from 'node:fs/promises';
import { renderSeoPlan, SEO_PLAN_FILE } from './review/seo-plan.mjs';
const SRC = 'design/concepts/_review';
for (const f of await readdir(SRC)) {
  if (f.endsWith('.js')) await cp(`${SRC}/${f}`, `public/_review/${f}`);
}
const drafts = JSON.parse(await readFile('src/content/drafts/en.json', 'utf8'));
await writeFile(SEO_PLAN_FILE, renderSeoPlan(drafts));
