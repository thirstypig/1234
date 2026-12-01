import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { heroProposal, logoOptionsStaticPaths, proposalNav, proposalStrings, LOGO_OPTIONS_PATH, PROPOSALS } from './proposals.ts';
import { PAGES, pathFor } from '../i18n/locales.ts';

const art = JSON.parse(readFileSync('assets/client/art.json', 'utf8'));

test('the proposed hero is only given when enabled (review copy, English)', () => {
  assert.equal(heroProposal(false), null);
  const h = heroProposal(true);
  assert.deepEqual(Object.keys(h).sort(), ['eyebrow', 'introLead', 'introTitle', 'lead', 'mark', 'title']);
  for (const v of Object.values(h)) assert.ok(typeof v === 'string' && v.length > 0);
});

test('the proposed hero makes none of the claims under attorney review', () => {
  const text = Object.values(PROPOSALS.hero).join(' ');
  assert.doesNotMatch(text, /\b30\b|years|best|effective|slow|stop|increas|hyperopic|corneal|oxygen|reshap/i);
});

test('the logo options page exists only on the review copy, off every live URL, and in the "Learn more" row', () => {
  assert.deepEqual(logoOptionsStaticPaths(false), []);
  assert.deepEqual(logoOptionsStaticPaths(true), [{ params: { view: undefined } }]);
  assert.equal(LOGO_OPTIONS_PATH, '/en/logo-options/');
  assert.ok(!PAGES.map((p) => pathFor('en', p)).includes(LOGO_OPTIONS_PATH));
  assert.deepEqual(proposalNav(false), []);
  assert.deepEqual(proposalNav(true), [{ href: LOGO_OPTIONS_PATH, label: 'Logo options' }]);
});

test('each logo option is a file in assets/client listed in art.json as a proposal', () => {
  assert.deepEqual(PROPOSALS.logos.options.map((o) => o.id), ['a', 'b', 'c']);
  for (const o of PROPOSALS.logos.options) {
    const e = art.find((a) => a.file === o.file);
    assert.ok(e?.proposal === true, o.file);
    assert.match(e.source, /Proposal, review copy only/);
    assert.ok(existsSync(`assets/client/${o.file}`), o.file);
    assert.ok(readFileSync(`assets/client/${o.file}`).length < 100_000, `${o.file} is over 100 KB`);
  }
});

test('the live-build stub exports the same values as proposal-art.ts', () => {
  const values = (f) => [...readFileSync(f, 'utf8').matchAll(/export (?:function|const) (\w+)/g)].map((m) => m[1]).sort();
  assert.deepEqual(values('src/lib/proposal-art.off.ts'), values('src/lib/proposal-art.ts'));
  assert.match(readFileSync('src/lib/proposal-art.off.ts', 'utf8'), /export type \{ ProposalImage \}/);
});

test('proposalStrings lists every string in the proposals file', () => {
  const s = proposalStrings();
  assert.ok(s.includes(PROPOSALS.hero.title) && s.includes(PROPOSALS.logos.options[2].line));
});
