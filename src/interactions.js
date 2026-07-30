/* ==========================================================================
   Appunite — pointer craft
   Custom cursor (a precise lime dot + a trailing ring that reacts to hover) and
   magnetic buttons. Both are mouse-only affordances: disabled under
   prefers-reduced-motion and on touch/coarse pointers, where the native cursor
   and plain taps are what people expect. The dot tracks on pointermove (no rAF
   dependency); only the ring's easing uses the loop, so precision never relies
   on a throttled ticker.
   ========================================================================== */

const FINE = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initCursor() {
  if (reduced() || !FINE()) return;

  const dot = document.createElement('div');
  const ring = document.createElement('div');
  dot.className = 'cursor-dot';
  ring.className = 'cursor-ring';
  document.body.append(dot, ring);
  document.documentElement.classList.add('has-cursor');

  let x = window.innerWidth / 2, y = window.innerHeight / 2, rx = x, ry = y;
  const place = (el, px, py) => { el.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%)`; };
  place(dot, x, y); place(ring, x, y);

  window.addEventListener('pointermove', (e) => {
    x = e.clientX; y = e.clientY;
    place(dot, x, y);            // the dot is exact — event-driven, always in sync
  }, { passive: true });

  // the ring lags with easing; if the ticker is throttled it simply snaps, which
  // is acceptable for a decorative follower
  const loop = () => { rx += (x - rx) * 0.2; ry += (y - ry) * 0.2; place(ring, rx, ry); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);

  const HOT = 'a,button,[role="link"],[data-magnet],.fxswitch__opt,label.check,'
            + 'input[type="range"],input[type="checkbox"],input[type="radio"],'
            + 'input[type="file"],select,#hudActs li,.slider__track';
  /* Mirrors the CSS: only real text-entry fields swap the custom cursor for the
     native caret. A checkbox is a click target, so it stays a hot element. */
  const TEXT = 'input:not([type="range"],[type="checkbox"],[type="radio"],[type="file"],'
             + '[type="submit"],[type="button"],[type="reset"],[type="color"]),'
             + 'textarea,[contenteditable="true"]';
  window.addEventListener('pointerover', (e) => {
    const t = e.target;
    const overText = t.closest && t.closest(TEXT);
    dot.classList.toggle('cursor-hide', !!overText);
    ring.classList.toggle('cursor-hide', !!overText);
    ring.classList.toggle('is-hot', !overText && !!(t.closest && t.closest(HOT)));
  }, { passive: true });

  // don't leave a stranded cursor if the pointer leaves the window
  document.addEventListener('mouseleave', () => { dot.classList.add('cursor-hide'); ring.classList.add('cursor-hide'); });
  document.addEventListener('mouseenter', () => { dot.classList.remove('cursor-hide'); ring.classList.remove('cursor-hide'); });
}

export function initMagnetic() {
  if (reduced() || !FINE()) return;

  const targets = document.querySelectorAll('.btn, [data-magnet]');
  targets.forEach((el) => {
    el.classList.add('is-magnetic');
    const strength = 0.28;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const mx = e.clientX - (r.left + r.width / 2);
      const my = e.clientY - (r.top + r.height / 2);
      el.style.transform = `translate(${(mx * strength).toFixed(1)}px, ${(my * strength - 2).toFixed(1)}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}
