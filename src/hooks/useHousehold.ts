import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Household, Member } from '../lib/types';

export type HouseholdState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'none' }
  | { status: 'ready'; household: Household; members: Member[] };

/** Loads the signed-in user's household and its members. 'none' means onboarding is needed. */
export function useHousehold(userId: string): [HouseholdState, () => Promise<void>] {
  const [state, setState] = useState<HouseholdState>({ status: 'loading' });

  const load = useCallback(async () => {
    const mine = await supabase
      .from('household_members')
      .select('household_id')
      .eq('user_id', userId)
      .order('joined_at')
      .limit(1);
    if (mine.error) {
      setState({ status: 'error', message: mine.error.message });
      return;
    }
    const first = mine.data[0] as { household_id: string } | undefined;
    if (!first) {
      setState({ status: 'none' });
      return;
    }

    const [household, members] = await Promise.all([
      supabase.from('households').select('*').eq('id', first.household_id).single(),
      supabase.from('household_members').select('*').eq('household_id', first.household_id).order('joined_at'),
    ]);
    const error = household.error ?? members.error;
    if (error) {
      setState({ status: 'error', message: error.message });
      return;
    }
    setState({ status: 'ready', household: household.data as Household, members: members.data as Member[] });
  }, [userId]);

  useEffect(() => {
    // load() only sets state after awaiting the network, never synchronously.
    // oxlint-disable-next-line react/set-state-in-effect
    void load();
  }, [load]);

  return [state, load];
}
