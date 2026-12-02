import { pathFor, type Lang } from '../i18n/locales';

// The booking form is hidden until requests reach the office through a service
// covered by a BAA (owner, 2026-11-07, N-24). While it is off, every "Book" link
// goes to the Call section of the contact page. Turning it back on restores the
// form, its tests (tests/e2e/booking.spec.ts) and the "Book online" links.
export const BOOKING_FORM_ENABLED = false;

export const bookHref = (lang: Lang) => `${pathFor(lang, 'contact')}${BOOKING_FORM_ENABLED ? '#book' : '#call'}`;

// Message goes to a phone call until the client confirms the office number accepts texts (then sms:).
export const MESSAGE_HREF = 'tel:+18009918881';

// The call-to-book button (review copy 2026-12-01, N-30; live header, footer and sticky bar since the owner approved
// the new navigation): booking is by phone only, so the button says what it does and dials: "Book: call (626)
// 282-5388". On the review copy the hero, booking band and doctor card use it too; on the live site those keep "Book
// a consultation" → the contact page until the owner approves that change. Labels in src/content/nav.json.
import NAV_WORDS from '../content/nav.json' with { type: 'json' };
export const BOOK_TEL = 'tel:+16262825388';
export function callToBook(lang: Lang): { href: string; label: string; short: string } {
  const w = (NAV_WORDS as Record<Lang, { cta: string; ctaShort: string }>)[lang];
  return { href: BOOK_TEL, label: w.cta, short: w.ctaShort };
}
