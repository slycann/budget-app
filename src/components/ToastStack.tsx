import type { Toast } from '../hooks/useToasts';

/** Notifications pinned to the bottom of the screen. Screen readers announce them politely. */
export function ToastStack({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex flex-col items-center gap-2 px-4"
    >
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          onClick={() => onDismiss(toast.id)}
          className="pointer-events-auto max-w-md rounded-full bg-stone-900 px-4 py-2 text-sm text-white shadow-lg"
        >
          {toast.text}
        </button>
      ))}
    </div>
  );
}
