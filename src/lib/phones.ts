// No imports: cta.ts and the Playwright specs load this without pulling in nav.ts's JSON.
/** The phone numbers as the site shows and dials them. The toll-free number is the primary one, as on the Google
 * listing (owner, 2026-12-03): it is what every booking button dials and is listed first; the local number second. */
export const PHONE_LOCAL = { label: '(626) 282-5388', tel: 'tel:+16262825388' };
export const PHONE_TOLL_FREE = { label: '(800) 991-8881', tel: 'tel:+18009918881' };
export const PHONE_PRIMARY = PHONE_TOLL_FREE;
