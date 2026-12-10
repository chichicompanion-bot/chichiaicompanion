/* ============================================================================
   Chichi Companion — Cosmic Space & White Baleen Whale Outline Engine
   Pure line-art / wireframe whales (stroke-only, zero body fill)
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

  /* ---------- Viewport & Parallax State ---------- */
  let W = window.innerWidth;
  let H = window.innerHeight;
  let DPR = Math.min(window.devicePixelRatio || 1, 2);

  const pointer = { tx: 0, ty: 0, x: 0, y: 0 };

  const state = {
    phase: 'ready', // 'intro' | 'ready'
    introStart: 0,
    introDuration: 5200,
    introAlpha: 0,
    ambientAlpha: 1,
    cameraZoom: 1,
    lastTime: 0,
    elapsed: 0,
    paused: false
  };

  /* ---------- Utilities ---------- */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---------- Starfield, Cosmic Dust & Shooting Stars ---------- */
  let stars = [];
  let dust = [];
  let meteors = [];
  let whaleTrails = [];
  let nextMeteorAt = 2.4;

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
        vx: (layer === 0 ? 1.6 : layer === 1 ? 3.2 : 5.4) * rand(0.6, 1.3),
        vy: rand(-1.2, 0.8),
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
        r: rand(0.8, 2.4),
        vx: rand(3, 11),
        vy: rand(-4, 2),
        alpha: rand(0.08, 0.28),
        phase: rand(0, Math.PI * 2),
        hue: Math.random() < 0.65 ? '131,236,255' : '172,150,255',
        depth: rand(0.4, 1.15)
      });
    }
  }

  function spawnMeteor() {
    const startX = rand(W * 0.12, W * 0.88);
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
    if (whaleTrails.length > 180) return;
    whaleTrails.push({
      x,
      y,
      vx: vx + rand(-8, 8),
      vy: vy + rand(-8, 8),
      r: size || rand(0.7, 1.8),
      life: 0,
      maxLife: rand(1.1, 2.5),
      alpha: alpha || rand(0.3, 0.72),
      cyan: Math.random() < 0.7
    });
  }

  /* ==========================================================================
     WHITE BALEEN WHALE — Procedural Anatomical Wireframe / Outline Renderer
     100% stroke-only (zero solid fill). Anatomical features:
       • Sleek arched rostrum & dorsal profile with falcate baleen dorsal fin
       • Projecting lower jaw chin & sweeping ventral pouch
       • Arched mouthline + delicate white baleen plates (tấm sừng / râu trắng)
       • Rorqual ventral throat pleats (nếp gấp cổ họng)
       • Near & far long graceful pectoral flippers with independent lag sway
       • Broad 3/4-view forked tail flukes with hydrodynamic pitch flex
       • Subtle holographic lateral ridge & rib contour wireframe arcs
     ========================================================================== */

  // Normalized spine coordinates (u in [0, 1], v < 0 dorsal/up, v > 0 ventral/down)
  const DORSAL_PTS = [
    [0.000,  0.009],
    [0.010, -0.005],
    [0.038, -0.019],
    [0.088, -0.032],
    [0.148, -0.046],
    [0.218, -0.064],
    [0.302, -0.078],
    [0.402, -0.083],
    [0.506, -0.076],
    [0.596, -0.063],
    [0.648, -0.056],
    // Characteristic falcate dorsal fin of a baleen whale
    [0.678, -0.074],
    [0.706, -0.097],
    [0.713, -0.075],
    [0.726, -0.049],
    // Tapered muscular tail peduncle
    [0.790, -0.032],
    [0.850, -0.019],
    [0.892, -0.012]
  ];

  const VENTRAL_PTS = [
    [0.000,  0.009],
    [0.012,  0.024],
    [0.048,  0.044],
    [0.118,  0.069],
    [0.205,  0.088],
    [0.295,  0.093],
    [0.390,  0.084],
    [0.495,  0.066],
    [0.600,  0.047],
    [0.705,  0.031],
    [0.805,  0.020],
    [0.892,  0.012]
  ];

  // Upper jaw / arched mouthline where baleen plates hang
  const MOUTH_UPPER_PTS = [
    [0.005,  0.009],
    [0.055,  0.000],
    [0.115,  0.002],
    [0.172,  0.012],
    [0.218,  0.030]
  ];

  // Subtle lower mouth inner line
  const MOUTH_LOWER_PTS = [
    [0.010,  0.015],
    [0.068,  0.017],
    [0.135,  0.023],
    [0.210,  0.031]
  ];

  // Lateral body contour ridge
  const RIDGE_PTS = [
    [0.090, -0.018],
    [0.200, -0.026],
    [0.340, -0.028],
    [0.490, -0.022],
    [0.650, -0.013],
    [0.790, -0.005],
    [0.888,  0.000]
  ];

  // Rorqual ventral throat pleats (5 curved longitudinal grooves)
  const THROAT_PLEATS = [
    [[0.045, 0.029], [0.13, 0.044], [0.24, 0.054], [0.35, 0.053], [0.44, 0.043]],
    [[0.048, 0.036], [0.14, 0.054], [0.25, 0.065], [0.36, 0.063], [0.43, 0.052]],
    [[0.058, 0.043], [0.15, 0.063], [0.26, 0.075], [0.36, 0.072], [0.42, 0.061]],
    [[0.075, 0.051], [0.17, 0.072], [0.27, 0.083], [0.36, 0.079]],
    [[0.105, 0.061], [0.19, 0.080], [0.28, 0.088], [0.34, 0.085]]
  ];

  // Cross-section wireframe contour ribs (u, vTop, vBot, curveForward)
  const WIREFRAME_RIBS = [
    [0.18, -0.052,  0.081, 0.020],
    [0.27, -0.071,  0.091, 0.024],
    [0.37, -0.080,  0.085, 0.025],
    [0.48, -0.076,  0.068, 0.022],
    [0.59, -0.062,  0.048, 0.018],
    [0.71, -0.049,  0.030, 0.013],
    [0.81, -0.028,  0.018, 0.008]
  ];

  function spineMap(u, v, L, phase, waveAmp) {
    const k = 4.3;
    const p = Math.pow(Math.max(0, u), 1.72);
    const wave = waveAmp * p * Math.sin(phase - u * k);
    const sx = (0.46 - u) * L;
    const sy = wave * L;

    // Analytical tangent along increasing u
    const dx = -1;
    const dPdu = u > 0.0001 ? 1.72 * Math.pow(u, 0.72) : 0;
    const dy = waveAmp * (dPdu * Math.sin(phase - u * k) - k * p * Math.cos(phase - u * k));
    const invLen = 1 / Math.hypot(dx, dy);
    const tx = dx * invLen;
    const ty = dy * invLen;

    // Ventral unit normal (points down when swimming horizontally right)
    const nx = ty;
    const ny = -tx;

    return [sx + v * L * nx, sy + v * L * ny];
  }

  function traceSmoothPath(ctx, pts, close) {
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

  // Fast 2-pass luminous stroke (outer soft neon aura + crisp bright core, zero fill)
  function glowStroke(ctx, coreColor, glowColor, width, alpha, glowScale) {
    if (alpha <= 0.004) return;
    const gScale = glowScale || 3.4;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer soft cosmic aura
    ctx.globalAlpha = alpha * 0.22;
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = width * gScale;
    ctx.stroke();

    // Mid halo
    ctx.globalAlpha = alpha * 0.42;
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = width * 1.75;
    ctx.stroke();

    // Crisp luminous line-art core
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.restore();
  }

  function drawBaleenWhale(ctx, whale, globalAlpha) {
    const alpha = whale.opacity * globalAlpha;
    if (alpha <= 0.008) return;

    const L = whale.length;
    const phase = whale.phase;
    const waveAmp = whale.waveAmp;
    const core = whale.coreColor || '#f2fdff';
    const glow = whale.glowColor || '#6ce8ff';
    const baseW = clamp(L * 0.0038, 0.95, 2.0);
    const fineW = baseW * 0.62;

    const mapPts = (arr) => arr.map(([u, v]) => spineMap(u, v, L, phase, waveAmp));

    ctx.save();
    ctx.translate(whale.renderX, whale.renderY);
    ctx.rotate(whale.pitch);
    if (whale.dir < 0) ctx.scale(-1, 1);

    // 1. Far pectoral flipper (subtle 3D depth, lower opacity, stroke only)
    const finSwingFar = Math.sin(phase - 1.55) * 0.022;
    const farFinPts = mapPts([
      [0.245, 0.078],
      [0.305, 0.132 + finSwingFar],
      [0.378, 0.172 + finSwingFar * 1.3],
      [0.352, 0.128 + finSwingFar * 0.8],
      [0.312, 0.088]
    ]);
    traceSmoothPath(ctx, farFinPts, false);
    glowStroke(ctx, glow, glow, fineW, alpha * 0.34, 2.6);

    // 2. Subtle holographic wireframe rib arcs (pure transparent interior)
    for (let i = 0; i < WIREFRAME_RIBS.length; i++) {
      const [u, vTop, vBot, fwd] = WIREFRAME_RIBS[i];
      const ribPts = mapPts([
        [u, vTop],
        [u - fwd * 0.75, vTop * 0.45],
        [u - fwd, (vTop + vBot) * 0.18],
        [u - fwd * 0.75, vBot * 0.55],
        [u, vBot]
      ]);
      traceSmoothPath(ctx, ribPts, false);
      ctx.save();
      ctx.globalAlpha = alpha * 0.17;
      ctx.strokeStyle = glow;
      ctx.lineWidth = fineW * 0.85;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // 3. Lateral body ridge contour
    const ridgePts = mapPts(RIDGE_PTS);
    traceSmoothPath(ctx, ridgePts, false);
    glowStroke(ctx, core, glow, fineW * 0.9, alpha * 0.32, 2.4);

    // 4. Ventral throat pleats (nếp gấp cổ họng đặc trưng của cá voi râu)
    for (let i = 0; i < THROAT_PLEATS.length; i++) {
      const pleatPts = mapPts(THROAT_PLEATS[i]);
      traceSmoothPath(ctx, pleatPts, false);
      ctx.save();
      ctx.globalAlpha = alpha * (0.34 - i * 0.035);
      ctx.strokeStyle = i < 2 ? core : glow;
      ctx.lineWidth = fineW * 0.9;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // 5. Tail flukes (broad forked 3/4 view with elastic lag flex)
    const flukeLag = Math.cos(phase - 4.15) * 0.028;
    const upperFlukePts = mapPts([
      [0.888, -0.013],
      [0.932, -0.048 + flukeLag * 0.4],
      [0.985, -0.095 + flukeLag * 0.8],
      [1.032, -0.132 + flukeLag],
      [0.992, -0.056 + flukeLag * 0.5],
      [0.946,  0.000 + flukeLag * 0.25]
    ]);
    const lowerFlukePts = mapPts([
      [0.946,  0.000 + flukeLag * 0.25],
      [1.005,  0.062 + flukeLag * 0.6],
      [1.056,  0.124 + flukeLag],
      [0.994,  0.094 + flukeLag * 0.8],
      [0.935,  0.048 + flukeLag * 0.4],
      [0.888,  0.012]
    ]);

    traceSmoothPath(ctx, upperFlukePts, false);
    glowStroke(ctx, core, glow, baseW * 0.92, alpha * 0.88, 3.2);

    traceSmoothPath(ctx, lowerFlukePts, false);
    glowStroke(ctx, core, glow, baseW, alpha * 0.96, 3.4);

    // Subtle fluke inner contour veins
    const flukeVein1 = mapPts([[0.900, -0.006], [0.960, -0.054 + flukeLag * 0.55], [1.008, -0.098 + flukeLag * 0.85]]);
    const flukeVein2 = mapPts([[0.900,  0.006], [0.968,  0.052 + flukeLag * 0.55], [1.022,  0.094 + flukeLag * 0.85]]);
    traceSmoothPath(ctx, flukeVein1, false);
    glowStroke(ctx, glow, glow, fineW * 0.8, alpha * 0.34, 2.2);
    traceSmoothPath(ctx, flukeVein2, false);
    glowStroke(ctx, glow, glow, fineW * 0.8, alpha * 0.38, 2.2);

    // 6. Main dorsal & ventral silhouette outlines (crisp glowing contour)
    const dorsalPts = mapPts(DORSAL_PTS);
    const ventralPts = mapPts(VENTRAL_PTS);

    traceSmoothPath(ctx, dorsalPts, false);
    glowStroke(ctx, core, glow, baseW * 1.08, alpha, 3.6);

    traceSmoothPath(ctx, ventralPts, false);
    glowStroke(ctx, core, glow, baseW * 0.98, alpha * 0.92, 3.4);

    // 7. Arched mouthline + White Baleen Plates (râu trắng cá voi)
    const mouthUpperPts = mapPts(MOUTH_UPPER_PTS);
    const mouthLowerPts = mapPts(MOUTH_LOWER_PTS);

    traceSmoothPath(ctx, mouthUpperPts, false);
    glowStroke(ctx, core, glow, baseW * 0.85, alpha * 0.9, 2.8);

    traceSmoothPath(ctx, mouthLowerPts, false);
    glowStroke(ctx, glow, glow, fineW * 0.85, alpha * 0.48, 2.2);

    // Delicate white baleen bristle strokes hanging from upper jaw arch
    const baleenCount = L > 280 ? 15 : 11;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(0.65, fineW * 0.72);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < baleenCount; i++) {
      const t = i / (baleenCount - 1);
      const u = lerp(0.022, 0.194, t);
      // Interpolate approx upper/lower mouth depth
      const vTop = 0.001 + 0.022 * Math.pow(t, 2.1);
      const baleenLen = 0.011 + 0.012 * Math.sin(t * Math.PI);
      const p1 = spineMap(u, vTop, L, phase, waveAmp);
      const p2 = spineMap(u + 0.004, vTop + baleenLen, L, phase, waveAmp);
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
    }
    ctx.globalAlpha = alpha * 0.68;
    ctx.stroke();
    ctx.restore();

    // 8. Near pectoral flipper (iconic long graceful baleen whale wing)
    const finSwing = Math.sin(phase - 1.15) * 0.032;
    const nearFinPts = mapPts([
      [0.275, 0.048],
      [0.322, 0.095 + finSwing * 0.4],
      [0.395, 0.165 + finSwing * 0.85],
      [0.478, 0.214 + finSwing],
      [0.448, 0.162 + finSwing * 0.75],
      [0.392, 0.106 + finSwing * 0.45],
      [0.342, 0.056]
    ]);
    traceSmoothPath(ctx, nearFinPts, false);
    glowStroke(ctx, core, glow, baseW * 0.96, alpha * 0.95, 3.2);

    // Inner pectoral wing vein line
    const finVein = mapPts([
      [0.296, 0.062],
      [0.376, 0.128 + finSwing * 0.6],
      [0.446, 0.184 + finSwing * 0.9]
    ]);
    traceSmoothPath(ctx, finVein, false);
    glowStroke(ctx, glow, glow, fineW * 0.8, alpha * 0.42, 2.2);

    // 9. Eye outline ring + pinpoint celestial star glint
    const eyePt = spineMap(0.205, 0.006, L, phase, waveAmp);
    const eyeR = clamp(L * 0.0065, 1.4, 3.2);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(eyePt[0], eyePt[1], eyeR * 1.25, eyeR * 0.78, 0.12, 0, Math.PI * 2);
    ctx.strokeStyle = core;
    ctx.lineWidth = Math.max(0.8, fineW);
    ctx.globalAlpha = alpha * 0.92;
    ctx.stroke();

    // Tiny sparkle cross at eye & fluke tip
    const glintPts = [
      { pt: eyePt, s: eyeR * 1.6, a: alpha * 0.9 },
      { pt: lowerFlukePts[2], s: eyeR * 1.3, a: alpha * 0.55 },
      { pt: nearFinPts[3], s: eyeR * 1.2, a: alpha * 0.5 }
    ];
    for (let i = 0; i < glintPts.length; i++) {
      const g = glintPts[i];
      ctx.beginPath();
      ctx.moveTo(g.pt[0] - g.s, g.pt[1]);
      ctx.lineTo(g.pt[0] + g.s, g.pt[1]);
      ctx.moveTo(g.pt[0], g.pt[1] - g.s);
      ctx.lineTo(g.pt[0], g.pt[1] + g.s);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.85;
      ctx.globalAlpha = g.a;
      ctx.stroke();
    }
    ctx.restore();

    // Compute world coordinates of tail tip for subtle stardust trail emission
    const tailLocal = lowerFlukePts[2];
    const cosR = Math.cos(whale.pitch);
    const sinR = Math.sin(whale.pitch);
    const lx = tailLocal[0] * whale.dir;
    const ly = tailLocal[1];
    whale.tailWorldX = whale.renderX + lx * cosR - ly * sinR;
    whale.tailWorldY = whale.renderY + lx * sinR + ly * cosR;

    const finLocal = nearFinPts[3];
    const flx = finLocal[0] * whale.dir;
    const fly = finLocal[1];
    whale.finWorldX = whale.renderX + flx * cosR - fly * sinR;
    whale.finWorldY = whale.renderY + flx * sinR + fly * cosR;

    ctx.restore();
  }

  /* ---------- Whale Fleet (Hero Intro Whale + 3 Ambient Cosmic Whales) ---------- */
  const heroWhale = {
    length: 520,
    dir: 1,
    x: 0,
    y: 0,
    renderX: 0,
    renderY: 0,
    pitch: -0.18,
    phase: 0.4,
    waveAmp: 0.088,
    opacity: 0,
    coreColor: '#ffffff',
    glowColor: '#7aeaff',
    tailWorldX: 0,
    tailWorldY: 0,
    finWorldX: 0,
    finWorldY: 0,
    trailAcc: 0
  };

  let ambientWhales = [];

  function initWhales() {
    const scaleBase = clamp(Math.min(W, 1360), 360, 1360);
    const isNarrow = W < 640;

    heroWhale.length = clamp(scaleBase * (isNarrow ? 0.72 : 0.46), 270, 620);

    ambientWhales = [
      {
        // Upper cosmic lane (swims left -> right above the centered login card)
        name: 'upper',
        dir: 1,
        x: W * 0.22,
        yNorm: isNarrow ? 0.13 : 0.165,
        yAmp: isNarrow ? 14 : 24,
        yFreq: 0.32,
        yOffset: 0.4,
        speed: isNarrow ? 22 : 30,
        length: clamp(scaleBase * (isNarrow ? 0.48 : 0.285), 185, 385),
        phase: 0.8,
        phaseSpeed: 1.55,
        waveAmp: 0.082,
        depth: 0.85,
        opacity: 0.84,
        coreColor: '#f0fdff',
        glowColor: '#76ebff',
        pitch: 0,
        renderX: 0,
        renderY: 0,
        trailAcc: 0
      },
      {
        // Lower cosmic lane (swims right -> left below the centered login card)
        name: 'lower',
        dir: -1,
        x: W * 0.78,
        yNorm: isNarrow ? 0.88 : 0.845,
        yAmp: isNarrow ? 14 : 22,
        yFreq: 0.28,
        yOffset: 2.6,
        speed: isNarrow ? 19 : 26,
        length: clamp(scaleBase * (isNarrow ? 0.44 : 0.255), 165, 345),
        phase: 3.1,
        phaseSpeed: 1.4,
        waveAmp: 0.080,
        depth: 0.72,
        opacity: 0.76,
        coreColor: '#e5faff',
        glowColor: '#69dfff',
        pitch: 0,
        renderX: 0,
        renderY: 0,
        trailAcc: 0
      },
      {
        // Deep distant cosmos whale (adds majestic parallax depth)
        name: 'deep',
        dir: -1,
        x: W * 0.38,
        yNorm: 0.34,
        yAmp: 18,
        yFreq: 0.22,
        yOffset: 4.5,
        speed: isNarrow ? 11 : 15,
        length: clamp(scaleBase * (isNarrow ? 0.28 : 0.155), 108, 210),
        phase: 1.9,
        phaseSpeed: 1.15,
        waveAmp: 0.074,
        depth: 0.32,
        opacity: 0.32,
        coreColor: '#d9ecff',
        glowColor: '#9b8dff',
        pitch: 0,
        renderX: 0,
        renderY: 0,
        trailAcc: 0
      }
    ];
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
    initWhales();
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
    state.ambientAlpha = 0;
    state.cameraZoom = 1.12;
    whaleTrails.length = 0;

    root.classList.remove('is-ready');
    root.classList.add('is-intro');
    introEl.classList.remove('t-in', 't-out');
    introEl.setAttribute('aria-hidden', 'false');

    // Trigger title bloom gently as the whale glides into view
    introTimers.push(setTimeout(() => {
      if (state.phase === 'intro') introEl.classList.add('t-in');
    }, 420));

    // Dissolve title smoothly before login card arrives
    introTimers.push(setTimeout(() => {
      if (state.phase === 'intro') introEl.classList.add('t-out');
    }, 3450));

    // Seamless transition to login screen
    introTimers.push(setTimeout(() => {
      finishIntro(false);
    }, state.introDuration));
  }

  function finishIntro(instant) {
    clearIntroTimers();
    state.phase = 'ready';
    try {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch (_) {}

    introEl.classList.add('t-out');
    introEl.setAttribute('aria-hidden', 'true');

    if (instant) {
      root.classList.remove('is-intro');
      root.classList.add('is-ready');
      state.ambientAlpha = 1;
      state.cameraZoom = 1;
      heroWhale.opacity = 0;
    } else {
      root.classList.add('is-ready');
      introTimers.push(setTimeout(() => {
        root.classList.remove('is-intro');
      }, 950));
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

  /* ---------- Render Frame ---------- */
  function updateAndRender(now) {
    requestAnimationFrame(updateAndRender);
    if (state.paused) return;

    if (!state.lastTime) state.lastTime = now;
    const dt = Math.min((now - state.lastTime) / 1000, 0.05);
    state.lastTime = now;
    if (!reducedMotion) state.elapsed += dt;
    const t = state.elapsed;

    // Smooth parallax interpolation (subtle ambient drift on idle/touch)
    const idleX = reducedMotion ? 0 : Math.sin(t * 0.18) * 0.16;
    const idleY = reducedMotion ? 0 : Math.cos(t * 0.14) * 0.12;
    pointer.x = lerp(pointer.x, pointer.tx + idleX, 0.045);
    pointer.y = lerp(pointer.y, pointer.ty + idleY, 0.045);

    if (spaceEl && !reducedMotion) {
      spaceEl.style.setProperty('--px', (-pointer.x * 14).toFixed(2) + 'px');
      spaceEl.style.setProperty('--py', (-pointer.y * 10).toFixed(2) + 'px');
    }

    // Intro progress & cinematic camera zoom
    if (state.phase === 'intro') {
      const p = clamp((now - state.introStart) / state.introDuration, 0, 1);
      const ep = easeInOutCubic(p);

      state.cameraZoom = lerp(1.13, 1.0, easeOutQuart(p));

      // Hero whale sweeps gracefully from lower-left through center toward upper-right
      const startX = -heroWhale.length * 0.52;
      const endX = W + heroWhale.length * 0.56;
      const hx = lerp(startX, endX, ep);
      const arcY = H * (0.64 - 0.36 * ep) - Math.sin(ep * Math.PI) * H * 0.11;

      const prevX = heroWhale.x || hx - 1;
      const prevY = heroWhale.y || arcY;
      heroWhale.x = hx;
      heroWhale.y = arcY;
      heroWhale.renderX = hx - pointer.x * 24;
      heroWhale.renderY = arcY - pointer.y * 16;

      // Tangent-aligned pitch so the whale banks smoothly along its arc
      const dx = hx - prevX;
      const dy = arcY - prevY;
      if (Math.hypot(dx, dy) > 0.05) {
        const targetPitch = clamp(Math.atan2(dy, dx), -0.45, 0.32);
        heroWhale.pitch = lerp(heroWhale.pitch, targetPitch, 0.14);
      }

      heroWhale.phase += dt * 2.05;

      // Smooth fade-in and graceful fade-out at the end of intro
      const fadeIn = clamp(p / 0.16, 0, 1);
      const fadeOut = clamp((1 - p) / 0.22, 0, 1);
      heroWhale.opacity = Math.min(fadeIn, fadeOut) * 0.96;

      // Begin fading ambient whales in gently near the end of intro
      state.ambientAlpha = clamp((p - 0.72) / 0.28, 0, 1);

      heroWhale.trailAcc += dt;
      if (heroWhale.trailAcc > 0.032 && heroWhale.opacity > 0.25) {
        heroWhale.trailAcc = 0;
        emitTrailParticle(heroWhale.tailWorldX, heroWhale.tailWorldY, -20, 4, 0.65, rand(0.9, 2.0));
        if (Math.random() < 0.45) {
          emitTrailParticle(heroWhale.finWorldX, heroWhale.finWorldY, -14, 6, 0.45, rand(0.7, 1.4));
        }
      }
    } else {
      state.cameraZoom = lerp(state.cameraZoom, 1.0, 0.06);
      state.ambientAlpha = lerp(state.ambientAlpha, 1.0, 0.05);
      heroWhale.opacity = lerp(heroWhale.opacity, 0, 0.09);
    }

    // Begin canvas frame
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Subtle cinematic zoom centered on viewport
    if (Math.abs(state.cameraZoom - 1) > 0.0005) {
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

      // Delicate 4-point starflare on bright foreground stars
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
        nextMeteorAt = rand(4.5, 10.5);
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

    // 4. Bioluminescent stardust trail particles from whale flukes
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
        ? `rgba(145,240,255,${a.toFixed(3)})`
        : `rgba(255,255,255,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.5 + 0.5 * k), 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Ambient White Baleen Whales (sorted back-to-front by depth)
    if (state.ambientAlpha > 0.005) {
      // Draw deep whale first, then lower, then upper
      const order = [2, 1, 0];
      for (let idx = 0; idx < order.length; idx++) {
        const w = ambientWhales[order[idx]];
        if (!w) continue;

        if (!reducedMotion) {
          w.x += w.dir * w.speed * dt;
          w.phase += w.phaseSpeed * dt;
          const margin = w.length * 0.62;
          if (w.dir > 0 && w.x > W + margin) w.x = -margin;
          if (w.dir < 0 && w.x < -margin) w.x = W + margin;
        }

        const waveY = Math.sin(t * w.yFreq + w.yOffset) * w.yAmp;
        const dWaveY = Math.cos(t * w.yFreq + w.yOffset) * w.yAmp * w.yFreq;
        w.pitch = clamp(Math.atan2(dWaveY, w.speed * w.dir) * (w.dir > 0 ? 1 : -1) * 0.55, -0.18, 0.18);
        if (w.dir < 0) w.pitch = -w.pitch;

        w.renderX = w.x - pointer.x * 32 * w.depth;
        w.renderY = H * w.yNorm + waveY - pointer.y * 22 * w.depth;

        drawBaleenWhale(ctx, w, state.ambientAlpha);

        if (!reducedMotion && w.depth > 0.5 && state.ambientAlpha > 0.5) {
          w.trailAcc += dt;
          if (w.trailAcc > 0.11) {
            w.trailAcc = 0;
            emitTrailParticle(w.tailWorldX, w.tailWorldY, -w.dir * 8, rand(-4, 4), 0.36, rand(0.65, 1.35));
          }
        }
      }
    }

    // 6. Hero Intro White Baleen Whale
    if (heroWhale.opacity > 0.005) {
      drawBaleenWhale(ctx, heroWhale, 1);
    }

    if (Math.abs(state.cameraZoom - 1) > 0.0005) {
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

  // Ripple click effect on submit button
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
      // Extensible hook: if a backend auth endpoint or custom handler is configured, use it directly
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
        // Dispatch custom event so any attached app script can handle authentication
        const detail = { username, password, handled: false };
        window.dispatchEvent(new CustomEvent('chichi:login', { detail }));
        if (!detail.handled) {
          await new Promise((r) => setTimeout(r, 750));
          cardEl.classList.add('success');
          setMessage(`Chào mừng ${username} bước vào The Cosmos.`, 'ok');
          // Emit celebratory star burst from center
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
