/* ==========================================================================
   Appunite — the film
   One black void. One accent: Appunite lime. The page opens with an Ignition
   burst, then scroll drives a single global progress p in [0,1]. The same 3000
   processes reorganise through the formations — field, grid, supervision tree,
   wave, core — routed per choreography, migrating from grey to lime. That
   migration IS the product: any stack → Elixir.
   ========================================================================== */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';

const LIME  = new THREE.Color('#D0FF6D');
/* Unlit processes use Appunite's own greys (Black 500 / Black 400). Both sit
   below the bloom threshold, so they read clearly without ever glowing. */
const GREY  = new THREE.Color('#626262');
const GREY2 = new THREE.Color('#898989');
const AMBER = new THREE.Color('#FFB55A');

const N = 3000;

/* ------------------------------------------------------------------ utils */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** local 0..1 progress inside a window */
const win = (p, a, b) => smooth(clamp((p - a) / (b - a)));

/* Deterministic PRNG so the composition is identical every load. */
function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------- formations */

function buildFormations(rnd) {
  const field = new Float32Array(N * 3);
  const grid  = new Float32Array(N * 3);   // ordered 3D lattice (the 'grid' tweak)
  const tree  = new Float32Array(N * 3);
  const wave  = new Float32Array(N * 3);   // full-screen sheet — tree/pulse penultimate act
  const core  = new Float32Array(N * 3);
  const constellation = new Float32Array(N * 3);   // scattered node network (tree mode 2nd act)
  const GX = 15, GY = 15, GZ = 14, GSPAN = 5.4;   // lattice dims (>= N when multiplied)
  const WX = 70, WZ = 44;                          // wave sheet grid (70*44 >= N)
  // constellation hubs — own RNG so the existing formations' layout is untouched
  const crng = mulberry(9137);
  const HUBS = 16, hubs = [];
  for (let h = 0; h < HUBS; h++) hubs.push([(crng() - 0.5) * 20, (crng() - 0.5) * 12, (crng() - 0.5) * 9 - 1]);

  /* -- supervision tree: root → 3 → 9 → 18 ------------------------------- */
  const nodes = [];
  const edges = [];
  const root = new THREE.Vector3(0, 3.0, 0);
  nodes.push(root);
  const l1 = [];
  for (let i = 0; i < 3; i++) {
    const v = new THREE.Vector3((i - 1) * 2.5, 1.1, (rnd() - 0.5) * 0.8);
    l1.push(v); nodes.push(v); edges.push([root, v]);
  }
  const l2 = [];
  l1.forEach((parent) => {
    for (let i = 0; i < 3; i++) {
      const v = new THREE.Vector3(parent.x + (i - 1) * 0.92, -0.8, parent.z + (rnd() - 0.5) * 1.1);
      l2.push(v); nodes.push(v); edges.push([parent, v]);
    }
  });
  l2.forEach((parent) => {
    for (let i = 0; i < 2; i++) {
      const v = new THREE.Vector3(parent.x + (i - 0.5) * 0.5, -2.6, parent.z + (rnd() - 0.5) * 1.3);
      nodes.push(v); edges.push([parent, v]);
    }
  });

  /* -- per-point targets ------------------------------------------------- */
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const o = i * 3;

    // A. field — the ambient concurrency of a running system. Volume is kept
    // deliberately tight: spread it wider and distance falloff eats the first
    // viewport, which then opens on the dimmest frame of the page.
    field[o]     = (rnd() - 0.5) * 16;
    field[o + 1] = (rnd() - 0.5) * 10;
    field[o + 2] = (rnd() - 0.5) * 11 - 1;

    // B. grid — an ordered 3D lattice: raw concurrency snapped into a clean,
    // architectural structure. Used by the 'grid' choreography as its middle act.
    const gx = i % GX, gy = Math.floor(i / GX) % GY, gz = Math.floor(i / (GX * GY));
    grid[o]     = (gx / (GX - 1) - 0.5) * GSPAN + (rnd() - 0.5) * 0.05;
    grid[o + 1] = (gy / (GY - 1) - 0.5) * GSPAN + (rnd() - 0.5) * 0.05;
    grid[o + 2] = (gz / (GZ - 1) - 0.5) * GSPAN - 1 + (rnd() - 0.5) * 0.05;

    // C. tree — clustered on supervision nodes
    const nd = nodes[i % nodes.length];
    const r = 0.2 + rnd() * 0.16;
    const th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1);
    tree[o]     = nd.x + r * Math.sin(ph) * Math.cos(th);
    tree[o + 1] = nd.y + r * Math.sin(ph) * Math.sin(th);
    tree[o + 2] = nd.z + r * Math.cos(ph);

    // C2. constellation — points clustered on a handful of scattered hubs; the
    // message-links then draw a network web between them. A distributed-system
    // motif, not a hierarchy — replaces the literal tree in the 'tree' mode so it
    // no longer mirrors the on-page supervision-tree section.
    const hub = hubs[i % HUBS];
    constellation[o]     = hub[0] + (crng() - 0.5) * 2.0;
    constellation[o + 1] = hub[1] + (crng() - 0.5) * 2.0;
    constellation[o + 2] = hub[2] + (crng() - 0.5) * 2.0;

    // D. wave — a full-screen sheet of points facing the camera. Concentric
    // ripples radiate from the centre (animated in frame()). Deliberately big and
    // centred, not a compact shape: it fills the viewport instead of sitting in it.
    const wx = i % WX, wz = Math.floor(i / WX);
    wave[o]     = (wx / (WX - 1) - 0.5) * 17.0 + (rnd() - 0.5) * 0.08;
    wave[o + 1] = (wz / (WZ - 1) - 0.5) * 12.0 + (rnd() - 0.5) * 0.08;
    wave[o + 2] = -1.0 + (rnd() - 0.5) * 0.15;

    // E. core — a tight resolved shell
    const cr = 1.5 + rnd() * 0.1;
    const ct = rnd() * Math.PI * 2, cp = Math.acos(2 * rnd() - 1);
    core[o]     = cr * Math.sin(cp) * Math.cos(ct);
    core[o + 1] = cr * Math.sin(cp) * Math.sin(ct);
    core[o + 2] = cr * Math.cos(cp);
  }

  /* -- message links: short hops between neighbouring processes -------------
     The hero act is otherwise pure dust, and dust reads as nothing. Continuous
     lines give the first viewport form. Semantically honest too: BEAM processes
     communicate by passing messages. We store the point-index PAIRS (not fixed
     coordinates) so the links can follow the live points through every act — a
     living network that reorganises with the cloud instead of vanishing. */
  const pairs = [];
  for (let s = 0; s < 420; s++) {
    const i = Math.floor(rnd() * N);
    for (let attempt = 0; attempt < 40; attempt++) {
      const j = Math.floor(rnd() * N);
      if (j === i) continue;
      const dx = field[i * 3] - field[j * 3];
      const dy = field[i * 3 + 1] - field[j * 3 + 1];
      const dz = field[i * 3 + 2] - field[j * 3 + 2];
      if (dx * dx + dy * dy + dz * dz < 3.2) { pairs.push(i, j); break; }
    }
  }
  const msgPairs = new Uint16Array(pairs);
  const msgPos = new Float32Array(pairs.length * 3);   // 2 endpoints × 3, per pair
  for (let k = 0; k < pairs.length; k++) {
    const src = pairs[k] * 3, d = k * 3;
    msgPos[d] = field[src]; msgPos[d + 1] = field[src + 1]; msgPos[d + 2] = field[src + 2];
  }

  return { field, grid, tree, constellation, wave, core, edges, msgPairs, msgPos };
}

