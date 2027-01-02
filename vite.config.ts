import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

function gitCommit(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'unknown'
  }
}

/** Fills in __ICON_SET__ in index.html, so the dev site's tab and home-screen icons differ from production's. */
function iconSet(set: string): Plugin {
  return { name: 'icon-set', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('__ICON_SET__', set) } }
}

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  // GitHub Pages serves the app from /<repo-name>/; the deploy workflow sets BASE_PATH.
  const base = process.env.BASE_PATH ?? '/'
  // Same rule as src/lib/version.ts: the deploy workflow says which site this is.
  const appEnv = process.env.VITE_APP_ENV ?? (command === 'serve' ? 'local' : 'production')
  const production = appEnv === 'production'
  const icons = production ? 'prod' : 'dev'
  const name = production ? 'Budget' : 'Budget (dev)'

  return {
    base,
    // Shown in the app (see src/lib/version.ts) so you can always tell which build you're on.
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __APP_COMMIT__: JSON.stringify(gitCommit()),
    },
    plugins: [
      react(),
      tailwindcss(),
      iconSet(icons),
      // Makes the app installable ("Add to Home Screen") and keeps a copy of it on the device, so it
      // opens instantly. New versions wait until you tap "Reload" (src/components/UpdateBanner.tsx).
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: [`icons/${icons}/icon.svg`, `icons/${icons}/apple-touch-icon.png`],
        manifest: {
          // The dev site is a separate app with its own icon, so both can be on one phone.
          id: base,
          name,
          short_name: name,
          description: 'A shared budget that updates in real time.',
          start_url: base,
          scope: base,
          display: 'standalone',
          background_color: '#fafaf9',
          theme_color: '#fafaf9',
          icons: [
            { src: `icons/${icons}/icon-192.png`, sizes: '192x192', type: 'image/png' },
            { src: `icons/${icons}/icon-512.png`, sizes: '512x512', type: 'image/png' },
            { src: `icons/${icons}/maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Notifications: shows them, and opens the app when one is tapped.
          importScripts: ['push-sw.js'],
          globIgnores: ['404.html', 'push-sw.js'],
          // Production lives at /budget-app/ and the dev site at /budget-app/dev/, inside production's
          // scope. Without this, production's copy could answer for dev pages before the dev site's own
          // service worker is installed.
          navigateFallbackDenylist: [new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}dev/`)],
        },
      }),
    ],
  }
})
