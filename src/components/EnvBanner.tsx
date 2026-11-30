import { appEnv, versionLabel } from '../lib/version';

// A strip across the top of the dev site and the local dev server, so it's always obvious
// you're not on production, and which build you're looking at. Production shows nothing.
const LABELS: Record<string, string> = {
  dev: 'Dev site',
  local: 'Local dev server',
};

export function EnvBanner() {
  if (appEnv === 'production') return null;
  return (
    <div className="bg-amber-300 px-3 py-1 text-center text-xs font-semibold text-amber-950">
      {LABELS[appEnv] ?? appEnv} · {versionLabel} · test here before it goes to production
    </div>
  );
}
