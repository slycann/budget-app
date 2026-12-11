import { FunctionsHttpError } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { removeById, sortEntries, upsertById } from '../lib/entryList';
import { isSaved, sameRange, upsertPeriod } from '../lib/periods';
import { supabase, toError } from '../lib/supabase';
import type { AiCategorizeResult, BudgetPeriod, Entry, EntryPatch, ISODate, NewEntry } from '../lib/types';

export interface DateRange {
  start_date: ISODate;
  end_date: ISODate;
}

interface Options {
  /** The signed-in user, so their own inserts don't count as "someone else added…". */
  userId: string;
  /** Another period being looked at (history, or next month). Its entries are loaded too. */
  view?: DateRange | null;
  /** Called when another member adds an entry. */
  onOthersAdd?: (entry: Entry) => void;
  /** Called when a refresh fails while the budget is already on screen (it stays as it was). */
  onRefreshError?: (message: string) => void;
}

const rangeKey = (range: DateRange) => `${range.start_date}..${range.end_date}`;

/** Thrown by categorizeWithAi when the household has used up today's automatic categories. */
export class AiLimitError extends Error {
  constructor() {
    super('Automatic categories are paused until tomorrow (daily limit). You can still pick categories yourself.');
    this.name = 'AiLimitError';
  }
}

/**
 * The household's budget periods and the entries for the current one (plus any other period being
 * looked at), kept live with Supabase Realtime.
 * Changes made on this device are applied as soon as the database confirms them; changes from
 * other members arrive as realtime events. Both go through upsertById, so echoes never duplicate.
 */
