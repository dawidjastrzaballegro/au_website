/* ==========================================================================
   Appunite — choreography
   Native scroll (no hijacking — see nativescroll.js) drives GSAP ScrollTrigger,
   which in turn drives the film's single global progress and every copy beat.

   Robustness rule: the authored HTML is the truth. Entrance animations are
   registered only once the page can actually paint, because a hidden or
   heavily throttled tab never fires requestAnimationFrame — and a from()-tween
   there would strand its target at opacity 0 forever.
   ========================================================================== */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createScroller } from './nativescroll.js';
import Film from './scene.js';
import { initBeamDemo } from './beam.js';
import { initWaitCalc } from './waitcalc.js';
import { initCursor, initMagnetic } from './interactions.js';
import {
  initDevtools, ENGINE_PARAMS, readLook, encodeLook, decodeLook,
} from './devtools.js';

gsap.registerPlugin(ScrollTrigger);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'power3.out';

/** Runs fn once the document is genuinely visible (now, or on first reveal). */
function whenPaintable(fn) {
  if (reduced) return;
  if (document.visibilityState === 'visible') { fn(); return; }
  const onVisible = () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', onVisible);
    fn();
    ScrollTrigger.refresh();
  };
  document.addEventListener('visibilitychange', onVisible);
}

/* ------------------------------------------------------------- boot film */
/* A page that declares no acts gets the ambient field. No per-page flag to keep
   in sync — the markup already says whether there is a film to choreograph. */
const hasActs = document.querySelectorAll('[data-act]').length > 0;
Film.init(document.getElementById('film'), { ambient: !hasActs });

/* ------------------------------------------------ cinematic page transitions
   Two tiers, and the order matters.

   Where the browser understands `@view-transition` (see styles.css), navigation
   transitions are the platform's job: zero JS, compositor-driven, and they morph
   rather than merely crossfade. Crucially this only works for *ordinary*
   navigations — a `location.href` assignment skips view transitions entirely, so
   the hand-rolled veil below would silently disable the better mechanism. Hence
   the support check gates the whole JS path off.

   Everywhere else the veil stays: a gentle dip to black before the hard load,
   lifted on arrival, carried across the navigation by a sessionStorage flag. */
const supportsCrossDocVT = (() => {
  try {
    // The at-rule IS the cross-document opt-in, so parsing it is the honest test:
    // insertRule throws on an unknown at-rule. (`startViewTransition` would be a
    // false positive — Chrome had it for 15 versions before cross-document.)
    new CSSStyleSheet().insertRule('@view-transition { navigation: auto; }');
    return true;
  } catch { return false; }
})();

(() => {
  if (reduced || supportsCrossDocVT) return;
  const veil = document.createElement('div');
  veil.className = 'pageveil';
  veil.id = 'pageveil';
  document.body.appendChild(veil);

  // ENTER: if we arrived through a transition, lift the veil — unless this page
  // has the boot curtain, which already owns the reveal.
  let arrived = false;
  try { arrived = sessionStorage.getItem('ap-nav') === '1'; sessionStorage.removeItem('ap-nav'); } catch { /* ignore */ }
  const hideVeil = () => gsap.set(veil, { display: 'none', opacity: 0 });
  if (arrived && !document.getElementById('boot')) {
    gsap.set(veil, { display: 'block', opacity: 1 });
    gsap.to(veil, { opacity: 0, duration: 0.55, ease: 'power2.out', onComplete: hideVeil });
    // guaranteed cleanup: the veil must never stay stuck black if the ticker stalls
    window.setTimeout(hideVeil, 900);
  }

  // EXIT: intercept plain left-clicks on same-origin links to another path.
  let leaving = false;
  const target = (a) => {
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return null;
    const raw = a.getAttribute('href') || '';
    if (!raw || raw[0] === '#' || raw.startsWith('mailto:') || raw.startsWith('tel:')) return null;
    let url; try { url = new URL(a.href, location.href); } catch { return null; }
    if (url.origin !== location.origin) return null;
    if (url.pathname === location.pathname) return null;   // same page — leave hash/anchor alone
    return url;
  };
  document.addEventListener('click', (e) => {
    if (leaving || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    const url = target(a);
    if (!url) return;
    e.preventDefault();
    leaving = true;
    try { sessionStorage.setItem('ap-nav', '1'); } catch { /* ignore */ }
    // navigation must never depend on the animation finishing — a throttled GSAP
    // ticker would otherwise strand the click. Fire once, whichever comes first.
    let navigated = false;
    const go = () => { if (navigated) return; navigated = true; window.location.href = url.href; };
    gsap.set(veil, { display: 'block' });
    // a calm but visible dip to black — no sweep, no lime bar
    gsap.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.inOut', onComplete: go });
    window.setTimeout(go, 600);   // hard fallback
  });
})();

/* --------------------------------------------- morphing title on navigation
   The destination page names its <h1> `page-title` in CSS. Here we stamp the
   same name onto whichever list entry was actually clicked, so the browser
   pairs the two and flies the title into place instead of crossfading both.

   Why on click rather than in CSS: a view-transition-name must be unique per
   document, and a listing has a dozen candidate titles — only the clicked one
   may carry it. Deliberately does NOT preventDefault: a scripted navigation
   would skip the view transition entirely, which is the whole point here. */
(() => {
  if (reduced || !supportsCrossDocVT) return;

  /* list-entry title selectors, paired with the routes that render an
     .article__title on the other side */
  const TITLE_IN = '.cases__name, .posts__title, .worklist__name';
  const DESTINATIONS = ['/results/case-study', '/blog/article'];

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank') return;

    let url; try { url = new URL(a.href, location.href); } catch { return; }
    if (url.origin !== location.origin) return;
    if (!DESTINATIONS.includes(url.pathname.replace(/\/$/, ''))) return;

    const title = a.querySelector(TITLE_IN);
    if (!title) return;
    title.style.viewTransitionName = 'page-title';
    /* If the navigation never happens (blocked, cancelled), drop the name again
       so the page is not left with a stray unique name. */
    window.setTimeout(() => { title.style.viewTransitionName = ''; }, 3000);
  }, true);
})();

