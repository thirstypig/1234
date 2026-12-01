// Live-build stand-in for proposal-art.ts (see astro.config.mjs): no glob, so no proposal logo or drawing is
// emitted. Nothing calls it in production; calling it is a bug.
import type { ProposalImage } from './proposal-art';

export type { ProposalImage };

export function proposalLogo(file: string): ProposalImage {
  throw new Error(`Proposal logo "${file}" requested in the live build; proposals are review copy only`);
}

export function proposalArt(file: string): ProposalImage {
  throw new Error(`Proposed drawing "${file}" requested in the live build; proposals are review copy only`);
}

export const HEADER_LOGO = 'logo-option-b.svg';
