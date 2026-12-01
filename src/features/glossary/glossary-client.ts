// Review copy only (2026-12-01, N-31): underlines the first use of each glossary term in a page's main text and
// opens a short definition in place, with a link to the term on /<lang>/eye-care-terms/. GlossaryTerms.astro
// imports this behind import.meta.env.REVIEW_COPY, so the live build never ships it. Skips headings, nav, the
// header and footer, links and buttons, patient reviews, the guide byline, the notices and the glossary page itself.
import { GLOSSARY, glossaryPath, termMatcher } from '../../lib/glossary';
import type { Lang } from '../../i18n/locales';

const LANG: Record<string, Lang> = { en: 'en', 'zh-Hant': 'zh-hant', 'zh-Hans': 'zh-hans' };
const SKIP = 'h1,h2,h3,h4,h5,h6,nav,header,footer,a,button,label,summary,select,textarea,input,figcaption,blockquote,q,code,script,style,svg,'
  + '[data-no-terms],.c-legal,.c-review,.c-quote,.c-byline,[data-draft-byline],[data-draft-gap],.ui-btn,.ui-eyebrow,.c-trust-chip,.c-term,.c-term-pop,[data-review-tab]';

function textNodes(root: Element): Text[] {
  const out: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue && n.nodeValue.trim() && !(n.parentElement?.closest(SKIP)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text);
  return out;
}

export function initGlossaryTerms(): void {
  const host = document.querySelector<HTMLElement>('[data-glossary]');
  const main = document.querySelector('main');
  if (!host || !main || main.closest('[data-no-terms]') || main.querySelector('.c-legal')) return;
  const lang = LANG[host.dataset.lang ?? ''] ?? 'en';
  const byId = new Map(GLOSSARY.terms.map((t) => [t.id, t]));
  const { find } = termMatcher(lang);
  const used = new Set<string>();
  let n = 0;
  for (const node of textNodes(main)) {
    const text = node.nodeValue ?? '';
    const hits = find(text, used);
    if (!hits.length) continue;
    const frag = document.createDocumentFragment();
    let at = 0;
    for (const h of hits) {
      frag.append(text.slice(at, h.start));
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'c-term';
      b.textContent = h.text;
      b.dataset.term = h.id;
      b.setAttribute('aria-expanded', 'false');
      b.setAttribute('aria-controls', `term-pop-${n}`);
      b.dataset.pop = `term-pop-${n++}`;
      frag.append(b);
      at = h.end;
    }
    frag.append(text.slice(at));
    node.replaceWith(frag);
  }
  if (!n) return;

  const pop = document.createElement('div');
  pop.className = 'c-term-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-modal', 'false');
  pop.hidden = true;
  pop.innerHTML = '<p class="c-term-pop-name"></p><p class="c-term-pop-text"></p><p class="c-term-pop-more"><a></a></p>';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'c-term-pop-x';
  close.setAttribute('aria-label', host.dataset.close ?? 'Close');
  close.textContent = '×';
  pop.prepend(close);
  document.body.append(pop);
  let open: HTMLButtonElement | null = null;
  let hoverTimer = 0;

  const place = (b: HTMLButtonElement) => {
    const r = b.getBoundingClientRect();
    const w = Math.min(320, window.innerWidth - 24);
    pop.style.width = `${w}px`;
    const left = Math.max(12, Math.min(r.left + window.scrollX, window.scrollX + window.innerWidth - w - 12));
    pop.style.left = `${left}px`;
    pop.style.top = `${r.bottom + window.scrollY + 8}px`;
  };
  const show = (b: HTMLButtonElement) => {
    if (open && open !== b) hide(false);
    const t = byId.get(b.dataset.term ?? '');
    if (!t) return;
    pop.id = b.dataset.pop ?? '';
    pop.setAttribute('aria-label', t[lang].term);
    (pop.querySelector('.c-term-pop-name') as HTMLElement).textContent = t[lang].term;
    (pop.querySelector('.c-term-pop-text') as HTMLElement).textContent = t[lang].short;
    const a = pop.querySelector('.c-term-pop-more a') as HTMLAnchorElement;
    a.href = glossaryPath(lang, t.id);
    a.textContent = host.dataset.more ?? 'More';
    pop.hidden = false;
    place(b);
    b.setAttribute('aria-expanded', 'true');
    open = b;
  };
  function hide(focus: boolean) {
    if (!open) return;
    open.setAttribute('aria-expanded', 'false');
    if (focus) open.focus();
    open = null;
    pop.hidden = true;
  }
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  document.querySelectorAll<HTMLButtonElement>('.c-term').forEach((b) => {
    b.addEventListener('click', () => (open === b ? hide(false) : show(b)));
    if (canHover) {
      b.addEventListener('mouseenter', () => { clearTimeout(hoverTimer); show(b); });
      b.addEventListener('mouseleave', () => { hoverTimer = window.setTimeout(() => { if (!pop.matches(':hover') && document.activeElement !== b) hide(false); }, 250); });
    }
  });
  pop.addEventListener('mouseleave', () => { if (canHover) hoverTimer = window.setTimeout(() => hide(false), 250); });
  pop.addEventListener('mouseenter', () => clearTimeout(hoverTimer));
  close.addEventListener('click', () => hide(true));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) hide(true); });
  document.addEventListener('click', (e) => {
    const el = e.target as Element;
    if (open && !el.closest('.c-term') && !el.closest('.c-term-pop')) hide(false);
  });
  window.addEventListener('resize', () => open && place(open));
}

initGlossaryTerms();
