/* =============================================================================
   app.js — Portfolio UI Controllers & High-Def 30P30N Flow Simulation
   ============================================================================= */

(function () {
  'use strict';

  var root = document.documentElement;
  var body = document.body;

  /* ---------------------------------------------------------------------------
     1. Theme, Progress Rail, Mobile Nav & Scrollspy
     ------------------------------------------------------------------------ */
  var themeBtn  = document.getElementById('theme-btn');
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var railBar   = document.getElementById('rail-bar');
  var menuBtn   = document.getElementById('menu-btn');
  var navEl     = document.getElementById('concept-nav');
  var toastEl   = document.getElementById('concept-toast');

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var flowSyncTheme = null;

  function applyTheme(t, persist) {
    root.dataset.theme = t;
    if (themeMeta) themeMeta.content = t === 'dark' ? '#0b0f17' : '#f5f2ea';
    if (themeBtn) {
      themeBtn.setAttribute('aria-label',
        t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }
    if (persist) {
      try { localStorage.setItem('site-theme', t); } catch (e) {}
    }
    if (flowSyncTheme) flowSyncTheme();
  }

  applyTheme(root.dataset.theme === 'light' ? 'light' : 'dark', false);
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
    });
  }

  var flowNavHook = null;
  var menuOpen = false;
  function setMenu(open) {
    menuOpen = open;
    body.classList.toggle('menu-open', open);
    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    if (flowNavHook) flowNavHook(open);
  }

  if (menuBtn && navEl) {
    menuBtn.addEventListener('click', function () { setMenu(!menuOpen); });
    navEl.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuOpen) setMenu(false);
    });
  }

  var navLinks = navEl ? Array.prototype.slice.call(navEl.querySelectorAll('a[href^="#"]')) : [];
  var cadLinks = Array.prototype.slice.call(document.querySelectorAll('.cad-zones a[data-target]'));
  var cadLeftEl = document.querySelector('.cad-rail.is-left');
  var cadRightEl = document.querySelector('.cad-rail.is-right');
  var cadDepthBar = document.getElementById('cad-depth-bar');
  var cadDepthVal = document.getElementById('cad-depth-val');
  var cadSecVal = document.getElementById('cad-sec-val');
  var heroSectionEl = document.getElementById('hero');
  var bottomFlowEl = document.querySelector('.bottom-flow-wrap');
  var targets = navLinks.map(function (a) {
    var id = a.getAttribute('href').slice(1);
    return { id: id, el: document.getElementById(id), top: 0 };
  }).filter(function (x) { return x.el; });

  var scrollMax = 1, cadStart = 600, cadEnd = 99999, cadHalfH = 102, lastPct = -1, lastCadY = '';
  var pinnedNavId = null;
  function measureTargets() {
    var y = window.pageYOffset || root.scrollTop || 0;
    scrollMax = Math.max(1, root.scrollHeight - window.innerHeight);
    for (var i = 0; i < targets.length; i++) {
      targets[i].top = targets[i].el.getBoundingClientRect().top + y;
    }
    if (heroSectionEl) {
      var hr = heroSectionEl.getBoundingClientRect();
      cadStart = hr.bottom + y;
    }
    if (bottomFlowEl) {
      cadEnd = bottomFlowEl.getBoundingClientRect().top + y;
    }
    var lh = cadLeftEl ? cadLeftEl.offsetHeight : 0;
    var rh = cadRightEl ? cadRightEl.offsetHeight : 0;
    if (lh || rh) cadHalfH = Math.max(lh, rh) * 0.5;
  }

  function clearPinnedNav() {
    if (pinnedNavId) {
      pinnedNavId = null;
      updateChrome();
    }
  }
  window.addEventListener('wheel', clearPinnedNav, { passive: true });
  window.addEventListener('touchstart', clearPinnedNav, { passive: true });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'PageDown' ||
        e.key === 'PageUp' || e.key === 'Home' || e.key === 'End' || e.key === ' ') {
      clearPinnedNav();
    }
  }, { passive: true });

  var allSectionLinks = navLinks.concat(cadLinks);
  allSectionLinks.forEach(function (a) {
    a.addEventListener('click', function () {
      var id = a.dataset.target || (a.getAttribute('href') || '').slice(1);
      pinnedNavId = id || null;
      updateChrome();
    });
  });

  var scrollTick = false;
  function updateChrome() {
    scrollTick = false;
    var y = window.pageYOffset || root.scrollTop || 0;
    var p = Math.min(1, Math.max(0, y / scrollMax));
    if (railBar) railBar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    if (cadDepthBar) cadDepthBar.style.transform = 'scaleY(' + p.toFixed(4) + ')';
    if (cadDepthVal) {
      var pct = Math.round(p * 100);
      if (pct !== lastPct) {
        lastPct = pct;
        cadDepthVal.textContent = (pct < 10 ? '00' : pct < 100 ? '0' : '') + pct + '%';
      }
    }

    var vh = window.innerHeight || 900;
    var footerScreenY = cadEnd - y;
    var maxCadTop = footerScreenY - cadHalfH - 28;
    var cadTopPx = Math.round(Math.min(vh * 0.52, maxCadTop));
    var cadYStr = cadTopPx + 'px';
    if (cadYStr !== lastCadY) {
      lastCadY = cadYStr;
      root.style.setProperty('--cad-top', cadYStr);
    }
    body.classList.toggle('cad-active', (y + vh * 0.45 > cadStart) && (maxCadTop >= 88 + cadHalfH));

    if (targets.length) {
      var line = y + Math.max(130, vh * (0.34 + 0.22 * p));
      var current = null;
      for (var i = 0; i < targets.length; i++) {
        if (targets[i].top <= line) current = targets[i].id;
      }
      var cadCurrent = current;
      if (y < 80) {
        current = null;
        cadCurrent = null;
      } else if (window.innerHeight + y >= root.scrollHeight - 4) {
        if (pinnedNavId === 'stack') {
          current = 'stack';
          cadCurrent = 'stack';
        } else {
          current = targets[targets.length - 1].id;
          cadCurrent = 'stack';
        }
      }
      navLinks.forEach(function (a) {
        if (current && a.getAttribute('href') === '#' + current) {
          a.setAttribute('aria-current', 'location');
        } else {
          a.removeAttribute('aria-current');
        }
      });
      cadLinks.forEach(function (a) {
        if (cadCurrent && a.dataset.target === cadCurrent) {
          a.setAttribute('aria-current', 'location');
        } else {
          a.removeAttribute('aria-current');
        }
      });
      if (cadSecVal) {
        var secMap = { profile: '01 / 04', publication: '02 / 04', projects: '03 / 04', stack: '04 / 04' };
        cadSecVal.textContent = secMap[cadCurrent] || '01 / 04';
      }
    }
  }

  window.addEventListener('scroll', function () {
    if (!scrollTick) {
      scrollTick = true;
      window.requestAnimationFrame(updateChrome);
    }
  }, { passive: true });
  window.addEventListener('resize', function () {
    measureTargets();
    updateChrome();
  }, { passive: true });
  measureTargets();
  updateChrome();

  /* ---------------------------------------------------------------------------
     2. Toast & Clipboard
     ------------------------------------------------------------------------ */
  var toastTimer = 0;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove('show');
    }, 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
    }
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    return Promise.resolve(ok);
  }

  /* ---------------------------------------------------------------------------
     3. Hero Slot-Machine Tagline Rotator & Publication Tabs
     ------------------------------------------------------------------------ */
  var rotatorEl = document.getElementById('hero-rotator');
  if (rotatorEl && !reduce.matches) {
    var rWords = Array.prototype.slice.call(rotatorEl.querySelectorAll('.rotator-word'));
    if (rWords.length > 1) {
      var reel = document.createElement('span');
      reel.className = 'rotator-reel';
      reel.setAttribute('aria-hidden', 'true');
      rotatorEl.appendChild(reel);

      var rIdx = 0;
      var holdTimer = 0;
      var spinTimer = 0;
      var HOLD_MS = 3000;
      var REEL_TICKS = [34, 34, 34, 34, 36, 36, 36, 38, 40, 42, 46, 52, 60, 70, 82];
      var POOL = [
        'unsteady', 'vortex', 'neural', 'surrogate', 'Mach', 'Reynolds',
        'turbulent', 'airfoil', 'wake', 'autonomous', 'gradient', 'solver',
        'separation', 'circulation', 'dynamics', 'Navier-Stokes', 'latent', 'CFD'
      ];
      var GLYPHS = 'aeiourstlnmpdcfgvhk';

      var scrambleFragment = function (word) {
        var out = '';
        for (var i = 0; i < word.length; i++) {
          var ch = word.charAt(i);
          if (ch === '-' || Math.random() < 0.45) {
            out += ch;
          } else {
            out += GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));
          }
        }
        return out;
      };

      var buildJumble = function (maxChars) {
        var a = POOL[Math.floor(Math.random() * POOL.length)];
        var b = POOL[Math.floor(Math.random() * POOL.length)];
        var c = POOL[Math.floor(Math.random() * POOL.length)];
        var text = scrambleFragment(a) + ' ' + b + ' ' + scrambleFragment(c);
        return text.slice(0, Math.max(14, maxChars - 1));
      };

      var clearRotatorTimers = function () {
        if (holdTimer) { window.clearTimeout(holdTimer); holdTimer = 0; }
        if (spinTimer) { window.clearTimeout(spinTimer); spinTimer = 0; }
      };

      var resetToActive = function () {
        clearRotatorTimers();
        rotatorEl.removeAttribute('data-spinning');
        reel.classList.remove('is-spinning');
        reel.textContent = '';
        rWords.forEach(function (w, i) {
          w.classList.remove('is-leaving');
          w.classList.toggle('is-active', i === rIdx);
        });
      };

      var scheduleNextSpin = function () {
        clearRotatorTimers();
        if (document.hidden) return;
        holdTimer = window.setTimeout(runSlotSpin, HOLD_MS);
      };

      var runSlotSpin = function () {
        if (document.hidden) return;
        var cur = rWords[rIdx];
        var nextIdx = (rIdx + 1) % rWords.length;
        var next = rWords[nextIdx];
        var maxChars = next.textContent.trim().length;
        var tick = 0;

        cur.classList.remove('is-active');
        cur.classList.add('is-leaving');
        rotatorEl.setAttribute('data-spinning', 'true');
        reel.textContent = buildJumble(maxChars);
        reel.classList.add('is-spinning');

        var step = function () {
          if (document.hidden) { resetToActive(); return; }
          if (tick < REEL_TICKS.length) {
            reel.textContent = buildJumble(maxChars);
            var delay = REEL_TICKS[tick++];
            spinTimer = window.setTimeout(step, delay);
          } else {
            reel.classList.remove('is-spinning');
            reel.textContent = '';
            rotatorEl.removeAttribute('data-spinning');
            cur.classList.remove('is-leaving');
            next.classList.add('is-active');
            rIdx = nextIdx;
            scheduleNextSpin();
          }
        };
        spinTimer = window.setTimeout(step, REEL_TICKS[tick++]);
      };

      scheduleNextSpin();
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) resetToActive();
        else scheduleNextSpin();
      });
    }
  }

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab-bar [role="tab"]'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.monograph-drawer [role="tabpanel"]'));

  tabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetId = btn.getAttribute('aria-controls');
      tabs.forEach(function (t) {
        t.setAttribute('aria-selected', t === btn ? 'true' : 'false');
      });
      panels.forEach(function (p) {
        p.hidden = p.id !== targetId;
      });
      measureTargets();
      updateChrome();
    });
  });

  window.addEventListener('load', function () {
    measureTargets();
    updateChrome();
  }, { passive: true });

  /* ---------------------------------------------------------------------------
     5. Contact Email Reveal & Copy
     ------------------------------------------------------------------------ */
  var revealBtn   = document.getElementById('reveal-btn');
  var mailAnchor  = document.getElementById('mail-anchor');
  var copyMailBtn = document.getElementById('copy-mail-btn');

  if (revealBtn && mailAnchor) {
    revealBtn.addEventListener('click', function () {
      revealBtn.classList.add('is-hidden');
      mailAnchor.classList.remove('is-hidden');
      if (copyMailBtn) copyMailBtn.classList.remove('is-hidden');
      mailAnchor.focus();
    });
  }

  if (copyMailBtn && mailAnchor) {
    copyMailBtn.addEventListener('click', function () {
      var email = mailAnchor.textContent.trim();
      copyText(email).then(function (ok) {
        showToast(ok ? 'Email address copied' : 'Select email manually to copy');
      });
    });
  }

  /* ---------------------------------------------------------------------------
     6. Full-Screen 30P30N Vortex-Panel Flow Simulation (uses airfoil.js)
     ------------------------------------------------------------------------ */
  var heroEl     = document.getElementById('hero');
  var cv         = document.getElementById('flow');
  var aoaRange   = document.getElementById('aoa-range');
  var aoaVal     = document.getElementById('aoa-val');
  var velRange   = document.getElementById('vel-range');
  var velVal     = document.getElementById('vel-val');
  var togglePlay = document.getElementById('flow-toggle');

  if (!heroEl || !cv || typeof window.Airfoil === 'undefined') return;

  var ctx = cv.getContext('2d');
  var editorialEl = heroEl.querySelector('.hero-editorial');

  var PANELS = [85, 220, 85];
  var BG = '#0a1626';
  var RES_STEPS = [1, 1.25, 1.5];
  var QUALITY = { level: 0, acc: 0, work: 0, n: 0 };
  var GUST_MIN_MS = 26000;
  var GUST_MAX_MS = 64000;
  var GUST_MS = 3200;
  var MOBILE_AUTO_PAUSE_MS = 60000;

  var ALPHA = 10;
  var SPEED = 1.0;

  var still = reduce.matches;
  var mqCompact = window.matchMedia('(max-width: 1024px)');
  var mqShortLand = window.matchMedia('(orientation: landscape) and (max-height: 520px)');
  var isNarrow = function () { return mqCompact.matches && !mqShortLand.matches; };

  var deviceMaxScale = function () { return Math.min(window.devicePixelRatio || 1, 1.5); };
  var resIdx = RES_STEPS.length - 1;
  while (resIdx > 0 && RES_STEPS[resIdx] > deviceMaxScale() + 0.05) resIdx--;
  var resLocked = false;
  var flowScale = 1;
  var qualityScale = function () {
    return QUALITY.level === 0 ? 1 : QUALITY.level === 1 ? 0.72 : 0.48;
  };

  var polysW = [];
  var sol = null;
  var booted = false;
  var XC = 0, YC = 0;

  var W = 0, H = 0;
  var c = 300, ox = 300, oy = 200;
  var U = 3.5, baseU = 3.5;
  var polys = [];
  var airfoilPath = null;
  var box = [0, 0, 0, 0];
  var gx0 = 0, gy0 = 0, gh = 8, gnx = 0, gny = 0;
  var gu = null, gv = null;
  var F0u = null, F0v = null, F90u = null, F90v = null;
  var pCount = 0, pCap = 0;
  var pX = null, pY = null, pPX = null, pPY = null, pLife = null, pStuck = null;
  var raf = 0;
  var vx = 0, vy = 0;
  var narrowLayout = false;
  var paused = false;
  var heroInView = true;
  var runMs = 0, lastDraw = 0;
  var rebuildQueued = false;
  var bodyGrad = null;
  var frozen = false;
  var bakeRaf = 0;
  var lastFadeKey = -1, lastFadeStyle = '';

  var gustAt = 0, nextGust = 0, gustScale = 1;
  var ripples = [];
  var mouse = { x: 0, y: 0, on: false };

  var TRAIL_STOPS_DARK = [
    [ 28,  88, 235],
    [ 56, 212, 255],
    [214, 249, 255],
    [255, 218,  98],
    [255, 118,  18]
  ];
  var TRAIL_STOPS_LIGHT = [
    [ 29,  78, 216],
    [  3, 105, 161],
    [ 13, 128, 116],
    [217, 119,   6],
    [194,  65,  12]
  ];
  var TRAIL_BANDS = 8;
  var FAST_CORE_FROM = TRAIL_BANDS - 2;
  var trailCore = new Array(TRAIL_BANDS);
  var trailHotCore = null;
  var segBufs = new Array(TRAIL_BANDS);
  var segCounts = new Int32Array(TRAIL_BANDS);
  var segCap = 0;
  var airfoilStroke = 'rgba(186,232,255,.95)';
  var trailWidth = 1.35;
  var trailFade = 0.115;
  var rippleRgb = '245,158,11';

  function isDarkMode() {
    return root.dataset.theme === 'dark';
  }

  function trailTint(stops, t) {
    var x = Math.min(Math.max(t, 0), 1) * (stops.length - 1);
    var i = Math.min(stops.length - 2, x | 0);
    var f = x - i;
    var a = stops[i], b = stops[i + 1];
    return [
      (a[0] + (b[0] - a[0]) * f) | 0,
      (a[1] + (b[1] - a[1]) * f) | 0,
      (a[2] + (b[2] - a[2]) * f) | 0
    ];
  }

  function rebuildBodyGrad() {
    if (!ctx || !box) return;
    bodyGrad = ctx.createLinearGradient(0, box[2], 0, box[3]);
    if (isDarkMode()) {
      bodyGrad.addColorStop(0, '#193350');
      bodyGrad.addColorStop(0.45, '#0c1c30');
      bodyGrad.addColorStop(1, '#050b14');
    } else {
      bodyGrad.addColorStop(0, '#334155');
      bodyGrad.addColorStop(0.55, '#1e293b');
      bodyGrad.addColorStop(1, '#0f172a');
    }
  }

  function syncThemePalette() {
    var dark = isDarkMode();
    var stops = dark ? TRAIL_STOPS_DARK : TRAIL_STOPS_LIGHT;
    for (var b = 0; b < TRAIL_BANDS; b++) {
      var rgb = trailTint(stops, b / (TRAIL_BANDS - 1));
      trailCore[b] = 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
    }
    trailHotCore = dark ? 'rgba(255, 245, 224, 0.55)' : 'rgba(255, 237, 213, 0.45)';
    airfoilStroke = dark ? 'rgba(186,232,255,.95)' : 'rgba(15,23,42,.95)';
    trailWidth = dark ? 1.35 : 1.55;
    trailFade = dark ? 0.115 : 0.13;
    rippleRgb = dark ? '245,158,11' : '217,119,6';
    rebuildBodyGrad();
  }

  syncThemePalette();
  flowSyncTheme = function () {
    syncThemePalette();
    if (!booted) return;
    ctx.clearRect(0, 0, W, H);
    if (still || paused) bakeStatic(still ? 36 : 24);
    else prewarmFlow(12);
  };

  function computeBoundingBox() {
    if (!polysW.length) { XC = 0; YC = 0; return; }
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    polysW.forEach(function (poly) {
      poly.forEach(function (pt) {
        if (pt[0] < x0) x0 = pt[0];
        if (pt[0] > x1) x1 = pt[0];
        if (pt[1] < y0) y0 = pt[1];
        if (pt[1] > y1) y1 = pt[1];
      });
    });
    XC = (x0 + x1) * 0.5;
    YC = (y0 + y1) * 0.5;
  }

  function inside(px, py, P) {
    var r = false;
    for (var i = 0, j = P.length - 1; i < P.length; j = i++) {
      if ((P[i][1] > py) !== (P[j][1] > py) &&
          px < (P[j][0] - P[i][0]) * (py - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) {
        r = !r;
      }
    }
    return r;
  }

  function sample(x, y) {
    var fx = (x - gx0) / gh, fy = (y - gy0) / gh;
    if (fx >= 0 && fy >= 0 && fx < gnx - 1 && fy < gny - 1) {
      var i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, k = j * gnx + i;
      vx = (gu[k]       * (1 - a) + gu[k + 1]       * a) * (1 - b)
         + (gu[k + gnx] * (1 - a) + gu[k + gnx + 1] * a) * b;
      vy = (gv[k]       * (1 - a) + gv[k + 1]       * a) * (1 - b)
         + (gv[k + gnx] * (1 - a) + gv[k + gnx + 1] * a) * b;
      return;
    }
    vx = U * sol.Ux;
    vy = -U * sol.Uy;
  }

  function spawnAt(i, anywhere) {
    var x = anywhere ? Math.random() * W : -10;
    var y = Math.random() * H;
    pX[i] = x;
    pY[i] = y;
    pPX[i] = x;
    pPY[i] = y;
    pLife[i] = 900 + Math.random() * 800;
    pStuck[i] = 0;
  }

  function ensureParticleBuffers(count) {
    if (count > pCap) {
      pCap = count;
      pX = new Float32Array(pCap);
      pY = new Float32Array(pCap);
      pPX = new Float32Array(pCap);
      pPY = new Float32Array(pCap);
      pLife = new Float32Array(pCap);
      pStuck = new Uint16Array(pCap);
    }
    if (count > segCap) {
      segCap = count;
      for (var b = 0; b < TRAIL_BANDS; b++) {
        segBufs[b] = new Float32Array(segCap * 4);
      }
    }
  }

  function setupCanvas(canvas, context, d) {
    canvas.width  = Math.round(W * d);
    canvas.height = Math.round(H * d);
    context.setTransform(d, 0, 0, d, 0, 0);
  }

  function applyFlowScale() {
    if (still && resIdx < RES_STEPS.length - 1) resIdx = RES_STEPS.length - 1;
    var next = Math.min(deviceMaxScale(), RES_STEPS[resIdx]);
    var same = Math.abs(next - flowScale) < 0.01 && cv.width > 1;

    var keep = null;
    if (!same && W && H && cv.width > 1) {
      keep = document.createElement('canvas');
      keep.width = cv.width;
      keep.height = cv.height;
      keep.getContext('2d').drawImage(cv, 0, 0);
    }

    flowScale = next;
    setupCanvas(cv, ctx, flowScale);

    if (keep) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(keep, 0, 0, cv.width, cv.height);
      ctx.restore();
    }
  }

  function computeBasisGrids() {
    var N = gnx * gny, tmp = [0, 0];
    if (!F0u || F0u.length < N) {
      F0u  = new Float32Array(N); F0v  = new Float32Array(N);
      F90u = new Float32Array(N); F90v = new Float32Array(N);
    }

    var s0  = window.Airfoil.solve(polysW, 0);
    var s90 = window.Airfoil.solve(polysW, 90);
    var P   = s0.panels;
    var g0  = s0.strengths;
    var g90 = s90.strengths;
    var np  = P.length;
    var velFn = window.Airfoil.vel;

    for (var j = 0; j < gny; j++) {
      var wy = YC - (gy0 + j * gh - oy) / c;
      var row = j * gnx;
      for (var i = 0; i < gnx; i++) {
        var wx = XC + (gx0 + i * gh - ox) / c;
        var u0 = 1, v0 = 0, u90 = 0, v90 = 1;
        for (var p = 0; p < np; p++) {
          velFn(P[p], wx, wy, tmp);
          var tx = tmp[0], ty = tmp[1];
          u0  += g0[p]  * tx;
          v0  += g0[p]  * ty;
          u90 += g90[p] * tx;
          v90 += g90[p] * ty;
        }
        var n = row + i;
        F0u[n] = u0;   F0v[n] = v0;
        F90u[n] = u90; F90v[n] = v90;
      }
    }
  }

  function buildField() {
    var N = gnx * gny;
    if (!gu || gu.length < N) {
      gu = new Float32Array(N);
      gv = new Float32Array(N);
    }
    var ar = ALPHA * Math.PI / 180, ca = Math.cos(ar), sa = Math.sin(ar);
    for (var n = 0; n < N; n++) {
      var u = ca * F0u[n] + sa * F90u[n];
      var v = ca * F0v[n] + sa * F90v[n];
      var s = Math.hypot(u, v);
      var k = s > 3.5 ? 3.5 / s : 1;
      gu[n] =  U * u * k;
      gv[n] = -U * v * k;
    }
  }

  function scheduleRebuild() {
    if (rebuildQueued) return;
    rebuildQueued = true;
    window.requestAnimationFrame(function () {
      rebuildQueued = false;
      if (booted && sol) {
        buildField();
        if (still) bakeStatic(48);
      }
    });
  }

  function prewarmFlow(steps) {
    if (!sol || !pCount) return;
    for (var s = 0; s < steps; s++) frame(1);
  }

  function bakeStatic(frames) {
    window.cancelAnimationFrame(bakeRaf);
    if (!sol || !pCount) return;
    ctx.clearRect(0, 0, W, H);
    var left = frames | 0;
    function step() {
      var n = Math.min(12, left);
      for (var i = 0; i < n; i++) frame(1);
      left -= n;
      if (left > 0) bakeRaf = window.requestAnimationFrame(step);
    }
    step();
  }

  function resize() {
    var r = cv.getBoundingClientRect();
    if (W === r.width && H === r.height && booted) return;
    W = Math.max(240, r.width);
    H = Math.max(240, r.height);
    applyFlowScale();

    narrowLayout = isNarrow();
    var heroBox = heroEl.getBoundingClientRect();
    var edBox = editorialEl ? editorialEl.getBoundingClientRect() : null;

    if (narrowLayout) {
      var textTop = edBox ? (edBox.top - heroBox.top) : (H * 0.34);
      c = Math.min(W * 1.32, H * 0.92);
      var airfoilH = 0.115 * c;
      var minOy = 70 + airfoilH / 2;
      var maxOy = Math.max(minOy, textTop - 24 - airfoilH / 2);
      ox = W * 0.50;
      oy = Math.min(Math.max(H * 0.25, minOy), maxOy);
      baseU = 2.5;
    } else {
      var textRight = edBox ? (edBox.right - heroBox.left) : Math.min(W * 0.45, 580);
      var airfoilLeft = textRight + 56;
      var airfoilRight = Math.min(W - 48, W * 0.96);
      var availW = Math.max(260, airfoilRight - airfoilLeft);
      c = Math.min(availW / 0.68, W * 0.58, H * 1.28);
      ox = (airfoilLeft + airfoilRight) * 0.5;
      oy = H * 0.47;
      baseU = 3.5;
    }
    U = baseU * SPEED;

    if (polysW.length) {
      var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      polys = polysW.map(function (P) {
        return P.map(function (pt) {
          var sx = ox + (pt[0] - XC) * c;
          var sy = oy - (pt[1] - YC) * c;
          if (sx < x0) x0 = sx;
          if (sx > x1) x1 = sx;
          if (sy < y0) y0 = sy;
          if (sy > y1) y1 = sy;
          return [sx, sy];
        });
      });
      box = [x0 - 3, x1 + 3, y0 - 3, y1 + 3];
      if (typeof Path2D === 'function') {
        airfoilPath = new Path2D();
        for (var pk = 0; pk < polys.length; pk++) {
          var polyPts = polys[pk];
          for (var qi = 0; qi < polyPts.length; qi++) {
            if (qi) airfoilPath.lineTo(polyPts[qi][0], polyPts[qi][1]);
            else airfoilPath.moveTo(polyPts[qi][0], polyPts[qi][1]);
          }
          airfoilPath.closePath();
        }
      }
    } else {
      polys = [];
      airfoilPath = null;
      box = [0, 0, 0, 0];
    }

    gh = Math.max(8, Math.round(c / 58));
    gx0 = 0; gy0 = 0;
    gnx = Math.ceil(W / gh) + 1;
    gny = Math.ceil(H / gh) + 1;

    if (sol) {
      computeBasisGrids();
      buildField();
    }

    var perPx = narrowLayout ? 1300 : 920;
    var maxPs = narrowLayout ? 580 : 1220;
    pCount = Math.max(200, Math.round(Math.min(maxPs, Math.floor(W * H / perPx)) * qualityScale()));
    ensureParticleBuffers(pCount);
    for (var pi = 0; pi < pCount; pi++) spawnAt(pi, true);

    rebuildBodyGrad();

    if (!still) {
      ctx.clearRect(0, 0, W, H);
      prewarmFlow(12);
    } else {
      bakeStatic(36);
    }
  }

  function frame(dtScale) {
    var kStep = dtScale || 1;
    var fadeAmt = 1 - Math.pow(1 - trailFade, kStep);
    var fadeKey = (fadeAmt * 1000 + 0.5) | 0;
    if (fadeKey !== lastFadeKey) {
      lastFadeKey = fadeKey;
      lastFadeStyle = 'rgba(0,0,0,' + (fadeKey / 1000) + ')';
    }
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = lastFadeStyle;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';

    segCounts.fill(0);

    if (sol) {
      var polyLen = polys.length;
      var box0 = box[0], box1 = box[1], box2 = box[2], box3 = box[3];
      var mOn = mouse.on, mX = mouse.x, mY = mouse.y;
      var velScale = gustScale * kStep;
      var invU = 1 / U;
      var minStuckV2 = 0.002 * U * U;

      for (var i = 0; i < pCount; i++) {
        var x = pX[i], y = pY[i];
        sample(x, y);

        if (mOn) {
          var mx = x - mX, my = y - mY;
          var r2 = mx * mx + my * my;
          var R = 5;
          var falloff = (R * R) / (r2 + R * R);
          var denom = Math.sqrt(r2) + 4;
          var swirl = Math.min(2.0 * U, 380 * falloff);
          var push = Math.min(0.5 * U, 80 * falloff);
          vx += (-my / denom) * swirl + (mx / denom) * push;
          vy += ( mx / denom) * swirl + (my / denom) * push;
        }

        var speed2 = vx * vx + vy * vy;
        var nearSolid = x > box0 && x < box1 && y > box2 && y < box3;
        if (speed2 < minStuckV2) {
          if (nearSolid && ++pStuck[i] > 300) { spawnAt(i, false); continue; }
        } else if (pStuck[i]) {
          pStuck[i] = 0;
        }

        var nx = x + vx * velScale;
        var ny = y + vy * velScale;
        pLife[i] -= kStep;

        if (pLife[i] < 0 || nx > W + 10 || nx < -30) { spawnAt(i, false); continue; }

        var px = x, py = y;
        if (ny > H + 5) { ny -= H + 10; px = nx; py = ny; }
        else if (ny < -5) { ny += H + 10; px = nx; py = ny; }

        if (nx > box0 && nx < box1 && ny > box2 && ny < box3) {
          var hit = false;
          for (var k = 0; k < polyLen; k++) {
            if (inside(nx, ny, polys[k])) { hit = true; break; }
          }
          if (hit) { spawnAt(i, false); continue; }
        }

        pPX[i] = px; pPY[i] = py;
        pX[i] = nx;  pY[i] = ny;

        var dx = nx - px, dy = ny - py;
        var len2 = dx * dx + dy * dy;
        if (len2 < 0.20 && nx > box0 && nx < box1 && ny > box2 && ny < box3) continue;

        var speed = Math.sqrt(speed2);
        var t = Math.min(Math.max((speed * invU - 1 + 0.55) / 1.30, 0), 1);
        var band = (t * (TRAIL_BANDS - 1) + 0.5) | 0;
        var idx = segCounts[band];
        if (idx < segCap) {
          var buf = segBufs[band];
          var o = idx * 4;
          if (len2 >= 1.6) {
            buf[o] = px; buf[o + 1] = py; buf[o + 2] = nx; buf[o + 3] = ny;
          } else if (speed > 0) {
            var inv = 1.6 / (speed + 1e-9);
            buf[o] = nx; buf[o + 1] = ny; buf[o + 2] = nx + vx * inv; buf[o + 3] = ny + vy * inv;
          } else {
            continue;
          }
          segCounts[band] = idx + 1;
        }
      }

      ctx.lineCap = 'round';
      ctx.lineWidth = trailWidth;
      for (var b2 = 0; b2 < TRAIL_BANDS; b2++) {
        var countB = segCounts[b2];
        if (!countB) continue;
        var sBuf = segBufs[b2];
        ctx.beginPath();
        for (var s = 0, lim = countB * 4; s < lim; s += 4) {
          ctx.moveTo(sBuf[s], sBuf[s + 1]);
          ctx.lineTo(sBuf[s + 2], sBuf[s + 3]);
        }
        ctx.strokeStyle = trailCore[b2];
        ctx.stroke();
      }
      if (trailHotCore) {
        ctx.lineWidth = Math.max(0.7, trailWidth * 0.55);
        ctx.strokeStyle = trailHotCore;
        ctx.beginPath();
        for (var bh = FAST_CORE_FROM; bh < TRAIL_BANDS; bh++) {
          var countH = segCounts[bh];
          if (!countH) continue;
          var hBuf = segBufs[bh];
          for (var sh = 0, limH = countH * 4; sh < limH; sh += 4) {
            ctx.moveTo(hBuf[sh], hBuf[sh + 1]);
            ctx.lineTo(hBuf[sh + 2], hBuf[sh + 3]);
          }
        }
        ctx.stroke();
      }
    }

    if (polys.length) {
      ctx.lineJoin = 'round';
      ctx.fillStyle = bodyGrad || (isDarkMode() ? BG : '#1e293b');
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = airfoilStroke;
      if (airfoilPath) {
        ctx.fill(airfoilPath);
        ctx.stroke(airfoilPath);
      } else {
        for (var pIdx = 0; pIdx < polys.length; pIdx++) {
          var P = polys[pIdx];
          ctx.beginPath();
          for (var qi2 = 0; qi2 < P.length; qi2++) {
            if (qi2) ctx.lineTo(P[qi2][0], P[qi2][1]); else ctx.moveTo(P[qi2][0], P[qi2][1]);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    if (ripples.length) {
      var now = performance.now();
      for (var ri = ripples.length - 1; ri >= 0; ri--) {
        var rp = ripples[ri];
        var age = (now - rp.t) / 1000;
        if (age > 1.2) { ripples.splice(ri, 1); continue; }
        var fade = 1 - age / 1.2;
        for (var rk = 0; rk < 2; rk++) {
          var radius = (age * 300) - rk * 26;
          if (radius <= 0) continue;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(' + rippleRgb + ',' + (fade * (rk ? 0.18 : 0.42)).toFixed(3) + ')';
          ctx.lineWidth = rk ? 1 : 1.6;
          ctx.stroke();
        }
      }
    }
  }

  function startLoop() {
    if (raf) return;
    lastDraw = 0;
    raf = window.requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (!raf) return;
    window.cancelAnimationFrame(raf);
    raf = 0;
  }

  function freezeFlow() {
    if (frozen) return;
    frozen = true;
    stopLoop();
    bakeStatic(26);
    setPaused(true);
  }

  function lowerQuality() {
    if (QUALITY.level >= 3) return;
    if (resIdx > 0) {
      resIdx--;
      resLocked = true;
      applyFlowScale();
      return;
    }
    QUALITY.level++;
    resLocked = true;
    if (QUALITY.level >= 3) { freezeFlow(); return; }
    var keep = QUALITY.level === 1 ? 0.72 : 0.6;
    pCount = Math.max(200, Math.round(pCount * keep));
  }

  function updateGust(now) {
    if (!nextGust) nextGust = now + GUST_MIN_MS + Math.random() * (GUST_MAX_MS - GUST_MIN_MS);
    if (!gustAt) {
      if (now >= nextGust) gustAt = now;
      else { gustScale = 1; return; }
    }
    var k = (now - gustAt) / GUST_MS;
    if (k >= 1) {
      gustAt = 0;
      gustScale = 1;
      nextGust = now + GUST_MIN_MS + Math.random() * (GUST_MAX_MS - GUST_MIN_MS);
      return;
    }
    gustScale = 1 + 0.45 * Math.sin(Math.PI * k);
  }

  function loop(now) {
    raf = window.requestAnimationFrame(loop);
    var minGap = QUALITY.level >= 2 ? 30 : 14.5;
    if (lastDraw && now - lastDraw < minGap) return;

    var dt = lastDraw ? Math.min(120, now - lastDraw) : 16.667;
    lastDraw = now;

    if (MOBILE_AUTO_PAUSE_MS && narrowLayout) {
      runMs += Math.min(100, dt);
      if (runMs > MOBILE_AUTO_PAUSE_MS) { setPaused(true); return; }
    }

    var dtScale = Math.min(1.8, Math.max(0.4, dt / 16.667));
    var workStart = performance.now();
    updateGust(now);
    frame(dtScale);
    var work = performance.now() - workStart;

    if (QUALITY.level < 2 && dt > 0) {
      QUALITY.acc += dt;
      QUALITY.work += work;
      QUALITY.n++;
      if (QUALITY.n >= 50) {
        var avg = QUALITY.acc / QUALITY.n;
        var avgWork = QUALITY.work / QUALITY.n;
        QUALITY.acc = 0; QUALITY.work = 0; QUALITY.n = 0;

        if (avg > 28 && avgWork > 8 && !document.hidden) {
          lowerQuality();
          if (frozen) return;
        } else if (
          avg < 17.5 && avgWork < 5 && QUALITY.level === 0 && !resLocked &&
          resIdx < RES_STEPS.length - 1 && flowScale < deviceMaxScale() - 0.01
        ) {
          resIdx++;
          applyFlowScale();
        }
      }
    }
  }

  function setPaused(p) {
    paused = p;
    if (togglePlay) {
      togglePlay.dataset.state = p ? 'paused' : 'playing';
      togglePlay.setAttribute('aria-label', p ? 'Resume flow simulation' : 'Pause flow simulation');
    }
    if (p) {
      stopLoop();
    } else {
      if (frozen) {
        frozen = false;
        QUALITY.level = Math.min(QUALITY.level, 2);
      }
      runMs = 0;
      if (booted && sol && !still && heroInView) startLoop();
    }
  }

  var stillQueued = false;
  function requestStillFrame() {
    if (stillQueued || !sol) return;
    stillQueued = true;
    window.requestAnimationFrame(function () { stillQueued = false; frame(); });
  }

  heroEl.addEventListener('pointermove', function (e) {
    var r = cv.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
    mouse.on = true;
    if (still) requestStillFrame();
  });
  heroEl.addEventListener('pointerleave', function () { mouse.on = false; });
  heroEl.addEventListener('pointercancel', function () { mouse.on = false; });
  heroEl.addEventListener('pointerdown', function (e) {
    if (!booted || !sol) return;
    if (e.target.closest('a, button, input, label')) return;
    var r = cv.getBoundingClientRect();
    ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() });
    if (ripples.length > 3) ripples.shift();
    if (still) requestStillFrame();
  });

  if (aoaRange) {
    aoaRange.addEventListener('input', function () {
      ALPHA = Number(aoaRange.value);
      if (aoaVal) aoaVal.value = ALPHA + '°';
      if (!booted) return;
      sol = polysW.length ? window.Airfoil.solve(polysW, ALPHA) : null;
      scheduleRebuild();
    });
  }

  if (velRange) {
    velRange.addEventListener('input', function () {
      SPEED = Number(velRange.value);
      if (velVal) velVal.value = SPEED.toFixed(1) + '×';
      if (!booted) return;
      var newU = baseU * SPEED;
      if (gu) {
        var ratio = newU / U;
        for (var n = 0; n < gu.length; n++) { gu[n] *= ratio; gv[n] *= ratio; }
      }
      U = newU;
    });
  }

  if (togglePlay) {
    togglePlay.addEventListener('click', function () { setPaused(!paused); });
  }

  var IS_TOUCH = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  var lastWidth = window.innerWidth;
  var resizeTimer = 0;

  window.addEventListener('resize', function () {
    if (!booted) return;
    var w = window.innerWidth;
    if (IS_TOUCH && Math.abs(w - lastWidth) < 2) return;
    lastWidth = w;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resize, 200);
  }, { passive: true });

  if (typeof ResizeObserver === 'function') {
    var roTimer = 0;
    new ResizeObserver(function () {
      if (!booted) return;
      window.clearTimeout(roTimer);
      roTimer = window.setTimeout(resize, 120);
    }).observe(heroEl);
  }

  flowNavHook = function (open) {
    if (!booted || still || paused) return;
    if (open) stopLoop();
    else if (heroInView && !document.hidden) startLoop();
  };

  document.addEventListener('visibilitychange', function () {
    if (!booted || still || paused) return;
    if (document.hidden) stopLoop();
    else if (heroInView && !menuOpen) startLoop();
  });

  function bootFlow() {
    try {
      if ((navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 2) {
        QUALITY.level = 1;
      }
      polysW = window.Airfoil.buildPolygons(PANELS);
      sol = polysW.length ? window.Airfoil.solve(polysW, ALPHA) : null;
      computeBoundingBox();
      booted = true;
      resize();
      heroEl.classList.add('ready');

      if (!still && sol) {
        new IntersectionObserver(function (entries) {
          var e = entries[0];
          heroInView = e.isIntersecting && e.intersectionRatio >= 0.12;
          if (paused) return;
          if (heroInView) startLoop(); else stopLoop();
        }, { threshold: [0, 0.12, 0.5] }).observe(heroEl);
      }
    } catch (err) {
      if (console && console.warn) console.warn('Flow simulation unavailable:', err);
    }
  }

  window.requestAnimationFrame(function () { window.setTimeout(bootFlow, 0); });
})();
