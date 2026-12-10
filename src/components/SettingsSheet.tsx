import { useState, type ReactNode } from 'react';
import { csvFileName, entriesToCsv, type CsvNames } from '../lib/csv';
import { formatShortDate, ordinal, periodLabel } from '../lib/dates';
import { isInstalled, useInstallPrompt } from '../lib/install';
import { cycleDay, LAST_START_DAY, planStartDay, type Range } from '../lib/periods';
import { saveFile } from '../lib/saveFile';
import { inPeriod } from '../lib/totals';
import type { BudgetPeriod, Category, Entry } from '../lib/types';
import { primaryButton, secondaryButton } from '../lib/ui';
import { Sheet } from './Sheet';
import { VersionTag } from './VersionTag';

interface Props {
  /** The period on screen, for "Download this period". */
  period: BudgetPeriod;
  /** The period today is in, which tells the day periods start on. */
  current: BudgetPeriod;
  /** Changes the day periods start on, for the whole household. */
  onSetStartDay: (day: number) => Promise<void>;
  /** Entries already loaded (they include everything in the period on screen). */
  entries: Entry[];
  categories: Category[];
  names: ReadonlyMap<string, string>;
  today: string;
  /** Every entry the household has, for "Download everything". */
  loadAll: () => Promise<Entry[]>;
  /** Your sign-in (Face ID). Left out on the preview page, which has no account. */
  signIn?: ReactNode;
  /** Left out on the preview page. */
  onSignOut?: () => void;
  onClose: () => void;
}

/**
 * Settings: your sign-in, installing the app, when the household's budget periods start,
 * spreadsheet downloads, signing out.
 */
export function SettingsSheet({
  period,
  current,
  onSetStartDay,
  entries,
  categories,
  names,
  today,
  loadAll,
  signIn,
  onSignOut,
  onClose,
}: Props) {
  return (
    <Sheet title="Settings" onClose={onClose}>
      {signIn}
      <InstallSection />
      <PeriodSection current={current} today={today} onSetStartDay={onSetStartDay} />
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
            The app opens full-screen, starts faster, and updates itself. The first time, sign in with your email and the code
            we send you. After that it opens straight to your budget.
          </p>
        </>
      )}
    </section>
  );
}

const START_DAYS = Array.from({ length: LAST_START_DAY }, (_, i) => i + 1);
const label = (range: Range) => periodLabel(range.start_date, range.end_date);

function PeriodSection({ current, today, onSetStartDay }: Pick<Props, 'current' | 'today' | 'onSetStartDay'>) {
  const savedDay = cycleDay(current);
  const [day, setDay] = useState(savedDay);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const plan = planStartDay(current, today, day);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await onSetStartDay(day);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-2 border-t border-stone-100 pt-4">
      <h3 className="font-medium">Budget periods</h3>
      <label className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-600">
        Each period starts on the
        <select
          value={day}
          onChange={(e) => {
            setDay(Number(e.target.value));
            setError(null);
          }}
          className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-base text-stone-800"
        >
          {START_DAYS.map((d) => (
            <option key={d} value={d}>
              {d === 1 ? '1st (calendar months)' : ordinal(d)}
            </option>
          ))}
        </select>
        of the month
      </label>
      {plan.unchanged ? (
        <p className="text-sm text-stone-600">
          This period is {label(current)}; the next is {label(plan.next)}.
        </p>
      ) : (
        <>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-stone-700">
            {plan.closed ? (
              <li>
                {label(current)} ends early, on {formatShortDate(plan.closed.end_date)}.
              </li>
            ) : (
              <li>
                This period ends {formatShortDate(plan.current.end_date)} instead of {formatShortDate(current.end_date)}.
              </li>
            )}
            <li>
              {plan.closed ? 'Today is in' : 'Then'} {label(plan.closed ? plan.current : plan.next)}
              {plan.closed ? `, then ${label(plan.next)}` : ''}, and so on.
            </li>
          </ul>
          <button type="button" onClick={() => void save()} disabled={saving} className={primaryButton}>
            {saving ? 'Saving…' : day === 1 ? 'Switch to calendar months' : `Start periods on the ${ordinal(day)}`}
          </button>
        </>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-stone-500">
        For a budget that runs from payday to payday, pick your payday. This changes it for everyone in the household;
        budgets and entries stay as they are. The 29th–31st aren't offered because some months don't have them.
      </p>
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
