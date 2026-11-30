import { useState } from 'react';
import { VersionTag } from '../components/VersionTag';
import { signInRedirect } from '../lib/invites';
import { supabase } from '../lib/supabase';
import { card, inputClass, primaryButton } from '../lib/ui';

/** Magic-link sign-in. With an invite token, it explains the invite and returns to it afterwards. */
export default function Login({ inviteToken }: { inviteToken?: string }) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function sendLink() {
    setStatus('sending');
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: signInRedirect(window.location.origin, import.meta.env.BASE_URL, inviteToken) },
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
      {inviteToken ? (
        <>
          <h1 className="mb-1 text-2xl font-semibold">You're invited</h1>
          <p className="mb-6 text-stone-500">Sign in to join a shared budget. New here? The same link creates your account.</p>
        </>
      ) : (
        <>
          <h1 className="mb-1 text-2xl font-semibold">Budget</h1>
          <p className="mb-6 text-stone-500">Track a shared budget together, in real time.</p>
        </>
      )}

      {status === 'sent' ? (
        <div className={`${card} p-5`}>
          <p className="font-medium">Check your email</p>
          <p className="mt-1 text-sm text-stone-600">
            We sent a sign-in link to <span className="font-medium">{email.trim()}</span>. Click it to finish signing in.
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
      <div className="mt-8">
        <VersionTag />
      </div>
    </div>
  );
}
