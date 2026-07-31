/* ==========================================================================
   Appunite — the engine panel

   The same knobs we build the background with, handed to the visitor. It used to
   sit inside the choreography switch as a gear on every page; that made it
   permanent clutter on a marketing site. It is now summoned on demand — Shift+E
   or Appunite.panel() — and is not even constructed until something asks for it.

   Sliders are generated from the single shared ENGINE_PARAMS spec, so the panel,
   the URL codec and the console API cannot drift apart.
   ========================================================================== */

import { ENGINE_PARAMS, readLook, encodeLook } from './devtools.js';

/**
 * @param {object} o
 * @param {object} o.Film      the film instance
 * @param {object} o.defaults  the shipped look, captured before any URL state
 * @param {function} [o.onChange] called after any tune, e.g. to sync the URL
 */
export function createEnginePanel({ Film, defaults, onChange }) {
  const el = document.createElement('div');
  el.className = 'fxpanel';
  el.innerHTML = `
    <div class="fxpanel__head">
      <p class="fxpanel__title mono">Engine</p>
      <p class="fxpanel__hint mono">Live. Yours to break.</p>
    </div>
    <div class="fxpanel__rows"></div>
    <div class="fxpanel__foot">
      <button type="button" class="fxpanel__btn" data-fx="copy">Copy link</button>
      <button type="button" class="fxpanel__btn" data-fx="reset">Reset</button>
      <span class="fxpanel__console mono">or <code>Appunite.help()</code></span>
    </div>`;

  const rows = el.querySelector('.fxpanel__rows');
  const inputs = new Map();

  const paintFill = (input, spec) => {
    const pct = ((+input.value - spec.min) / (spec.max - spec.min)) * 100;
    input.style.setProperty('--fill', `${pct.toFixed(1)}%`);
  };

  ENGINE_PARAMS.forEach((spec) => {
    const row = document.createElement('label');
    row.className = 'fxrow';
    const id = `fx-${spec.key}`;
    row.innerHTML = `<span class="fxrow__label" id="${id}-l">${spec.label}</span>`
      + `<span class="fxrow__val" data-val="${spec.key}"></span>`;
    const input = document.createElement('input');
    input.type = 'range';
    input.id = id;
    input.min = spec.min; input.max = spec.max; input.step = spec.step;
    input.setAttribute('aria-labelledby', `${id}-l`);
    row.appendChild(input);
    rows.appendChild(row);
    inputs.set(spec.key, { input, spec, out: row.querySelector(`[data-val="${spec.key}"]`) });

    input.addEventListener('input', () => {
      Film.tune({ [spec.key]: +input.value });
      refresh({ skipInputs: true });
      if (onChange) onChange();
    });
  });

  /** Pull every control back into line with the live scene. */
  function refresh({ skipInputs = false } = {}) {
    const look = readLook(Film);
    inputs.forEach(({ input, spec, out }, key) => {
      if (!skipInputs) input.value = look[key];
      paintFill(input, spec);
      if (out) out.textContent = look[key].toFixed(2);
    });
  }

  el.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-fx]');
    if (!btn) return;
    if (btn.dataset.fx === 'reset') {
      Film.setMode(defaults.mode);
      Film.tune(defaults);
      refresh();
      if (onChange) onChange();
      return;
    }
    if (btn.dataset.fx === 'copy') {
      if (onChange) onChange();          // make sure the URL is current first
      const label = btn.textContent;
      try {
        await navigator.clipboard.writeText(location.href);
        btn.textContent = 'Copied';
      } catch {
        btn.textContent = 'Copy failed';  // clipboard needs permission / https
      }
      btn.classList.add('is-done');
      window.setTimeout(() => { btn.textContent = label; btn.classList.remove('is-done'); }, 1600);
    }
  });

  /** Float it over the page, on demand. Attached to the DOM on first open. */
  const open = () => {
    if (!el.isConnected) document.body.appendChild(el);
    el.classList.add('fxpanel--floating', 'is-open');
    refresh();
    return api;
  };
  const close = () => { el.classList.remove('is-open'); return api; };
  const isOpen = () => el.classList.contains('is-open');
  const toggle = () => (isOpen() ? close() : open());

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) close();
  });

  const api = { el, refresh, open, close, toggle, isOpen };
  return api;
}
