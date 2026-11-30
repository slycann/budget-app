import { useState } from 'react';
import type { AuthActions } from '../auth/authActions';
import { AuthLayout, FaceIdButton, TextButton } from '../components/AuthLayout';
import { MemberBadge } from '../components/MemberBadge';
import { PinField } from '../components/PinField';
import { card } from '../lib/ui';

interface Props {
  name: string;
  email: string;
  /** Face ID was set up for this person on this device. */
  faceId: boolean;
  faceIdAvailable: boolean;
  actions: AuthActions;
}

/** Shown each time the app opens (and after a while in the background): Face ID or PIN to continue. */
export default function LockScreen({ name, email, faceId, faceIdAvailable, actions }: Props) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);
  const canFaceId = faceId && faceIdAvailable;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPin('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={`Welcome back, ${name}`}>
      <div className="flex items-center gap-3 text-sm text-stone-500">
        <MemberBadge name={name} />
        <span className="truncate">{email}</span>
      </div>
      {canFaceId && <FaceIdButton label="Unlock with Face ID" onClick={() => void run(actions.signInWithFaceId)} disabled={busy} />}
      <PinField
        label={canFaceId ? 'Or enter your PIN' : 'Enter your PIN'}
        value={pin}
        onChange={setPin}
        onComplete={(code) => void run(() => actions.signInWithPin(email, code))}
        autoComplete="current-password"
        autoFocus={!canFaceId}
        disabled={busy}
      />
      {busy && <p className="text-center text-sm text-stone-500">Checking…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {linkSent ? (
        <p className={`${card} p-4 text-sm text-stone-600`}>
          We emailed a link to <span className="font-medium">{email}</span>. Open it on this device to choose a new PIN.
        </p>
      ) : (
        <TextButton
          onClick={() =>
            void run(async () => {
              await actions.sendEmailLink(email);
              setLinkSent(true);
            })
          }
          disabled={busy}
        >
          Forgot your PIN? Email me a link
        </TextButton>
      )}
      <TextButton onClick={() => void run(actions.switchPerson)} disabled={busy}>
        Not {name}? Switch person
      </TextButton>
    </AuthLayout>
  );
}
