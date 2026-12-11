import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { cls } from '../lib/ui';

interface Props {
  /** The page showing: 0 or 1. */
  page: number;
  onChange: (page: number) => void;
  /** Two pages. Each scrolls on its own and keeps its place while the other one shows. */
  pages: [ReactNode, ReactNode];
  /** Names for the buttons underneath. */
  labels: [string, string];
}

const SETTLE_MS = 260;
// Movement before deciding whether a touch is a swipe (sideways) or a scroll (up and down).
const SLOP_PX = 8;
// A touch that sits still this long before moving is a long press (selecting text), not a swipe.
const LONG_PRESS_MS = 350;

/**
 * Two pages side by side. Swiping either way flips to the other page (they wrap around, so there's
 * no wrong direction), following the finger. The buttons underneath do the same for a mouse or a
 * keyboard.
 */
export function SwipePages({ page, onChange, pages, labels }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const pageEls = useRef<(HTMLDivElement | null)[]>([]);
  // `swiped`: the page change came from a finished swipe, which already did the animating.
  const live = useRef({ page, onChange, busy: false, swiped: false, timer: 0 });
  useEffect(() => {
    live.current.onChange = onChange;
  });
  useEffect(() => () => window.clearTimeout(live.current.timer), []);

  // Pages are placed by their classes; inline styles are only for movement in progress.
  function clearStyles() {
    for (const el of pageEls.current) {
      if (el) el.style.transition = el.style.transform = el.style.visibility = '';
    }
  }

  function afterAnimation(then: () => void) {
    live.current.busy = true;
    window.clearTimeout(live.current.timer);
    live.current.timer = window.setTimeout(() => {
      live.current.busy = false;
      then();
    }, SETTLE_MS);
  }

  // Runs before paint whenever the page changes. After a swipe, the new page is already in place,
  // so clearing the inline styles hands over seamlessly. Otherwise (a button), slide it in here.
  useLayoutEffect(() => {
    const prev = live.current.page;
    const swiped = live.current.swiped;
    live.current.page = page;
    live.current.swiped = false;
    clearStyles();
    if (prev === page) return;
    const outgoing = pageEls.current[prev];
    if (outgoing?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    const incoming = pageEls.current[page];
    const width = boxRef.current?.clientWidth ?? 0;
    if (swiped || !outgoing || !incoming || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // The second button is on the right, so its page comes in from the right.
    const from = page > prev ? 1 : -1;
    outgoing.style.visibility = 'visible';
    outgoing.style.transform = 'translateX(0)';
    incoming.style.transform = `translateX(${from * width}px)`;
    void boxRef.current?.offsetWidth; // start the animation from there
    for (const [el, x] of [
      [outgoing, -from * width],
      [incoming, 0],
    ] as const) {
      el.style.transition = `transform ${SETTLE_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`;
      el.style.transform = `translateX(${x}px)`;
    }
    afterAnimation(clearStyles);
  }, [page]);

  // Moves the page showing to `offset` px, with the other page beside it on side `from`
  // (-1 = left, 1 = right).
  function place(offset: number, from: 1 | -1, animate: boolean) {
    const showing = pageEls.current[live.current.page];
    const other = pageEls.current[1 - live.current.page];
    const width = boxRef.current?.clientWidth ?? 0;
    if (!showing || !other) return;
    for (const [el, x] of [
      [showing, offset],
      [other, offset + from * width],
    ] as const) {
      el.style.transition = animate ? `transform ${SETTLE_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)` : 'none';
      el.style.transform = `translateX(${x}px)`;
      el.style.visibility = 'visible';
    }
  }

  // Finishes a swipe: on to the other page, or back where it was.
  function settle(flip: boolean, from: 1 | -1) {
    const width = boxRef.current?.clientWidth ?? 0;
    place(flip ? -from * width : 0, from, true);
    afterAnimation(() => {
      if (!flip) return clearStyles();
      live.current.swiped = true;
      live.current.onChange(1 - live.current.page);
    });
  }

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let start: { x: number; y: number; time: number } | null = null;
    let axis: 'x' | 'y' | null = null;
    let dx = 0;

    const onStart = (e: TouchEvent) => {
      start = null;
      // Sheets (category picker, entry editor) sit inside the pages but aren't part of them.
      if (live.current.busy || e.touches.length !== 1 || (e.target as Element).closest('[data-sheet]')) return;
      const t = e.touches[0];
      start = { x: t.clientX, y: t.clientY, time: e.timeStamp };
      axis = null;
      dx = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!start) return;
      const t = e.touches[0];
      const mx = t.clientX - start.x;
      const my = t.clientY - start.y;
      if (!axis) {
        if (Math.abs(mx) < SLOP_PX && Math.abs(my) < SLOP_PX) return;
        if (e.timeStamp - start.time > LONG_PRESS_MS) {
          start = null;
          return;
        }
        // Mostly sideways, and the browser hasn't started scrolling yet.
        axis = Math.abs(mx) > Math.abs(my) && e.cancelable ? 'x' : 'y';
      }
      if (axis !== 'x') return;
      e.preventDefault();
      dx = mx;
      place(dx, dx > 0 ? -1 : 1, false);
    };
    const onEnd = (e: TouchEvent) => {
      if (!start || axis !== 'x' || dx === 0) {
        start = null;
        return;
      }
      const width = box.clientWidth;
      const speed = Math.abs(dx) / Math.max(1, e.timeStamp - start.time); // px per ms
      const flip = e.type === 'touchend' && (Math.abs(dx) > width * 0.3 || (speed > 0.4 && Math.abs(dx) > 40));
      start = null;
      settle(flip, dx > 0 ? -1 : 1);
    };

    box.addEventListener('touchstart', onStart, { passive: true });
    box.addEventListener('touchmove', onMove, { passive: false });
    box.addEventListener('touchend', onEnd);
    box.addEventListener('touchcancel', onEnd);
    return () => {
      box.removeEventListener('touchstart', onStart);
      box.removeEventListener('touchmove', onMove);
      box.removeEventListener('touchend', onEnd);
      box.removeEventListener('touchcancel', onEnd);
    };
    // settle and place only read refs.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div ref={boxRef} className="relative min-h-0 flex-1 overflow-hidden">
        {pages.map((content, i) => (
          <div
            key={i}
            ref={(el) => {
              pageEls.current[i] = el;
            }}
            role="tabpanel"
            aria-label={labels[i]}
            inert={i !== page}
            className={cls('absolute inset-0 touch-pan-y overflow-y-auto overscroll-contain', i !== page && 'invisible')}
          >
            {content}
          </div>
        ))}
      </div>
      <div
        role="tablist"
        aria-label="Pages"
        className="flex shrink-0 justify-center gap-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={i === page}
            onClick={() => {
              if (!live.current.busy) onChange(i);
            }}
            className={cls(
              'rounded-full px-5 py-2 text-sm font-medium transition',
              i === page ? 'bg-stone-900 text-white' : 'text-stone-500 hover:bg-stone-200/60 hover:text-stone-800',
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
