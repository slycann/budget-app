import { useState } from 'react';
import { usePush, type PushControls } from '../hooks/usePush';
import { appName } from '../lib/version';

/** "Notifications" in Settings: whether this device hears about what other people add. */
export function NotificationSettings({ userId }: { userId: string }) {
  return <NotificationSection push={usePush(userId)} />;
}

export function NotificationSection({ push }: { push: PushControls }) {
  const { status } = push;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function run(action: () => Promise<void>, done: string | null) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(done);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-2 border-t border-stone-100 pt-4">
      <h3 className="font-medium">Notifications</h3>
      <p className="text-sm text-stone-600">
        Get a notification when someone else adds a purchase or planned cost, even when the app is closed.
      </p>
      {status === 'install' && (
        <p className="text-sm text-stone-600">
          On an iPhone, this only works from the <b>{appName}</b> icon on your home screen. Open the app from there and come
          back to this setting. If you already did, delete the icon and add it again: older icons can't get notifications.
        </p>
      )}
      {status === 'no' && <p className="text-sm text-stone-600">This browser can't show notifications.</p>}
      {status === 'blocked' && (
        <p className="text-sm text-stone-600">
          They're turned off for <b>{appName}</b> in this device's own settings. On an iPhone, open the Settings app, tap{' '}
          <b>Notifications</b>, then <b>{appName}</b>, and turn on <b>Allow Notifications</b>. Then reopen this app.
        </p>
      )}
      {(status === 'on' || status === 'off' || status === 'checking') && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-stone-600">{status === 'on' ? 'On for this device' : 'Off for this device'}</span>
          {status === 'on' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(push.turnOff, null)}
              className="text-sm font-medium text-stone-600 hover:underline disabled:opacity-50"
            >
              Turn off
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || status === 'checking'}
              onClick={() => void run(push.turnOn, null)}
              className="text-sm font-medium text-emerald-700 hover:underline disabled:opacity-50"
            >
              Turn on
            </button>
          )}
        </div>
      )}
      {status === 'on' && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(push.sendTest, 'Sent. It should arrive in a few seconds.')}
          className="self-start text-sm font-medium text-emerald-700 hover:underline disabled:opacity-50"
        >
          Send a test notification
        </button>
      )}
      {notice && <p className="text-sm text-emerald-700">{notice}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
