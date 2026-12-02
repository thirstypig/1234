import { test } from 'node:test';
import assert from 'node:assert';
import DRAFTS from '../../src/content/drafts/en.json' with { type: 'json' };
import { renderSeoPlan, guideCalendar, shortDate } from './seo-plan.mjs';

const html = renderSeoPlan(DRAFTS);

test('the calendar lists every guide once, in planned-date order, from the drafts file', () => {
  const guides = DRAFTS.pages.filter((p) => p.guide);
  const cal = guideCalendar(DRAFTS);
  assert.equal(cal.length, guides.length);
  assert.deepEqual(cal.map((g) => g.date), guides.map((g) => g.plannedDate).sort());
  const rows = [...html.matchAll(/<tr><td data-label="Planned">([^<]+)<\/td><td data-label="Track">([^<]+)<\/td><td data-label="Guide"><a href="([^"]+)">([^<]+)<\/a>/g)];
  assert.equal(rows.length, guides.length);
  for (const [i, r] of rows.entries()) {
    const g = cal[i];
    assert.equal(r[1], shortDate(g.date));
    assert.equal(r[3], g.href);
    assert.equal(r[4].replace(/&amp;/g, '&').replace(/&quot;/g, '"'), g.title);
  }
  assert.ok(html.includes(`The ${guides.length} eye care guides for 2027`));
});

test('dates read in plain English without time-zone drift', () => {
  assert.equal(shortDate('2027-01-05'), 'Jan 5, 2027');
  assert.equal(shortDate('2027-12-21'), 'Dec 21, 2027');
});

test('titles are escaped', () => {
  const out = renderSeoPlan({ pages: [{ guide: true, slug: 'x', track: 'family', plannedDate: '2027-01-01', title: '<b>&' }], questions: [] });
  assert.ok(out.includes('&lt;b&gt;&amp;'));
  assert.ok(!out.includes('<b>&</a>'));
});

test('written for Dr. Woo: names him and James only, no attorney note, noindex, nofollow, behind the gate', () => {
  assert.ok(!/Elaine/.test(html));
  assert.ok(!/attorney/i.test(html));
  assert.ok(html.includes('<meta name="robots" content="noindex, nofollow" />'));
  assert.ok(html.includes("installGate(document)"));
  for (const q of ['Q30', 'Q38', 'Q1–Q26', 'Q27–Q79']) assert.ok(html.includes(q), q);
});
