/* ==========================================================================
   Appunite — the BEAM, to poke at
   A small interactive supervision tree. Crash a worker (click it, or the
   button) and its supervisor restarts it — the restart counter climbs while
   uptime stays 100%. The Elixir/OTP value proposition, made tangible.

   Robustness: the essential outcomes — a process appears, a crashed process
   comes back, the counter climbs — are driven by timers + an immediate redraw,
   NOT by the requestAnimationFrame loop. Embedded preview panes throttle or
   suspend rAF, which would otherwise leave the demo looking frozen ("I add a
   process and nothing happens"). rAF is kept only for the smooth in-between
   motion (grow, fall, bob) when it is actually running.

   Palette stays on-brand — black, Appunite lime, a white-hot spark on failure.
   ========================================================================== */

const LIME = [208, 255, 109];   // #D0FF6D
const MAX_WORKERS = 9;
const MIN_WORKERS = 4;

export function initBeamDemo() {
  const root = document.getElementById('beam');
  if (!root) return;
  const canvas = root.querySelector('#beamCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RESTART_MS = reduced ? 80 : 460;

  const elProc = root.querySelector('[data-stat="proc"]');
  const elRestart = root.querySelector('[data-stat="restart"]');
  const btnKill = root.querySelector('[data-act="kill"]');
  const btnAdd = root.querySelector('[data-act="add"]');

  let W = 0, H = 0, dpr = 1;
  const sup = { x: 0, y: 0, pulse: 0 };
  let workers = [];
  let restarts = 0;
  let seed = 0;

  const rnd = () => Math.random();

  function makeWorker() {
    return { id: ++seed, x: 0, y: 0, tx: 0, ty: 0, state: 'spawning', s: 0, flash: 0, phase: rnd() * 6.283 };
  }

  function placeSlots() {
    const n = workers.length;
    const spread = Math.min(W * 0.84, 760);
    const baseY = H * 0.74;
    workers.forEach((w, i) => {
      const t = n === 1 ? 0.5 : i / (n - 1);
      w.tx = sup.x - spread / 2 + t * spread;
      w.ty = baseY - Math.sin(t * Math.PI) * 22;   // a gentle arc, not a flat row
    });
  }

  function layout() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sup.x = W / 2; sup.y = H * 0.2;
    placeSlots();
    drawNow();
  }

  function stats() {
    if (elProc) elProc.textContent = String(workers.length);
    if (elRestart) elRestart.textContent = String(restarts);
  }

  /* --------------------------------------------------- state changes (robust)
     Each of these guarantees a visible result on its own — an immediate redraw,
     and a timer for the restart — so the demo works even when rAF is throttled. */
  function crash(w) {
    if (!w || w.state !== 'alive') return;
    w.state = 'dying';
    w.flash = 1;
    sup.pulse = 1;              // the supervisor notices
    drawNow();
    window.setTimeout(() => {   // supervisor restarts the child in place
      w.state = 'spawning';
      w.s = Math.max(w.s, 0.25);
      w.x = w.tx; w.y = w.ty - 24;
      w.flash = 0;
      restarts++; stats();
      drawNow();
    }, RESTART_MS);
  }

  function killRandom() {
    const alive = workers.filter((w) => w.state === 'alive');
    if (alive.length) crash(alive[(alive.length * rnd()) | 0]);
  }

  function addWorker() {
    if (workers.length >= MAX_WORKERS) return;
    const w = makeWorker();
    workers.push(w);
    placeSlots();
    w.x = w.tx; w.y = w.ty;         // appear at its own slot
    w.s = 0.5;                      // already visible; the loop finishes the grow-in
    w.state = 'spawning';
    stats();
    drawNow();
  }

  /* ------------------------------------------------------------- rendering */
  function dot(x, y, r, rgb, alpha) {
    const [cr, cg, cb] = rgb;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, `rgba(${cr},${cg},${cb},${alpha})`);
    g.addColorStop(0.35, `rgba(${cr},${cg},${cb},${alpha * 0.5})`);
    g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.2, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = `rgba(${cr},${cg},${cb},${Math.min(1, alpha + 0.15)})`;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.6, 0, 6.283);
    ctx.fill();
  }

  function draw(t) {
    if (!W) return;
    ctx.clearRect(0, 0, W, H);

    ctx.lineWidth = 1;
    workers.forEach((w) => {
      if (w.s < 0.02) return;
      ctx.strokeStyle = `rgba(255,255,255,${0.13 * w.s})`;
      ctx.beginPath();
      ctx.moveTo(sup.x, sup.y);
      ctx.lineTo(w.x, w.y);
      ctx.stroke();
    });

    workers.forEach((w) => {
      const white = w.flash;
      const rgb = [
        LIME[0] + (255 - LIME[0]) * white,
        LIME[1] + (255 - LIME[1]) * white,
        LIME[2] + (255 - LIME[2]) * white,
      ];
      const a = w.state === 'dying' ? w.s * 0.7 : w.s;
      if (a > 0.02) dot(w.x, w.y, 4.5 + white * 3, rgb, a);
    });

    dot(sup.x, sup.y, 6.5 + sup.pulse * 2, LIME, 1);
    if (sup.pulse > 0.02) {
      ctx.strokeStyle = `rgba(${LIME[0]},${LIME[1]},${LIME[2]},${sup.pulse * 0.5})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sup.x, sup.y, 10 + (1 - sup.pulse) * 34, 0, 6.283);
      ctx.stroke();
    }

    // labels, so the metaphor reads at a glance
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    // clear of the node's glow (radius ~21px) so the label reads as a caption
    ctx.fillText('SUPERVISOR', sup.x, sup.y - 28);
    ctx.fillStyle = 'rgba(175,175,175,0.6)';
    ctx.fillText('WORKER PROCESSES', W / 2, Math.min(H - 74, H * 0.74 + 44));
    ctx.textAlign = 'start';
  }

  function drawNow() { draw(performance.now() / 1000); }

  /* rAF only smooths the in-between motion; correctness never depends on it. */
  function stepMotion(t) {
    sup.pulse *= 0.92;
    workers.forEach((w) => {
      if (w.state === 'spawning') {
        w.s += (1 - w.s) * 0.14;
        if (w.s > 0.985) { w.s = 1; w.state = 'alive'; }
      } else if (w.state === 'dying') {
        w.s *= 0.86;
        w.y += 1.4;                 // the crashed process falls away until the restart lands
      }
      w.flash *= 0.88;
      const bob = Math.sin(t * 1.4 + w.phase) * 4;
      w.x += (w.tx - w.x) * 0.12;
      w.y += (w.ty + bob - w.y) * 0.12;
    });
  }

  /* ------------------------------------------------------------- interaction */
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    let best = null, bd = 28 * 28;
    workers.forEach((w) => {
      if (w.state !== 'alive') return;
      const dx = w.x - px, dy = w.y - py, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = w; }
    });
    if (best) crash(best);
  });

  if (btnKill) btnKill.addEventListener('click', killRandom);
  if (btnAdd) btnAdd.addEventListener('click', addWorker);

  /* ------------------------------------------------------------- boot */
  for (let i = 0; i < 6; i++) workers.push(makeWorker());
  layout();
  workers.forEach((w) => { w.s = 1; w.state = 'alive'; w.x = w.tx; w.y = w.ty; });
  stats();
  drawNow();

  if ('ResizeObserver' in window) new ResizeObserver(layout).observe(canvas);
  else window.addEventListener('resize', layout);

  // keep it alive on its own — a random worker crashes every ~2.8s. setInterval
  // fires even when rAF is throttled, so the demo is never truly static.
  if (!reduced) {
    window.setInterval(() => {
      const alive = workers.filter((w) => w.state === 'alive');
      if (alive.length > MIN_WORKERS) crash(alive[(alive.length * rnd()) | 0]);
    }, 2800);

    let last = performance.now();
    const loop = (now) => {
      stepMotion(now / 1000);
      draw(now / 1000);
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* dev hook: preview panes report visibilityState 'hidden', which suspends rAF,
     so tests drive the sim by hand instead of waiting on the loop */
  if (import.meta.env && import.meta.env.DEV) {
    window.__beam = {
      tick: (t) => { stepMotion(t); draw(t); },
      kill: killRandom, add: addWorker, crashAt: (i) => crash(workers[i]),
      state: () => ({ procs: workers.length, restarts, states: workers.map((w) => w.state) }),
    };
  }
}
