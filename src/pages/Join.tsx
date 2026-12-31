import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { FullScreenMessage } from '../components/FullScreenMessage';
import { SetupProgress } from '../components/SetupProgress';
import { isInstalled, SAVE_APP } from '../lib/install';
import { supabase } from '../lib/supabase';
import { card, inputClass, primaryButton } from '../lib/ui';

type InviteStatus = 'ok' | 'member' | 'used' | 'expired' | 'not_found';

interface InviteInfo {
  status: InviteStatus;
  household_name?: string;
}

interface CurrentMembership {
  display_name: string;
  households: { name: string } | null;
}

const DEAD_ENDS: Record<Exclude<InviteStatus, 'ok' | 'member'>, { title: string; body: string }> = {
  not_found: { title: "This invite link isn't valid", body: 'Check that the whole link was copied, or ask for a new one.' },
  used: { title: 'This invite link was already used', body: 'Each link works once. Ask for a new one.' },
  expired: { title: 'This invite link has expired', body: 'Links last 7 days. Ask for a new one.' },
};

/** Shows who invited you and lets you join with the name others will see. */
export default function Join({ token, userId }: { token: string; userId: string }) {
  const navigate = useNavigate();
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [current, setCurrent] = useState<CurrentMembership | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [invite, mine] = await Promise.all([
        supabase.rpc('invite_info', { p_token: token }),
        supabase
          .from('household_members')
          .select('display_name, households(name)')
          .eq('user_id', userId)
          .order('joined_at', { ascending: false })
          .limit(1),
      ]);
      if (!active) return;
      if (invite.error) {
        setError(invite.error.message);
        return;
      }
      const membership = (mine.data?.[0] as CurrentMembership | undefined) ?? null;
      setInfo(invite.data as InviteInfo);
      setCurrent(membership);
      if (membership) setName(membership.display_name);
    })();
    return () => {
      active = false;
    };
  }, [token, userId]);

  async function join() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc('accept_invite', { p_token: token, p_display_name: name.trim() });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    navigate('/', { replace: true, state: SAVE_APP });
  }

  const goHome = { label: 'Go to my budget', onClick: () => navigate('/', { replace: true }) };

  if (error && !info) return <FullScreenMessage title="Couldn't check this invite" action={goHome}>{error}</FullScreenMessage>;
  if (!info) return <FullScreenMessage>Checking your invite…</FullScreenMessage>;

  if (info.status === 'member') {
    return (
      <FullScreenMessage title={`You're already in ${info.household_name ?? 'this budget'}`} action={goHome}>
        Nothing to do here.
      </FullScreenMessage>
    );
  }
  if (info.status !== 'ok') {
    const { title, body } = DEAD_ENDS[info.status];
    return (
      <FullScreenMessage title={title} action={goHome}>
        {body}
      </FullScreenMessage>
    );
  }

  const switching = current?.households && current.households.name;

  return (
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center p-6">
      {isInstalled() ? <p className="mb-1 text-sm font-medium text-emerald-700">You're invited</p> : <SetupProgress step={2} />}
      <h1 className="text-2xl font-semibold">Join {info.household_name}</h1>
      <p className="mb-6 mt-1 text-stone-500">You'll see and add to the same budget, and changes show up for everyone right away.</p>

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void join();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">Your name</span>
          <input
            required
            maxLength={40}
            autoComplete="given-name"
            placeholder="How others will see you"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        </label>

        {switching && (
          <p className={`${card} p-3 text-sm text-stone-600`}>
            You'll switch from your current budget, <span className="font-medium">{switching}</span>, to this one.
          </p>
        )}

        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? 'Joining…' : 'Join budget'}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </div>
  );
}
