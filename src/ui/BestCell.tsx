import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { formatSet, type Category, type RepRange } from '../shared/model';
import { RANGE_LABEL, type BestOption } from '../shared/stats';

const HOLD_MS = 350;
const ROW = 44;
const HEAD = 34;
const WIDTH = 250;

interface Open {
  options: BestOption[];
  left: number;
  top: number;
}

const when = (at: number) => {
  const d = new Date(at);
  return d.toLocaleDateString(undefined, d.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { month: 'short', year: 'numeric' });
};

/**
 * The best (or previous) set of a row. A tap fills the row with it. Holding it opens a menu
 * of other sets for as long as the finger stays down: slide onto one and let go to use it,
 * or let go anywhere else to change nothing.
 */
export function BestCell({
  children,
  category,
  unit,
  range,
  options,
  onPick,
  onTap,
}: {
  children: ReactNode;
  category: Category;
  unit: 'kg' | 'lb';
  /** Rep range the menu covers. No menu without one. */
  range: RepRange | undefined;
  options: (range: RepRange) => BestOption[];
  onPick: (range: RepRange, o: BestOption) => void;
  onTap: () => void;
}) {
  const el = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [over, setOver] = useState(-1);
  const held = useRef(false);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const press = (x0: number, y0: number, touch: boolean) => {
    stop.current();
    held.current = false;
    if (!range) return;
    let menu: Open | null = null;
    let at = -1;

    const move = (e: MouseEvent | TouchEvent) => {
      const p = 'touches' in e ? e.touches[0] : e;
      if (!menu) {
        // Moving before the menu opens is a scroll or a swipe on the row.
        if (Math.hypot(p.clientX - x0, p.clientY - y0) > 8) stop.current();
        return;
      }
      // The menu owns the finger now: no scrolling, no swipe to delete.
      if (e.cancelable) e.preventDefault();
      e.stopImmediatePropagation();
      const i = Math.floor((p.clientY - menu.top - HEAD) / ROW);
      const inside = i >= 0 && i < menu.options.length && p.clientX > menu.left - 30 && p.clientX < menu.left + WIDTH + 30;
      const next = inside ? i : -1;
      if (next !== at) {
        at = next;
        setOver(next);
        if (next >= 0) navigator.vibrate?.(5);
      }
    };
    const up = (e: Event) => {
      const chosen = menu?.options[at];
      if (menu && e.cancelable) e.preventDefault(); // no tap after a hold
      stop.current();
      if (chosen && !chosen.current) onPick(range, chosen);
    };
    const cancel = () => stop.current();

    const timer = setTimeout(() => {
      const list = options(range);
      if (!list.length || !el.current) return stop.current();
      const r = el.current.getBoundingClientRect();
      const height = HEAD + list.length * ROW;
      // Above the finger where it fits, so the hand doesn't cover it.
      const above = r.top - height - 8;
      const top = above >= 50 ? above : Math.max(8, Math.min(r.bottom + 8, window.innerHeight - height - 8));
      menu = { options: list, top, left: Math.max(8, Math.min(r.left + r.width / 2 - WIDTH / 2, window.innerWidth - WIDTH - 8)) };
      held.current = true;
      setOver(-1);
      setOpen(menu);
      navigator.vibrate?.(12);
    }, HOLD_MS);

    const [moveType, upType] = touch ? (['touchmove', 'touchend'] as const) : (['mousemove', 'mouseup'] as const);
    window.addEventListener(moveType, move, { capture: true, passive: false });
    window.addEventListener(upType, up, { capture: true, passive: false });
    window.addEventListener('touchcancel', cancel, true);
    window.addEventListener('blur', cancel);
    stop.current = () => {
      clearTimeout(timer);
      window.removeEventListener(moveType, move, true);
      window.removeEventListener(upType, up, true);
      window.removeEventListener('touchcancel', cancel, true);
      window.removeEventListener('blur', cancel);
      setOpen(null);
      stop.current = () => {};
    };
  };

  return (
    <>
      <button
        ref={el}
        className={`prev${open ? ' holding' : ''}`}
        onTouchStart={(e) => (e.touches.length === 1 ? press(e.touches[0].clientX, e.touches[0].clientY, true) : stop.current())}
        onMouseDown={(e) => e.button === 0 && press(e.clientX, e.clientY, false)}
        onContextMenu={(e) => range && e.preventDefault()}
        onClick={() => {
          if (held.current) held.current = false;
          else onTap();
        }}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div className="bestmenu" role="listbox" aria-label="Best set" style={{ left: open.left, top: open.top, width: WIDTH }}>
            <div className="head" style={{ height: HEAD }}>
              Best set{range && RANGE_LABEL[range] ? `, ${RANGE_LABEL[range]}` : ''}
            </div>
            {open.options.map((o, i) => (
              <div key={o.set.id} role="option" aria-selected={o.current} className={`opt${i === over ? ' over' : ''}${o.current ? ' current' : ''}`} style={{ height: ROW }}>
                <span>{formatSet(o.set, category, unit)}</span>
                <small>{o.allTime ? 'All-time' : when(o.at)}</small>
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
