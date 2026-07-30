/* ==========================================================================
   Native scroll — deliberately NOT a smooth-scroll library.

   The site used to run Lenis (momentum/inertia). Stakeholders flagged it via
   dontfuckwithscroll.com, and rightly: overriding native scroll costs muscle
   memory, accessibility, and low-end performance. So the wheel and touch now
   belong entirely to the browser — this module never listens to wheel/touch,
   runs no requestAnimationFrame loop, and changes no scroll speed.

   It only re-exposes the two things the app genuinely needs, backed by native
   APIs: programmatic scroll (anchor jumps, "back to top") and a scroll-event
   subscription (the marquee's velocity link). Both are plain browser behaviour.
   ========================================================================== */
export function createScroller({ smooth = true } = {}) {
  const subs = new Set();
  let lastY = window.scrollY;

  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const velocity = y - lastY;   // px since the previous scroll event (~one frame)
    lastY = y;
    subs.forEach((cb) => cb({ scroll: y, velocity }));
  }, { passive: true });

  /** Programmatic scroll only. Honours the browser's own smooth behaviour;
      falls back to an instant jump for reduced-motion or immediate: true. */
  const scrollTo = (target, { offset = 0, immediate = false } = {}) => {
    const top = typeof target === 'number'
      ? target
      : Math.round(target.getBoundingClientRect().top + window.scrollY + offset);
    window.scrollTo({ top, behavior: (immediate || !smooth) ? 'auto' : 'smooth' });
  };

  /* A short-lived scroll lock for the boot curtain and the mobile drawer.
     overflow:hidden keeps the current position (unlike position:fixed, which
     jumps to the top); the scrollbar gap is padded so the page never shifts.
     Clearing the inline value restores the stylesheet's `overflow-x: clip`. */
  let locked = false;
  const stop = () => {
    if (locked) return;
    locked = true;
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.documentElement.style.overflow = 'hidden';
    if (gap > 0) document.documentElement.style.paddingRight = `${gap}px`;
  };
  const start = () => {
    if (!locked) return;
    locked = false;
    document.documentElement.style.overflow = '';
    document.documentElement.style.paddingRight = '';
  };

  const on = (_event, cb) => { subs.add(cb); return () => subs.delete(cb); };

  return { scrollTo, stop, start, on };
}