export function useBudget(householdId: string, { userId, view = null, onOthersAdd, onRefreshError }: Options) {
  const [current, setCurrent] = useState<BudgetPeriod | null>(null);
  const [periods, setPeriods] = useState<BudgetPeriod[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  // Which extra range the entries include (rangeKey), so a period being opened can show "loading".
  const [loadedView, setLoadedView] = useState<string | null>(null);
  // The extra range whose last load failed, so it can offer "Try again" instead of loading forever.
  const [failedView, setFailedView] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Kept in refs so changing them never tears down the realtime subscription.
  const userIdRef = useRef(userId);
  const onOthersAddRef = useRef(onOthersAdd);
  const onRefreshErrorRef = useRef(onRefreshError);
  const viewRef = useRef(view);
  const currentRef = useRef(current);
  useEffect(() => {
    userIdRef.current = userId;
    onOthersAddRef.current = onOthersAdd;
    onRefreshErrorRef.current = onRefreshError;
    currentRef.current = current;
  });
  // Only the newest load may update the screen, so a slow older one can't overwrite it.
  const latestLoad = useRef(0);
  const loadedOnce = useRef(false);

  const load = useCallback(async () => {
    const request = ++latestLoad.current;
    const extra = viewRef.current;
    const fail = (message: string) => {
      if (request !== latestLoad.current) return;
      // Once the budget is on screen, keep showing it and just say the refresh failed.
      if (loadedOnce.current) onRefreshErrorRef.current?.(message);
      else setError(message);
      if (extra) setFailedView(rangeKey(extra));
    };

    // Creates this month's period on the first visit of a new month.
    const res = await supabase.rpc('ensure_current_period', { p_household: householdId });
    if (res.error) return fail(res.error.message);
    const p = res.data as BudgetPeriod;

    // Everything in this period, plus planned costs from earlier periods that never got
    // resolved, so they show up under "Did these happen?" instead of silently disappearing,
    // plus the period being looked at.
    const ranges = [`and(date.gte.${p.start_date},date.lte.${p.end_date})`, `and(status.eq.planned,date.lt.${p.start_date})`];
    if (extra && !sameRange(extra, p)) ranges.push(`and(date.gte.${extra.start_date},date.lte.${extra.end_date})`);
    const [rows, saved] = await Promise.all([
      supabase.from('entries').select('*').eq('household_id', householdId).or(ranges.join(',')),
      supabase.from('budget_periods').select('*').eq('household_id', householdId).order('start_date'),
    ]);
    if (rows.error) return fail(rows.error.message);
    if (request !== latestLoad.current) return;
    setCurrent(p);
    // History is a nice-to-have: if the list fails, the current period still works.
    if (!saved.error) setPeriods(saved.data as BudgetPeriod[]);
    setEntries(sortEntries(rows.data as Entry[]));
    setLoadedView(extra ? rangeKey(extra) : null);
    setFailedView(null);
    setError(null);
    loadedOnce.current = true;
  }, [householdId]);

  // Opening another period loads its entries. Keyed on the dates: the view object is new on every render.
  const viewStart = view?.start_date ?? null;
  const viewEnd = view?.end_date ?? null;
  const viewKey = viewStart && viewEnd ? rangeKey({ start_date: viewStart, end_date: viewEnd }) : null;
  useEffect(() => {
    viewRef.current = viewStart && viewEnd ? { start_date: viewStart, end_date: viewEnd } : null;
    if (!loadedOnce.current) return;
    // load() only sets state after awaiting the network, never synchronously.
    // oxlint-disable-next-line react/set-state-in-effect
    void load();
  }, [viewStart, viewEnd, load]);

  useEffect(() => {
    // load() only sets state after awaiting the network, never synchronously.
    // oxlint-disable-next-line react/set-state-in-effect
    void load();

    // A unique topic per effect run avoids clashing with a channel that is still closing
    // (React StrictMode mounts effects twice in development).
    const topic = `household:${householdId}:${Math.random().toString(36).slice(2)}`;
    const channel = supabase
      .channel(topic)
      .on<Entry>(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'entries', filter: `household_id=eq.${householdId}` },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            setEntries((list) => removeById(list, payload.old.id));
            return;
          }
          setEntries((list) => upsertById(list, payload.new));
          if (payload.eventType === 'INSERT' && payload.new.created_by !== userIdRef.current) {
            onOthersAddRef.current?.(payload.new);
          }
        },
      )
      // Supabase can't filter delete events by household, and they carry only the row id.
      // Removing an id we don't have is a no-op, so listening to all of them is safe.
      .on<Entry>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'entries' }, (payload) => {
        setEntries((list) => removeById(list, payload.old.id));
      })
      // New periods (someone set next month's budget) and budget changes.
      .on<BudgetPeriod>(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'budget_periods', filter: `household_id=eq.${householdId}` },
        (payload) => {
          if (payload.eventType === 'DELETE') return;
          const changed = payload.new;
          setPeriods((list) => upsertPeriod(list, changed));
          setCurrent((p) => (p?.id === changed.id ? changed : p));
          // Someone changed the day periods start on, so the current period moved: start over from
          // the database, which knows which period today is in now.
          const shown = currentRef.current;
          if (shown?.id === changed.id && !sameRange(shown, changed)) void load();
        },
      )
      // Changing the start day removes periods after the current one (they're rebuilt on the new
      // cycle). Like entries, these events can't be filtered by household and carry only the id.
      .on<BudgetPeriod>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'budget_periods' }, (payload) => {
        const id = payload.old.id;
        setPeriods((list) => (list.some((p) => p.id === id) ? list.filter((p) => p.id !== id) : list));
      })
      .subscribe((status) => {
        // Refetch whenever the subscription (re)connects, so nothing that happened while
        // disconnected is missed.
        if (status === 'SUBSCRIBED') void load();
      });

    // Phones suspend background tabs; catch up when the app comes back into view.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void supabase.removeChannel(channel);
    };
  }, [householdId, load]);

  const addEntry = useCallback(
    async (input: NewEntry): Promise<Entry> => {
      const { data, error } = await supabase
        .from('entries')
        .insert({ household_id: householdId, ...input })
        .select()
        .single();
      if (error) throw toError(error);
      const created = data as Entry;
      setEntries((list) => upsertById(list, created));
      return created;
    },
    [householdId],
  );

  /**
   * Asks the categorize Edge Function (Claude) to pick a category for an entry nothing else
   * recognized. The change also arrives through Realtime; applying it here just makes it show
   * up without waiting for that.
   */
  const categorizeWithAi = useCallback(async (id: string): Promise<AiCategorizeResult> => {
    const { data, error } = await supabase.functions.invoke<AiCategorizeResult>('categorize', { body: { entry_id: id } });
    if (error instanceof FunctionsHttpError && (error.context as Response).status === 429) throw new AiLimitError();
    if (error) throw toError(error);
    const entry = data?.entry ?? null;
    if (entry) setEntries((list) => upsertById(list, entry));
    return { entry, rule: data?.rule ?? null };
  }, []);

  const updateEntry = useCallback(async (id: string, patch: EntryPatch) => {
    const { data, error } = await supabase.from('entries').update(patch).eq('id', id).select().maybeSingle();
    if (error) throw toError(error);
    if (!data) throw new Error('This entry was deleted by someone else.');
    setEntries((list) => upsertById(list, data as Entry));
  }, []);

  const deleteEntry = useCallback(async (id: string) => {
    const { error } = await supabase.from('entries').delete().eq('id', id);
    if (error) throw toError(error);
    setEntries((list) => removeById(list, id));
  }, []);

  /**
   * Changes a period's budget. For next month before anyone has saved it, this creates it, and
   * ensure_current_period uses it when the month comes.
   */
  const setBudgetAmount = useCallback(
    async (period: BudgetPeriod, amount_cents: number) => {
      const { data, error } = isSaved(period)
        ? await supabase.from('budget_periods').update({ amount_cents }).eq('id', period.id).select().single()
        : await supabase
            .from('budget_periods')
            .insert({ household_id: householdId, start_date: period.start_date, end_date: period.end_date, amount_cents })
            .select()
            .single();
      if (error) {
        // 23P01: the overlap rule. Someone else created this period a moment ago.
        if (error.code === '23P01') {
          void load();
          throw new Error('Someone else just set up this period. Try again.');
        }
        throw toError(error);
      }
      const saved = data as BudgetPeriod;
      setPeriods((list) => upsertPeriod(list, saved));
      setCurrent((p) => (p?.id === saved.id ? saved : p));
    },
    [householdId, load],
  );

  /**
   * Changes the day of the month periods start on (1–28; 1 = calendar months) for the whole
   * household, starting with the current period. See set_period_start_day.
   */
  const setPeriodStartDay = useCallback(
    async (day: number) => {
      const { error } = await supabase.rpc('set_period_start_day', { p_household: householdId, p_day: day });
      if (error) throw toError(error);
      await load();
    },
    [householdId, load],
  );

  /** Every entry the household has (for the spreadsheet download), a page at a time. */
  const loadAllEntries = useCallback(async (): Promise<Entry[]> => {
    // Supabase returns at most 1,000 rows per request.
    const PAGE = 1000;
    const all: Entry[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from('entries')
        .select('*')
        .eq('household_id', householdId)
        .order('date')
        .order('id')
        .range(from, from + PAGE - 1);
      if (error) throw toError(error);
      all.push(...(data as Entry[]));
      if (data.length < PAGE) return all;
    }
  }, [householdId]);

  const viewLoaded = !view || (current !== null && sameRange(view, current)) || loadedView === viewKey;
  const viewFailed = !viewLoaded && failedView === viewKey;

  return {
    current,
    periods,
    entries,
    error,
    viewLoaded,
    viewFailed,
    reload: load,
    loadAllEntries,
    addEntry,
    categorizeWithAi,
    updateEntry,
    deleteEntry,
    setBudgetAmount,
    setPeriodStartDay,
  };
}
