import type { ReactNode } from 'react';
import type { Device } from '../lib/install';
import { appName } from '../lib/version';

const Strong = ({ children }: { children: ReactNode }) => <span className="font-medium text-stone-900">{children}</span>;

/** The share symbol iPhones use: a box with an arrow pointing up. */
function ShareIcon() {
  return (
    <svg
      role="img"
      aria-label="the Share symbol"
      viewBox="0 0 24 24"
      className="mx-0.5 inline size-4 align-[-0.15em]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 15V3M8 6.5 12 3l4 3.5M8 10H5v11h14V10h-3" />
    </svg>
  );
}

/** Safari's page menu: three lines, the last one shorter. */
function MenuIcon() {
  return (
    <svg
      role="img"
      aria-label="three lines"
      viewBox="0 0 24 24"
      className="mx-0.5 inline size-4 align-[-0.15em]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  );
}

// Checked against Apple's and Google's help pages in December 2026:
// https://support.apple.com/guide/iphone/iphea86e5236/ios and https://support.google.com/chrome/answer/9658361
const STEPS: Record<Exclude<Device, 'computer'>, ReactNode[]> = {
  iphone: [
    <>
      In Safari, tap the menu <MenuIcon /> (or •••) by the address, then <Strong>Share</Strong>. If you see <ShareIcon /> on
      the screen already, tap that instead.
    </>,
    <>
      Scroll down and tap <Strong>Add to Home Screen</Strong>.
    </>,
    <>
      Leave <Strong>Open as Web App</Strong> on and tap <Strong>Add</Strong>.
    </>,
    <>
      Open the new <Strong>{appName}</Strong> icon and sign in once more, with the same email and a new code. The icon is
      separate from Safari, so it needs its own sign-in.
    </>,
  ],
  android: [
    <>
      In Chrome, tap <Strong>⋮</Strong> next to the address, then <Strong>Install</Strong> or{' '}
      <Strong>Add to Home screen</Strong>.
    </>,
    <>
      Open the new <Strong>{appName}</Strong> icon. If it asks you to sign in, use the same email and a new code.
    </>,
  ],
};

/** How to put the app on the home screen, one numbered step at a time, for the device it's shown on. */
export function InstallSteps({ device }: { device: Device }) {
  if (device === 'computer') {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-stone-600">
          On your phone, open <Strong>{(window.location.host + import.meta.env.BASE_URL).replace(/\/$/, '')}</Strong>, then:
        </p>
        <h4 className="text-sm font-medium">iPhone or iPad</h4>
        <InstallSteps device="iphone" />
        <h4 className="text-sm font-medium">Android</h4>
        <InstallSteps device="android" />
      </div>
    );
  }
  return (
    <ol className="flex flex-col gap-3 text-sm text-stone-600">
      {STEPS[device].map((step, i) => (
        <li key={i} className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-semibold text-emerald-700">
            {i + 1}
          </span>
          <span className="pt-0.5">{step}</span>
        </li>
      ))}
    </ol>
  );
}
