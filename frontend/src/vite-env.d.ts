/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_MAP_TILE_URL?: string;
  /** Organisation operating this deployment (shown in Terms/Privacy). */
  readonly VITE_OPERATOR_NAME?: string;
  /** Real, monitored support/privacy mailbox for this deployment. */
  readonly VITE_SUPPORT_EMAIL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