/* ------------------------- background choreography switch + engine panel
   The switch flips choreographies; the gear opens the engine panel, which
   exposes the very knobs we build with. Both write the current look into the
   URL, so any state a visitor dials in is shareable — and any URL carrying
   ?fx=… reproduces it on load. */
(() => {
  const sw = document.getElementById('fxswitch');
  const canvas = document.getElementById('film');
  if (!sw || !Film.ready) { if (sw) sw.hidden = true; return; }

  const opts = [...sw.querySelectorAll('.fxswitch__opt')];
  const paint = (mode) => opts.forEach((o) =>
    o.setAttribute('aria-pressed', String(o.dataset.mode === mode)));

  /* Capture the shipped look BEFORE any URL state is applied — this is the
     baseline both `Reset` and the URL codec diff against. */
  const defaults = readLook(Film);

  const panel = document.getElementById('fxPanel');
  const gear = document.getElementById('fxGear');
  const rows = document.getElementById('fxPanelRows');
  const inputs = new Map();

  const syncUrl = () => {
    const fx = encodeLook(readLook(Film), defaults);
    const url = new URL(location.href);
    if (fx) url.searchParams.set('fx', fx); else url.searchParams.delete('fx');
    history.replaceState(null, '', url);      // replace, never push — no history spam
  };

  const paintFill = (input, spec) => {
    const pct = ((+input.value - spec.min) / (spec.max - spec.min)) * 100;
    input.style.setProperty('--fill', `${pct.toFixed(1)}%`);
  };

  /* Build the sliders from the shared spec so the panel can never disagree with
     the console API or the URL codec. */
  if (rows) {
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
        syncUrl();
      });
    });
  }

  /** Pull every control back into line with the live scene. */
  function refresh({ skipInputs = false } = {}) {
    const look = readLook(Film);
    paint(look.mode);
    inputs.forEach(({ input, spec, out }, key) => {
      if (!skipInputs) input.value = look[key];
      paintFill(input, spec);
      if (out) out.textContent = look[key].toFixed(2);
    });
  }

  opts.forEach((o) => o.addEventListener('click', () => {
    if (o.dataset.mode === Film.mode) return;
    paint(o.dataset.mode);
    /* Switch the mode straight away — never gate it behind a GSAP callback, whose
       ticker can be throttled. The fade-in from a dimmed start masks the point
       cloud's jump between choreographies. */
    Film.setMode(o.dataset.mode);
    refresh();
    syncUrl();
    if (!reduced) gsap.fromTo(canvas, { opacity: 0.12 }, { opacity: 1, duration: 0.7, ease: 'power2.out' });
  }));

  if (gear && panel) {
    const setOpen = (open) => {
      panel.hidden = !open;
      gear.setAttribute('aria-expanded', String(open));
      gear.setAttribute('aria-label', open ? 'Close engine controls' : 'Open engine controls');
      if (open) refresh();
    };
    gear.addEventListener('click', () => setOpen(panel.hidden));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !panel.hidden) { setOpen(false); gear.focus(); }
    });

    panel.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-fx]');
      if (!btn) return;
      if (btn.dataset.fx === 'reset') {
        Film.setMode(defaults.mode);
        Film.tune(defaults);
        refresh();
        syncUrl();
        return;
      }
      if (btn.dataset.fx === 'copy') {
        syncUrl();
        const label = btn.textContent;
        try {
          await navigator.clipboard.writeText(location.href);
          btn.textContent = 'Copied';
        } catch {
          btn.textContent = 'Copy failed';   // clipboard needs permission/https
        }
        btn.classList.add('is-done');
        window.setTimeout(() => { btn.textContent = label; btn.classList.remove('is-done'); }, 1600);
      }
    });
  }

  /* Apply ?fx=… from the URL, so a shared link reproduces the look. */
  const incoming = decodeLook(new URLSearchParams(location.search).get('fx'));
  if (incoming.mode && incoming.mode !== Film.mode) Film.setMode(incoming.mode);
  const tunable = { ...incoming }; delete tunable.mode;
  if (Object.keys(tunable).length) Film.tune(tunable);
  refresh();

  /* Ship the console API, wired to the same syncUrl so console edits are
     shareable too. */
  initDevtools(Film, { defaults, onShare: syncUrl });
})();

