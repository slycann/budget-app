import { versionLabel } from '../lib/version';

/** Small, quiet version label for the bottom of a page. */
export function VersionTag() {
  return <p className="pt-2 text-center text-xs text-stone-400">Budget {versionLabel}</p>;
}
