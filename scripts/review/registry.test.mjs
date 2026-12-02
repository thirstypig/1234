import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildRegistry, serialize, validateRegistry, ITEM_KEY, APPROVABLE_KINDS, REGISTRY_FILE } from './registry.mjs';
import { ITEM_KEY as LIB_ITEM_KEY, APPROVABLE_KINDS as LIB_KINDS } from '../../src/lib/approvals.ts';

const drafts = JSON.parse(readFileSync(new URL('../../src/content/drafts/en.json', import.meta.url), 'utf8'));

test('the committed registry matches the drafts, proposals and glossary (run node scripts/review/registry.mjs if not)', () => {
  assert.equal(readFileSync(REGISTRY_FILE, 'utf8'), serialize(buildRegistry()));
});

test('the registry is valid: strict unique keys, kinds match keys, questions exist', () => {
  assert.deepEqual(validateRegistry(buildRegistry()), []);
});

test('every draft page is draft:<slug> and every guide is guide:<slug>, each with its questions; guides carry planned date and three languages', () => {
  const r = buildRegistry();
  for (const p of drafts.pages) {
    const it = r.items.find((i) => i.key === `${p.guide ? 'guide' : 'draft'}:${p.slug}`);
    assert.ok(it, p.slug);
    assert.deepEqual(it.questions, p.questions);
    if (p.guide) {
      assert.equal(it.plannedDate, p.plannedDate);
      assert.equal(it.href, `/en/guides/${p.slug}/`);
      assert.deepEqual(it.langs, ['en', 'zh-hant', 'zh-hans']);
    } else assert.equal(it.href, `/en/${p.slug}/`);
  }
  assert.equal(r.items.filter((i) => i.kind === 'draft').length, 9);
  assert.equal(r.items.filter((i) => i.kind === 'guide').length, 24);
  assert.deepEqual(r.items.filter((i) => !APPROVABLE_KINDS.includes(i.kind)).map((i) => i.key),
    ['proposal:home-hero', 'proposal:simpler-wording', 'proposal:logo-options', 'plan:seo-plan', 'note:eye-care-terms']);
  assert.equal(r.questions.length, drafts.questions.length);
});

test('the key pattern is strict, and the site and the Worker use the same one', () => {
  for (const k of ['draft:faq', 'guide:ortho-k-age', 'plan:seo-plan']) assert.ok(ITEM_KEY.test(k), k);
  for (const k of ['draft:FAQ', 'draft:', 'draft:faq/', 'draft:-faq', 'draft:faq-', 'draft:a--b', 'page:faq', 'draft: faq', ' draft:faq', 'draft:faq\n']) assert.ok(!ITEM_KEY.test(k), JSON.stringify(k));
  assert.equal(ITEM_KEY.source, LIB_ITEM_KEY.source);
  assert.deepEqual([...LIB_KINDS], APPROVABLE_KINDS);
});

test('validateRegistry catches bad keys, duplicates, kind mismatches and unknown questions', () => {
  const r = { questions: [{ id: 'Q1' }], items: [
    { key: 'draft:Bad', kind: 'draft', questions: [] },
    { key: 'draft:a', kind: 'draft', questions: ['Q9'] },
    { key: 'draft:a', kind: 'draft', questions: [] },
    { key: 'guide:b', kind: 'draft', questions: [] },
    { key: 'guide:c', kind: 'guide' },
  ] };
  assert.deepEqual(validateRegistry(r), [
    'bad item key "draft:Bad"',
    'draft:a: question Q9 does not exist',
    'duplicate item key "draft:a"',
    'guide:b: kind "draft" doesn\'t match the key',
    'guide:c: an approvable item needs its questions',
  ]);
});
