import type { Toast } from '../hooks/useToasts';
import { cls } from '../lib/ui';

/**
 * Notifications near the bottom of the screen, just above the dashboard's Add / Budget buttons.
 * Screen readers announce them politely. Tap one to close it.
 */
export function ToastStack({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+3.25rem)] z-20 flex flex-col items-center gap-2 px-4"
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
