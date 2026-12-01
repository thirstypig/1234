import { pathFor, type Lang } from '../i18n/locales';

// The booking form is hidden until requests reach the office through a service
// covered by a BAA (owner, 2026-11-07, N-24). While it is off, every "Book" link
// goes to the Call section of the contact page. Turning it back on restores the
// form, its tests (tests/e2e/booking.spec.ts) and the "Book online" links.
export const BOOKING_FORM_ENABLED = false;

export const bookHref = (lang: Lang) => `${pathFor(lang, 'contact')}${BOOKING_FORM_ENABLED ? '#book' : '#call'}`;

// Message goes to a phone call until the client confirms the office number accepts texts (then sms:).
export const MESSAGE_HREF = 'tel:+18009918881';

// Review copy (2026-12-01, N-30): booking is by phone only, so the main button says what it does and dials:
// "Book: call (626) 282-5388". Every "Book" button on the review copy uses this (header, hero, booking band,
// doctor card, footer, sticky bar); the live site keeps "Book a consultation" → the contact page until the owner
// approves it. The labels live in src/content/review/nav.json (review-only text, outside the live font subset).
import NAV_WORDS from '../content/review/nav.json' with { type: 'json' };
export const REVIEW_BOOK_TEL = 'tel:+16262825388';
export function reviewBook(lang: Lang): { href: string; label: string; short: string } {
  const w = (NAV_WORDS as Record<Lang, { cta: string; ctaShort: string }>)[lang];
  return { href: REVIEW_BOOK_TEL, label: w.cta, short: w.ctaShort };
}
