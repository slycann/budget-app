import { cls } from '../lib/ui';

/** What someone new goes through, in order: sign up, join (or create) a budget, save the app. */
export const SETUP_STEPS = 3;

/** "Step 1 of 3" with a small bar, above the title of each setup screen. */
export function SetupProgress({ step }: { step: number }) {
  return (
    <div className="mb-3">
      <p className="text-sm font-medium text-emerald-700">
        Step {step} of {SETUP_STEPS}
      </p>
      <div aria-hidden className="mt-1.5 flex gap-1.5">
        {Array.from({ length: SETUP_STEPS }, (_, i) => (
          <span key={i} className={cls('h-1 flex-1 rounded-full', i < step ? 'bg-emerald-600' : 'bg-stone-200')} />
        ))}
      </div>
    </div>
  );
}
