// Phone notifications on this device (Web Push). The database keeps the device's push address and the
// `notify` Edge Function sends to it; public/push-sw.js shows what arrives.

import { deviceType, isInstalled, type Device } from './install';
import { supabase, toError } from './supabase';

/** Who turned notifications on here. Kept per site, because dev and production share storage. */
const KEY = `budget.push.v1:${import.meta.env.BASE_URL}`;

/** 'install': an iPhone that could do it, but only from the home-screen icon. */
export type PushSupport = 'yes' | 'install' | 'no';

export function pushSupport(hasPush: boolean, device: Device, installed: boolean): PushSupport {
  if (hasPush) return 'yes';
  return device === 'iphone' && !installed ? 'install' : 'no';
}

export function devicePushSupport(): PushSupport {
  const hasPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  return pushSupport(hasPush, deviceType(), isInstalled());
}

/** The browser wants the server's public key as bytes. */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(base64url.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
}

function readOwner(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function writeOwner(userId: string | null): void {
  try {
    if (userId) localStorage.setItem(KEY, userId);
    else localStorage.removeItem(KEY);
  } catch {
    // Private browsing: notifications just won't be remembered here.
  }
}

/** This site's own service worker. (A page under /dev/ can otherwise be given production's.) */
async function registration(): Promise<ServiceWorkerRegistration | null> {
  const scope = new URL(import.meta.env.BASE_URL, window.location.origin).href;
  const found = await navigator.serviceWorker.getRegistration(scope);
  return found?.scope === scope && found.active ? found : null;
}

export async function fetchPushKey(): Promise<Uint8Array<ArrayBuffer>> {
  const { data, error } = await supabase.functions.invoke<{ public_key: string }>('notify', { method: 'GET' });
  if (error || !data?.public_key) throw new Error("Couldn't reach the server. Check your connection and try again.");
  return keyBytes(data.public_key);
}

async function save(subscription: PushSubscription): Promise<void> {
  const { endpoint, keys } = subscription.toJSON();
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: endpoint,
    p_p256dh: keys?.p256dh,
    p_auth: keys?.auth,
  });
  if (error) throw toError(error);
}

async function subscribe(reg: ServiceWorkerRegistration, key: Uint8Array<ArrayBuffer>): Promise<PushSubscription> {
  const options = { userVisibleOnly: true, applicationServerKey: key };
  try {
    return await reg.pushManager.subscribe(options);
  } catch (e) {
    // Left over from a different server key: start again.
    const old = await reg.pushManager.getSubscription();
    if (!old) throw e;
    await old.unsubscribe();
    return reg.pushManager.subscribe(options);
  }
}

/** Whether notifications are on here, for this person. */
export async function isPushOn(userId: string): Promise<boolean> {
  if (Notification.permission !== 'granted' || readOwner() !== userId) return false;
  return Boolean(await (await registration())?.pushManager.getSubscription());
}

/**
 * Call straight from a tap, with the key already fetched: phones only show the permission question
 * (and only allow subscribing) in response to one. Resolves to false if the person said no.
 */
export async function turnPushOn(userId: string, key: Uint8Array<ArrayBuffer>): Promise<boolean> {
  if ((await Notification.requestPermission()) !== 'granted') return false;
  const reg = await registration();
  if (!reg) throw new Error('The app is still getting ready. Close it, open it again, and try once more.');
  await save(await subscribe(reg, key));
  writeOwner(userId);
  return true;
}

export async function turnPushOff(): Promise<void> {
  writeOwner(null);
  const subscription = await (await registration())?.pushManager.getSubscription();
  if (!subscription) return;
  // Unsubscribing is what stops them, even if the server can't be told right now: the push service
  // then reports this address as gone, and the server forgets it.
  await Promise.allSettled([
    supabase.rpc('delete_push_subscription', { p_endpoint: subscription.endpoint }),
    subscription.unsubscribe(),
  ]);
}

/**
 * On opening the app: phones sometimes replace or drop a device's push address, so save the current
 * one again. If someone else turned notifications on here, stop theirs.
 */
export async function keepPushOn(userId: string): Promise<void> {
  const owner = readOwner();
  if (!owner || devicePushSupport() !== 'yes') return;
  if (owner !== userId) return turnPushOff();
  const reg = await registration();
  if (!reg || Notification.permission !== 'granted') return;
  await save((await reg.pushManager.getSubscription()) ?? (await subscribe(reg, await fetchPushKey())));
}

export async function sendTestPush(userId: string): Promise<void> {
  await keepPushOn(userId); // so the test goes to this device's current address
  const subscription = await (await registration())?.pushManager.getSubscription();
  if (!subscription) throw new Error('Notifications are not on for this device. Turn them off and on again.');
  const { error } = await supabase.rpc('send_test_push', { p_endpoint: subscription.endpoint });
  if (error) throw toError(error);
}
