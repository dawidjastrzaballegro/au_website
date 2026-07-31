/* ==========================================================================
   Appunite — pointer craft
   A precise lime dot in place of the system cursor, plus magnetic buttons. Both
   are mouse-only affordances: disabled under prefers-reduced-motion and on
   touch/coarse pointers, where the native cursor and plain taps are expected.

   There used to be a second element — a ring that eased along behind the dot.
   It is gone on purpose. A follower that lags the pointer is the single most
   criticised custom-cursor pattern: it breaks the pointer precision people rely
   on for aiming, and it does nothing at all on touch. Removing it also removed
   this module's only requestAnimationFrame loop, so the cursor is now purely
   event-driven and cannot desync when a tab throttles rAF.
   ========================================================================== */

const FINE = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initCursor() {
  if (reduced() || !FINE()) return;

  const dot = document.createElement('div');
  dot.className = 'cursor-dot';
  document.body.append(dot);
  document.documentElement.classList.add('has-cursor');

  const place = (px, py) => {
    dot.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%)`;
  };
  place(window.innerWidth / 2, window.innerHeight / 2);

  window.addEventListener('pointermove', (e) => {
    place(e.clientX, e.clientY);   // exact, event-driven, always in sync
  }, { passive: true });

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
    // the dot itself grows over anything clickable — the affordance the ring used
    // to carry, without a follower that lags the pointer
    dot.classList.toggle('is-hot', !overText && !!(t.closest && t.closest(HOT)));
  }, { passive: true });

  // don't leave a stranded cursor if the pointer leaves the window
  document.addEventListener('mouseleave', () => dot.classList.add('cursor-hide'));
  document.addEventListener('mouseenter', () => dot.classList.remove('cursor-hide'));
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
