import { useCallback, useEffect, useRef, useState } from 'react';

export interface Toast {
  id: number;
  text: string;
  /** Errors are red and stay up a little longer. */
  kind: 'info' | 'error';
}

const VISIBLE_MS = { info: 4000, error: 7000 };
const MAX_TOASTS = 3;

/** Short-lived notifications, newest last. Each disappears after a few seconds. */
export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (text: string, kind: Toast['kind'] = 'info') => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-(MAX_TOASTS - 1)), { id, text, kind }]);
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        dismiss(id);
      }, VISIBLE_MS[kind]);
      timers.current.add(timer);
    },
    [dismiss],
  );

  return { toasts, push, dismiss };
}
