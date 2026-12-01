// schema.org JSON-LD for the live site. A pure function: every fact comes from the English copy
// (src/content/copy/en.json) or the live components. Deliberately absent (owner rules): ratings/reviews,
// price range, geo coordinates, medical specialty claims, and Walnut's hours (call-only location).
import { LEGAL, PARENT, pathFor, type Lang, type PageId } from '../i18n/locales';

export const PHONES = ['(800) 991-8881', '(626) 282-5388'] as const; // as LocationCard and SiteFooter show them
// The legal entity; `copy.site.name` is its registered DBA, the name families see (decision 2026-11-30).
export const LEGAL_NAME = '1234 Eye Care Clinic & Optometric Center';

interface Loc { name: string; street: string; city: string }
export interface Copy {
  site: { name: string; nameZh: string };
  locations: { alhambra: Loc; walnut: Loc };
  about: { title: string; bio1: string };
}

const LANGUAGES = ['English', 'Mandarin', 'Cantonese'];

// Alhambra only (owner, 2026-11-30): as `locations.alhambra.hours*` in the copy. Walnut has none.
export const ALHAMBRA_HOURS = [
  { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Friday'], opens: '12:00', closes: '18:00' },
  { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Saturday'], opens: '12:00', closes: '16:00' },
];

function address(loc: Loc) {
  const m = loc.city.match(/^(.+), ([A-Z]{2}) (\d{5})$/);
  if (!m) throw new Error(`Unparseable city line: ${loc.city}`);
  return { '@type': 'PostalAddress', streetAddress: loc.street, addressLocality: m[1], addressRegion: m[2], postalCode: m[3], addressCountry: 'US' };
}

export function buildStructuredData(opts: { page: PageId; copy: Copy; origin: string; logoUrl: string }): object | null {
  const { page, copy, origin, logoUrl } = opts;
  // Contact gets the same practice graph as Home: it is the page with the addresses, phones and hours.
  if (page !== 'home' && page !== 'about' && page !== 'contact') return null;
  const id = (k: string) => `${origin}/#${k}`;
  const orgName = copy.site.name;
  const person = (worksFor: object) => ({
    '@type': 'Person',
    '@id': id('dr-woo'),
    name: copy.about.title, // "Dr. Paul T. Woo, Optometrist"
    jobTitle: 'Optometrist',
    knowsLanguage: LANGUAGES,
    worksFor,
    // From the live bio: bachelor's at UC Irvine, then the Doctor of Optometry degree.
    alumniOf: [
      { '@type': 'CollegeOrUniversity', name: 'University of California, Irvine' },
      { '@type': 'CollegeOrUniversity', name: 'Southern California College of Optometry' },
    ],
  });
  if (page === 'about') {
    return { '@context': 'https://schema.org', ...person({ '@type': 'Organization', '@id': id('organization'), name: orgName, legalName: LEGAL_NAME, url: origin + '/' }) };
  }
  const clinic = (key: 'alhambra' | 'walnut') => ({
    '@type': 'Optometrist',
    '@id': id(key),
    name: `${orgName}, ${copy.locations[key].name}`,
    url: origin + '/',
    address: address(copy.locations[key]),
    telephone: [...PHONES],
    parentOrganization: { '@id': id('organization') },
    ...(key === 'alhambra' ? { openingHoursSpecification: ALHAMBRA_HOURS } : {}),
  });
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': id('organization'), name: orgName, legalName: LEGAL_NAME, alternateName: copy.site.nameZh, url: origin + '/', logo: logoUrl },
      clinic('alhambra'),
      clinic('walnut'),
      // Alhambra only: whether Dr. Woo sees patients at Walnut is unconfirmed.
      person({ '@id': id('alhambra') }),
    ],
  };
}

/** BreadcrumbList for a live inner page: Home > page, or Home > How it works > page for the pages nested under it.
 *  None on Home (nothing above it) or the five notices (not worth a trail in search results). */
export function buildBreadcrumbs(opts: { lang: Lang; page: PageId; label: (p: PageId) => string; origin: string }): object | null {
  const { lang, page, label, origin } = opts;
  if (page === 'home' || (LEGAL as readonly string[]).includes(page)) return null;
  const trail: PageId[] = ['home', ...(PARENT[page] ? [PARENT[page]!] : []), page];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: label(p), item: origin + pathFor(lang, p) })),
  };
}

/** Serialized for a <script> tag: "<" escaped so copy can never close the tag. */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
