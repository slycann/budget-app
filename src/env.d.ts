/// <reference types="vite-plugin-pwa/react" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** 'production' or 'dev'; set by the deploy workflow. Unset locally. */
  readonly VITE_APP_ENV?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** package.json version, injected at build time (vite.config.ts). */
declare const __APP_VERSION__: string;
/** Short git commit of the build, injected at build time (vite.config.ts). */
declare const __APP_COMMIT__: string;
