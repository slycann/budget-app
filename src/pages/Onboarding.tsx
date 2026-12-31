import { useState } from 'react';
import { MoneyInput } from '../components/MoneyInput';
import { SetupProgress } from '../components/SetupProgress';
import { browserTimeZone } from '../lib/dates';
import { isInstalled } from '../lib/install';
import { parseMoney } from '../lib/money';
import { supabase } from '../lib/supabase';
import { inputClass, primaryButton } from '../lib/ui';

interface Props {
  email: string;
  onCreated: () => void;
}

/** First visit: name yourself and the household, and set the monthly budget. */
export default function Onboarding({ email, onCreated }: Props) {
  const [displayName, setDisplayName] = useState('');
  const [householdName, setHouseholdName] = useState('Our budget');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    const cents = parseMoney(amount);
    if (cents === null) {
      setError('Enter the monthly budget: type 200000 for $2,000.00');
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc('create_household', {
      p_name: householdName.trim(),
      p_display_name: displayName.trim(),
      p_budget_cents: cents,
      p_timezone: browserTimeZone(),
    });
    setBusy(false);
    if (error) setError(error.message);
    else onCreated();
  }

  return (
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center p-6">
      {!isInstalled() && <SetupProgress step={2} />}
      <h1 className="text-2xl font-semibold">Set up your budget</h1>
      <p className="mb-6 mt-1 text-stone-500">You can change all of this later.</p>

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">Your name</span>
          <input
            required
            maxLength={40}
            autoComplete="given-name"
            placeholder={email.split('@')[0]}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">Budget name</span>
          <input
            required
            maxLength={80}
            value={householdName}
            onChange={(e) => setHouseholdName(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">Monthly budget</span>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">$</span>
            <MoneyInput
              required
              placeholder="2,000.00"
              value={amount}
              onChange={setAmount}
              className={`${inputClass} pl-7 tabular-nums`}
            />
          </div>
        </label>
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? 'Creating…' : 'Create budget'}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>

      <p className="mt-6 text-sm text-stone-500">
        Joining someone else's budget? Open the invite link they sent you instead. If you already joined one, you may have used a
        different email: you're signed in as <span className="font-medium text-stone-700">{email}</span>.
      </p>
      <button
        type="button"
        onClick={() => void supabase.auth.signOut()}
        className="mt-2 self-start text-sm text-stone-500 hover:text-stone-800"
      >
        Sign out
      </button>
    </div>
  );
}
