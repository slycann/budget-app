import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine);
}

/**
 * The installed app opens without a connection (it keeps a copy of itself), but nothing can be
 * loaded or saved until the connection is back. Say so instead of letting saves fail one by one.
 */
export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="bg-stone-800 px-4 py-2 text-center text-sm text-white">
      You're offline. Changes won't save until you're back online.
    </div>
  );
}
