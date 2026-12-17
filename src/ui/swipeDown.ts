/**
 * Drag a sheet down to close it, like iOS. The sheet follows the finger from the top bar
 * (`.drag-zone`, `.editor-bar`), or from anywhere once its list is scrolled to the top.
 * Let go past a third of the way, or with a quick flick, and it slides away.
 */
export function attachSwipeDown(sheet: HTMLElement, onClose: () => void): () => void {
  const backdrop = sheet.parentElement as HTMLElement;
  let startY = 0;
  let startX = 0;
  let dy = 0;
  let active = false; // finger down somewhere that may start a drag
  let dragging = false;
  let fromZone = false;
  let scroller: HTMLElement | null = null;
  let samples: { y: number; t: number }[] = [];

  const set = (y: number, animate: boolean) => {
    sheet.style.transition = animate ? 'transform .22s cubic-bezier(.2,.8,.2,1)' : 'none';
    backdrop.style.transition = animate ? 'background-color .22s' : 'none';
    sheet.style.transform = y > 0 ? `translateY(${y}px)` : '';
    const k = Math.max(0, 1 - y / sheet.offsetHeight);
    backdrop.style.backgroundColor = `rgba(0,0,0,${0.35 * k})`;
  };

  const begin = (x: number, y: number, target: EventTarget | null) => {
    const el = target as HTMLElement | null;
    fromZone = !!el?.closest('.drag-zone, .editor-bar');
    scroller = el?.closest('.editor-scroll, .sheet-body') ?? null;
    // Inputs, the swipe-to-delete rows and the rest bar keep their own gestures.
    if (!fromZone && el?.closest('input, textarea, select, .swipe-body, .restbar, .addset')) return;
    active = true;
    dragging = false;
    startX = x;
    startY = y;
    dy = 0;
    samples = [{ y, t: performance.now() }];
  };

  const move = (x: number, y: number, e: Event) => {
    if (!active) return;
    const d = y - startY;
    if (!dragging) {
      if (Math.abs(x - startX) > 10 && Math.abs(x - startX) > Math.abs(d)) return void (active = false);
      // Holding still first is a long press (reordering exercises), not a swipe.
      if (!fromZone && performance.now() - samples[0].t > 250) return void (active = false);
      if (d < 6) {
        if (d < -6 && !fromZone) active = false; // scrolling the list up
        return;
      }
      if (!fromZone && scroller && scroller.scrollTop > 0) return void (active = false);
      dragging = true;
      startY = y; // no jump when the drag kicks in
    }
    if (e.cancelable) e.preventDefault();
    dy = Math.max(0, y - startY);
    set(dy, false);
    samples.push({ y, t: performance.now() });
    if (samples.length > 5) samples.shift();
  };

  const end = () => {
    if (!active) return;
    active = false;
    if (!dragging) return;
    dragging = false;
    const a = samples[0];
    const b = samples[samples.length - 1];
    const v = b.t > a.t ? (b.y - a.y) / (b.t - a.t) : 0; // px per ms
    // Swallow the click that follows a drag that started on a button.
    window.addEventListener('click', stop, true);
    setTimeout(() => window.removeEventListener('click', stop, true), 400);
    if (dy > sheet.offsetHeight * 0.3 || (v > 0.5 && dy > 30)) {
      set(sheet.offsetHeight, true);
      setTimeout(onClose, 200);
    } else {
      set(0, true);
    }
  };
  const stop = (ev: Event) => ev.stopPropagation();

  const ts = (e: TouchEvent) => e.touches.length === 1 && begin(e.touches[0].clientX, e.touches[0].clientY, e.target);
  const tm = (e: TouchEvent) => move(e.touches[0].clientX, e.touches[0].clientY, e);
  const te = () => end();
  const md = (e: MouseEvent) => {
    if (e.button !== 0 || !(e.target as HTMLElement).closest('.drag-zone, .editor-bar')) return;
    begin(e.clientX, e.clientY, e.target);
    const mm = (ev: MouseEvent) => move(ev.clientX, ev.clientY, ev);
    const mu = () => {
      end();
      window.removeEventListener('mousemove', mm);
      window.removeEventListener('mouseup', mu);
    };
    window.addEventListener('mousemove', mm);
    window.addEventListener('mouseup', mu);
  };

  sheet.addEventListener('touchstart', ts, { passive: true });
  sheet.addEventListener('touchmove', tm, { passive: false });
  sheet.addEventListener('touchend', te);
  sheet.addEventListener('touchcancel', te);
  sheet.addEventListener('mousedown', md);
  return () => {
    sheet.removeEventListener('touchstart', ts);
    sheet.removeEventListener('touchmove', tm);
    sheet.removeEventListener('touchend', te);
    sheet.removeEventListener('touchcancel', te);
    sheet.removeEventListener('mousedown', md);
  };
}
