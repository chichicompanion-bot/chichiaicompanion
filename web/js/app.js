/* ============================================================================
   Chichi Companion — Deep Cosmos & Realistic Humpback Baleen Whale Engine
   • Intro: a sleek realistic outline White Baleen Whale glides swiftly across
     the cosmos, then transitions smoothly into the centered login screen
   • Login screen: a single monumental 3x realistic Humpback Baleen Whale swims
     continuously and freely in pure 2D (no 3D paper-like rolling, no teleport,
     no looping blink)
   • 100% pure luminous line-art / outline (stroke-only, zero body fill)
   ============================================================================ */
(function () {
  'use strict';

  const root = document.documentElement;
  const spaceEl = document.getElementById('space');
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d', { alpha: true });

  const introEl = document.getElementById('intro');
  const skipBtn = document.getElementById('skip');
  const replayBtn = document.getElementById('replay');

  const cardEl = document.getElementById('card');
  const formEl = document.getElementById('login');
  const userEl = document.getElementById('username');
  const passEl = document.getElementById('password');
  const fieldUser = document.getElementById('fieldUser');
  const fieldPass = document.getElementById('fieldPass');
  const pwToggle = document.getElementById('pwToggle');
  const msgEl = document.getElementById('msg');
  const submitBtn = document.getElementById('submit');

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;
  if (reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener('change', (e) => {
      reducedMotion = e.matches;
      if (reducedMotion && state.phase === 'intro') finishIntro(true);
    });
  }

  const STORAGE_KEY = 'chichi_intro_seen_v1';
  const params = new URLSearchParams(window.location.search);
  const forceIntro = params.get('intro') === '1';

  /* ---------- Viewport & Parallax ---------- */
  let W = window.innerWidth;
  let H = window.innerHeight;
  let DPR = Math.min(window.devicePixelRatio || 1, 2);

  const pointer = { tx: 0, ty: 0, x: 0, y: 0 };

  const state = {
    phase: 'ready', // 'intro' | 'ready'
    introStart: 0,
    introDuration: 3900,
    cameraZoom: 1,
    lastTime: 0,
    elapsed: 0,
    paused: false
  };

  /* ---------- Math Utilities ---------- */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);
  const rand = (a, b) => a + Math.random() * (b - a);

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  /* ---------- Starfield, Cosmic Dust, Meteors & Whale Stardust ---------- */
  let stars = [];
  let dust = [];
  let meteors = [];
  let whaleTrails = [];
  let nextMeteorAt = 2.8;

  const STAR_PALETTE = [
    [255, 255, 255],
    [214, 245, 255],
    [155, 232, 255],
    [194, 184, 255],
    [255, 240, 214]
  ];

  function initCosmos() {
    const area = W * H;
    const density = W < 640 ? 0.65 : 1;
    const starCount = clamp(Math.floor((area / 5200) * density), 110, 320);
    const dustCount = clamp(Math.floor((area / 18000) * density), 28, 85);

    stars = [];
    for (let i = 0; i < starCount; i++) {
      const layer = Math.random() < 0.56 ? 0 : Math.random() < 0.72 ? 1 : 2;
      const col = STAR_PALETTE[Math.floor(Math.random() * STAR_PALETTE.length)];
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: layer === 0 ? rand(0.45, 1.0) : layer === 1 ? rand(0.85, 1.55) : rand(1.3, 2.25),
        layer,
        depth: layer === 0 ? 0.22 : layer === 1 ? 0.55 : 1.0,
        vx: (layer === 0 ? 1.5 : layer === 1 ? 3.0 : 5.0) * rand(0.6, 1.3),
        vy: rand(-1.1, 0.8),
        baseA: layer === 0 ? rand(0.25, 0.62) : layer === 1 ? rand(0.45, 0.85) : rand(0.68, 1.0),
        twinkleSpeed: rand(0.8, 2.6),
        twinklePhase: rand(0, Math.PI * 2),
        sparkle: layer === 2 && Math.random() < 0.34,
        col
      });
    }

    dust = [];
    for (let i = 0; i < dustCount; i++) {
      dust.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: rand(0.8, 2.3),
        vx: rand(3, 10),
        vy: rand(-3.5, 2),
        alpha: rand(0.08, 0.26),
        phase: rand(0, Math.PI * 2),
        hue: Math.random() < 0.65 ? '131,236,255' : '172,150,255',
        depth: rand(0.4, 1.15)
      });
    }
  }

  function spawnMeteor() {
    const startX = rand(W * 0.1, W * 0.9);
    const startY = rand(0, H * 0.36);
    const angle = rand(0.32, 0.62);
    const speed = rand(520, 860);
    meteors.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      len: rand(70, 150),
      life: 0,
      maxLife: rand(0.55, 0.95)
    });
  }

  function emitTrailParticle(x, y, vx, vy, alpha, size) {
    if (whaleTrails.length > 240) return;
    whaleTrails.push({
      x,
      y,
      vx: vx + rand(-10, 10),
      vy: vy + rand(-10, 10),
      r: size || rand(0.7, 1.9),
      life: 0,
      maxLife: rand(1.1, 2.6),
      alpha: alpha || rand(0.28, 0.68),
      cyan: Math.random() < 0.65
    });
  }

  /* ==========================================================================
     PURE 2D KINEMATIC SPINE WHALE SYSTEM (Zero 3D paper-roll, Zero teleport!)
     Two distinct entities:
       1. introWhale — sleek medium-large whale gliding swiftly across the intro
       2. mainWhale  — single monumental 3x whale swimming freely on the 2D plane
                       around the login screen continuously without interruption
     ========================================================================== */
  const SPINE_COUNT = 46;

  function createWhaleState() {
    return {
      length: 900,
      nodes: [],       // [{x, y}] purely on the 2D plane
      heading: -0.2,
      angVel: 0,
      speed: 70,
      swimPhase: 0.3,
      opacity: 0,
      active: false,
      targetX: 0,
      targetY: 0,
      targetTimer: 0,
      wanderSeed: rand(0, 100),
      trailAcc: 0,
      initialized: false
    };
  }

  const introWhale = createWhaleState();
  const mainWhale = createWhaleState();

  function computeIntroWhaleLength() {
    if (W < 640) return clamp(W * 0.72, 260, 380);
    return clamp(W * 0.40, 380, 540);
  }

  function computeMainWhaleLength() {
    if (W < 640) return clamp(Math.max(W, H) * 0.68, 460, 620);
    return clamp(W * 0.72, 740, 1080);
  }

  function initSpinePose(w, length, startX, startY, heading, curveRate) {
    w.length = length;
    const segLen = length / (SPINE_COUNT - 1);
    w.heading = heading;
    w.angVel = 0;
    w.nodes = [];

    let cx = startX;
    let cy = startY;
    let ang = heading + Math.PI;
    for (let i = 0; i < SPINE_COUNT; i++) {
      const u = i / (SPINE_COUNT - 1);
      w.nodes.push({ x: cx, y: cy });
      ang += (curveRate || 0) * Math.sin(u * Math.PI * 1.15);
      cx += Math.cos(ang) * segLen;
      cy += Math.sin(ang) * segLen;
    }
    w.initialized = true;
  }

  function updateKinematicSpine2D(w, dt, maxBendPerSeg, waveStrength) {
    const segLen = w.length / (SPINE_COUNT - 1);
    const head = w.nodes[0];

    head.x += Math.cos(w.heading) * w.speed * dt;
    head.y += Math.sin(w.heading) * w.speed * dt;

    for (let i = 1; i < SPINE_COUNT; i++) {
      const prev = w.nodes[i - 1];
      const curr = w.nodes[i];
      const u = i / (SPINE_COUNT - 1);

      const segAngle = Math.atan2(curr.y - prev.y, curr.x - prev.x);
      let refAngle;
      if (i === 1) {
        refAngle = wrapAngle(w.heading + Math.PI);
      } else {
        const prev2 = w.nodes[i - 2];
        refAngle = Math.atan2(prev.y - prev2.y, prev.x - prev2.x);
      }

      const bend = clamp(wrapAngle(segAngle - refAngle), -maxBendPerSeg, maxBendPerSeg);
      // Natural 2D sinusoidal swimming undulation growing smoothly toward the tail flukes
      const waveTorque =
        Math.pow(u, 1.6) *
        waveStrength *
        Math.sin(w.swimPhase - u * 4.5);

      const finalAngle = refAngle + bend * 0.985 + waveTorque;
      curr.x = prev.x + Math.cos(finalAngle) * segLen;
      curr.y = prev.y + Math.sin(finalAngle) * segLen;
    }
  }

  function pickNextWaypoint(w, avoidCurrent) {
    // Wide varied targets across the entire screen so the giant whale cruises freely
    // in smooth, unpredictable 2D sweeping curves (diagonals, figure-8s, wide arcs)
    const padX = W * 0.08;
    const padY = H * 0.10;
    let tx = rand(padX, W - padX);
    let ty = rand(padY, H - padY);

    if (avoidCurrent && w.nodes.length) {
      const hx = w.nodes[0].x;
      const hy = w.nodes[0].y;
      for (let tries = 0; tries < 10; tries++) {
        const cx = rand(padX, W - padX);
        const cy = rand(padY, H - padY);
        if (Math.hypot(cx - hx, cy - hy) > Math.max(W, H) * 0.48) {
          tx = cx;
          ty = cy;
          break;
        }
      }
    }
    w.targetX = tx;
    w.targetY = ty;
    w.targetTimer = rand(7.0, 12.0);
  }

  function prepareIntroWhale() {
    const len = computeIntroWhaleLength();
    // Start just off lower-left, angled gracefully upward-right for a swift cinematic glide
    initSpinePose(introWhale, len, -len * 0.08, H * 0.68, -0.26, 0.008);
    introWhale.swimPhase = 0.2;
    introWhale.speed = clamp(W * 0.38, 340, 620);
    introWhale.opacity = 0;
    introWhale.active = true;
  }

  function prepareMainWhale(enterFromEdge) {
    const len = computeMainWhaleLength();
    if (enterFromEdge) {
      // Begin gliding smoothly right into view as the login card fades in (zero dead wait)
      initSpinePose(mainWhale, len, W * 0.28, H * 0.64, -0.24, 0.010);
      mainWhale.opacity = 0;
    } else {
      // Already gracefully gliding across the screen when intro is skipped
      initSpinePose(mainWhale, len, W * 0.64, H * 0.36, -0.18, 0.011);
      mainWhale.opacity = 0.90;
    }
    mainWhale.speed = clamp(Math.min(W, H) * 0.095, 58, 96);
    mainWhale.active = true;
    pickNextWaypoint(mainWhale, true);
  }

  function stepIntroWhale(dt, now) {
    if (!introWhale.active) return;

    const p = clamp((now - state.introStart) / state.introDuration, 0, 1);
    introWhale.swimPhase += dt * 3.1;

    // Gentle upward-then-leveling sweeping S-arc across the whole viewport
    const desiredHeading = -0.34 + 0.30 * Math.sin(p * Math.PI * 0.85) + 0.10 * p;
    const diff = wrapAngle(desiredHeading - introWhale.heading);
    introWhale.heading = wrapAngle(introWhale.heading + diff * Math.min(1, dt * 3.0));

    // Brisk, cinematic speed so the intro whale sweeps cleanly across the screen in ~3.6s
    const totalTravel = W + introWhale.length * 1.45;
    const baseSpeed = totalTravel / (state.introDuration / 1000) * 1.12;
    introWhale.speed = baseSpeed * (0.94 + 0.12 * Math.sin(introWhale.swimPhase));

    if (!reducedMotion) {
      updateKinematicSpine2D(introWhale, dt, 0.032, 0.0135);
    }

    // Smooth fade-in and graceful fade-out as it exits past the upper-right
    const fadeIn = clamp(p / 0.14, 0, 1);
    const fadeOut = state.phase === 'intro' ? clamp((1 - p) / 0.18, 0, 1) : 0;
    if (state.phase === 'intro') {
      introWhale.opacity = Math.min(fadeIn, fadeOut) * 0.95;
    } else {
      introWhale.opacity = lerp(introWhale.opacity, 0, Math.min(1, dt * 4.5));
      if (introWhale.opacity < 0.01) introWhale.active = false;
    }
  }

  function stepMainWhale(dt, t) {
    if (!mainWhale.active) return;

    // Smooth fade in after entering the login screen
    mainWhale.opacity = lerp(mainWhale.opacity, 0.90, Math.min(1, dt * 1.6));

    if (reducedMotion) return;

    mainWhale.swimPhase += dt * 1.48;
    const head = mainWhale.nodes[0];

    mainWhale.targetTimer -= dt;
    const distToTarget = Math.hypot(mainWhale.targetX - head.x, mainWhale.targetY - head.y);
    if (mainWhale.targetTimer <= 0 || distToTarget < Math.min(W, H) * 0.24) {
      pickNextWaypoint(mainWhale, true);
    }

    // Organic free-roaming 2D steering (never repeats a fixed orbit!)
    const desiredAngle = Math.atan2(mainWhale.targetY - head.y, mainWhale.targetX - head.x);
    const angleDiff = wrapAngle(desiredAngle - mainWhale.heading);

    const s = mainWhale.wanderSeed;
    const organicWander =
      Math.sin(t * 0.21 + s) * 0.14 +
      Math.sin(t * 0.39 + s * 1.7) * 0.09 +
      Math.cos(t * 0.12 + s * 0.6) * 0.07;

    // Soft wide-arena boundary steering: lets the giant whale sweep slightly past edges
    // and curve smoothly back into the viewport on a wide, regal 2D arc — zero teleport!
    let boundaryTurn = 0;
    const padOutX = W * 0.22;
    const padOutY = H * 0.20;
    if (head.x < -padOutX || head.x > W + padOutX || head.y < -padOutY || head.y > H + padOutY) {
      const toCenter = Math.atan2(H * 0.5 - head.y, W * 0.5 - head.x);
      const centerDiff = wrapAngle(toCenter - mainWhale.heading);
      const outX = Math.max(0, -padOutX - head.x, head.x - (W + padOutX)) / Math.max(1, W * 0.35);
      const outY = Math.max(0, -padOutY - head.y, head.y - (H + padOutY)) / Math.max(1, H * 0.35);
      const urgency = clamp(0.45 + Math.max(outX, outY) * 1.1, 0.45, 1.35);
      boundaryTurn = clamp(centerDiff, -0.85, 0.85) * urgency * 0.44;
    }

    const swimYaw = Math.sin(mainWhale.swimPhase) * 0.036;

    // Graceful majestic turning speed so the body always keeps an elegant natural curve
    const targetAngVel = clamp(
      angleDiff * 0.22 + organicWander + boundaryTurn + swimYaw,
      -0.23,
      0.23
    );
    mainWhale.angVel = lerp(mainWhale.angVel, targetAngVel, Math.min(1, dt * 1.5));
    mainWhale.heading = wrapAngle(mainWhale.heading + mainWhale.angVel * dt);

    // Living, serene cruise speed with subtle tail-stroke propulsion pulse
    const cruise = clamp(Math.min(W, H) * 0.098, 60, 100);
    const turnSlowdown = 1 - Math.abs(mainWhale.angVel) * 0.32;
    const strokePulse = 0.91 + 0.13 * Math.sin(mainWhale.swimPhase - 0.7);
    mainWhale.speed = lerp(mainWhale.speed, cruise * turnSlowdown * strokePulse, Math.min(1, dt * 2.0));

    updateKinematicSpine2D(mainWhale, dt, 0.029, 0.0095);
  }

  /* ---------- Pure 2D Spine Frame Sampler (Zero Paper-Flattening Roll!) ---------- */
  // Maps local whale coordinates (u, v) cleanly onto the curved 2D spine:
  //   u ∈ [0..1] : snout (0) -> tail base (1); values > 1 extrapolate off tail
  //   v          : dorsal (-) / ventral (+) as fraction of whale length L
  function sampleWhale2D(w, u, v) {
    const nodes = w.nodes;
    const L = w.length;
    const maxIdx = SPINE_COUNT - 1;

    const fIdx = u * maxIdx;
    let sx, sy, tx, ty;

    if (fIdx <= 0) {
      const n0 = nodes[0];
      const n1 = nodes[1];
      const dx = n0.x - n1.x;
      const dy = n0.y - n1.y;
      const len = Math.hypot(dx, dy) || 1;
      tx = dx / len;
      ty = dy / len;
      const extra = -u * L;
      sx = n0.x + tx * extra;
      sy = n0.y + ty * extra;
    } else if (fIdx >= maxIdx) {
      const nA = nodes[maxIdx - 1];
      const nB = nodes[maxIdx];
      const dx = nA.x - nB.x;
      const dy = nA.y - nB.y;
      const len = Math.hypot(dx, dy) || 1;
      tx = dx / len;
      ty = dy / len;
      const extra = (u - 1) * L;
      sx = nB.x - tx * extra;
      sy = nB.y - ty * extra;
    } else {
      const i0 = Math.floor(fIdx);
      const frac = fIdx - i0;
      const n0 = nodes[i0];
      const n1 = nodes[i0 + 1];
      sx = lerp(n0.x, n1.x, frac);
      sy = lerp(n0.y, n1.y, frac);

      const pPrev = nodes[Math.max(0, i0 - 1)];
      const pNext = nodes[Math.min(maxIdx, i0 + 2)];
      const dx = pPrev.x - pNext.x;
      const dy = pPrev.y - pNext.y;
      const len = Math.hypot(dx, dy) || 1;
      tx = dx / len;
      ty = dy / len;
    }

    // Pure 2D perpendicular normal (clockwise 90° from forward tangent)
    const nx = -ty;
    const ny = tx;
    const offset = v * L;

    return [
      sx + nx * offset - pointer.x * 24,
      sy + ny * offset - pointer.y * 16
    ];
  }

  /* ==========================================================================
     REALISTIC HUMPBACK BALEEN WHALE ANATOMY (Pure 2D Outline / Zero Fill)
     ========================================================================== */

  // Dorsal silhouette with rostrum tubercles & characteristic humpback dorsal fin
  const DORSAL_PROFILE = [
    [0.000,  0.004],
    [0.006, -0.011],
    [0.018, -0.022],
    // Rostrum tubercles on top of snout
    [0.032, -0.027],
    [0.042, -0.035],
    [0.052, -0.030],
    [0.066, -0.039],
    [0.078, -0.034],
    [0.095, -0.044],
    [0.109, -0.039],
    [0.128, -0.049],
    [0.143, -0.045],
    // Smooth rising head crest & arched back
    [0.190, -0.053],
    [0.255, -0.062],
    [0.340, -0.070],
    [0.435, -0.071],
    [0.530, -0.065],
    [0.605, -0.056],
    // Humpback dorsal fin (gentle hump step + curved peak)
    [0.642, -0.056],
    [0.668, -0.066],
    [0.692, -0.081],
    [0.703, -0.068],
    [0.716, -0.050],
    // Tapered muscular tail peduncle
    [0.768, -0.036],
    [0.822, -0.025],
    [0.876, -0.016]
  ];

  // Smooth rounded ventral throat & belly contour
  const VENTRAL_PROFILE = [
    [0.000,  0.004],
    [0.008,  0.024],
    [0.030,  0.048],
    [0.072,  0.074],
    [0.132,  0.098],
    [0.205,  0.114],
    [0.285,  0.118],
    [0.370,  0.110],
    [0.460,  0.095],
    [0.555,  0.076],
    [0.645,  0.056],
    [0.730,  0.038],
    [0.808,  0.024],
    [0.876,  0.014]
  ];

  const MOUTH_UPPER = [
    [0.002,  0.006],
    [0.038, -0.005],
    [0.095, -0.008],
    [0.165, -0.002],
    [0.225,  0.010],
    [0.268,  0.027],
    [0.300,  0.034]
  ];

  const MOUTH_LOWER = [
    [0.005,  0.013],
    [0.052,  0.006],
    [0.120,  0.007],
    [0.195,  0.016],
    [0.260,  0.031]
  ];

  const FLANK_UPPER_CONTOUR = [
    [0.175, -0.042],
    [0.245, -0.030],
    [0.335, -0.014],
    [0.455, -0.008],
    [0.575, -0.012],
    [0.680, -0.016]
  ];

  const FLANK_LOWER_CONTOUR = [
    [0.375,  0.042],
    [0.490,  0.044],
    [0.605,  0.032],
    [0.715,  0.018],
    [0.825,  0.006],
    [0.895, -0.002]
  ];

  const TAIL_KEEL_CONTOUR = [
    [0.695,  0.036],
    [0.775,  0.020],
    [0.848,  0.008],
    [0.915, -0.004]
  ];

  // 11 realistic sweeping parallel ventral throat grooves (các đường kẻ dưới hàm)
  const PLEAT_COUNT = 11;
  const THROAT_PLEATS = [];
  for (let p = 0; p < PLEAT_COUNT; p++) {
    const f = (p + 0.5) / PLEAT_COUNT;
    const uStart = lerp(0.009, 0.026, Math.pow(f, 1.35));
    const uEnd = lerp(0.57, 0.44, Math.abs(f - 0.35) * 1.15);
    const pts = [];
    const steps = 12;
    for (let s = 0; s <= steps; s++) {
      const k = s / steps;
      const u = lerp(uStart, uEnd, k);
      const vTop =
        u < 0.27
          ? lerp(0.010, 0.034, Math.pow(u / 0.27, 1.15))
          : lerp(0.034, 0.058, (u - 0.27) / 0.35);
      const vBot =
        0.016 +
        0.102 * Math.sin(clamp(u / 0.54, 0, 1) * Math.PI * 0.68) * (1 - 0.14 * u);
      const arc = Math.sin(f * Math.PI * 0.5);
      pts.push([u, lerp(vTop, vBot, arc)]);
    }
    THROAT_PLEATS.push({ pts, f });
  }

  function traceSmooth(ctx, pts, close) {
    const n = pts.length;
    if (n < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    if (n === 2) {
      ctx.lineTo(pts[1][0], pts[1][1]);
      return;
    }
    for (let i = 1; i < n - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
      const my = (pts[i][1] + pts[i + 1][1]) * 0.5;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    ctx.lineTo(pts[n - 1][0], pts[n - 1][1]);
    if (close) ctx.closePath();
  }

  function glowStroke(ctx, coreColor, glowColor, width, alpha, haloMult) {
    if (alpha <= 0.005) return;
    const h = haloMult || 4.0;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.globalAlpha = alpha * 0.16;
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = width * h;
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.36;
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = width * 1.9;
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.restore();
  }

  function map2D(w, arr) {
    const out = new Array(arr.length);
    for (let i = 0; i < arr.length; i++) {
      out[i] = sampleWhale2D(w, arr[i][0], arr[i][1]);
    }
    return out;
  }

  function drawRealisticWhale(ctx, w, trailRate) {
    const alpha = w.opacity;
    if (!w.active || alpha <= 0.008 || !w.nodes.length) return;

    const L = w.length;
    const phase = w.swimPhase;
    const baseW = clamp(L * 0.0022, 1.15, 2.25);
    const fineW = baseW * 0.66;
    const core = '#f5fdff';
    const glow = '#7edfff';

    const finSwayNear = Math.sin(phase - 1.15) * 0.022;
    const finSwayFar = Math.sin(phase - 1.55) * 0.018;
    const flukeFlex = Math.sin(phase - 4.35) * 0.026;

    // 1. Far Pectoral Flipper (slender, graceful diagonal sweep with knobby leading edge)
    const farFinPts = map2D(w, [
      [0.232, 0.112],
      [0.252, 0.140 + finSwayFar * 0.25],
      [0.264, 0.156 + finSwayFar * 0.40],
      [0.278, 0.178 + finSwayFar * 0.55],
      [0.296, 0.194 + finSwayFar * 0.70],
      [0.314, 0.214 + finSwayFar * 0.85],
      [0.338, 0.228 + finSwayFar * 0.95],
      [0.362, 0.234 + finSwayFar],
      [0.354, 0.214 + finSwayFar * 0.85],
      [0.332, 0.186 + finSwayFar * 0.65],
      [0.308, 0.152 + finSwayFar * 0.40],
      [0.282, 0.118]
    ]);
    traceSmooth(ctx, farFinPts, false);
    glowStroke(ctx, core, glow, baseW * 0.86, alpha * 0.74, 3.2);

    const farFinFold = map2D(w, [
      [0.272, 0.158 + finSwayFar * 0.45],
      [0.306, 0.192 + finSwayFar * 0.72],
      [0.338, 0.218 + finSwayFar * 0.90]
    ]);
    traceSmooth(ctx, farFinFold, false);
    glowStroke(ctx, glow, glow, fineW * 0.78, alpha * 0.32, 2.2);

    // 2. Deep Ventral Throat Grooves (11 sweeping parallel pleats under the jaw/belly)
    for (let i = 0; i < THROAT_PLEATS.length; i++) {
      const pleat = THROAT_PLEATS[i];
      const pPts = map2D(w, pleat.pts);
      traceSmooth(ctx, pPts, false);
      const pAlpha = alpha * lerp(0.56, 0.78, Math.sin(pleat.f * Math.PI));
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = pAlpha * 0.26;
      ctx.strokeStyle = glow;
      ctx.lineWidth = fineW * 2.1;
      ctx.stroke();

      ctx.globalAlpha = pAlpha;
      ctx.strokeStyle = i % 2 === 0 ? core : '#dbf7ff';
      ctx.lineWidth = fineW * 0.88;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Sculpted Open Winged Tail Flukes (wide butterfly wings + crisp V-notch)
    const upperFlukePts = map2D(w, [
      [0.874, -0.016],
      [0.910, -0.052 + flukeFlex * 0.35],
      [0.950, -0.104 + flukeFlex * 0.72],
      [0.994, -0.154 + flukeFlex],
      [0.986, -0.102 + flukeFlex * 0.72],
      [0.974, -0.052 + flukeFlex * 0.42],
      [0.952, -0.006 + flukeFlex * 0.20]
    ]);
    const lowerFlukePts = map2D(w, [
      [0.952, -0.006 + flukeFlex * 0.20],
      [0.996,  0.036 + flukeFlex * 0.45],
      [1.044,  0.084 + flukeFlex * 0.78],
      [1.088,  0.126 + flukeFlex * 1.05],
      [1.046,  0.104 + flukeFlex * 0.80],
      [0.996,  0.072 + flukeFlex * 0.50],
      [0.942,  0.042 + flukeFlex * 0.26],
      [0.902,  0.024 + flukeFlex * 0.12],
      [0.874,  0.014]
    ]);

    traceSmooth(ctx, upperFlukePts, false);
    glowStroke(ctx, core, glow, baseW * 0.98, alpha * 0.94, 3.8);

    traceSmooth(ctx, lowerFlukePts, false);
    glowStroke(ctx, core, glow, baseW * 1.05, alpha * 0.98, 4.0);

    const tailRidgePts = map2D(w, [
      [0.855, -0.001],
      [0.905, -0.004 + flukeFlex * 0.12],
      [0.950, -0.006 + flukeFlex * 0.20]
    ]);
    traceSmooth(ctx, tailRidgePts, false);
    glowStroke(ctx, core, glow, fineW * 0.9, alpha * 0.62, 2.5);

    const upperFlukeVein = map2D(w, [
      [0.896, -0.018 + flukeFlex * 0.14],
      [0.942, -0.066 + flukeFlex * 0.48],
      [0.976, -0.114 + flukeFlex * 0.78]
    ]);
    traceSmooth(ctx, upperFlukeVein, false);
    glowStroke(ctx, glow, glow, fineW * 0.74, alpha * 0.34, 2.2);

    const lowerFlukeVein = map2D(w, [
      [0.904,  0.014 + flukeFlex * 0.12],
      [0.966,  0.048 + flukeFlex * 0.42],
      [1.032,  0.088 + flukeFlex * 0.76]
    ]);
    traceSmooth(ctx, lowerFlukeVein, false);
    glowStroke(ctx, glow, glow, fineW * 0.78, alpha * 0.38, 2.2);

    // 4. Organic Flank & Muscle Contours
    traceSmooth(ctx, map2D(w, FLANK_UPPER_CONTOUR), false);
    glowStroke(ctx, core, glow, fineW * 0.85, alpha * 0.36, 2.2);

    traceSmooth(ctx, map2D(w, FLANK_LOWER_CONTOUR), false);
    glowStroke(ctx, core, glow, fineW * 0.85, alpha * 0.38, 2.2);

    traceSmooth(ctx, map2D(w, TAIL_KEEL_CONTOUR), false);
    glowStroke(ctx, core, glow, fineW * 0.85, alpha * 0.45, 2.2);

    // 5. Main Dorsal & Ventral Silhouettes
    traceSmooth(ctx, map2D(w, DORSAL_PROFILE), false);
    glowStroke(ctx, core, glow, baseW * 1.12, alpha, 4.2);

    traceSmooth(ctx, map2D(w, VENTRAL_PROFILE), false);
    glowStroke(ctx, core, glow, baseW * 1.02, alpha * 0.96, 3.8);

    // 6. Sweeping Jawline / Mouthline & Snout Tip Tubercles
    traceSmooth(ctx, map2D(w, MOUTH_UPPER), false);
    glowStroke(ctx, core, glow, baseW * 0.95, alpha * 0.95, 3.4);

    traceSmooth(ctx, map2D(w, MOUTH_LOWER), false);
    glowStroke(ctx, core, glow, fineW * 0.88, alpha * 0.62, 2.4);

    const tipBeads = [[0.008, 0.012], [0.021, 0.007], [0.036, 0.003]];
    const beadR = clamp(L * 0.0036, 1.4, 3.1);
    for (let i = 0; i < tipBeads.length; i++) {
      const b = sampleWhale2D(w, tipBeads[i][0], tipBeads[i][1]);
      ctx.save();
      ctx.beginPath();
      ctx.arc(b[0], b[1], beadR, 0, Math.PI * 2);
      ctx.strokeStyle = core;
      ctx.lineWidth = Math.max(0.9, fineW * 0.85);
      ctx.globalAlpha = alpha * 0.86;
      ctx.stroke();
      ctx.restore();
    }

    // 7. Realistic Expressive Almond Eye + Eyelid & Brow Folds
    const eyeCenter = sampleWhale2D(w, 0.285, 0.009);
    traceSmooth(ctx, map2D(w, [[0.254, -0.005], [0.280, -0.012], [0.312, 0.000]]), false);
    glowStroke(ctx, core, glow, fineW * 0.85, alpha * 0.65, 2.2);
    traceSmooth(ctx, map2D(w, [[0.264, 0.009], [0.282, 0.000], [0.304, 0.011]]), false);
    glowStroke(ctx, core, glow, fineW * 1.0, alpha * 0.96, 2.6);
    traceSmooth(ctx, map2D(w, [[0.266, 0.011], [0.284, 0.018], [0.302, 0.012]]), false);
    glowStroke(ctx, core, glow, fineW * 0.9, alpha * 0.86, 2.4);
    traceSmooth(ctx, map2D(w, [[0.266, 0.023], [0.288, 0.026], [0.314, 0.020]]), false);
    glowStroke(ctx, glow, glow, fineW * 0.72, alpha * 0.42, 2.0);

    const irisR = clamp(L * 0.0052, 1.8, 4.4);
    ctx.save();
    ctx.beginPath();
    ctx.arc(eyeCenter[0], eyeCenter[1], irisR, 0, Math.PI * 2);
    ctx.strokeStyle = core;
    ctx.lineWidth = Math.max(0.95, fineW * 0.9);
    ctx.globalAlpha = alpha * 0.95;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(eyeCenter[0] - irisR * 0.22, eyeCenter[1] - irisR * 0.22, irisR * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = alpha * 0.95;
    ctx.fill();
    ctx.restore();

    // 8. Long Knobby Near Pectoral Flipper
    traceSmooth(ctx, map2D(w, [[0.318, 0.050], [0.344, 0.040], [0.376, 0.048]]), false);
    glowStroke(ctx, core, glow, fineW * 0.95, alpha * 0.68, 2.4);

    const nearFinPts = map2D(w, [
      [0.338, 0.056],
      [0.374, 0.104 + finSwayNear * 0.30],
      [0.398, 0.120 + finSwayNear * 0.42],
      [0.415, 0.146 + finSwayNear * 0.55],
      [0.442, 0.164 + finSwayNear * 0.68],
      [0.464, 0.192 + finSwayNear * 0.80],
      [0.494, 0.208 + finSwayNear * 0.90],
      [0.520, 0.232 + finSwayNear * 0.98],
      [0.554, 0.246 + finSwayNear * 1.05],
      [0.586, 0.264 + finSwayNear * 1.12],
      [0.624, 0.268 + finSwayNear * 1.15],
      [0.630, 0.250 + finSwayNear * 1.08],
      [0.586, 0.230 + finSwayNear * 0.92],
      [0.542, 0.198 + finSwayNear * 0.72],
      [0.494, 0.156 + finSwayNear * 0.50],
      [0.448, 0.108 + finSwayNear * 0.28],
      [0.402, 0.068 + finSwayNear * 0.10],
      [0.362, 0.052]
    ]);
    traceSmooth(ctx, nearFinPts, false);
    glowStroke(ctx, core, glow, baseW * 1.08, alpha, 4.0);

    const nearFinVein = map2D(w, [
      [0.376, 0.074 + finSwayNear * 0.15],
      [0.466, 0.148 + finSwayNear * 0.52],
      [0.562, 0.222 + finSwayNear * 0.88]
    ]);
    traceSmooth(ctx, nearFinVein, false);
    glowStroke(ctx, glow, glow, fineW * 0.75, alpha * 0.34, 2.2);

    // Subtle stardust trail behind tail flukes & wingtip
    if (!reducedMotion && alpha > 0.25) {
      w.trailAcc += 1;
      if (w.trailAcc >= (trailRate || 3)) {
        w.trailAcc = 0;
        const tipA = lowerFlukePts[3];
        const tipB = upperFlukePts[3];
        const tipFin = nearFinPts[10];
        const backVx = -Math.cos(w.heading) * 16;
        const backVy = -Math.sin(w.heading) * 16;
        emitTrailParticle(tipA[0], tipA[1], backVx, backVy, 0.58, rand(0.8, 1.9));
        if (Math.random() < 0.65) {
          emitTrailParticle(tipB[0], tipB[1], backVx, backVy, 0.48, rand(0.7, 1.5));
        }
        if (Math.random() < 0.45) {
          emitTrailParticle(tipFin[0], tipFin[1], backVx * 0.6, backVy * 0.6, 0.42, rand(0.7, 1.4));
        }
      }
    }
  }

  /* ---------- Resize ---------- */
  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    initCosmos();
    introWhale.length = computeIntroWhaleLength();
    mainWhale.length = computeMainWhaleLength();
  }

  /* ---------- Intro Lifecycle ---------- */
  let introTimers = [];
  function clearIntroTimers() {
    while (introTimers.length) clearTimeout(introTimers.pop());
  }

  function startIntro() {
    clearIntroTimers();
    state.phase = 'intro';
    state.introStart = performance.now();
    state.cameraZoom = 1.12;
    whaleTrails.length = 0;

    // Only the swift intro whale appears during intro; giant login whale waits until login!
    mainWhale.active = false;
    mainWhale.opacity = 0;
    prepareIntroWhale();

    root.classList.remove('is-ready');
    root.classList.add('is-intro');
    introEl.classList.remove('t-in', 't-out');
    introEl.setAttribute('aria-hidden', 'false');

    introTimers.push(setTimeout(() => {
      if (state.phase === 'intro') introEl.classList.add('t-in');
    }, 280));

    introTimers.push(setTimeout(() => {
      if (state.phase === 'intro') introEl.classList.add('t-out');
    }, 2650));

    introTimers.push(setTimeout(() => {
      finishIntro(false);
    }, state.introDuration));
  }

  function finishIntro(instant) {
    clearIntroTimers();
    const wasIntro = state.phase === 'intro';
    state.phase = 'ready';
    try {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch (_) {}

    introEl.classList.add('t-out');
    introEl.setAttribute('aria-hidden', 'true');

    // Now launch the single monumental 3x giant whale for the login screen!
    if (instant) {
      introWhale.active = false;
      introWhale.opacity = 0;
      prepareMainWhale(false);
      root.classList.remove('is-intro');
      root.classList.add('is-ready');
      state.cameraZoom = 1;
    } else {
      prepareMainWhale(wasIntro);
      root.classList.add('is-ready');
      introTimers.push(setTimeout(() => {
        root.classList.remove('is-intro');
      }, 900));
    }
  }

  skipBtn.addEventListener('click', () => finishIntro(false));
  replayBtn.addEventListener('click', () => {
    if (!reducedMotion) startIntro();
  });

  window.addEventListener('keydown', (e) => {
    if (state.phase === 'intro' && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      finishIntro(false);
    }
  });

  /* ---------- Pointer Parallax ---------- */
  window.addEventListener('pointermove', (e) => {
    if (reducedMotion) return;
    pointer.tx = (e.clientX / W - 0.5) * 2;
    pointer.ty = (e.clientY / H - 0.5) * 2;
  }, { passive: true });

  window.addEventListener('pointerleave', () => {
    pointer.tx = 0;
    pointer.ty = 0;
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    state.paused = document.hidden;
    if (!state.paused) state.lastTime = performance.now();
  });

  /* ---------- Main Render Loop ---------- */
  function updateAndRender(now) {
    requestAnimationFrame(updateAndRender);
    if (state.paused) return;

    if (!state.lastTime) state.lastTime = now;
    const dt = Math.min((now - state.lastTime) / 1000, 0.04);
    state.lastTime = now;
    if (!reducedMotion) state.elapsed += dt;
    const t = state.elapsed;

    // Smooth parallax interpolation
    const idleX = reducedMotion ? 0 : Math.sin(t * 0.18) * 0.14;
    const idleY = reducedMotion ? 0 : Math.cos(t * 0.14) * 0.10;
    pointer.x = lerp(pointer.x, pointer.tx + idleX, 0.045);
    pointer.y = lerp(pointer.y, pointer.ty + idleY, 0.045);

    if (spaceEl && !reducedMotion) {
      spaceEl.style.setProperty('--px', (-pointer.x * 14).toFixed(2) + 'px');
      spaceEl.style.setProperty('--py', (-pointer.y * 10).toFixed(2) + 'px');
    }

    if (state.phase === 'intro') {
      const p = clamp((now - state.introStart) / state.introDuration, 0, 1);
      state.cameraZoom = lerp(1.12, 1.0, easeOutQuart(p));
    } else {
      state.cameraZoom = lerp(state.cameraZoom, 1.0, 0.05);
    }

    stepIntroWhale(dt, now);
    stepMainWhale(dt, t);

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const applyZoom = Math.abs(state.cameraZoom - 1) > 0.0005;
    if (applyZoom) {
      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      ctx.scale(state.cameraZoom, state.cameraZoom);
      ctx.translate(-W * 0.5, -H * 0.5);
    }

    // 1. Multi-layer twinkling starfield
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      if (!reducedMotion) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.x > W + 8) s.x = -8;
        if (s.y < -8) s.y = H + 8;
        if (s.y > H + 8) s.y = -8;
      }

      const sx = s.x - pointer.x * 26 * s.depth;
      const sy = s.y - pointer.y * 18 * s.depth;
      const tw = reducedMotion ? 1 : 0.64 + 0.36 * Math.sin(t * s.twinkleSpeed + s.twinklePhase);
      const a = s.baseA * tw;

      ctx.fillStyle = `rgba(${s.col[0]},${s.col[1]},${s.col[2]},${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (s.sparkle && a > 0.55) {
        const fl = s.r * (2.6 + tw * 1.4);
        ctx.strokeStyle = `rgba(${s.col[0]},${s.col[1]},${s.col[2]},${(a * 0.38).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(sx - fl, sy);
        ctx.lineTo(sx + fl, sy);
        ctx.moveTo(sx, sy - fl);
        ctx.lineTo(sx, sy + fl);
        ctx.stroke();
      }
    }

    // 2. Cosmic dust motes
    for (let i = 0; i < dust.length; i++) {
      const d = dust[i];
      if (!reducedMotion) {
        d.x += d.vx * dt;
        d.y += d.vy * dt + Math.sin(t * 0.5 + d.phase) * 3.5 * dt;
        if (d.x > W + 10) d.x = -10;
        if (d.y < -10) d.y = H + 10;
        if (d.y > H + 10) d.y = -10;
      }
      const dx = d.x - pointer.x * 34 * d.depth;
      const dy = d.y - pointer.y * 24 * d.depth;
      const da = d.alpha * (0.65 + 0.35 * Math.sin(t * 0.9 + d.phase));
      ctx.fillStyle = `rgba(${d.hue},${da.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Occasional shooting stars
    if (!reducedMotion) {
      nextMeteorAt -= dt;
      if (nextMeteorAt <= 0) {
        spawnMeteor();
        nextMeteorAt = rand(4.8, 10.5);
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.life += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.life >= m.maxLife) {
          meteors.splice(i, 1);
          continue;
        }
        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.72;
        const speed = Math.hypot(m.vx, m.vy);
        const tx = m.x - (m.vx / speed) * m.len;
        const ty = m.y - (m.vy / speed) * m.len;

        const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
        grad.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(3)})`);
        grad.addColorStop(0.35, `rgba(131,236,255,${(alpha * 0.6).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(131,236,255,0)');

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
    }

    // 4. Whale bioluminescent stardust trail
    for (let i = whaleTrails.length - 1; i >= 0; i--) {
      const p = whaleTrails[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        whaleTrails.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.vy *= 0.985;
      const k = 1 - p.life / p.maxLife;
      const a = p.alpha * k * k;
      ctx.fillStyle = p.cyan
        ? `rgba(155,240,255,${a.toFixed(3)})`
        : `rgba(255,255,255,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.5 + 0.5 * k), 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Render active whale (swift intro whale during intro, single giant 2D whale on login)
    if (mainWhale.active) drawRealisticWhale(ctx, mainWhale, 3);
    if (introWhale.active) drawRealisticWhale(ctx, introWhale, 2);

    if (applyZoom) {
      ctx.restore();
    }
  }

  /* ==========================================================================
     Login Form Interaction & Extensible Auth Hook
     ========================================================================== */
  pwToggle.addEventListener('click', () => {
    const show = passEl.type === 'password';
    passEl.type = show ? 'text' : 'password';
    pwToggle.setAttribute('aria-pressed', String(show));
    pwToggle.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    passEl.focus({ preventScroll: true });
  });

  function setMessage(text, type) {
    msgEl.textContent = text;
    msgEl.className = 'msg' + (type ? ' ' + type : '');
  }

  function triggerShake() {
    cardEl.classList.remove('shake');
    void cardEl.offsetWidth;
    cardEl.classList.add('shake');
  }

  function clearFieldErrors() {
    fieldUser.classList.remove('invalid');
    fieldPass.classList.remove('invalid');
  }

  userEl.addEventListener('input', () => {
    fieldUser.classList.remove('invalid');
    if (msgEl.classList.contains('error')) setMessage('', '');
  });
  passEl.addEventListener('input', () => {
    fieldPass.classList.remove('invalid');
    if (msgEl.classList.contains('error')) setMessage('', '');
  });

  submitBtn.addEventListener('pointerdown', (e) => {
    if (reducedMotion) return;
    const rect = submitBtn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.1;
    const rip = document.createElement('span');
    rip.className = 'ripple';
    rip.style.width = size + 'px';
    rip.style.height = size + 'px';
    rip.style.left = (e.clientX - rect.left - size / 2) + 'px';
    rip.style.top = (e.clientY - rect.top - size / 2) + 'px';
    submitBtn.appendChild(rip);
    setTimeout(() => rip.remove(), 720);
  });

  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors();
    cardEl.classList.remove('success');

    const username = userEl.value.trim();
    const password = passEl.value;

    if (!username || !password) {
      if (!username) fieldUser.classList.add('invalid');
      if (!password) fieldPass.classList.add('invalid');
      setMessage('Vui lòng nhập đầy đủ tài khoản và mật khẩu.', 'error');
      triggerShake();
      (!username ? userEl : passEl).focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.classList.add('loading');
    setMessage('Đang kết nối vào không gian...', '');

    try {
      const endpoint = formEl.dataset.endpoint || window.CHICHI_AUTH_ENDPOINT || '';
      if (endpoint) {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ username, password })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || 'Thông tin đăng nhập không chính xác.');
        }
        cardEl.classList.add('success');
        setMessage(data.message || 'Đăng nhập thành công. Đang mở cổng vũ trụ...', 'ok');
        if (data.redirect) {
          setTimeout(() => { window.location.assign(data.redirect); }, 650);
        }
      } else {
        const detail = { username, password, handled: false };
        window.dispatchEvent(new CustomEvent('chichi:login', { detail }));
        if (!detail.handled) {
          await new Promise((r) => setTimeout(r, 750));
          cardEl.classList.add('success');
          setMessage(`Chào mừng ${username} bước vào The Cosmos.`, 'ok');
          for (let i = 0; i < 24; i++) {
            const ang = (i / 24) * Math.PI * 2;
            const spd = rand(45, 130);
            emitTrailParticle(W * 0.5, H * 0.5, Math.cos(ang) * spd, Math.sin(ang) * spd, 0.85, rand(1.1, 2.2));
          }
        }
      }
    } catch (err) {
      setMessage(err.message || 'Không thể đăng nhập lúc này.', 'error');
      triggerShake();
    } finally {
      submitBtn.disabled = false;
      submitBtn.classList.remove('loading');
    }
  });

  /* ---------- Boot ---------- */
  window.addEventListener('resize', resize, { passive: true });
  resize();

  let hasSeenIntro = false;
  try {
    hasSeenIntro = sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch (_) {}

  if (!reducedMotion && (forceIntro || !hasSeenIntro)) {
    startIntro();
  } else {
    finishIntro(true);
  }

  requestAnimationFrame(updateAndRender);
})();
