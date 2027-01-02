import { useEffect, useMemo, useState } from 'react';
import { devicePushSupport, fetchPushKey, isPushOn, sendTestPush, turnPushOff, turnPushOn } from '../lib/push';

export type PushStatus = 'checking' | 'off' | 'on' | 'blocked' | 'install' | 'no';

/** What the Notifications setting can do. The preview page passes a made-up version. */
export interface PushControls {
  status: PushStatus;
  /** These throw an Error with a message that's ready to show. */
  turnOn: () => Promise<void>;
  turnOff: () => Promise<void>;
  sendTest: () => Promise<void>;
}

export function usePush(userId: string): PushControls {
  const [status, setStatus] = useState<PushStatus>(() => {
    const support = devicePushSupport();
    if (support !== 'yes') return support;
    return Notification.permission === 'denied' ? 'blocked' : 'checking';
  });
  // Fetched before the tap: iPhones only allow turning notifications on right after one.
  const [key, setKey] = useState<Promise<Uint8Array<ArrayBuffer>> | null>(null);

  useEffect(() => {
    if (devicePushSupport() !== 'yes' || Notification.permission === 'denied') return;
    let active = true;
    void isPushOn(userId)
      .catch(() => false)
      .then((on) => {
        if (!active) return;
        setStatus(on ? 'on' : 'off');
        if (on) return;
        const fetched = fetchPushKey();
        fetched.catch(() => {}); // shown when they tap, not before
        setKey(fetched);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  return useMemo<PushControls>(
    () => ({
      status,
      async turnOn() {
        let ready: Uint8Array<ArrayBuffer>;
        try {
          ready = await (key ?? fetchPushKey());
        } catch (e) {
          setKey(null); // try again on the next tap
          throw e;
        }
        if (await turnPushOn(userId, ready)) setStatus('on');
        else if (Notification.permission === 'denied') setStatus('blocked');
        else throw new Error("Notifications weren't allowed. Tap Turn on to be asked again.");
      },
      async turnOff() {
        await turnPushOff();
        setStatus('off');
      },
      sendTest: () => sendTestPush(userId),
    }),
    [status, key, userId],
  );
}
