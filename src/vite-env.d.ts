/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Phone server of the touch wall (Cloudflare Worker), ends in `/`. Optional: src/state/wall-link.ts has the default. */
  readonly VITE_PHONE_SERVER?: string;
}