/* --------------------------------------------------------------- scrolling
   Native, not hijacked (see nativescroll.js / dontfuckwithscroll.com). The
   wheel and touch are the browser's; `scroller` only adds programmatic scroll
   and a scroll-event feed. ScrollTrigger already updates itself on the native
   scroll event, so nothing needs to be pumped through a ticker here. */
const scroller = createScroller({ smooth: !reduced });

/* ------------------------------------------------ always open pages at the top
   Every page — navigated to OR refreshed — must start at the top, never mid-
   section. Turn off the browser's native scroll restoration (which re-applies
   the old offset on refresh) and pin scroll to zero once the layout settles.
   Homepage top-pinning is handled in endBoot, behind the boot curtain. */
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const toTop = () => {
  window.scrollTo(0, 0);
  ScrollTrigger.update();
};
/* pageshow fires on first load AND on bfcache restore (back/forward), where the
   browser re-applies the old offset — pin to top there on every page. */
window.addEventListener('pageshow', toTop);
if (!document.getElementById('boot')) {
  toTop();                                                   // immediate, before paint settles
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(toTop);  // after font reflow
  /* the browser's own scroll restoration runs around 'load', so it can beat the
     early calls above — re-pin on load and just after to win that race. */
  window.addEventListener('load', () => { toTop(); window.setTimeout(toTop, 90); });
}

/* --------------------------------------------- global scroll → the film */
const dockProgress = document.getElementById('dockProgress');
ScrollTrigger.create({
  trigger: document.documentElement,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => {
    Film.setProgress(self.progress);
    if (dockProgress) dockProgress.style.width = (self.progress * 100).toFixed(2) + '%';
  },
});
/* Progress also has to survive a throttled GSAP ticker, so drive the dock line
   from the scroll event directly — cheap, and it keeps the bar honest. */
if (dockProgress) {
  window.addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
    dockProgress.style.width = (p * 100).toFixed(2) + '%';
  }, { passive: true });
}

/* ------------------------------- pinned bottom navigator (built per page)
   The pills come from the page's own sections, so the partial stays identical
   everywhere. Label priority: data-nav, then the section's own short id. */
(() => {
  const dock = document.getElementById('dock');
  const list = document.getElementById('dockList');
  if (!dock || !list) return;

  const pretty = (id) => id.replace(/^cs-/, '').replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const SKIP = new Set(['top', 'main', 'contact']);   // hero and the CTA are covered elsewhere

  const sections = [...document.querySelectorAll('main section[id], main article[id]')]
    .filter((s) => !SKIP.has(s.id) && s.offsetHeight > 0);
  if (sections.length < 2) return;                    // a single section is not worth a navigator

  const items = sections.map((sec) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = `#${sec.id}`;
    a.textContent = sec.dataset.nav || pretty(sec.id);
    li.appendChild(a);
    list.appendChild(li);
    a.addEventListener('click', (e) => {
      e.preventDefault();
      scroller.scrollTo(sec, { offset: -80 });
    });
    return { sec, li };
  });
  dock.hidden = false;

  /* Active state via IntersectionObserver — not rAF-bound, so it keeps working
     in a throttled tab, and it keeps the pill in view inside its scroller. */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        const hit = items.find((i) => i.sec === e.target);
        if (!hit) return;
        hit.li.classList.toggle('is-on', e.isIntersecting);
        if (e.isIntersecting) {
          hit.li.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    items.forEach((i) => io.observe(i.sec));
  }
})();

/* ----------------------------------------------------- word-level split */
/** Wraps words in .word without destroying inline elements (strike / ignite). */
function splitWords(el) {
  const out = [];
  [...el.childNodes].forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((chunk) => {
        if (!chunk.trim()) { frag.appendChild(document.createTextNode(chunk)); return; }
        const s = document.createElement('span');
        s.className = 'word';
        s.textContent = chunk;
        frag.appendChild(s);
        out.push(s);
      });
      el.replaceChild(frag, node);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const s = document.createElement('span');
      s.className = 'word';
      node.parentNode.insertBefore(s, node);
      s.appendChild(node);
      out.push(s);
    }
  });
  return out;
}

const headings = [...document.querySelectorAll('[data-split]')].map((h) => ({
  el: h, words: splitWords(h),
}));

/* The hero is choreographed by the boot curtain, not by scroll: it is already
   in view at load, so a scroll trigger would fire it behind the curtain. */
const heroHeading = document.querySelector('.act--hero [data-split]');
const heroWords = (headings.find((h) => h.el === heroHeading) || {}).words || [];
const heroReveals = [...document.querySelectorAll('.act--hero [data-reveal]')];

