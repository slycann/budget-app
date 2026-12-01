import { useState } from 'react';
import type { AuthActions } from '../auth/authActions';
import { AuthLayout, FaceIdButton, TextButton } from '../components/AuthLayout';
import { MemberBadge } from '../components/MemberBadge';
import { PinField } from '../components/PinField';
import { isInstalled } from '../lib/install';
import type { Person } from '../lib/people';
import { PIN_LENGTH } from '../lib/pin';
import { card, cls, inputClass, primaryButton } from '../lib/ui';

interface Props {
  /** People who have signed in on this device before, newest first. */
  people: Person[];
  actions: AuthActions;
  faceIdAvailable: boolean;
  /** Set when arriving from an invite link: explains the invite and returns to it afterwards. */
  inviteToken?: string;
  linkError?: string | null;
  onForget: (userId: string) => void;
}

type Mode = { kind: 'people' } | { kind: 'pin'; person: Person } | { kind: 'email' } | { kind: 'sent'; email: string };

/**
 * Signed out on this device. Shows the people who have used it ("Who's using the budget?"):
 * tap your name, then Face ID or your PIN. Anyone else signs in with email + PIN, or gets an
 * emailed link the first time (or after forgetting their PIN) and then chooses a PIN.
 */
export default function SignIn({ people, actions, faceIdAvailable, inviteToken, linkError, onForget }: Props) {
  const [mode, setMode] = useState<Mode>(people.length ? { kind: 'people' } : { kind: 'email' });
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(linkError ?? null);
  const [editing, setEditing] = useState(false);

  function go(next: Mode) {
    setMode(next);
    setPin('');
    setError(null);
  }

  async function run(action: () => Promise<void>, onError?: () => void) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      onError?.();
    } finally {
      setBusy(false);
    }
  }

  const signIn = (address: string, code: string) => run(() => actions.signInWithPin(address, code), () => setPin(''));
  const faceId = () => run(actions.signInWithFaceId);
  const sendLink = (address: string) =>
    run(async () => {
      await actions.sendEmailLink(address, { invite: inviteToken });
      go({ kind: 'sent', email: address.trim() });
    });

  // If everyone was removed from the list, fall back to email + PIN.
  const view: Mode = mode.kind === 'people' && people.length === 0 ? { kind: 'email' } : mode;
  const title = inviteToken ? "You're invited" : 'Budget';
  const subtitle = inviteToken
    ? 'Sign in to join a shared budget. New here? Use the email link below to create your account.'
    : 'Track a shared budget together, in real time.';
  const errorLine = error && <p className="text-sm text-red-600">{error}</p>;

  if (view.kind === 'sent') {
    return (
      <AuthLayout title={title} subtitle={subtitle}>
        <div className={`${card} p-5`}>
          <p className="font-medium">Check your email</p>
          <p className="mt-1 text-sm text-stone-600">
            We sent a link to <span className="font-medium">{view.email}</span>. Open it on this device, then choose your PIN.
          </p>
          {isInstalled() && (
            // Links from email open in the browser, not in the app on the home screen.
            <p className="mt-2 text-sm text-stone-600">
              The link opens in your browser. Choose your PIN there, then come back to this app and sign in with it.
            </p>
          )}
        </div>
        <TextButton onClick={() => go(people.length ? { kind: 'people' } : { kind: 'email' })}>Back</TextButton>
      </AuthLayout>
    );
  }

  if (view.kind === 'pin') {
    const { person } = view;
    return (
      <AuthLayout title={title}>
        <div className="flex items-center gap-3">
          <MemberBadge name={person.name} />
          <div className="min-w-0">
            <p className="truncate font-medium">{person.name}</p>
            <p className="truncate text-sm text-stone-500">{person.email}</p>
          </div>
        </div>
        {person.faceId && faceIdAvailable && <FaceIdButton onClick={() => void faceId()} disabled={busy} />}
        <PinField
          label="Enter your PIN"
          value={pin}
          onChange={setPin}
          onComplete={(code) => void signIn(person.email, code)}
          autoComplete="current-password"
          autoFocus={!(person.faceId && faceIdAvailable)}
          disabled={busy}
        />
        {busy && <p className="text-center text-sm text-stone-500">Checking…</p>}
        {errorLine}
        <TextButton onClick={() => void sendLink(person.email)} disabled={busy}>
          Forgot your PIN? Email me a link
        </TextButton>
        <TextButton onClick={() => go({ kind: 'people' })}>Back</TextButton>
      </AuthLayout>
    );
  }

  if (view.kind === 'people') {
    return (
      <AuthLayout title={title} subtitle={inviteToken ? subtitle : "Who's using the budget?"}>
        <ul className={`${card} divide-y divide-stone-100 overflow-hidden`}>
          {people.map((person) => (
            <li key={person.userId} className="flex items-center">
              <button
                type="button"
                onClick={() => go({ kind: 'pin', person })}
                disabled={editing}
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
        {faceIdAvailable && people.some((p) => p.faceId) && !editing && (
          <FaceIdButton onClick={() => void faceId()} disabled={busy} />
        )}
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

  // Email + PIN, for a new device or someone not on the list.
  const emailOk = /\S+@\S+\.\S+/.test(email.trim());
  return (
    <AuthLayout title={title} subtitle={subtitle}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!emailOk) setError('Enter your email address.');
          else if (pin.length !== PIN_LENGTH) setError(`Enter your ${PIN_LENGTH}-digit PIN.`);
          else void signIn(email, pin);
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">Email</span>
          <input
            type="email"
            required
            autoComplete="username"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </label>
        <PinField label="PIN" value={pin} onChange={setPin} autoComplete="current-password" disabled={busy} />
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      {/* No Face ID button here: on a device without a saved passkey, iPhones answer with a QR code
          for another device, which can't help. Face ID is offered after choosing a PIN instead. */}
      {errorLine}
      <div className={cls(card, 'flex flex-col gap-2 p-4')}>
        <p className="text-sm text-stone-600">
          <span className="font-medium text-stone-800">No PIN yet, or forgot it?</span> Enter your email above and we'll send
          you a link. Open it on this device, then choose a PIN (and turn on Face ID if you like).
        </p>
        <button
          type="button"
          onClick={() => (emailOk ? void sendLink(email) : setError('Enter your email address first.'))}
          disabled={busy}
          className="self-start text-sm font-medium text-emerald-700 hover:underline disabled:opacity-50"
        >
          Email me a sign-in link
        </button>
      </div>
      {people.length > 0 && <TextButton onClick={() => go({ kind: 'people' })}>Back to the list</TextButton>}
    </AuthLayout>
  );
}
