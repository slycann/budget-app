import { useState } from 'react';
import type { AuthActions } from '../auth/authActions';
import type { Person } from '../lib/people';
import { authErrorMessage } from '../lib/pin';
import { cls } from '../lib/ui';
import LockScreen from './LockScreen';
import SetPin from './SetPin';
import SignIn from './SignIn';

// Dev-only page (/preview/sign-in on the dev site, never in production) that shows the sign-in
// screens with made-up people and fake actions. Nothing here talks to Supabase.
// The PIN 246810 "works"; any other PIN shows the wrong-PIN message.

const DEMO_PIN = '246810';
const PEOPLE: Person[] = [
  { userId: 'a', email: 'alex@example.com', name: 'Alex', faceId: true, lastUsed: 2 },
  { userId: 'b', email: 'blair@example.com', name: 'Blair', faceId: false, lastUsed: 1 },
];

const SCREENS = {
  list: 'Who is this?',
  'new-device': 'New device',
  invite: 'Invite link',
  'link-error': 'Expired link',
  locked: 'Locked',
  'locked-face-id': 'Locked + Face ID',
  'set-pin': 'Choose PIN',
  'reset-pin': 'Forgot PIN',
} as const;
type Screen = keyof typeof SCREENS;

const wait = () => new Promise((resolve) => setTimeout(resolve, 500));

function isScreen(value: string | null): value is Screen {
  return value !== null && value in SCREENS;
}

export default function SignInPreview() {
  // ?screen=locked etc. opens a screen directly.
  const [screen, setScreen] = useState<Screen>(() => {
    const requested = new URLSearchParams(window.location.search).get('screen');
    return isScreen(requested) ? requested : 'list';
  });
  const [people, setPeople] = useState(PEOPLE);
  const [log, setLog] = useState('Try the buttons. The PIN 246810 works; others fail.');
  const [run, setRun] = useState(0); // remounts the screen after "signing in"

  const done = (text: string) => {
    setLog(`✓ ${text}`);
    setRun((n) => n + 1);
  };

  const actions: AuthActions = {
    async signInWithPin(email, pin) {
      await wait();
      if (pin !== DEMO_PIN) throw new Error(authErrorMessage({ code: 'invalid_credentials' }));
      done(`Would open the budget as ${email}`);
    },
    async signInWithFaceId() {
      await wait();
      // No remount here: the lock screen starts Face ID on its own, so remounting would loop.
      setLog('✓ Would open the budget after Face ID');
    },
    async sendEmailLink(email) {
      await wait();
      setLog(`✓ Would email a sign-in link to ${email}`);
    },
    async checkPin(pin) {
      await wait();
      if (pin !== DEMO_PIN) throw new Error(authErrorMessage({ code: 'invalid_credentials' }));
    },
    async savePin(pin) {
      await wait();
      setLog(`✓ Would save the PIN ${pin}`);
    },
    async turnOnFaceId() {
      await wait();
      setLog('✓ Would set up Face ID');
    },
    async switchPerson() {
      await wait();
      setScreen('list');
      setLog('✓ Signed out on this device');
    },
  };

  const shared = { actions, faceIdAvailable: true };
  const key = `${screen}-${run}`;
  let body;
  switch (screen) {
    case 'list':
    case 'new-device':
    case 'invite':
    case 'link-error':
      body = (
        <SignIn
          key={key}
          {...shared}
          people={screen === 'list' ? people : []}
          inviteToken={screen === 'invite' ? 'demo' : undefined}
          linkError={screen === 'link-error' ? 'That sign-in link has expired or was already used. Ask for a new one below.' : null}
          onForget={(id) => setPeople((list) => list.filter((p) => p.userId !== id))}
        />
      );
      break;
    case 'locked':
    case 'locked-face-id':
      body = <LockScreen key={key} {...shared} name="Alex" email="alex@example.com" faceId={screen === 'locked-face-id'} />;
      break;
    case 'set-pin':
    case 'reset-pin':
      body = (
        <SetPin
          key={key}
          {...shared}
          email="alex@example.com"
          reset={screen === 'reset-pin'}
          faceIdOn={false}
          onStart={() => {}}
          onDone={() => done('Would open the budget')}
        />
      );
      break;
  }

  return (
    <div>
      <nav className="flex flex-wrap gap-1.5 border-b border-stone-200 bg-white p-3 text-sm">
        {(Object.keys(SCREENS) as Screen[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setScreen(s);
              setPeople(PEOPLE);
              setRun((n) => n + 1);
            }}
            className={cls('rounded-lg px-2.5 py-1', s === screen ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700')}
          >
            {SCREENS[s]}
          </button>
        ))}
        <p className="w-full pt-1 text-xs text-stone-500" role="status">
          {log}
        </p>
      </nav>
      {body}
    </div>
  );
}