whenPaintable(() => {
  headings.forEach(({ el, words }) => {
    // skip the homepage hero (boot-driven) AND subpage heroes — those are handled
    // by a gentle pre-paint CSS fade so the word-slide can't snap in as a "jump".
    if (!words.length || el === heroHeading || el.closest('.act--pagehero, .article__head')) return;
    gsap.from(words, {
      yPercent: 118,
      opacity: 0,
      duration: 1.15,
      ease: EASE,
      stagger: 0.045,
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });

  /* reveal on scroll */
  document.querySelectorAll('[data-reveal]').forEach((el) => {
    if (heroReveals.includes(el) || el.closest('.act--pagehero, .article__head')) return;
    gsap.from(el, {
      y: 26, opacity: 0, duration: 1, ease: EASE,
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });

  /* the stall list slides in as it ignites */
  document.querySelectorAll('#stalls li').forEach((li, i) => {
    gsap.from(li, {
      opacity: 0, x: -18, duration: 0.9, ease: EASE, delay: i * 0.04,
      scrollTrigger: { trigger: li, start: 'top 88%', once: true },
    });
  });
});

/* ============================================ boot curtain: the BEAM coming up
   Progress tracks real milestones — typefaces, the first rendered frame, and
   window load. Nothing is faked, and nothing waits on a timer for effect. */
const boot = document.getElementById('boot');
if (boot) {
  const fill = document.getElementById('bootFill');
  const pctEl = document.getElementById('bootPct');
  const label = document.getElementById('bootLabel');
  const stages = { fonts: 0, scene: 0, load: 0 };
  const weight = { fonts: 0.3, scene: 0.45, load: 0.25 };
  const shown = { v: 0 };
  let ended = false;
  const t0 = performance.now();

  /* Dev trace. The sequence is shorter than a tool round-trip, so it has to
     record its own timeline; reading it afterwards is the only way to prove
     whether a settled hero ever paints while the curtain is still up. */
  const TRACE = (import.meta.env && import.meta.env.DEV) ? [] : null;
  const mark = (name) => {
    if (!TRACE) return;
    const w = document.querySelector('.h-display .word');
    const cs = w ? getComputedStyle(w) : null;
    const bcs = getComputedStyle(boot);
    TRACE.push({
      ms: Math.round(performance.now() - t0),
      name,
      curtain: bcs.display === 'none' ? 'gone' : 'up',
      clip: bcs.clipPath.replace(/\s+/g, ''),
      wordOp: cs ? +(+cs.opacity).toFixed(2) : null,
      wordTr: cs ? cs.transform : null,
    });
    window.__bootTrace = TRACE;
  };

  scroller.stop();

  /* The readout only ever moves forward through the sequence. Promises resolve
     in whatever order the network and GPU decide; the label must not jump back. */
  const ORDER = [['fonts', 'Typefaces resolved'], ['scene', 'Scene online'], ['load', 'Supervisor up']];
  const relabel = () => {
    let text = 'Starting supervisor';
    for (const [key, t] of ORDER) { if (!stages[key]) break; text = t; }
    if (label) label.textContent = text;
  };

  const goal = () => Object.keys(stages).reduce((a, k) => a + stages[k] * weight[k], 0);
  const paint = () => {
    if (fill) fill.style.width = (shown.v * 100).toFixed(1) + '%';
    if (pctEl) pctEl.textContent = Math.round(shown.v * 100) + '%';
  };
  paint();

  /* The hero's entrance, BUILT PAUSED while the curtain still covers the page.
     This ordering is the whole point: a from()-tween applies its start state on
     first render, so building it after the lift paints one frame of the settled
     hero before the words snap down. That single frame is the visible jump.
     Skipped outright if the page cannot paint, or the start state would stick. */
  let intro = null;
  const buildIntro = () => {
    if (reduced || document.visibilityState !== 'visible') return null;
    const tl = gsap.timeline({ paused: true });
    if (heroWords.length) {
      tl.from(heroWords, {
        yPercent: 118, opacity: 0, duration: 1.15, ease: EASE, stagger: 0.045,
      }, 0);
    }
    if (heroReveals.length) {
      tl.from(heroReveals, {
        y: 26, opacity: 0, duration: 1, ease: EASE, stagger: 0.1,
      }, 0.3);
    }
    const strike = document.getElementById('strike');
    if (strike) tl.fromTo(strike, { '--s': 0 }, { '--s': 1, duration: 0.85, ease: 'power2.inOut' }, 1.0);
    tl.pause(0);       // render the start state now, out of sight
    return tl;
  };

  const settle = () => {
    mark('settle:before-hide');
    boot.dataset.done = '1';
    scroller.start();
    if (intro) intro.play();      // no-op if the wipe already started it
    Film.reveal();                // fallback: guarantee the burst fires (idempotent)
    mark('settle:after');
  };

  const endBoot = (animated) => {
    if (ended) return;
    ended = true;
    if (pace) { window.clearInterval(pace); pace = null; }
    if (label) label.textContent = 'Ready';
    stages.fonts = stages.scene = stages.load = 1;
    shown.v = 1; paint();
    /* Settle the layout while it is still hidden. Refreshing after the curtain
       lifts is what made the hero visibly re-flow: ScrollTrigger recalculates
       and the webfont swap lands at the same moment, in full view. */
    ScrollTrigger.refresh();
    /* The curtain must lift onto the very top of the page, so pin scroll to zero
       while it is still hidden — no visible jump. */
    scroller.scrollTo(0, { immediate: true });

    mark('endBoot:before-intro-built');
    intro = buildIntro();   // start state applied while still covered
    mark('endBoot:after-intro-built');

    if (import.meta.env && import.meta.env.DEV) {
      window.__bootMs = Math.round(performance.now() - t0);
    }
    if (!animated || reduced || document.visibilityState !== 'visible') { settle(); return; }
    gsap.timeline({ onComplete: settle })
      .to('.boot__inner', { opacity: 0, y: -14, duration: 0.4 * SLOW, ease: 'power2.in' }, 0)
      .to(boot, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9 * SLOW, ease: 'power4.inOut' }, 0.25 * SLOW)
      /* the words start rising while the curtain is still clearing, so the two
         motions read as one move rather than two consecutive events */
      .add(() => { mark('wipe:intro-play'); if (intro) intro.play(); }, 0.7 * SLOW)
      /* detonate the Ignition burst the instant the curtain clears the centre
         (~0.7), so the nucleus flash and shockwave play in full view */
      .add(() => { mark('wipe:ignite'); Film.reveal(); }, 0.72 * SLOW);
  };

  const advance = (key) => {
    if (ended || stages[key]) return;
    stages[key] = 1;
    relabel();
  };

  /* Paced fill. The bar is capped by elapsed time as well as by real progress,
     so a warm cache cannot make it snap to 100% and flash past unread — and it
     can never overtake the work it is reporting. Driven by an interval rather
     than rAF so it still paces in a throttled tab. */
  /* ?slowboot stretches the whole sequence so the transition can be inspected
     frame by frame. Dev affordance only; absent from normal loads. */
  const SLOW = /[?&]slowboot/.test(location.search) ? 3 : 1;   // stays under the 6s CSS fail-safe
  const MIN_MS = 1600 * SLOW;
  let pace = reduced ? null : window.setInterval(() => {
    if (ended) return;
    const byTime = (performance.now() - t0) / MIN_MS;
    shown.v = Math.min(goal(), byTime);
    paint();
    if (shown.v >= 0.999) endBoot(true);
  }, 32);

  if (reduced) {
    endBoot(false);
  } else {
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve())
      .then(() => advance('fonts'));

    Promise.race([
      Film.firstFrame || Promise.resolve(),
      new Promise((r) => window.setTimeout(r, 2200)),
    ]).then(() => advance('scene'));

    if (document.readyState === 'complete') advance('load');
    else window.addEventListener('load', () => advance('load'));

    /* Hard ceiling: the curtain never outstays its welcome. Scales with SLOW,
       or it would guillotine the very sequence slowboot exists to inspect. */
    window.setTimeout(() => endBoot(true), Math.max(3800, MIN_MS + 2200));
    /* Second net, for the case the wipe itself stalls (tab backgrounded mid-
       animation). Without this the CSS fail-safe would hide the curtain while
       the scroll lock stayed on — an invisible scroll lock. */
    window.setTimeout(() => { if (!boot.dataset.done) settle(); }, Math.max(4800, MIN_MS + 3200));
  }
}

/* ------------------------- the stall list ignites in sequence (event-driven) */
document.querySelectorAll('#stalls li').forEach((li) => {
  ScrollTrigger.create({
    trigger: li,
    start: 'top 78%',
    end: 'bottom 22%',
    onEnter: () => li.classList.add('is-lit'),
    onEnterBack: () => li.classList.add('is-lit'),
    onLeave: () => li.classList.remove('is-lit'),
    onLeaveBack: () => li.classList.remove('is-lit'),
  });
});

/* ------------------------- testimonials light up as they enter (event-driven)
   The oversized quote mark rises and a lime rule draws itself under each quote.

   Deliberately IntersectionObserver, not ScrollTrigger: the armed state hides the
   mark, so anything that can stall would strand it at opacity 0. IO is not driven
   by requestAnimationFrame, so it still fires in a throttled or background tab.
   The `js-anim` class is the second guard — without JS the CSS never arms at all,
   and the finished state is what renders. Once only; a testimonial that replays
   on every pass reads as a gimmick. */
(() => {
  const quotes = document.querySelectorAll('.voices figure, .cs__quote');
  if (!quotes.length) return;
  if (reduced || !('IntersectionObserver' in window)) {
    quotes.forEach((q) => q.classList.add('is-lit'));
    return;
  }
  document.documentElement.classList.add('js-anim');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-lit');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  quotes.forEach((q) => io.observe(q));
})();

/* ------------------------------------------------------------- KPI count-up */
/* Final values are written immediately, so the numbers are always truthful.
   The count-up then replays them from zero once the page can paint. */
const counters = [...document.querySelectorAll('[data-count]')].map((el) => {
  const target = parseFloat(el.dataset.count);
  const from = parseFloat(el.dataset.from || '0');       // count-up start (e.g. a "before" value)
  const decimals = parseInt(el.dataset.decimals || '0', 10);
  const prefix = el.dataset.prefix || '';
  const suffix = el.dataset.suffix || '';
  const plain = 'plain' in el.dataset;                   // years etc. — no thousands separators
  const write = (v) => {
    const body = plain
      ? v.toFixed(decimals)
      : v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    el.textContent = prefix + body + suffix;
  };
  write(target);
  return { el, target, from, write };
});

whenPaintable(() => {
  counters.forEach(({ el, target, from, write }) => {
    const state = { v: from };
    gsap.to(state, {
      v: target, duration: 1.9, ease: 'power2.out',
      onUpdate: () => write(state.v),
      scrollTrigger: {
        trigger: el, start: 'top 88%', once: true,
        onEnter: () => write(from),
      },
    });
  });
});

/* ------------------------------------- case-study story: chapter spine active */
document.querySelectorAll('.csx__spine [data-spine]').forEach((item) => {
  const sec = document.getElementById(item.dataset.spine);
  if (!sec) return;
  ScrollTrigger.create({
    trigger: sec, start: 'top 55%', end: 'bottom 45%',
    onToggle: (self) => item.classList.toggle('is-active', self.isActive),
  });
  item.addEventListener('click', () => {
    scroller.scrollTo(sec, { offset: -80 });
  });
});

/* --------------------------------------------------------------- marquee */
whenPaintable(() => {
  const track = document.getElementById('marqueeTrack');
  if (!track) return;
  const half = () => track.scrollWidth / 2;
  const tl = gsap.to(track, {
    x: () => -half(),
    duration: 26,
    ease: 'none',
    repeat: -1,
    modifiers: { x: (x) => `${parseFloat(x) % half()}px` },
  });
  // scroll velocity nudges the band, so the page feels mechanically linked
  scroller.on('scroll', ({ velocity }) => {
    const s = gsap.utils.clamp(0.4, 5, 1 + Math.abs(velocity) * 0.22);
    gsap.to(tl, { timeScale: s, duration: 0.5, overwrite: true });
  });
});

/* ------------------------------- cursor-tracked wash on the "what you get" */
if (!reduced && window.matchMedia('(hover: hover)').matches) {
  document.querySelectorAll('.gets article').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
      card.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
    }, { passive: true });
  });
}

