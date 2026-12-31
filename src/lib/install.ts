// "Install this app": Chrome and Edge (Android, desktop) offer a prompt the page can trigger;
// Safari (iPhone, iPad, Mac) has no prompt, so people use Share → Add to Home Screen instead.

import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

/**
 * Call once at startup: the browser offers the prompt only once per page load, often before any
 * screen that would show an "Install" button exists.
 */
export function listenForInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Keep it for the Install button instead of the browser's own banner.
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

/** Opened from the home screen (or as an installed desktop app), not in a browser tab. */
export function isInstalled(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Route state for "just joined or created a budget": show how to save the app before opening it.
 * It's state rather than an address of its own, so an icon added from that screen opens the budget.
 */
export const SAVE_APP = { saveApp: true };

export type Device = 'iphone' | 'android' | 'computer';

/** Which set of "add to home screen" steps to show. iPads count as iPhones: the steps are the same. */
export function deviceType(ua: string = navigator.userAgent, touchPoints: number = navigator.maxTouchPoints): Device {
  // iPads say they're Macs, but no Mac has a touchscreen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'iphone';
  return /Android/.test(ua) ? 'android' : 'computer';
}

/**
 * A function that shows the browser's install prompt, or null when the browser doesn't offer one.
 * It resolves to whether the person said yes.
 */
export function useInstallPrompt(): (() => Promise<boolean>) | null {
  const event = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => deferred,
  );
  if (!event) return null;
  return async () => {
    await event.prompt();
    const { outcome } = await event.userChoice;
    // The same prompt can't be shown twice.
    deferred = null;
    notify();
    return outcome === 'accepted';
  };
}
