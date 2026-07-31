/* ==========================================================================
   Appunite — developer tools, shipped to production on purpose.

   A software house selling engineering credibility should be inspectable. So
   the same handles we build with stay available to anyone who opens the console:
   real renderer counters, a real FPS sampler, live scene retuning, and a
   shareable URL of whatever look you dial in.

   Rules this file keeps:
   - every number is measured, never decorative. `renderer.info` is three.js's
     own counter; FPS is sampled from real frame timestamps.
   - it reports its own caveats (a throttled tab really does drop rAF, and the
     sampler says so rather than pretending).
   - nothing here is required for the page to work; it is purely additive.
   ========================================================================== */

const LIME = '#D0FF6D';
const MONO = 'font-family:ui-monospace,SFMono-Regular,Menlo,monospace';

/** Keys the engine panel and the URL share. Kept in one place so the panel,
    the URL codec and the console API can never drift apart. */
export const ENGINE_PARAMS = [
  { key: 'size',   label: 'Dot size',   min: 0.6, max: 2.4, step: 0.01 },
  { key: 'gain',   label: 'Brightness', min: 0.4, max: 2.0, step: 0.01 },
  { key: 'bloom',  label: 'Bloom',      min: 0,   max: 1.6, step: 0.01 },
  { key: 'radius', label: 'Bloom size', min: 0.1, max: 1.0, step: 0.01 },
  { key: 'thresh', label: 'Threshold',  min: 0.1, max: 0.9, step: 0.01 },
  { key: 'scrim',  label: 'Scrim',      min: 0.3, max: 1.0, step: 0.01 },
];

const MODES = ['grid', 'pulse', 'tree', 'field', 'flow'];

/** Current look, read back from the live scene rather than from a cached copy. */
export function readLook(Film) {
  const cs = getComputedStyle(document.documentElement).getPropertyValue('--scrim').trim();
  /* Film.look() returns the tunable BASELINE, not the live uniforms — those carry
     per-frame animation (ignition flash, the core's breathing), which would make
     every read differ and spray junk into the shared URL. */
  const l = Film.look();
  return {
    mode: Film.mode,
    size: +l.size.toFixed(2),
    gain: +l.gain.toFixed(2),
    bloom: +l.bloom.toFixed(2),
    radius: +l.radius.toFixed(2),
    thresh: +l.thresh.toFixed(2),
    scrim: +(parseFloat(cs) || 0.82).toFixed(2),
  };
}

/* ------------------------------------------------------------ URL sharing
   Compact, human-readable query param: ?fx=mode:flow,gain:1.5,bloom:0.9
   Only keys that differ from the shipped default are written, so a plain URL
   stays plain. */
export function encodeLook(look, defaults) {
  const parts = [];
  if (look.mode !== defaults.mode) parts.push(`mode:${look.mode}`);
  ENGINE_PARAMS.forEach(({ key }) => {
    if (Math.abs(look[key] - defaults[key]) > 0.005) parts.push(`${key}:${look[key]}`);
  });
  return parts.join(',');
}

export function decodeLook(raw) {
  const out = {};
  if (!raw) return out;
  raw.split(',').forEach((pair) => {
    const [k, v] = pair.split(':');
    if (!k || v === undefined) return;
    if (k === 'mode') { if (MODES.includes(v)) out.mode = v; return; }
    const spec = ENGINE_PARAMS.find((p) => p.key === k);
    if (!spec) return;
    const n = parseFloat(v);
    if (Number.isFinite(n)) out[k] = Math.min(spec.max, Math.max(spec.min, n));
  });
  return out;
}

