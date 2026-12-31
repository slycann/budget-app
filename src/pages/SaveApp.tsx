import { useState } from 'react';
import { InstallSteps } from '../components/InstallSteps';
import { SETUP_STEPS, SetupProgress } from '../components/SetupProgress';
import { deviceType, useInstallPrompt, type Device } from '../lib/install';
import { card, primaryButton, secondaryButton } from '../lib/ui';
import { appName } from '../lib/version';

interface Props {
  householdName: string;
  onDone: () => void;
  /** Set by the preview page to show another device's steps. */
  device?: Device;
}

/** The last setup step, right after joining or creating a budget in a browser: put the app on the home screen. */
export default function SaveApp({ householdName, onDone, device = deviceType() }: Props) {
  const install = useInstallPrompt();
  const [added, setAdded] = useState(false);

  return (
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center p-6">
      <SetupProgress step={SETUP_STEPS} />
      <h1 className="text-2xl font-semibold">Save it to your home screen</h1>
      <p className="mb-6 mt-1 text-stone-500">
        You're in “{householdName}”. Save Budget as an app, and from then on it opens straight to your budget.
      </p>
      <div className="flex flex-col gap-4">
        {added ? (
          <p className={`${card} p-4 text-sm text-stone-600`}>
            {appName} is being added to your home screen. Next time, open it from there.
          </p>
        ) : install && device !== 'computer' ? (
          <button type="button" onClick={() => void install().then(setAdded)} className={primaryButton}>
            Install the app
          </button>
        ) : (
          <div className={`${card} p-4`}>
            <InstallSteps device={device} />
          </div>
        )}
        <button type="button" onClick={onDone} className={secondaryButton}>
          Go to my budget
        </button>
        <p className="text-center text-xs text-stone-500">Not now? These steps are always under ⚙️ Settings.</p>
      </div>
    </div>
  );
}
