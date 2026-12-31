// Which build is this? Production shows the released version ("v0.2.0"). The dev site and the
// local dev server show the version being worked on plus the exact commit ("v0.2.0-dev · 478f600").

/** 'production' or 'dev' (set by the deploy workflow), or 'local' for the dev server. */
export const appEnv: string = import.meta.env.VITE_APP_ENV ?? (import.meta.env.DEV ? 'local' : 'production');

export const versionLabel =
  appEnv === 'production' ? `v${__APP_VERSION__}` : `v${__APP_VERSION__}-dev · ${__APP_COMMIT__}`;

/** The name under the home-screen icon (vite.config.ts puts the same one in the manifest). */
export const appName = appEnv === 'production' ? 'Budget' : 'Budget (dev)';
