import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Household, Member } from '../lib/types';

export type HouseholdState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'none' }
  | { status: 'ready'; household: Household; members: Member[] };

/**
 * Loads the signed-in user's household and its members, and keeps the member list live
 * (someone joining shows up without a refresh). 'none' means onboarding is needed.
 * If the user belongs to several households, the most recently joined one wins, so accepting
 * an invite switches to the budget you were invited to.
 */
export function useHousehold(userId: string): [HouseholdState, () => Promise<void>] {
  const [state, setState] = useState<HouseholdState>({ status: 'loading' });

  const load = useCallback(async () => {
    const mine = await supabase
      .from('household_members')
      .select('household_id')
      .eq('user_id', userId)
      .order('joined_at', { ascending: false })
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

  const householdId = state.status === 'ready' ? state.household.id : null;
  useEffect(() => {
    if (!householdId) return;
    const channel = supabase
      .channel(`members:${householdId}:${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'household_members', filter: `household_id=eq.${householdId}` },
        () => void load(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [householdId, load]);

  return [state, load];
}