/* ------------------------------------------------------------------ nav state */
/* (the old vertical HUD act-navigator is gone — the pinned dock replaced it) */
const nav = document.getElementById('nav');
ScrollTrigger.create({
  start: 'top -80',
  onToggle: (self) => nav.classList.toggle('is-stuck', self.isActive),
});

/* the film recedes across the contact act, where the visitor has to type */
const contactSection = document.getElementById('contact');
if (contactSection) {
  ScrollTrigger.create({
    trigger: contactSection,
    start: 'top 80%',
    end: 'bottom top',
    onToggle: (self) => document.body.classList.toggle('at-form', self.isActive),
  });
}

/* ------------------------- bind the film's acts to where the copy actually is */
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function measureActs() {
  const H = document.documentElement.scrollHeight - window.innerHeight;
  if (H <= 0) return;

  const raw = {};
  document.querySelectorAll('[data-act]').forEach((el) => {
    const n = el.dataset.act;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const bottom = top + el.offsetHeight;
    if (!raw[n]) raw[n] = { s: top, e: bottom };
    else { raw[n].s = Math.min(raw[n].s, top); raw[n].e = Math.max(raw[n].e, bottom); }
  });

  const S = {};
  Object.keys(raw).forEach((n) => {
    S[n] = { s: clamp01(raw[n].s / H), e: clamp01(raw[n].e / H) };
  });
  /** a fraction through act n, in global scroll progress */
  const at = (n, f) => (S[n] ? S[n].s + (S[n].e - S[n].s) * f : null);

  const w = {};
  const set = (key, a, b) => { if (a !== null && b !== null && b > a) w[key] = [a, b]; };
  // each formation finishes forming just as that section's copy reaches centre.
  // 'tree' spans the middle slot, shared by the tree and grid choreographies.
  set('tree',   at('2', 0.40), at('3', 0.40));
  set('mesh',   at('3', 0.86), at('4', 0.32));
  set('core',   at('5', 0.72), at('6', 0.55));
  set('ignite', at('2', 0.10), at('4', 0.50));
  set('pulse',  at('4', 0.18), at('4', 0.68));
  // quiet the film as the contact act opens, well before the form is reached
  set('calm',   at('5', 0.90), at('6', 0.12));
  Film.configure(w);
}