/* ==================================================================== Film */

const Film = {
  ready: false,
  /** Resolves after the first frame is actually on screen, so the boot screen
      never lifts on an empty canvas. */
  firstFrame: null,

  init(canvas, opts = {}) {
    if (!canvas) return;
    /* Ambient mode: the process field and its message traffic only, no acts.
       Subpages carry dense service copy, so the film is texture there, never a
       narrative competing for attention. */
    this.ambient = !!opts.ambient;
    this.canvas = canvas;
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.firstFrame = new Promise((res) => { this._firstFrameDone = res; });

    const rnd = mulberry(20150421);
    this.F = buildFormations(rnd);

    this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: false, alpha: true, powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.renderer.setPixelRatio(this.dpr);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);
    this.camera.position.set(0, 0, 12);

    /* -- points ---------------------------------------------------------- */
    const geo = new THREE.BufferGeometry();
    this.live = new Float32Array(this.F.field);           // morph target buffer
    geo.setAttribute('position', new THREE.BufferAttribute(this.live, 3));

    const sizes = new Float32Array(N);
    const thresh = new Float32Array(N);
    const cA = new Float32Array(N * 3);
    const cB = new Float32Array(N * 3);
    const r2 = mulberry(7331);
    for (let i = 0; i < N; i++) {
      // world-space dot size. Kept small on purpose: these are processes, not
      // bokeh. At dist ~10 this resolves to roughly 1–3.5 screen px.
      sizes[i] = 0.55 + r2() * 1.55;
      thresh[i] = r2();                                    // staggers the ignition
      const base = r2() > 0.72 ? GREY2 : GREY;
      cA[i * 3] = base.r; cA[i * 3 + 1] = base.g; cA[i * 3 + 2] = base.b;
      // one process in ~90 is the ungoverned one: it ignites amber, not lime
      const hot = r2() > 0.989 ? AMBER : LIME;
      cB[i * 3] = hot.r; cB[i * 3 + 1] = hot.g; cB[i * 3 + 2] = hot.b;
    }
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aThresh', new THREE.BufferAttribute(thresh, 1));
    geo.setAttribute('aColorA', new THREE.BufferAttribute(cA, 3));
    geo.setAttribute('aColorB', new THREE.BufferAttribute(cB, 3));

    this.uniforms = {
      uIgnite: { value: 0 },
      uDpr: { value: this.dpr },
      uPulse: { value: 0 },
      uSize: { value: 1.3 },    // live intensity knob, see Film.tune()
      uGain: { value: 1.15 },
      uCalm: { value: 1 },      // the film's own retreat over the contact act
      uTime: { value: 0 },      // drives the per-point twinkle
      uFlow: { value: 0 },      // 0 = structured film, 1 = flow-field choreography
      uCursor: { value: new THREE.Vector2(0, 0) }, // pointer in NDC
      uAspect: { value: 1 },    // viewport w/h, so the halo stays round
      uCursorAmt: { value: 0 }, // eases in on first pointer move; 0 = no glow
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute float aSize;
        attribute float aThresh;
        attribute vec3 aColorA;
        attribute vec3 aColorB;
        uniform float uIgnite;
        uniform float uDpr;
        uniform float uPulse;
        uniform float uSize;
        uniform float uGain;
        uniform float uCalm;
        uniform float uTime;
        uniform float uFlow;
        uniform vec2 uCursor;
        uniform float uAspect;
        uniform float uCursorAmt;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float lit = smoothstep(aThresh - 0.22, aThresh + 0.22, uIgnite);
          vColor = mix(aColorA, aColorB, lit);
          float dist = max(-mv.z, 0.001);
          float pulse = 1.0 + uPulse * 0.22 * sin(aThresh * 34.0 + uPulse * 7.0);
          // subtle twinkle — each point breathes on its own phase, a touch more
          // alive in flow mode where the field is the whole show
          float tw = 1.0 + (0.12 + 0.18 * uFlow) * sin(uTime * 1.6 + aThresh * 40.0);
          // 9.0 keeps a dot a dot. Anything near the old 260.0 turns 3000
          // points into overlapping 100px discs and the copy drowns.
          gl_PointSize = clamp(aSize * uDpr * pulse * tw * uSize * (9.0 / dist), 0.6, 7.5);
          vAlpha = mix(0.34, 0.88, lit) * uGain * uCalm * clamp(1.0 - dist / 26.0, 0.0, 1.0)
                   * (0.7 + 0.3 * tw);
          // cursor spotlight — points near the pointer (measured in screen space,
          // so it tracks the cursor through any 3D motion) pool toward lime, grow
          // and brighten. Bloom then blooms that lime pool into a soft halo that
          // follows the cursor.
          vec2 ndc = gl_Position.xy / max(gl_Position.w, 1e-4);
          float cd = distance(vec2(ndc.x * uAspect, ndc.y),
                              vec2(uCursor.x * uAspect, uCursor.y));
          float halo = uCursorAmt * exp(-cd * cd / 0.10) * step(0.0, gl_Position.w);
          vColor = mix(vColor, vec3(0.816, 1.0, 0.427), clamp(halo, 0.0, 1.0) * 0.66);
          gl_PointSize = min(gl_PointSize * (1.0 + halo * 0.85), 11.0);
          vAlpha *= (1.0 + halo * 1.55);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.06, d);
          gl_FragColor = vec4(vColor, a * vAlpha);
        }`,
    });

    this.points = new THREE.Points(geo, mat);
    this.scene.add(this.points);

    /* -- supervision links ----------------------------------------------- */
    const ev = new Float32Array(this.F.edges.length * 6);
    this.F.edges.forEach(([a, b], i) => {
      ev.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
    });
    const lgeo = new THREE.BufferGeometry();
    lgeo.setAttribute('position', new THREE.BufferAttribute(ev, 3));
    this.linkMat = new THREE.LineBasicMaterial({
      color: LIME, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    });
    this.links = new THREE.LineSegments(lgeo, this.linkMat);
    this.scene.add(this.links);

    /* Message traffic: a living network whose endpoints track the live points
       every frame (see frame()), so the links follow the cloud through every
       act instead of vanishing once a formation stands. */
    this.msgPairs = this.F.msgPairs;
    this.msgPos = this.F.msgPos;                 // updated in place per frame
    const mgeo = new THREE.BufferGeometry();
    this.msgAttr = new THREE.BufferAttribute(this.msgPos, 3);
    this.msgAttr.setUsage(THREE.DynamicDrawUsage);
    mgeo.setAttribute('position', this.msgAttr);
    this.msgMat = new THREE.LineBasicMaterial({
      color: GREY2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    });
    this.msgs = new THREE.LineSegments(mgeo, this.msgMat);
    this.scene.add(this.msgs);

    /* Act IV needs readable form, not just dots: a wireframe shell at the mesh
       radius. Continuous lines survive low luminance where points vanish. */
    this.wireMat = new THREE.LineBasicMaterial({
      color: LIME, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    });
    this.wire = new THREE.LineSegments(
      new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(3.35, 2)),
      this.wireMat
    );
    this.scene.add(this.wire);

    /* -- bloom: this is what makes lime glow and grey stay dim ----------- */
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // strength, radius, threshold. Threshold 0.58 is the whole trick: lime is
    // luminous enough to bloom, the greys sit under it and stay dim.
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.68, 0.55, 0.58);
    this.composer.addPass(this.bloom);
    // afterimage = light trails; only switched on in flow mode for streaking currents
    this.after = new AfterimagePass(0.86);
    this.after.enabled = false;
    this.composer.addPass(this.after);

    /* Layout-derived defaults; overwritten by configure() with measured spans. */
    this.W = {
      tree:   [0.36, 0.56],
      mesh:   [0.60, 0.78],
      core:   [0.84, 1.00],
      ignite: [0.12, 0.64],
      pulse:  [0.62, 0.74],
      calm:   [0.86, 0.94],
    };

    this.p = 0; this.pSmooth = 0;
    this.mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    this.cursorAmt = 0;      // eased glow strength
    this.cursorTarget = 0;   // 1 once the pointer has moved (skip touch/idle)
    this.visible = true;

    /* Four choreographies share one point cloud, flipped by the UI switch
       (the choice persists). All the structured ones open with the same
       Ignition burst — see igniteEntrance():
         'tree'  = full arc:             ignite → field → network → wave → core
         'pulse' = leaner arc, no tree:  ignite → field → wave → core
         'grid'  = ordered lattice:      ignite → field → grid → core
         'field' = act one only:         ignite → field (dots + message lines), held
         'flow'  = curl-noise field (organic, streaming lime currents) */
    this.vel = new Float32Array(N * 3);          // per-point velocity, flow mode
    this.blend = 0;                               // eased 0→1 toward flow
    this.entrance = 1;                            // Ignition progress (1 = settled)
    this.entranceActive = false;
    this._entPending = false;                     // armed behind the boot curtain, waiting for reveal()
    this._entT0 = null;
    this._bloomBase = 0.52;
    const MODES = ['tree', 'pulse', 'grid', 'field', 'flow'];
    /* 'grid' is the default a first-time visitor sees — it leads the switch, so the
       page opens on the same choreography the control reads left-to-right. */
    let saved = 'grid';
    try { saved = localStorage.getItem('appunite-film-mode') || 'grid'; } catch {}
    this.mode = MODES.includes(saved) ? saved : 'grid';
    this.applyModeLook();
    // Arm the burst but hold it: it must detonate when the boot curtain lifts,
    // not while it is still hidden behind it. main.js calls reveal() at the wipe.
    if (this.mode !== 'flow' && !this.ambient && !this.reduced) this.armEntrance();

    this._onResize = this.resize.bind(this);
    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;   // spotlight is a mouse affordance
      this.mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      this.mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      this.cursorTarget = 1;
    }, { passive: true });
    document.addEventListener('visibilitychange', () => {
      this.visible = !document.hidden;
    });

    this.resize();
    this.ready = true;

    this.t0 = performance.now();
    if (this.reduced) { this.setProgress(0.62); this.frame(); }   // one static, resolved pose
    else this.loop();
  },

  setProgress(p) { this.p = clamp(p); },

  /** Flip choreography between 'tree' | 'pulse' | 'grid' | 'field' | 'flow'. */
  setMode(m) {
    const next = ['tree', 'pulse', 'grid', 'field', 'flow'].includes(m) ? m : 'grid';
    if (next === this.mode) return this.mode;
    this.mode = next;
    try { localStorage.setItem('appunite-film-mode', next); } catch {}
    if (next === 'flow') {
      // seed the field from wherever the points are, with a gentle outward kick
      const r = mulberry(4242);
      for (let i = 0; i < N * 3; i++) this.vel[i] = (r() - 0.5) * 0.6;
    }
    this.applyModeLook();
    if (next !== 'flow' && !this.ambient) this.igniteEntrance();  // reboot burst masks the swap
    if (this.reduced) this.frame();
    return this.mode;
  },

  /** Arm the Ignition entrance without starting it: the point cloud collapses
      to a single bright nucleus and waits behind the boot curtain until
      reveal() fires. Used on first load so the burst is seen, not wasted. */
  armEntrance() {
    if (this.reduced) return;
    this._entPending = true;
    this.entrance = 0;
    this.entranceActive = false;
    this.after.enabled = true;
  },

  /** Detonate a pending (armed) entrance now — called the instant the boot
      curtain begins to lift, so the burst plays in full view. Idempotent. */
  reveal() {
    if (this._entPending) this.igniteEntrance();
  },

  /** Fire the Ignition entrance immediately: the field detonates outward from a
      bright collapsed core, then settles. Used on every switch into a structured
      mode (the page is already visible then). */
  igniteEntrance() {
    if (this.reduced) return;
    this._entPending = false;
    this.entrance = 0;
    this.entranceActive = true;
    this._entT0 = null;
    this.after.enabled = true;   // streak the burst; applyModeLook restores at settle
  },

  /** Per-mode look: which acts route through the morph, plus the glow profile.
      Flow runs hottest — stronger bloom, bigger points, light trails. */
  applyModeLook() {
    const m = this.mode;
    // route: which intermediate/final formations this choreography visits
    this.route = {
      constellation: m === 'tree',   // 'tree' mode's 2nd act is now a network, not a tree
      grid: m === 'grid',
      mesh: m === 'tree' || m === 'pulse',
      core: m === 'tree' || m === 'pulse' || m === 'grid',
      // 'field' routes to nothing: just the resting dots-and-lines act, held.
    };
    const flow = m === 'flow';
    /* Flow is the densest choreography, so it gets a slightly lower gain than the
       structured modes — at parity its cloud drowns the hero lede. */
    this._bloomBase = flow ? 0.72 : 0.68;
    this.bloom.strength = this._bloomBase;
    this.bloom.radius = flow ? 0.58 : 0.55;
    this._sizeBase = flow ? 1.52 : 1.5;
    this.uniforms.uSize.value = this._sizeBase;
    this.uniforms.uGain.value = flow ? 1.34 : 1.38;
    this.after.enabled = flow;
    if (this.after.uniforms.damp) this.after.uniforms.damp.value = flow ? 0.8 : 0.82;

    /* Re-apply anything the visitor tuned (panel or shared ?fx= URL) on top of
       the mode's own look, so switching choreographies never silently discards it. */
    const t = this._tuned;
    if (t) {
      if (t.size   !== undefined) { this._sizeBase = t.size; this.uniforms.uSize.value = t.size; }
      if (t.bloom  !== undefined) { this._bloomBase = t.bloom; this.bloom.strength = t.bloom; }
      if (t.gain   !== undefined) this.uniforms.uGain.value = t.gain;
      if (t.radius !== undefined) this.bloom.radius = t.radius;
    }
  },

  /** One integration step of the curl-noise flow field (flow mode only). */
  flowStep(t) {
    const live = this.live, vel = this.vel, p = this.pSmooth;
    const speed = 0.4 + p * 0.8;       // scroll accelerates the current (kept calm)
    const turb = 0.4 + p * 0.45;       // and roughens it
    const B = 9.5;                     // wrap-around half-box
    // a swirl toward the pointer, so the field feels handled
    const mx = this.mouse.x * 7, my = -this.mouse.y * 5;
    for (let i = 0; i < N; i++) {
      const o = i * 3;
      let x = live[o], y = live[o + 1], z = live[o + 2];
      // cheap pseudo-curl: layered sines, divergence-light enough to read as flow
      const fx = Math.sin(y * 0.32 + t * 0.4) + Math.cos(z * 0.21 - t * 0.31);
      const fy = Math.sin(z * 0.30 + t * 0.35) + Math.cos(x * 0.19 + t * 0.27);
      const fz = Math.sin(x * 0.28 - t * 0.33) + Math.cos(y * 0.23 + t * 0.29);
      // gentle pull toward the pointer swirl
      const dxm = mx - x, dym = my - y;
      vel[o]     = lerp(vel[o],     fx * turb + dxm * 0.006, 0.05);
      vel[o + 1] = lerp(vel[o + 1], fy * turb + dym * 0.006, 0.05);
      vel[o + 2] = lerp(vel[o + 2], fz * turb, 0.05);
      x += vel[o] * speed * 0.045;
      y += vel[o + 1] * speed * 0.045;
      z += vel[o + 2] * speed * 0.045;
      if (x > B) x -= 2 * B; else if (x < -B) x += 2 * B;
      if (y > B) y -= 2 * B; else if (y < -B) y += 2 * B;
      if (z > B) z -= 2 * B; else if (z < -B) z += 2 * B;
      live[o] = x; live[o + 1] = y; live[o + 2] = z;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    // currents glow: mostly lime, a few greys streaking through
    this.uniforms.uIgnite.value = 0.78;
    this.uniforms.uPulse.value = 0.4 + 0.3 * Math.sin(t * 0.9);
    this.uniforms.uCalm.value = 1;
    this.linkMat.opacity = 0; this.msgMat.opacity = 0; this.wireMat.opacity = 0;
    // camera: slow drift + pointer parallax, no dolly-through
    this.camera.position.set(
      Math.sin(t * 0.08) * 1.2 + this.mouse.x * 1.1,
      Math.cos(t * 0.06) * 0.8 - this.mouse.y * 0.7,
      10.5
    );
    this.camera.lookAt(0, 0, 0);
    this.points.rotation.y += 0.0009;
  },

  /**
   * Bind the acts to where the copy actually is. Called by the choreographer
   * once real section offsets are known, so adding or reordering a section
   * re-times the film instead of desynchronising it.
   * Each window is [start, end] in global scroll progress.
   */
  configure(w) {
    if (!w) return;
    this.W = Object.assign({}, this.W, w);
  },

  /**
   * Live look controls. Every value is a multiplier or a raw pass setting, so
   * the film can be dialled in against real type instead of guessed at.
   *   size   dot scale        (0.6 = finer dust, 1.6 = chunky)
   *   gain   dot opacity      (0.5 = whisper, 1.4 = assertive)
   *   bloom  glow strength    (0 = off, 0.52 = shipped, 1.2 = hot)
   *   thresh what may bloom   (0.58 = lime only, 0.2 = greys glow too)
   *   radius glow spread
   *   scrim  page-side scrim  (0 = film unveiled, 1 = shipped, 1.4 = heavier)
   */
  tune(o = {}) {
    /* size and bloom must be written to their BASE values, not to the live
       uniform: every frame recomputes `uSize` from `_sizeBase` (the core's
       breathing) and `bloom.strength` from `_bloomBase` (the ignition flash),
       so anything written straight to the live value is gone next frame. */
    /* Remember what was tuned. applyModeLook() runs again when the ignition
       entrance settles and on every mode switch, and it would otherwise wipe a
       look that came from the panel or a shared ?fx= URL. */
    this._tuned = this._tuned || {};
    ['size', 'gain', 'bloom', 'radius'].forEach((k) => {
      if (o[k] !== undefined) this._tuned[k] = o[k];
    });

    if (o.size   !== undefined) { this._sizeBase = o.size; this.uniforms.uSize.value = o.size; }
    if (o.bloom  !== undefined) { this._bloomBase = o.bloom; this.bloom.strength = o.bloom; }
    if (o.gain   !== undefined) this.uniforms.uGain.value = o.gain;
    if (o.thresh !== undefined) this.bloom.threshold = o.thresh;
    if (o.radius !== undefined) this.bloom.radius = o.radius;
    if (o.scrim  !== undefined) document.documentElement.style.setProperty('--scrim', o.scrim);
    if (this.reduced) this.frame();
    return this.look();
  },

  /** The tunable baseline — the values `tune()` writes and the panel reads back.
      Deliberately not the live uniforms, which carry per-frame animation. */
  look() {
    return {
      size: this._sizeBase, gain: this.uniforms.uGain.value,
      bloom: this._bloomBase, thresh: this.bloom.threshold, radius: this.bloom.radius,
    };
  },

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
    this.camera.aspect = w / h;
    // keep the whole formation in frame on narrow viewports
    this.camera.fov = w < 760 ? 68 : 52;
    this.camera.updateProjectionMatrix();
  },

  /* ------------------------------------------------------------ per-frame */
  frame() {
    const p = this.pSmooth;
    const t = (performance.now() - this.t0) / 1000;
    const F = this.F;

    this.uniforms.uTime.value = t;
    this.uniforms.uFlow.value += ((this.mode === 'flow' ? 1 : 0) - this.uniforms.uFlow.value) * 0.08;

    /* cursor spotlight — feed the eased pointer to the shader (both modes).
       uCursor uses NDC (y flipped from screen); uAspect keeps the halo round. */
    this.cursorAmt = lerp(this.cursorAmt, this.cursorTarget, 0.06);
    this.uniforms.uCursorAmt.value = this.cursorAmt;
    this.uniforms.uAspect.value = window.innerWidth / Math.max(window.innerHeight, 1);
    this.uniforms.uCursor.value.set(this.mouse.x, -this.mouse.y);

    /* Flow choreography takes the whole frame and returns early — it owns the
       point cloud and hides every structured element. */
    if (this.mode === 'flow') {
      this.mouse.x = lerp(this.mouse.x, this.mouse.tx, 0.045);
      this.mouse.y = lerp(this.mouse.y, this.mouse.ty, 0.045);
      this.flowStep(t);
      this.composer.render();
      if (this._firstFrameDone) { this._firstFrameDone(); this._firstFrameDone = null; }
      return;
    }

    /* Ignition entrance — the field detonates outward from a bright collapsed
       core, then springs into place. Time-based, plays on load / mode-in.
       Runs while entranceActive; scl is the radial scale (easeOutBack overshoot),
       flash spikes the glow at the moment of the burst. */
    let scl = 1, flash = 0;
    if (this._entPending) {
      // armed and waiting behind the curtain: a single bright nucleus at centre
      scl = 0.0001; flash = 1; this.entrance = 0;
    } else if (this.entranceActive) {
      if (this._entT0 == null) this._entT0 = performance.now();
      const e = Math.min(1, (performance.now() - this._entT0) / 1300);
      this.entrance = e;
      const c1 = 1.70158, c3 = c1 + 1;                 // easeOutBack
      scl = 1 + c3 * Math.pow(e - 1, 3) + c1 * Math.pow(e - 1, 2);
      flash = Math.pow(1 - e, 1.4);
      if (e >= 1) { this.entranceActive = false; this._entT0 = null; this.applyModeLook(); }
    }

    /* formation morph — routed per mode. Ambient (subpages) holds the field.
       The middle act is tree | grid | none depending on the choreography. */
    const W = this.W, R = this.route, amb = this.ambient;
    const toCon  = (!amb && R.constellation) ? win(p, W.tree[0], W.tree[1]) : 0;  // network — middle slot
    const toGrid = (!amb && R.grid) ? win(p, W.tree[0], W.tree[1]) : 0;  // grid shares the middle slot
    const toMesh = (!amb && R.mesh) ? win(p, W.mesh[0], W.mesh[1]) : 0;
    const toCore = (!amb && R.core) ? win(p, W.core[0], W.core[1]) : 0;
    const settle = Math.max(toCon, toGrid, toMesh, toCore);

    const live = this.live;
    for (let i = 0; i < N * 3; i++) {
      let v = F.field[i];
      if (toCon)  v = lerp(v, F.constellation[i], toCon);
      if (toGrid) v = lerp(v, F.grid[i], toGrid);
      if (toMesh) v = lerp(v, F.wave[i], toMesh);
      if (toCore) v = lerp(v, F.core[i], toCore);
      live[i] = scl === 1 ? v : v * scl;
    }
    // the field never fully settles: a running system always drifts. And when the
    // wave act stands, concentric ripples radiate from centre across the sheet.
    if (!this.reduced) {
      const drift = 0.055 * (1 - settle * 0.7) * (1 - toCore * 0.6) * scl;
      const ripAmp = 1.7 * toMesh * scl;               // wave act = route.mesh slot
      const ripple = ripAmp > 0.001;
      for (let i = 0; i < N; i++) {
        const o = i * 3;
        live[o]     += Math.sin(t * 0.32 + i * 0.021) * drift;
        live[o + 1] += Math.cos(t * 0.27 + i * 0.017) * drift;
        if (ripple) {
          const x = live[o], y = live[o + 1];
          const r = Math.sqrt(x * x + y * y);
          live[o + 2] += Math.sin(r * 1.15 - t * 2.3) * ripAmp * (1 / (1 + r * 0.08));
        }
      }
    }
    this.points.geometry.attributes.position.needsUpdate = true;

    /* keep the message network stitched to the live points, so the links follow
       the cloud through every act rather than disappearing at the first morph */
    const mp = this.msgPairs, mpos = this.msgPos;
    for (let m = 0; m < mp.length; m++) {
      const s = mp[m] * 3, d = m * 3;
      mpos[d] = live[s]; mpos[d + 1] = live[s + 1]; mpos[d + 2] = live[s + 2];
    }
    this.msgAttr.needsUpdate = true;

    /* Ignition: grey → lime. Starts at a non-zero floor so the first viewport
       already has lit processes — you are already running Elixir — instead of
       opening on the dimmest frame of the whole page. */
    /* Ambient holds a fixed, moderate ignition: some processes lit, no migration
       arc to tell, because that story belongs to the homepage. */
    /* The floor is the strongest visibility knob on the whole film: below the
       bloom threshold a point is grey and cannot glow at all, so raising the
       floor is what actually makes the first viewport read as alive. */
    this.uniforms.uIgnite.value = (this.ambient
      ? 0.66
      : 0.50 + win(p, W.ignite[0], W.ignite[1]) * 0.8) + flash * 0.55;
    // the burst blooms hot then falls back to the mode's baseline
    this.bloom.strength = this._bloomBase + flash * 1.0;
    /* the mesh act breathes — throughput, not decoration */
    this.uniforms.uPulse.value = win(p, W.pulse[0], W.pulse[1]) * (1 - toCore)
                               * (0.55 + 0.45 * Math.sin(t * 1.7));

    /* links only exist while the tree is standing */
    /* message traffic is strongest at rest and tears apart as the queue jams */
    /* Ease off over the contact act — but only partway. The form now sits on a
       solid panel, so the film no longer has to disappear for legibility; it
       just steps back so the copy column stays comfortable. */
    const calm = 1 - win(p, W.calm[0], W.calm[1]) * 0.35;
    this.uniforms.uCalm.value = calm;

    // message traffic now follows the live points, so it stays present through
    // every act — brightest on the resting field, gently dimmed once a formation
    // stands, and hidden only during the ignition burst
    // keep the links readable on the tree and core acts (~0.15); tamp them down
    // only on the wave act, where they stretch into a busy full-screen web. The
    // (1 - toCore) gate lifts that penalty once the core forms — otherwise win()
    // holds toMesh at 1 for the rest of the page and would dim the core act too.
    // the constellation act leans on the network, so the links get a boost there
    this.msgMat.opacity = (0.30 - settle * 0.12 - toMesh * (1 - toCore) * 0.12
                           + toCon * (1 - toCore) * 0.24) * calm * this.entrance;
    // the literal supervision-tree wireframe is retired — 'tree' mode is now a network
    this.linkMat.opacity = 0;
    /* the icosahedron shell belonged to the old sphere act; the penultimate act
       is now a double helix, so the round wireframe stays hidden */
    this.wireMat.opacity = 0;

    /* camera: dolly in through the acts + gentle orbit + pointer parallax */
    this.mouse.x = lerp(this.mouse.x, this.mouse.tx, 0.045);
    this.mouse.y = lerp(this.mouse.y, this.mouse.ty, 0.045);
    const z = lerp(12, 8.4, smooth(p)) - win(p, 0.84, 1) * 1.6;
    this.camera.position.set(
      Math.sin(p * 1.15) * 1.5 + this.mouse.x * 0.85,
      lerp(0.4, -0.5, p) - this.mouse.y * 0.5,
      z
    );
    this.camera.lookAt(0, lerp(0.2, 0, p), 0);

    // the spin all but stops once the core resolves — it should settle, not orbit
    this.points.rotation.y = p * 0.55 + (this.reduced ? 0 : t * 0.012 * (1 - toCore * 0.82));
    this.links.rotation.y = this.points.rotation.y;
    this.wire.rotation.y = this.points.rotation.y;
    this.wire.rotation.x = p * 0.3;
    this.msgs.rotation.y = this.points.rotation.y;

    // the resolved core barely moves — instead it gently breathes (a slow pulse)
    this.uniforms.uSize.value = this._sizeBase * (1 + toCore * 0.16 * Math.sin(t * 0.8));

    this.composer.render();
    if (this._firstFrameDone) { this._firstFrameDone(); this._firstFrameDone = null; }
  },

  loop() {
    const tick = () => {
      this._raf = requestAnimationFrame(tick);
      if (!this.visible) return;
      this.pSmooth = lerp(this.pSmooth, this.p, 0.075);   // inertia, so scroll never snaps
      this.frame();
    };
    tick();
  },
};

export default Film;
