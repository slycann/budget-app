import { useRegisterSW } from 'virtual:pwa-register/react';

const CHECK_EVERY_MS = 60 * 60 * 1000;

/**
 * The app keeps a copy of itself on the device (vite.config.ts → VitePWA) so it opens instantly.
 * When a new version is published, this offers to switch to it. It never reloads on its own, so
 * nobody loses something they were typing.
 */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // An app opened from the home screen can stay open for days, so look for a new version
      // whenever it comes back into view, and every hour while it's open.
      const check = () => {
        if (document.visibilityState === 'visible' && navigator.onLine) registration.update().catch(() => undefined);
      };
      document.addEventListener('visibilitychange', check);
      setInterval(check, CHECK_EVERY_MS);
    },
  });

  if (!needRefresh) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-3 bg-emerald-50 px-4 py-2 text-sm text-emerald-950">
      <span>A new version of the app is ready.</span>
      <button
        type="button"
        onClick={() => void updateServiceWorker()}
        className="rounded-lg bg-emerald-600 px-3 py-1 font-medium text-white hover:bg-emerald-700"
      >
        Reload
      </button>
    </div>
  );
}