/* --------------------------------------------------- Services mega menu */
const megaTrigger = document.getElementById('servicesTrigger');
const mega = document.getElementById('servicesMenu');
let closeMega = () => {};

if (megaTrigger && mega) {
  const setMega = (open) => {
    mega.hidden = !open;
    megaTrigger.setAttribute('aria-expanded', String(open));
  };
  closeMega = () => setMega(false);

  /* Click toggles — it is the one interaction that works for touch, mouse and
     keyboard alike. Hover only *opens*, on pointer devices, as an accelerator. */
  megaTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    setMega(mega.hidden);
  });
  if (window.matchMedia('(hover: hover)').matches) {
    let leaveTimer;
    const cancelClose = () => window.clearTimeout(leaveTimer);
    const scheduleClose = () => { leaveTimer = window.setTimeout(closeMega, 240); };
    megaTrigger.addEventListener('pointerenter', () => { cancelClose(); setMega(true); });
    [megaTrigger, mega].forEach((el) => {
      el.addEventListener('pointerenter', cancelClose);
      el.addEventListener('pointerleave', scheduleClose);
    });
  }
  document.addEventListener('click', (e) => {
    if (!mega.hidden && !mega.contains(e.target) && !megaTrigger.contains(e.target)) closeMega();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !mega.hidden) { closeMega(); megaTrigger.focus(); }
  });
  mega.addEventListener('click', (e) => { if (e.target.closest('a')) closeMega(); });
}

