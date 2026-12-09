/* =============================================================================
   Flow-field streamlines (contact section background)

   Particles are advected through a divergence-free curl-noise velocity field,
   v = curl(psi), and drawn as long glowing trails. Each particle has a finite
   lifespan and respawns at a random position, so nothing piles up in slow
   pockets and the flow never appears to "die".

   Lifecycle
     - Runs only when the section is on screen, the tab is visible, the viewport
       is wide with a hovering pointer, and reduced motion is NOT requested.
     - Otherwise the animation frame loop is fully cancelled (no idle wake-ups).
     - Reacts to the viewport crossing the breakpoint after load.

   Performance
     - One path and one stroke() per frame instead of one per particle.
     - No per-particle allocation; the analytic gradient of psi needs 6 trig
       calls per particle (the old finite-difference version needed 20).
     - Motion, fade and lifespan are all time-based and the loop is capped at
       about 60 fps, so 120/144 Hz displays look and cost the same.
   ============================================================================= */

(function () {
  'use strict';

  const canvas = document.getElementById('maze');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // Matches the stylesheet breakpoint: the canvas is hidden below 1025px, so
  // there is no point running the field there.
  const mqDesktop = matchMedia('(min-width: 1025px) and (any-hover: hover)');
  const mqReduce  = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------------------------------------------------------------------------
     Tunables
     ------------------------------------------------------------------------ */
  const PARTICLE_COUNT = 1450;
  const TRAIL_FADE     = 0.036;    // fraction erased per 60 fps frame
  const SPEED_SCALE    = 180;
  const TIME_SCALE     = 0.00035;  // field evolution rate (per ms)
  const PARTICLE_SPEED = 1.2;

  const LIFESPAN_MIN   = 180;      // in 60 fps frames, ~3 s
  const LIFESPAN_MAX   = 600;      // in 60 fps frames, ~10 s

  const FRAME_MS       = 1000 / 60;  // reference frame duration
  const MIN_FRAME_MS   = 22;         // caps the loop near 45 fps
  const MAX_DT_MS      = 50;         // clamp long gaps (tab switches, hitches)

  let SKY = '142,202,230';
  let STROKE_ALPHA = 0.42;
  let STROKE_WIDTH = 1.15;

  function syncStrokeStyle() {
    const cs = getComputedStyle(canvas);
    const rgb = cs.getPropertyValue('--maze-rgb').trim();
    const alpha = parseFloat(cs.getPropertyValue('--maze-alpha'));
    const width = parseFloat(cs.getPropertyValue('--maze-width'));
    SKY = rgb || '142,202,230';
    STROKE_ALPHA = Number.isFinite(alpha) ? alpha : 0.42;
    STROKE_WIDTH = Number.isFinite(width) ? width : 1.15;
  }

  /* ---------------------------------------------------------------------------
     State
     ------------------------------------------------------------------------ */
  let W = 0, H = 0, dpr = 1;
  let particles = [];
  let ready     = false;                       // canvas sized + particles seeded
  let raf       = 0;                           // requestAnimationFrame handle (0 = stopped)
  let inView    = false;                       // section intersects the viewport
  let tabShown  = document.visibilityState === 'visible';
  let t0        = performance.now();
  let lastDraw  = t0;
  let vx = 0, vy = 0;                          // scratch output of velocity()
  let lastFadeKey = -1, lastFadeFill = '';

  /* ---------------------------------------------------------------------------
     Layout
     ------------------------------------------------------------------------ */
  function resize() {
    const r    = canvas.getBoundingClientRect();
    const newW = Math.max(1, r.width);
    const newH = Math.max(1, r.height);

    if (Math.abs(newW - W) < 2 && Math.abs(newH - H) < 2) return;

    const oldW = W || newW;
    const oldH = H || newH;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    W = newW; H = newH;
    canvas.width  = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (particles.length === 0) {
      seedParticles();
    } else {
      const sx = W / oldW, sy = H / oldH;
      for (const p of particles) {
        p.x *= sx; p.px *= sx;
        p.y *= sy; p.py *= sy;
      }
    }
  }

  /* ---------------------------------------------------------------------------
     Velocity field: v = (dpsi/dy, -dpsi/dx) * SPEED_SCALE  (divergence-free)

       psi = sin(A) cos(B) + 0.6 sin(C) + 0.4 cos(D)
         A = K1 x + 0.9 t        B = K2 y + 0.7 t
         C = K3 (x + y) + 1.3 t  D = K4 (x - y) - 0.6 t

     Gradient worked out analytically:
       dpsi/dx =  K1 cos A cos B + 0.6 K3 cos C - 0.4 K4 sin D
       dpsi/dy = -K2 sin A sin B + 0.6 K3 cos C + 0.4 K4 sin D
     ------------------------------------------------------------------------ */
  const K1 = 0.004, K2 = 0.0065, K3 = 0.010, K4 = K3 * 0.8;

  function velocity(x, y, t) {
    const a = x * K1 + t * 0.9;
    const b = y * K2 + t * 0.7;
    const cosC = Math.cos((x + y) * K3 + t * 1.3);
    const sinD = Math.sin((x - y) * K4 - t * 0.6);

    const dpx =  K1 * Math.cos(a) * Math.cos(b) + 0.6 * K3 * cosC - 0.4 * K4 * sinD;
    const dpy = -K2 * Math.sin(a) * Math.sin(b) + 0.6 * K3 * cosC + 0.4 * K4 * sinD;

    vx =  dpy * SPEED_SCALE;
    vy = -dpx * SPEED_SCALE;
  }

  /* ---------------------------------------------------------------------------
     Particles
     ------------------------------------------------------------------------ */
  function respawn(p) {
    p.x  = Math.random() * W;
    p.y  = Math.random() * H;
    p.px = p.x;
    p.py = p.y;
    p.life = LIFESPAN_MIN + Math.random() * (LIFESPAN_MAX - LIFESPAN_MIN);
  }

  function seedParticles() {
    particles = new Array(PARTICLE_COUNT);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = { x: 0, y: 0, px: 0, py: 0, life: 0 };
      respawn(p);
      particles[i] = p;
    }
  }

  /* ---------------------------------------------------------------------------
     Frame
     ------------------------------------------------------------------------ */
  function frame(now) {
    raf = requestAnimationFrame(frame);

    const elapsed = now - lastDraw;
    if (elapsed < MIN_FRAME_MS) return;          // skip frames on fast displays
    lastDraw = now;

    const k = Math.min(MAX_DT_MS, elapsed) / FRAME_MS;   // 1.0 at 60 fps
    const t = (now - t0) * TIME_SCALE;

    // Fade the previous frame; the erase amount compounds correctly with dt.
    const fadeKey = ((1 - Math.pow(1 - TRAIL_FADE, k)) * 1000 + 0.5) | 0;
    if (fadeKey !== lastFadeKey) {
      lastFadeKey = fadeKey;
      lastFadeFill = `rgba(0,0,0,${fadeKey / 1000})`;
    }
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = lastFadeFill;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';

    const step = PARTICLE_SPEED * k;
    ctx.lineWidth   = STROKE_WIDTH;
    ctx.strokeStyle = `rgba(${SKY},${STROKE_ALPHA})`;

    // Every particle shares one style, so build a single path and stroke once.
    ctx.beginPath();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      p.life -= k;
      if (p.life <= 0) { respawn(p); continue; }

      velocity(p.x, p.y, t);
      p.px = p.x; p.py = p.y;
      p.x += vx * step;
      p.y += vy * step;

      if (p.x > W + 20 || p.x < -40 || p.y > H + 20 || p.y < -20) {
        respawn(p);
        continue;
      }

      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  /* ---------------------------------------------------------------------------
     Start / stop
     ------------------------------------------------------------------------ */
  function start() {
    if (raf) return;
    lastDraw = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
  }

  // Single decision point: run only when everything allows it.
  function update() {
    const run = mqDesktop.matches && !mqReduce.matches && inView && tabShown;
    if (!run) { stop(); return; }
    if (!ready) { resize(); ready = true; }
    start();
  }

  /* ---------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    update();
  }, { threshold: 0 }).observe(canvas);

  document.addEventListener('visibilitychange', () => {
    tabShown = document.visibilityState === 'visible';
    update();
  });

  // Viewport crosses the breakpoint, or the user toggles reduced motion.
  mqDesktop.addEventListener('change', update);
  mqReduce.addEventListener('change', update);

  syncStrokeStyle();
  if (typeof MutationObserver === 'function') {
    new MutationObserver(() => {
      syncStrokeStyle();
      if (ready) ctx.clearRect(0, 0, W, H);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { if (ready) resize(); }, 200);
  }, { passive: true });
})();