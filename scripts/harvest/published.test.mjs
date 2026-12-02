import { test } from 'node:test';
import assert from 'node:assert';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

// The repo is public: only images cleared for the site may be tracked in git.
test('only practice-photo or approved legacy images are tracked in git', () => {
  const catalog = JSON.parse(readFileSync('assets/legacy/catalog.json', 'utf8'));
  const ok = new Set(catalog.filter((e) => e.tag === 'practice-photo' || e.approved).map((e) => e.file));
  const tracked = execSync('git ls-files assets/legacy design/legacy-catalog', { encoding: 'utf8' })
    .split('\n').filter((f) => /\.(png|jpe?g|gif|webp|pdf)$/i.test(f));
  assert.deepStrictEqual(tracked.filter((f) => !ok.has(basename(f))), []);
});

// Client-supplied photos: every tracked image must be listed as a staff or office photo.
test('only listed staff or office photos are tracked in assets/practice', () => {
  const list = JSON.parse(readFileSync('assets/practice/photos.json', 'utf8'));
  const ok = new Set(list.filter((e) => ['staff', 'office'].includes(e.subject)).map((e) => e.file));
  const tracked = execSync('git ls-files --cached --others --exclude-standard assets/practice', { encoding: 'utf8' })
    .split('\n').filter((f) => /\.(png|jpe?g|gif|webp|heic)$/i.test(f));
  assert.deepStrictEqual(tracked.filter((f) => !ok.has(basename(f))), []);
});

// Every old-site image must be accounted for in docs/photo-inventory.md.
test('every catalog image is listed in the photo inventory', () => {
  const catalog = JSON.parse(readFileSync('assets/legacy/catalog.json', 'utf8'));
  const inventory = readFileSync('docs/photo-inventory.md', 'utf8');
  assert.deepStrictEqual(catalog.map((e) => e.file).filter((f) => !inventory.includes(`| \`${f}\` |`)), []);
});

// Patient photos: the owner cleared the photos listed in photos.json (P-01 to P-27, less the five the owner removed on 2026-10-27); nothing else may be tracked.
test('only listed patient photos are tracked in assets/patients', () => {
  const list = JSON.parse(readFileSync('assets/patients/photos.json', 'utf8'));
  const ok = new Set(list.map((e) => e.file));
  const tracked = execSync('git ls-files --cached --others --exclude-standard assets/patients', { encoding: 'utf8' })
    .split('\n').filter((f) => /\.(png|jpe?g|gif|webp|heic)$/i.test(f));
  assert.deepStrictEqual(tracked.filter((f) => !ok.has(basename(f))), []);
});

// Poster drawings and the proposal logos: every image in assets/client must be listed in art.json.
test('only listed poster drawings and proposal logos are tracked in assets/client', () => {
  const ok = new Set(JSON.parse(readFileSync('assets/client/art.json', 'utf8')).map((e) => e.file));
  const tracked = execSync('git ls-files --cached --others --exclude-standard assets/client', { encoding: 'utf8' })
    .split('\n').filter((f) => /\.(png|jpe?g|gif|webp|heic|svg)$/i.test(f));
  assert.deepStrictEqual(tracked.filter((f) => !ok.has(basename(f))), []);
});

// Every image file in assets/client and assets/legacy/site (the ones pages can load, via clientArt(), the proposal
// loaders and legacyImage()) is named somewhere in docs/photo-inventory.md (2026-12-02: eight poster drawings were
// on the live site without a row).
test('every image in assets/client and assets/legacy/site is named in the photo inventory', () => {
  const inventory = readFileSync('docs/photo-inventory.md', 'utf8');
  const files = execSync('git ls-files --cached --others --exclude-standard assets/client assets/legacy/site', { encoding: 'utf8' })
    .split('\n').filter((f) => /\.(png|jpe?g|gif|webp|avif|svg)$/i.test(f)).map((f) => basename(f));
  assert.ok(files.length > 40, `found only ${files.length} images`);
  // Named as `file` or as a path ending in it (`assets/client/file`).
  const named = (f) => new RegExp('[`/]' + f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '`').test(inventory);
  assert.deepStrictEqual(files.filter((f) => !named(f)), []);
});

// Client documents: every file in public/documents must be listed in src/content/documents.json.
test('only listed client documents are tracked in public/documents', () => {
  const ok = new Set(JSON.parse(readFileSync('src/content/documents.json', 'utf8')).map((e) => e.file));
  const tracked = execSync('git ls-files --cached --others --exclude-standard public/documents', { encoding: 'utf8' }).split('\n').filter(Boolean);
  assert.deepStrictEqual(tracked.map((f) => basename(f)).filter((f) => !ok.has(f)), []);
});

