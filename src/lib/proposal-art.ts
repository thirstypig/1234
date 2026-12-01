// Proposal logos and proposed guide drawings (review copy only). Imported as '@proposal-art': astro.config.mjs points that name
// here in the review build and at proposal-art.off.ts in the live build, because Vite emits every
// file an eager glob matches even when no page renders it.
import art from '../../assets/client/art.json';

export type ProposalImage = { src: string; width: number; height: number };

const files = import.meta.glob<{ default: ProposalImage }>('../../assets/client/{logo-option,guide-art}-*.svg', { eager: true });

/** A proposal logo; it must be listed in assets/client/art.json with "proposal": true. */
export function proposalLogo(file: string): ProposalImage {
  const e = (art as { file: string; proposal?: boolean }[]).find((a) => a.file === file);
  if (!e?.proposal) throw new Error(`Logo "${file}" is not listed as a proposal in assets/client/art.json`);
  const mod = files[`../../assets/client/${file}`];
  if (!mod) throw new Error(`Logo "${file}" is listed but missing from assets/client`);
  const { src, width, height } = mod.default;
  return { src, width, height };
}

/** A proposed drawing for a draft page or guide (2026-12-01): assets/client/guide-art-*.svg, "proposal": true in art.json. */
export function proposalArt(file: string): ProposalImage {
  if (!/^guide-art-[a-z0-9-]+\.svg$/.test(file)) throw new Error(`"${file}" is not a proposed guide drawing`);
  return proposalLogo(file);
}

/** The option the review copy's header shows. */
export const HEADER_LOGO = 'logo-option-b.svg';
