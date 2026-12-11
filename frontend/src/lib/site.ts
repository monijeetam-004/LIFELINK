/**
 * Deployment-specific identity. These are NOT hard-coded: a LifeLink
 * deployment is run by a hospital network or NGO, and only they can say who
 * they are and which mailbox answers privacy requests. Set them at build
 * time (frontend/.env):
 *
 *   VITE_OPERATOR_NAME="City Blood Bank Trust"
 *   VITE_SUPPORT_EMAIL="privacy@example.org"
 *
 * When unset, pages say so plainly instead of showing a fake address.
 */
export const OPERATOR_NAME: string | null = import.meta.env.VITE_OPERATOR_NAME?.trim() || null;
export const SUPPORT_EMAIL: string | null = import.meta.env.VITE_SUPPORT_EMAIL?.trim() || null;
export const OPERATOR_LABEL = OPERATOR_NAME ?? "the organisation that runs this LifeLink service";
