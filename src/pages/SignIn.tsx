import { useId, useState } from 'react';
import type { AuthActions } from '../auth/authActions';
import { AuthLayout, FaceIdButton, TextButton } from '../components/AuthLayout';
import { MemberBadge } from '../components/MemberBadge';
import { isInstalled } from '../lib/install';
import type { Person } from '../lib/people';
import { cleanCode, CODE_MIN_LENGTH, codeArrivedWhole } from '../lib/signIn';
import { card, cls, inputClass, primaryButton } from '../lib/ui';

interface Props {
  /** People who have signed in on this device before, newest first. */
  people: Person[];
  actions: AuthActions;
  faceIdAvailable: boolean;
  /** Set when arriving from an invite link: explains the invite and returns to it afterwards. */
  inviteToken?: string;
  linkError?: string | null;
  /** Someone asked for a code on this device in the last hour, so start at the code box. */
  pendingEmail?: string | null;
  /** They went back from the code box, so don't start there next time. */
  onCancelCode?: () => void;
  onForget: (userId: string) => void;
  /** Opened from the home screen. The preview page sets it to show that version. */
  installed?: boolean;
}

type Mode = { kind: 'people' } | { kind: 'email' } | { kind: 'code'; email: string };

/**
 * Signed out on this device. There's no password: enter your email (or tap your name, if you've
 * used this device before) and type the code we email you. After that the device stays signed in.
 * People who set up Face ID on this device can use it instead of a code.
 */
