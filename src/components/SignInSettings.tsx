import { useState } from 'react';
import { useAuthActions, useFaceIdAvailable } from '../auth/authActions';
import { useSession } from '../auth/sessionContext';
import { readPeople, setFaceId } from '../lib/people';

/**
 * "Your sign-in" in Settings: Face ID for this device. There's no password; this device stays
 * signed in. Face ID only matters after signing out, to sign back in without an emailed code.
 */
export function SignInSettings() {
  const { session } = useSession();
  const actions = useAuthActions();
  const faceIdAvailable = useFaceIdAvailable();
  const userId = session?.user.id ?? '';
  const [faceIdOn, setFaceIdOn] = useState(() => readPeople().some((p) => p.userId === userId && p.faceId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function turnOn() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await actions.turnOnFaceId();
      setFaceIdOn(true);
      setNotice('Face ID is on. If you sign out, you can sign back in with a glance.');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-2 border-t border-stone-100 pt-4">
      <h3 className="font-medium">Your sign-in</h3>
      <p className="text-sm text-stone-600">
        This device stays signed in, so the app opens straight to your budget. On a new device, sign in with a code we
        email you.
      </p>
      {faceIdAvailable && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-stone-600">
            {faceIdOn ? 'Face ID is on for signing back in' : 'Face ID for signing back in'}
          </span>
          {faceIdOn ? (
            <button
              type="button"
              onClick={() => {
                setFaceId(userId, false);
                setFaceIdOn(false);
                setNotice('Face ID is off. If you sign out, sign back in with an emailed code.');
              }}
              className="text-sm font-medium text-stone-600 hover:underline"
            >
              Turn off
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void turnOn()}
              className="text-sm font-medium text-emerald-700 hover:underline disabled:opacity-50"
            >
              Turn on
            </button>
          )}
        </div>
      )}
      {notice && <p className="text-sm text-emerald-700">{notice}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
