import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import en from '../content/copy/en.json' with { type: 'json' };
import { buildStructuredData, buildBreadcrumbs, serializeJsonLd, PHONES, LEGAL_NAME } from './structured-data.ts';

const args = { copy: en, origin: 'https://www.1234orthok.com', logoUrl: 'https://www.1234orthok.com/_astro/1234orthok-com-051.Ab12Cd.png' };
const home = buildStructuredData({ page: 'home', ...args });
const about = buildStructuredData({ page: 'about', ...args });
const node = (t) => home['@graph'].filter((n) => n['@type'] === t);

test('serialized JSON-LD is valid JSON and round-trips', () => {
  assert.deepStrictEqual(JSON.parse(serializeJsonLd(home)), home);
  assert.deepStrictEqual(JSON.parse(serializeJsonLd(about)), about);
  assert.ok(!serializeJsonLd({ a: '</script>' }).includes('</script>'));
});

test('only Home, About and Contact emit practice data; Contact matches Home', () => {
  assert.deepStrictEqual(buildStructuredData({ page: 'contact', ...args }), home);
  for (const p of ['ortho-k', 'privacy', 'testimonials']) assert.strictEqual(buildStructuredData({ page: p, ...args }), null);
});

test('Organization uses the copy names and url', () => {
  const [org] = node('Organization');
  assert.strictEqual(org.name, '1234 Ortho-K Vision Care');
  assert.strictEqual(org.name, en.site.name);
  assert.strictEqual(org.legalName, '1234 Eye Care Clinic & Optometric Center');
  assert.strictEqual(org.legalName, LEGAL_NAME);
  assert.strictEqual(org.alternateName, en.site.nameZh);
  assert.strictEqual(org.url, 'https://www.1234orthok.com/');
  assert.strictEqual(org.logo, args.logoUrl);
});

test('the Organization logo is built from the header logo (the old-site PNG)', () => {
  const src = readFileSync(new URL('../components/StructuredData.astro', import.meta.url), 'utf8');
  const header = readFileSync(new URL('../components/SiteHeader.astro', import.meta.url), 'utf8');
  assert.match(src, /legacyImage\('1234orthok-com-051\.png'\)/);
  assert.match(header, /legacyImage\('1234orthok-com-051\.png'\)/);
  assert.doesNotMatch(src, /logo-sign/);
  assert.doesNotMatch(header, /logo-sign/);
});

test('two Optometrist nodes match the location copy and parent the Organization', () => {
  const clinics = node('Optometrist');
  assert.strictEqual(clinics.length, 2);
  for (const [i, key] of ['alhambra', 'walnut'].entries()) {
    const c = clinics[i];
    const loc = en.locations[key];
    assert.ok(c.name.includes(en.site.name) && c.name.includes(loc.name));
    assert.strictEqual(c.address.streetAddress, loc.street);
    assert.strictEqual(`${c.address.addressLocality}, ${c.address.addressRegion} ${c.address.postalCode}`, loc.city);
    assert.strictEqual(c.address.addressRegion, 'CA');
    assert.strictEqual(c.address.addressCountry, 'US');
    assert.deepStrictEqual(c.telephone, ['(800) 991-8881', '(626) 282-5388']);
    assert.deepStrictEqual(c.parentOrganization, { '@id': node('Organization')[0]['@id'] });
  }
});

test('Dr. Woo works for Alhambra only on Home, and speaks three languages', () => {
  const [p] = node('Person');
  assert.strictEqual(p.name, 'Dr. Paul T. Woo, Optometrist');
  assert.deepStrictEqual(p.worksFor, { '@id': node('Optometrist')[0]['@id'] });
  assert.deepStrictEqual(p.knowsLanguage, ['English', 'Mandarin', 'Cantonese']);
  assert.ok(!JSON.stringify(p).includes(node('Optometrist')[1]['@id']));
});

test('About Person has alumniOf from the live bio and no memberOf', () => {
  assert.strictEqual(about['@type'], 'Person');
  assert.strictEqual(about.name, en.about.title);
  const names = about.alumniOf.map((a) => a.name);
  assert.deepStrictEqual(names, ['University of California, Irvine', 'Southern California College of Optometry']);
  for (const n of names) assert.ok(en.about.bio1.includes(n));
  assert.ok(!('memberOf' in about));
  assert.strictEqual(about.worksFor.name, en.site.name);
  assert.strictEqual(about.worksFor.legalName, LEGAL_NAME);
});

test('phones equal what the live components show', () => {
  // The header and footer show the numbers from src/lib/phones.ts (PHONE_TOLL_FREE first, then PHONE_LOCAL).
  for (const f of ['../components/LocationCard.astro', './phones.ts']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    for (const ph of PHONES) assert.ok(src.includes(ph), `${f} shows ${ph}`);
  }
});

test('Alhambra has its opening hours (owner, 2026-11-30); Walnut has none', () => {
  const [alhambra, walnut] = node('Optometrist');
  assert.ok(alhambra['@id'].endsWith('#alhambra'));
  assert.deepStrictEqual(alhambra.openingHoursSpecification, [
    { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Friday'], opens: '12:00', closes: '18:00' },
    { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Saturday'], opens: '12:00', closes: '16:00' },
  ]);
  assert.ok(walnut['@id'].endsWith('#walnut'));
  assert.ok(!serializeJsonLd(walnut).includes('"openingHours'));
  // Hours appear exactly once, on the Alhambra node, and nowhere on About.
  assert.strictEqual(serializeJsonLd(home).split('"openingHours').length - 1, 1);
  assert.ok(!serializeJsonLd(about).includes('"openingHours'));
  // Matches the hours the copy shows.
  assert.strictEqual(en.locations.alhambra.hoursWeekdays, 'Mon, Tue, Wed, Fri: 12–6 pm');
  assert.strictEqual(en.locations.alhambra.hoursSat, 'Sat: 12–4 pm');
  assert.ok(!('hoursWeekdays' in en.locations.walnut));
});

test('no ratings, reviews, price range, geo or specialty', () => {
  const s = serializeJsonLd(home) + serializeJsonLd(about);
  for (const k of ['aggregateRating', 'review', 'priceRange', 'geo', 'medicalSpecialty'])
    assert.ok(!s.includes(`"${k}`), k);
});

// Breadcrumbs (2026-12-01): Home > page, or Home > How it works > page for the two pages under it.
test('breadcrumbs: none on Home, the notices or draft pages; Home > page elsewhere', () => {
  const label = (p) => ({ home: 'Home', about: 'Dr. Woo', 'ortho-k': 'How it works', 'eye-exams': 'Children’s Eye Exams' })[p] ?? p;
  const o = 'https://www.1234orthok.com';
  assert.strictEqual(buildBreadcrumbs({ lang: 'en', page: 'home', label, origin: o }), null);
  assert.strictEqual(buildBreadcrumbs({ lang: 'en', page: 'privacy', label, origin: o }), null);
  const about = buildBreadcrumbs({ lang: 'en', page: 'about', label, origin: o });
  assert.strictEqual(about['@type'], 'BreadcrumbList');
  assert.deepStrictEqual(about.itemListElement.map((i) => [i.position, i.name, i.item]), [[1, 'Home', `${o}/en/`], [2, 'Dr. Woo', `${o}/en/about/`]]);
  const exams = buildBreadcrumbs({ lang: 'zh-hant', page: 'eye-exams', label, origin: o });
  assert.deepStrictEqual(exams.itemListElement.map((i) => i.item), [`${o}/zh-hant/`, `${o}/zh-hant/ortho-k/`, `${o}/zh-hant/ortho-k/eye-exams/`]);
});