export default function SignIn({
  people,
  actions,
  faceIdAvailable,
  inviteToken,
  linkError,
  pendingEmail,
  onCancelCode,
  onForget,
  installed = isInstalled(),
}: Props) {
  const [mode, setMode] = useState<Mode>(
    pendingEmail ? { kind: 'code', email: pendingEmail } : people.length ? { kind: 'people' } : { kind: 'email' },
  );
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(linkError ?? null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const codeId = useId();

  function go(next: Mode) {
    setMode(next);
    setCode('');
    setError(null);
    setNotice(null);
  }

  async function run(action: () => Promise<void>, onError?: () => void) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      onError?.();
    } finally {
      setBusy(false);
    }
  }

  const sendCode = (address: string) =>
    run(async () => {
      await actions.sendCode(address, { invite: inviteToken });
      go({ kind: 'code', email: address.trim() });
    });
  const verify = (address: string, value: string) => run(() => actions.verifyCode(address, value), () => setCode(''));
  const faceId = () => run(actions.signInWithFaceId);

  // If everyone was removed from the list, fall back to the email box.
  const view: Mode = mode.kind === 'people' && people.length === 0 ? { kind: 'email' } : mode;
  // A new home-screen icon starts signed out, even right after signing in on Safari. Say why.
  const newIcon = installed && !inviteToken && people.length === 0;
  const step = inviteToken && !installed ? 1 : undefined;
  const title = inviteToken ? "You're invited" : newIcon ? 'Sign in to the app' : 'Budget';
  const subtitle = inviteToken
    ? "Start with your email. We'll send you a code to type in here, and that creates your account."
    : newIcon
      ? 'The app has its own sign-in, separate from your browser. You only do this once.'
      : 'Track a shared budget together, in real time.';
  const errorLine = error && <p className="text-sm text-red-600">{error}</p>;

  if (view.kind === 'code') {
    return (
      <AuthLayout title="Check your email" step={step}>
        <p className="text-stone-600">
          We sent a sign-in code to <span className="font-medium text-stone-900">{view.email}</span>. Open the email, then come
          back here and type the code.
        </p>
        {installed && (
          // Links in emails open in the browser, not in the app on the home screen.
          <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
            <span className="font-medium">Use the code, not a link.</span> If the email has a link, tapping it signs in your
            browser instead of this app.
          </p>
        )}
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length < CODE_MIN_LENGTH) setError('Enter the code from the email.');
            else void verify(view.email, code);
          }}
        >
          <label htmlFor={codeId} className="text-sm font-medium text-stone-700">
            Code
          </label>
          <input
            id={codeId}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            autoFocus
            disabled={busy}
            value={code}
            onChange={(e) => {
              const next = cleanCode(e.target.value);
              // A code filled in from Mail or pasted signs in by itself; typed digits wait for the button.
              if (codeArrivedWhole(code, next)) void verify(view.email, next);
              setCode(next);
            }}
            className={cls(inputClass, 'h-14 text-center text-2xl tracking-[0.3em] tabular-nums')}
          />
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? 'Checking…' : 'Sign in'}
          </button>
        </form>
        {errorLine}
        {notice && <p className="text-sm text-emerald-700">{notice}</p>}
        <TextButton
          onClick={() =>
            void run(async () => {
              await actions.sendCode(view.email, { invite: inviteToken });
              setCode('');
              setNotice('We sent a new code. Use the newest email.');
            })
          }
          disabled={busy}
        >
          Didn't get it? Send a new code
        </TextButton>
        <TextButton
          onClick={() => {
            onCancelCode?.();
            go(people.length ? { kind: 'people' } : { kind: 'email' });
          }}
          disabled={busy}
        >
          Back
        </TextButton>
      </AuthLayout>
    );
  }

  if (view.kind === 'people') {
    const anyFaceId = faceIdAvailable && people.some((p) => p.faceId);
    return (
      <AuthLayout title={title} step={step} subtitle={inviteToken ? subtitle : "Who's using the budget?"}>
        <ul className={`${card} divide-y divide-stone-100 overflow-hidden`}>
          {people.map((person) => (
            <li key={person.userId} className="flex items-center">
              <button
                type="button"
                onClick={() => void sendCode(person.email)}
                disabled={editing || busy}
                className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition hover:bg-stone-50 disabled:hover:bg-transparent"
              >
                <MemberBadge name={person.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{person.name}</span>
                  <span className="block truncate text-xs text-stone-500">{person.email}</span>
                </span>
                {!editing && <span className="text-stone-400">›</span>}
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={() => onForget(person.userId)}
                  className="mr-3 rounded-lg px-2.5 py-1 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
        {!editing && (
          <p className="text-center text-xs text-stone-500">
            {busy ? 'Sending a code…' : 'Tap your name and we’ll email you a sign-in code.'}
          </p>
        )}
        {anyFaceId && !editing && <FaceIdButton onClick={() => void faceId()} disabled={busy} />}
        {errorLine}
        <div className="flex justify-between">
          <TextButton onClick={() => go({ kind: 'email' })}>Someone else</TextButton>
          <TextButton onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit list'}</TextButton>
        </div>
        {editing && (
          <p className="text-center text-xs text-stone-500">
            Removing someone only takes their name off this device. Their account and purchases stay.
          </p>
        )}
      </AuthLayout>
    );
  }

  // A new device, or someone not on the list.
  const emailOk = /\S+@\S+\.\S+/.test(email.trim());
  return (
    <AuthLayout title={title} step={step} subtitle={subtitle}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!emailOk) setError('Enter your email address.');
          else void sendCode(email);
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">Email</span>
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
          {newIcon && <span className="text-sm text-stone-500">Already joined a budget? Use the same email.</span>}
        </label>
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? 'Sending…' : 'Email me a sign-in code'}
        </button>
      </form>
      {/* No Face ID button here: on a device without a saved passkey, iPhones answer with a QR code
          for another device, which can't help. Face ID can be turned on in Settings after signing in. */}
      {errorLine}
      <p className="text-sm text-stone-500">No password needed. After you sign in, this device stays signed in.</p>
      {people.length > 0 && <TextButton onClick={() => go({ kind: 'people' })}>Back to the list</TextButton>}
    </AuthLayout>
  );
}