/* ------------------------------------------------------------- mobile drawer */
const burger = document.getElementById('burger');
const drawer = document.getElementById('drawer');
if (burger && drawer) {
  const setDrawer = (open) => {
    if (open) closeMega();          // never two menus at once
    drawer.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    open ? scroller.stop() : scroller.start();
    if (open) {
      const first = drawer.querySelector('a');
      if (first) first.focus({ preventScroll: true });
    }
  };
  burger.addEventListener('click', () => setDrawer(drawer.hidden));
  drawer.addEventListener('click', (e) => {
    if (e.target.closest('a')) setDrawer(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !drawer.hidden) { setDrawer(false); burger.focus(); }
  });
}

/* --------------------------------------------------------------- the form */
const form = document.getElementById('contactForm');
if (form) {
  const msg = document.getElementById('fMsg');
  const count = document.getElementById('msgCount');
  const status = document.getElementById('formStatus');
  const submit = document.getElementById('submitBtn');
  const MAX_FILE = 10 * 1024 * 1024;

  if (msg && count) {
    const sync = () => { count.textContent = String(msg.value.length); };
    msg.addEventListener('input', sync);
    sync();
  }

  const fail = (el, message) => {
    const holder = el.closest('.field') || el.closest('.check');
    if (holder) {
      holder.classList.add('is-bad');
      const slot = holder.querySelector('[data-err]');
      if (slot) slot.textContent = message;
    }
    return el;
  };
  const clearErrors = () => {
    form.querySelectorAll('.is-bad').forEach((n) => n.classList.remove('is-bad'));
    form.querySelectorAll('[data-err]').forEach((n) => { n.textContent = ''; });
    if (status) { status.textContent = ''; status.classList.remove('is-bad'); }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors();

    const name = form.elements.name;
    const email = form.elements.email;
    const consent = form.elements.consent;
    const file = form.elements.file;
    /* Every problem is reported in one pass. Short-circuiting here would make
       the visitor submit once per mistake to discover the next one. */
    const bad = [];

    if (!name.value.trim()) bad.push(fail(name, 'Tell us who you are.'));
    // deliberately permissive: reject the clearly malformed, not the unusual
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) {
      bad.push(fail(email, 'This email address will not reach you.'));
    }
    if (!msg.value.trim()) bad.push(fail(msg, 'A sentence about the project is enough.'));
    if (file && file.files && file.files[0] && file.files[0].size > MAX_FILE) {
      bad.push(fail(file, 'That file is over 10 MB. Send a link instead.'));
    }
    if (!consent.checked) bad.push(fail(consent, 'We need this to reply to you.'));

    if (bad.length) {
      bad[0].focus({ preventScroll: false });
      if (status) {
        status.classList.add('is-bad');
        status.textContent = bad.length === 1
          ? 'One field needs attention.'
          : `${bad.length} fields need attention.`;
      }
      return;
    }

    /* PROTOTYPE: no endpoint is wired up yet. Replace with the real handler. */
    submit.disabled = true;
    submit.textContent = 'Sending…';
    if (status) status.textContent = '';
    window.setTimeout(() => {
      submit.textContent = 'Sent';
      if (status) {
        /* No turnaround promised here: Appunite publishes no reply-time commitment,
           and inventing one would put a claim on the page they never made. */
        status.textContent = 'Thanks — your brief is with us. (Prototype: not yet wired to a backend.)';
      }
    }, 700);
  });
}

/* dev-only handles. __tune dials the film in against real type; __look jumps
   the film to a given act without waiting for the scroll. */
if (import.meta.env && import.meta.env.DEV) {
  window.__dbg = { gsap, ScrollTrigger, scroller, Film };
  window.__tune = (o) => Film.tune(o);
  window.__look = (p) => { Film.p = Film.pSmooth = p; Film.frame(); return p; };
  window.__presets = {
    whisper: () => Film.tune({ size: 1.0, gain: 0.8, bloom: 0.38, thresh: 0.66, radius: 0.48, scrim: 1.0 }),
    shipped: () => Film.tune({ size: 1.3, gain: 1.15, bloom: 0.52, thresh: 0.58, radius: 0.48, scrim: 0.88 }),
    bolder:  () => Film.tune({ size: 1.7, gain: 1.4, bloom: 0.72, thresh: 0.48, radius: 0.55, scrim: 0.72 }),
  };
}

