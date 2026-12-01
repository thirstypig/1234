import type { Lang } from '../i18n/locales';

/** The practice's name as each locale's titles and link previews show it: the DBA in English, the Chinese name
 *  (in that locale's script) on the Chinese pages. Matches the " · <name>" suffix of the `meta.*` titles. */
export const BRAND: Record<Lang, string> = {
  en: '1234 Ortho-K Vision Care',
  'zh-hans': '1234儿童视力矫正中心',
  'zh-hant': '1234兒童視力矯正中心',
};
