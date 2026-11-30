import { useState } from 'react';
import { useAuthActions, useFaceIdAvailable } from '../auth/authActions';
import { useSession } from '../auth/sessionContext';
import { readPeople, setFaceId } from '../lib/people';
import { PIN_LENGTH, pinProblem } from '../lib/pin';
import { primaryButton, secondaryButton } from '../lib/ui';
import { PinField } from './PinField';

/** "Your sign-in" in the members sheet: change your PIN, and turn Face ID on or off for this device. */
export function SignInSettings() {
  const { session } = useSession();
  const actions = useAuthActions();
  const faceIdAvailable = useFaceIdAvailable();
  const userId = session?.user.id ?? '';
  const [faceIdOn, setFaceIdOn] = useState(() => readPeople().some((p) => p.userId === userId && p.faceId));
  const [changing, setChanging] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function run(action: () => Promise<void>, success: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function changePin() {
    if (current.length !== PIN_LENGTH) return setError(`Enter your current ${PIN_LENGTH}-digit PIN.`);
    const problem = pinProblem(next);
    if (problem) return setError(problem);
    if (next !== again) return setError("The new PINs don't match.");
    void run(async () => {
      await actions.checkPin(current);
      await actions.savePin(next);
      setChanging(false);
      setCurrent('');
      setNext('');
      setAgain('');
    }, 'PIN changed.');
  }

  return (
    <section className="flex flex-col gap-3 border-t border-stone-100 pt-4">
      <h3 className="font-medium">Your sign-in</h3>

      {changing ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            changePin();
          }}
        >
          <PinField label="Current PIN" value={current} onChange={setCurrent} autoComplete="current-password" autoFocus />
          <PinField label="New PIN" value={next} onChange={setNext} autoComplete="new-password" />
          <PinField label="New PIN again" value={again} onChange={setAgain} autoComplete="new-password" />
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? 'Saving…' : 'Save PIN'}
            </button>
            <button type="button" onClick={() => setChanging(false)} disabled={busy} className={secondaryButton}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-stone-600">PIN</span>
          <button
            type="button"
            onClick={() => {
              setChanging(true);
              setError(null);
              setNotice(null);
            }}
            className="text-sm font-medium text-emerald-700 hover:underline"
          >
            Change PIN
          </button>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-stone-600">
          {!faceIdAvailable ? "Face ID isn't available in this browser" : faceIdOn ? 'Face ID is on for this device' : 'Face ID is off'}
        </span>
        {faceIdAvailable &&
          (faceIdOn ? (
            <button
              type="button"
              onClick={() => {
                setFaceId(userId, false);
                setFaceIdOn(false);
                setNotice('Face ID is off. You will use your PIN on this device.');
              }}
              className="text-sm font-medium text-stone-600 hover:underline"
            >
              Turn off
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await actions.turnOnFaceId();
                  setFaceIdOn(true);
                }, 'Face ID is on. Next time, unlock with a glance.')
              }
              className="text-sm font-medium text-emerald-700 hover:underline disabled:opacity-50"
            >
              Turn on
            </button>
          ))}
      </div>

      {notice && <p className="text-sm text-emerald-700">{notice}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
