import type { Toast } from '../hooks/useToasts';
import { cls } from '../lib/ui';

/** Notifications pinned to the bottom of the screen. Screen readers announce them politely. Tap one to close it. */
export function ToastStack({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex flex-col items-center gap-2 px-4"
    >
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          onClick={() => onDismiss(toast.id)}
          className={cls(
            'pointer-events-auto max-w-md rounded-2xl px-4 py-2 text-sm text-white shadow-lg',
            toast.kind === 'error' ? 'bg-red-700' : 'bg-stone-900',
          )}
        >
          {toast.text}
        </button>
      ))}
    </div>
  );
}
