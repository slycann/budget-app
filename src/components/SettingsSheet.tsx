import { useState, type ReactNode } from 'react';
import { csvFileName, entriesToCsv, type CsvNames } from '../lib/csv';
import { periodLabel } from '../lib/dates';
import { isInstalled, useInstallPrompt } from '../lib/install';
import { saveFile } from '../lib/saveFile';
import { inPeriod } from '../lib/totals';
import type { BudgetPeriod, Category, Entry } from '../lib/types';
import { primaryButton, secondaryButton } from '../lib/ui';
import { Sheet } from './Sheet';
import { VersionTag } from './VersionTag';

interface Props {
  /** The period on screen, for "Download this period". */
  period: BudgetPeriod;
  /** Entries already loaded (they include everything in the period on screen). */
  entries: Entry[];
  categories: Category[];
  names: ReadonlyMap<string, string>;
  today: string;
  /** Every entry the household has, for "Download everything". */
  loadAll: () => Promise<Entry[]>;
  /** Your sign-in (PIN and Face ID). Left out on the preview page, which has no account. */
  signIn?: ReactNode;
  /** Left out on the preview page. */
  onSignOut?: () => void;
  onClose: () => void;
}

/** Settings for you and this device: sign-in, installing the app, spreadsheet downloads, signing out. */
export function SettingsSheet({ period, entries, categories, names, today, loadAll, signIn, onSignOut, onClose }: Props) {
  return (
    <Sheet title="Settings" onClose={onClose}>
      {signIn}
      <InstallSection />
      <DownloadSection period={period} entries={entries} categories={categories} names={names} today={today} loadAll={loadAll} />
      {onSignOut && (
        <section className="flex flex-col gap-2 border-t border-stone-100 pt-4">
          <button type="button" onClick={onSignOut} className={secondaryButton}>
            Sign out on this device
          </button>
          <p className="text-xs text-stone-500">Your other devices stay signed in.</p>
        </section>
      )}
      <button type="button" onClick={onClose} className={secondaryButton}>
        Done
      </button>
      <VersionTag />
    </Sheet>
  );
}

function InstallSection() {
  const install = useInstallPrompt();
  const [installed] = useState(isInstalled);

  return (
    <section className="flex flex-col gap-2 border-t border-stone-100 pt-4">
      <h3 className="font-medium">App on your home screen</h3>
      {installed ? (
        <p className="text-sm text-stone-600">You're using the installed app.</p>
      ) : (
        <>
          {install ? (
            <button type="button" onClick={() => void install()} className={primaryButton}>
              Install the app
            </button>
          ) : (
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-stone-600">
              <li>
                <span className="font-medium text-stone-800">iPhone or iPad:</span> open this page in Safari, tap Share{' '}
                <span aria-hidden>(⬆︎)</span>, then <span className="font-medium text-stone-800">Add to Home Screen</span>.
              </li>
              <li>
                <span className="font-medium text-stone-800">Android:</span> in Chrome, tap ⋮, then{' '}
                <span className="font-medium text-stone-800">Install app</span> or Add to Home screen.
              </li>
            </ul>
          )}
          <p className="text-xs text-stone-500">
            The app opens full-screen, starts faster, and updates itself. The first time, sign in with your email and PIN, then
            turn on Face ID here under Your sign-in.
          </p>
        </>
      )}
    </section>
  );
}

function DownloadSection({
  period,
  entries,
  categories,
  names,
  today,
  loadAll,
}: Pick<Props, 'period' | 'entries' | 'categories' | 'names' | 'today' | 'loadAll'>) {
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  // "Everything" comes from the database first. Phones only open the share sheet straight after a
  // tap, so once it's ready the button turns into "Save", which is that tap.
  const [ready, setReady] = useState<{ name: string; text: string; count: number } | null>(null);
  const csvNames: CsvNames = { categories: new Map(categories.map((c) => [c.id, c])), people: names };
  const inThisPeriod = entries.filter((e) => inPeriod(e.date, period));

  async function save(name: string, text: string) {
    setError(null);
    try {
      await saveFile(name, text);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function prepareEverything() {
    setPreparing(true);
    setError(null);
    try {
      const all = await loadAll();
      setReady({ name: csvFileName('all', today), text: entriesToCsv(all, csvNames), count: all.length });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPreparing(false);
    }
  }

  return (
    <section className="flex flex-col gap-2 border-t border-stone-100 pt-4">
      <h3 className="font-medium">Download a spreadsheet</h3>
      <p className="text-sm text-stone-600">A CSV file that Excel, Numbers and Google Sheets open: date, note, category, amount and who added it.</p>
      <button
        type="button"
        onClick={() => void save(csvFileName(period, today), entriesToCsv(inThisPeriod, csvNames))}
        className={secondaryButton}
      >
        {periodLabel(period.start_date, period.end_date)} ({inThisPeriod.length} {inThisPeriod.length === 1 ? 'entry' : 'entries'})
      </button>
      {ready ? (
        <button type="button" onClick={() => void save(ready.name, ready.text)} className={primaryButton}>
          Save everything ({ready.count} {ready.count === 1 ? 'entry' : 'entries'})
        </button>
      ) : (
        <button type="button" onClick={() => void prepareEverything()} disabled={preparing} className={secondaryButton}>
          {preparing ? 'Getting everything…' : 'Everything, all periods'}
        </button>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
