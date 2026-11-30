// A strip across the top of the dev site and the local dev server, so it's always obvious
// you're not on production. Production shows nothing.
const env = import.meta.env.VITE_APP_ENV ?? (import.meta.env.DEV ? 'local' : 'production');

const LABELS: Record<string, string> = {
  dev: 'Dev site: test changes here before they go to production',
  local: 'Local dev server',
};

export function EnvBanner() {
  if (env === 'production') return null;
  return (
    <div className="bg-amber-300 px-3 py-1 text-center text-xs font-semibold text-amber-950">
      {LABELS[env] ?? env}
    </div>
  );
}
