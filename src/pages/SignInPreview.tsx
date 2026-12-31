import { useState } from 'react';
import type { AuthActions } from '../auth/authActions';
import type { Device } from '../lib/install';
import type { Person } from '../lib/people';
import { authErrorMessage } from '../lib/signIn';
import { cls } from '../lib/ui';
import SaveApp from './SaveApp';
import SignIn from './SignIn';

// Dev-only page (/preview/sign-in on the dev site, never in production) that shows the sign-in
// and "save the app" screens with made-up people and fake actions. Nothing here talks to Supabase.
// The code 246810 "works"; any other code shows the wrong-code message.

const DEMO_CODE = '246810';
const PEOPLE: Person[] = [
  { userId: 'a', email: 'alex@example.com', name: 'Alex', faceId: true, lastUsed: 2 },
  { userId: 'b', email: 'blair@example.com', name: 'Blair', faceId: false, lastUsed: 1 },
];

const SCREENS = {
  list: 'Who is this?',
  'new-device': 'New device',
  invite: 'Invite link',
  'link-error': 'Expired link',
  installed: 'New app icon',
  'save-iphone': 'Save app: iPhone',
  'save-android': 'Save app: Android',
  'save-computer': 'Save app: computer',
} as const;
type Screen = keyof typeof SCREENS;

const SAVE_PAGES: Partial<Record<Screen, Device>> = {
  'save-iphone': 'iphone',
  'save-android': 'android',
  'save-computer': 'computer',
};

const wait = () => new Promise((resolve) => setTimeout(resolve, 500));

function isScreen(value: string | null): value is Screen {
  return value !== null && value in SCREENS;
}

export default function SignInPreview() {
  // ?screen=new-device etc. opens a screen directly.
  const [screen, setScreen] = useState<Screen>(() => {
    const requested = new URLSearchParams(window.location.search).get('screen');
    return isScreen(requested) ? requested : 'list';
  });
  const [people, setPeople] = useState(PEOPLE);
  const [log, setLog] = useState('Try the buttons. The code 246810 works; others fail.');
  const [run, setRun] = useState(0); // remounts the screen after "signing in"

  const savePage = SAVE_PAGES[screen];

  const done = (text: string) => {
    setLog(`✓ ${text}`);
    setRun((n) => n + 1);
  };

  const actions: AuthActions = {
    async sendCode(email) {
      await wait();
      setLog(`✓ Would email a sign-in code to ${email}`);
    },
    async verifyCode(email, code) {
      await wait();
      if (code !== DEMO_CODE) throw new Error(authErrorMessage({ code: 'otp_expired' }));
      done(`Would open the budget as ${email}`);
    },
    async signInWithFaceId() {
      await wait();
      done('Would open the budget after Face ID');
    },
    async turnOnFaceId() {
      await wait();
      setLog('✓ Would set up Face ID');
    },
  };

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
      {savePage ? (
        <SaveApp householdName="Our budget" device={savePage} onDone={() => setLog('✓ Would open the budget')} />
      ) : (
        <SignIn
          key={`${screen}-${run}`}
          actions={actions}
          faceIdAvailable
          people={screen === 'list' ? people : []}
          inviteToken={screen === 'invite' ? 'demo' : undefined}
          linkError={screen === 'link-error' ? 'That sign-in link has expired or was already used. Ask for a code below instead.' : null}
          installed={screen === 'installed'}
          onForget={(id) => setPeople((list) => list.filter((p) => p.userId !== id))}
        />
      )}
    </div>
  );
}
