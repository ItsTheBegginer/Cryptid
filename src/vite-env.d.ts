/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the deployed Cloudflare Worker (no trailing slash). Enables the free hosted demo AI. */
  readonly VITE_HOSTED_AI_URL?: string;
}
