import { useEffect, useId, type ReactNode } from 'react';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

// Open sheets, oldest first, so Escape closes only the top one when a sheet opens over another.
const openSheets: string[] = [];

/** A bottom sheet on phones and a centered dialog on wider screens. Escape or a backdrop tap closes it. */
export function Sheet({ title, onClose, children }: Props) {
  const titleId = useId();

  useEffect(() => {
    openSheets.push(titleId);
    return () => {
      openSheets.splice(openSheets.indexOf(titleId), 1);
    };
  }, [titleId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openSheets.at(-1) === titleId) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, titleId]);

  return (
    <div
      data-sheet // SwipePages ignores touches in here
      className="fixed inset-0 z-10 flex items-end justify-center bg-stone-900/30 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[min(90dvh,calc(100dvh_-_var(--top-clear)_-_0.5rem))] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}
