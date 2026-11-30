import { useEffect, useState } from 'react';
import type { AuthActions } from '../auth/authActions';
import { AuthLayout, FaceIdButton, TextButton } from '../components/AuthLayout';
import { PinField } from '../components/PinField';
import { pinProblem } from '../lib/pin';
import { secondaryButton } from '../lib/ui';

interface Props {
  email: string;
  /** Already had a PIN (arrived from a "forgot PIN" link). */
  reset: boolean;
  faceIdAvailable: boolean;
  /** Face ID is already set up on this device, so don't offer it again. */
  faceIdOn: boolean;
  actions: AuthActions;
  onStart: () => void;
  onDone: () => void;
}

type Step = 'choose' | 'confirm' | 'saving' | 'face-id';

/** Choose a PIN (type it twice), then optionally turn on Face ID for this device. */
export default function SetPin({ email, reset, faceIdAvailable, faceIdOn, actions, onStart, onDone }: Props) {
  const [step, setStep] = useState<Step>('choose');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Keeps this screen up until the end, even after the PIN is saved (see SessionProvider).
  useEffect(onStart, [onStart]);

  function choose(pin: string) {
    const problem = pinProblem(pin);
    if (problem) {
      setError(problem);
      setFirst('');
      return;
    }
    setError(null);
    setStep('confirm');
  }

  async function confirm(pin: string) {
    if (pin !== first) {
      setError("Those didn't match. Choose your PIN again.");
      setFirst('');
      setSecond('');
      setStep('choose');
      return;
    }
    setStep('saving');
    setError(null);
    try {
      await actions.savePin(pin);
      if (faceIdAvailable && !faceIdOn) setStep('face-id');
      else onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setFirst('');
      setSecond('');
      setStep('choose');
    }
  }

  async function turnOnFaceId() {
    setBusy(true);
    setError(null);
    try {
      await actions.turnOnFaceId();
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  if (step === 'face-id') {
    return (
      <AuthLayout title="Use Face ID?" subtitle="Your PIN is saved. Next time, just look at your phone instead of typing it.">
        <FaceIdButton label="Turn on Face ID" onClick={() => void turnOnFaceId()} disabled={busy} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="button" onClick={onDone} disabled={busy} className={secondaryButton}>
          Not now
        </button>
        <p className="text-center text-xs text-stone-500">You can turn it on or off later under 👥 Members.</p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={reset ? 'Choose a new PIN' : 'Choose a PIN'}
      subtitle={
        reset
          ? 'Pick 6 digits you will remember.'
          : 'You will use these 6 digits to open the budget. On a new phone or computer, you sign in with your email and this PIN.'
      }
    >
      {step === 'choose' ? (
        <PinField key="choose" label="New PIN" value={first} onChange={setFirst} onComplete={choose} autoComplete="new-password" autoFocus />
      ) : (
        <PinField
          key="confirm"
          label="Enter it again"
          value={second}
          onChange={setSecond}
          onComplete={(pin) => void confirm(pin)}
          autoComplete="new-password"
          autoFocus
          disabled={step === 'saving'}
        />
      )}
      {step === 'saving' && <p className="text-center text-sm text-stone-500">Saving…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-center text-sm text-stone-500">Signed in as {email}</p>
      <TextButton onClick={() => void actions.switchPerson()}>Not you? Sign out</TextButton>
    </AuthLayout>
  );
}