/* ------------------------------------------------ sliders (any .slider block) */
function initSlider(slider) {
  const track = slider.querySelector('.slider__track');
  const idxEl = slider.querySelector('.slider__count b');
  const totEl = slider.querySelector('.slider__count [data-slide-total]');
  const prev = slider.querySelector('[data-slide="prev"]');
  const next = slider.querySelector('[data-slide="next"]');
  if (!track) return;
  const slides = [...track.querySelectorAll('.slide')];
  if (!slides.length) return;
  const last = slides.length - 1;
  const gap = () => parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap || 0);
  const step = () => slides[0].getBoundingClientRect().width + gap();
  const maxScroll = () => track.scrollWidth - track.clientWidth;
  let i = 0;

  if (totEl) totEl.textContent = String(slides.length).padStart(2, '0');

  /* Index-driven so the counter always reaches the last slide, even when a peek
     layout means the final card can't fully left-align. */
  const render = () => {
    if (idxEl) idxEl.textContent = String(i + 1).padStart(2, '0');
    if (prev) prev.disabled = i === 0;
    if (next) next.disabled = i === last;
  };
  const goTo = (n) => {
    i = Math.max(0, Math.min(last, n));
    track.scrollTo({ left: i * step(), behavior: reduced ? 'auto' : 'smooth' });
    render();
  };

  if (prev) prev.addEventListener('click', () => goTo(i - 1));
  if (next) next.addEventListener('click', () => goTo(i + 1));
  /* reconcile the index on manual (touch/trackpad/drag) scroll — direct, not
     rAF-gated, which silently stops when the tab throttles requestAnimationFrame */
  track.addEventListener('scroll', () => {
    i = track.scrollLeft >= maxScroll() - 4 ? last : Math.round(track.scrollLeft / step());
    render();
  }, { passive: true });
  window.addEventListener('resize', render);
  render();

  /* Beyond the arrows, the track is driven by gestures the browser already
     owns: native horizontal trackpad swipe and native touch swipe both scroll
     the overflow-x container on their own — no wheel interception, so the page
     scroll is never touched (see dontfuckwithscroll.com). Pointer-drag is added
     for plain-mouse users, since a mouse has no horizontal gesture. */

  /* pointer-drag (mouse/pen; touch keeps the native scroller) */
  let dragging = false, startX = 0, startLeft = 0, moved = 0;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    dragging = true; moved = 0;
    startX = e.clientX; startLeft = track.scrollLeft;
    track.classList.add('is-dragging');
  });
  track.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const d = e.clientX - startX;
    moved = Math.max(moved, Math.abs(d));
    if (moved > 3 && track.setPointerCapture) {
      try { track.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    track.scrollLeft = startLeft - d;
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove('is-dragging');
  };
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);
  track.addEventListener('pointerleave', endDrag);
  /* a drag that ends on a link must not also follow it */
  track.addEventListener('click', (e) => {
    if (moved > 6) { e.preventDefault(); e.stopPropagation(); moved = 0; }
  }, true);
}
document.querySelectorAll('.slider').forEach(initSlider);

/* ----------------------------------------------------- blog category filter */
(() => {
  const filters = document.querySelector('.filters');
  const list = document.getElementById('postList');
  if (!filters || !list) return;
  const empty = document.getElementById('postEmpty');
  const items = [...list.querySelectorAll('li')];

  filters.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const cat = chip.dataset.filter;
    filters.querySelectorAll('.chip').forEach((c) => {
      const on = c === chip;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-selected', String(on));
    });
    let shown = 0;
    items.forEach((li) => {
      const match = cat === 'all' || li.dataset.cat === cat;
      li.hidden = !match;
      if (match) shown++;
    });
    if (empty) empty.hidden = shown > 0;
  });
})();

/* --------------------------------------------------------- cookie consent */
/* UI-only consent stored in localStorage. It records the visitor's choice and
   reopens on demand; wiring it to actually gate analytics/marketing scripts is
   a production step (there are no third-party trackers in this build yet). */
(() => {
  const bar = document.getElementById('cookie');
  if (!bar) return;
  const KEY = 'appunite-cookie-consent';
  const manage = document.getElementById('cookieManage');
  const manageBtn = document.getElementById('cookieManageBtn');
  const saveBtn = document.getElementById('cookieSave');
  const boxes = () => [...bar.querySelectorAll('input[name]')];

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const store = (consent) => {
    try { localStorage.setItem(KEY, JSON.stringify({ ...consent, necessary: true, ts: Date.now() })); } catch {}
  };
  const show = () => {
    const saved = read();
    boxes().forEach((b) => { b.checked = saved ? !!saved[b.name] : false; });
    bar.hidden = false;
  };
  const hide = () => {
    if (reduced) { bar.hidden = true; return; }
    bar.classList.add('is-hiding');
    const done = () => { bar.hidden = true; bar.classList.remove('is-hiding'); };
    bar.addEventListener('transitionend', done, { once: true });
    /* fallback: a backgrounded/throttled tab may never fire transitionend */
    window.setTimeout(done, 620);
  };
  const openManage = (open) => {
    manage.hidden = !open;
    saveBtn.hidden = !open;
    manageBtn.setAttribute('aria-expanded', String(open));
  };

  bar.addEventListener('click', (e) => {
    const act = e.target.closest('[data-cookie]')?.dataset.cookie;
    if (!act) return;
    if (act === 'manage') { openManage(manage.hidden); return; }
    if (act === 'accept') store({ functional: true, statistical: true, marketing: true });
    else if (act === 'decline') store({ functional: false, statistical: false, marketing: false });
    else if (act === 'save') {
      const c = {}; boxes().forEach((b) => { c[b.name] = b.checked; });
      store(c);
    }
    hide();
  });

  /* footer "Cookie settings" reopens the banner with current choices prefilled */
  document.querySelectorAll('.cookie-reopen').forEach((el) =>
    el.addEventListener('click', () => { openManage(true); show(); })
  );

  if (!read()) show();
})();

/* ------------------------------- re-measure whenever the layout can have moved */
measureActs();
ScrollTrigger.addEventListener('refresh', measureActs);

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
window.addEventListener('load', () => ScrollTrigger.refresh());

/* interactive supervision demo (homepage only; no-op if the section is absent) */
initBeamDemo();
/* "what the wait costs" calculator (homepage only; no-op if absent) */
initWaitCalc();
/* pointer craft: custom cursor + magnetic buttons (mouse-only, reduced-safe) */
initCursor();
initMagnetic();