export function initDevtools(Film, { defaults, onShare } = {}) {
  if (!Film || !Film.ready) return null;

  /** Real frame timestamps over a window. Honest about throttling: a hidden or
      backgrounded tab genuinely stops firing rAF, and we say so. */
  const fps = (ms = 1000) => new Promise((resolve) => {
    const t0 = performance.now();
    let frames = 0;
    const tick = () => {
      frames++;
      if (performance.now() - t0 < ms) requestAnimationFrame(tick);
      else {
        const elapsed = performance.now() - t0;
        resolve({
          fps: +(frames / (elapsed / 1000)).toFixed(1),
          frames,
          sampledMs: Math.round(elapsed),
          note: document.visibilityState === 'visible'
            ? 'sampled from real rAF timestamps'
            : 'tab is hidden — the browser throttles rAF, so this is a floor, not a rate',
        });
      }
    };
    requestAnimationFrame(tick);
  });

  /** three.js's own counters — not an estimate. */
  const gpu = () => {
    const i = Film.renderer.info;
    return {
      drawCalls: i.render.calls,
      triangles: i.render.triangles,
      points: i.render.points,
      lines: i.render.lines,
      geometries: i.memory.geometries,
      textures: i.memory.textures,
      programs: i.programs ? i.programs.length : null,
      dpr: Film.renderer.getPixelRatio(),
    };
  };

  const info = () => ({
    mode: Film.mode,
    processes: Film.live ? Film.live.length / 3 : null,
    ambient: !!Film.ambient,
    reducedMotion: !!Film.reduced,
    scrollProgress: +(Film.pSmooth ?? Film.p).toFixed(3),
    look: readLook(Film),
  });

  /** A single call that answers "is this page actually healthy on my machine". */
  const audit = async () => {
    const f = await fps(600);
    const g = gpu();
    const findings = [];
    if (f.fps < 45 && document.visibilityState === 'visible') {
      findings.push(`frame rate is ${f.fps} — try Appunite.film.mode('field') for the lightest scene`);
    }
    if (g.dpr > 1.75) findings.push('device pixel ratio above our 1.75 cap — unexpected');
    if (Film.reduced) findings.push('prefers-reduced-motion is on, so the film holds a static pose by design');
    return { fps: f, gpu: g, film: info(), findings: findings.length ? findings : ['nothing to flag'] };
  };

  const api = {
    stack: ['vite', 'three.js', 'gsap + ScrollTrigger', 'native scroll (no hijacking)'],
    repo: 'https://github.com/dawidjastrzaballegro/au_website',

    film: {
      info,
      /** Live-retune the background. Same call the on-page engine panel makes. */
      tune: (o) => { const r = Film.tune(o); if (onShare) onShare(); return r; },
      /** Switch choreography: grid | pulse | tree | field | flow */
      mode: (m) => { const r = Film.setMode(m); if (onShare) onShare(); return r; },
      /** Jump the film to a scroll progress in [0,1] without moving the page. */
      at: (p) => { Film.p = Film.pSmooth = Math.min(1, Math.max(0, p)); Film.frame(); return Film.pSmooth; },
      modes: MODES.slice(),
    },

    perf: { fps, gpu, audit },

    /** The current look as a shareable URL. */
    share: () => {
      const look = readLook(Film);
      const fx = encodeLook(look, defaults || look);
      const url = new URL(location.href);
      if (fx) url.searchParams.set('fx', fx); else url.searchParams.delete('fx');
      return url.toString();
    },

    reset: () => {
      if (!defaults) return null;
      Film.setMode(defaults.mode);
      Film.tune(defaults);
      if (onShare) onShare();
      return readLook(Film);
    },

    help() {
      const h = (s) => [`%c${s}`, `${MONO};color:${LIME}`];
      console.log(...h('Appunite — engine console'));
      console.log(
        `%cfilm%c   .info()  .tune({size,gain,bloom,radius,thresh,scrim})  .mode('flow')  .at(0.5)\n`
        + `%cperf%c   .fps()  .gpu()  .audit()\n`
        + `%cshare%c  Appunite.share()  →  URL that reproduces the look you dialled in\n`
        + `%creset%c  Appunite.reset()  →  back to the shipped look`,
        `${MONO};color:${LIME}`, MONO, `${MONO};color:${LIME}`, MONO,
        `${MONO};color:${LIME}`, MONO, `${MONO};color:${LIME}`, MONO,
      );
      return undefined;   // keeps the console from echoing a return value
    },
  };

  window.Appunite = api;

  /* Console greeting. Aimed at exactly one person: whoever opens devtools. */
  console.log(
    `%c\n  ▄▖▄▖▄▖▖▖▖ ▖▄▖▄▖▄▖\n  ▌▌▙▌▙▌▌▌▛▖▌▐ ▐ ▙▖\n  ▛▌▌ ▌ ▙▌▌▝▌▟▖▐ ▙▖\n  ▘ ▘\n`,
    `${MONO};color:${LIME};font-size:11px;line-height:1.15`,
  );
  console.log(
    `%cBuilt on the BEAM mindset: inspectable, and it heals when you poke it.%c\n`
    + `Type %cAppunite.help()%c for the engine console. Source: %c${api.repo}`,
    `${MONO};color:#AFAFAF`, MONO,
    `${MONO};color:${LIME}`, MONO, `${MONO};color:#898989`,
  );

  return api;
}
