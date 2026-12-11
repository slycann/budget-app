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

/** A function that shows the browser's install prompt, or null when the browser doesn't offer one. */
export function useInstallPrompt(): (() => Promise<void>) | null {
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
    // The same prompt can't be shown twice.
    deferred = null;
    notify();
  };
}
