import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { card, inputClass, primaryButton } from '../lib/ui';

export default function Login() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function sendLink() {
    setStatus('sending');
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      // Come back to the same page (e.g. an invite link) after clicking the email link.
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    if (error) {
      setError(error.message);
      setStatus('idle');
    } else {
      setStatus('sent');
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center p-6">
      <h1 className="mb-1 text-2xl font-semibold">Budget</h1>
      <p className="mb-6 text-stone-500">Track a shared budget together, in real time.</p>

      {status === 'sent' ? (
        <div className={`${card} p-5`}>
          <p className="font-medium">Check your email</p>
          <p className="mt-1 text-sm text-stone-600">
            We sent a sign-in link to <span className="font-medium">{email.trim()}</span>. Open it on this device.
          </p>
          <button type="button" onClick={() => setStatus('idle')} className="mt-3 text-sm text-emerald-700 hover:underline">
            Use a different email
          </button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void sendLink();
          }}
        >
          <label className="text-sm font-medium text-stone-700" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
          <button type="submit" disabled={status === 'sending'} className={primaryButton}>
            {status === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
          </button>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
      )}
    </div>
  );
}
