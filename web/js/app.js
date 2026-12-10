/* ============================================================================
   Chichi Companion — Deep Cosmos & Realistic Humpback Baleen Whale Engine
   • Single monumental outline-only White Baleen Whale (stroke-only, zero fill)
   • Realistic humpback anatomy: rostrum tubercles, expressive almond eye,
     11 sweeping ventral throat pleats, knobby long pectoral flippers,
     humpback dorsal fin, and sculpted winged tail flukes
   • Continuous kinematic spine + organic free-roaming steering + smooth 3D roll
     (zero teleporting, zero looping blink, endless varied swimming paths)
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
    introDuration: 5200,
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
    if (whaleTrails.length > 220) return;
    whaleTrails.push({
      x,
      y,
      vx: vx + rand(-10, 10),
      vy: vy + rand(-10, 10),
      r: size || rand(0.7, 1.9),
      life: 0,
      maxLife: rand(1.2, 2.8),
      alpha: alpha || rand(0.28, 0.68),
      cyan: Math.random() < 0.65
    });
  }

  /* ==========================================================================
     SINGLE GIANT REALISTIC HUMPBACK BALEEN WHALE
     Continuous Kinematic Spine + Organic Free-Roaming Physics + Smooth 3D Roll
     ========================================================================== */
  const SPINE_COUNT = 46;

  const whale = {
    length: 900,
    nodes: [],         // [{x, y, roll}] from snout (0) to tail base (SPINE_COUNT-1)
    heading: -0.22,    // radians
    angVel: 0,
    speed: 62,
    swimPhase: 0.3,
    roll: 0,           // 0 = upright swimming right, Math.PI = upright swimming left
    targetRoll: 0,
    opacity: 0.92,
    targetX: 0,
    targetY: 0,
    targetTimer: 0,
    wanderSeed: rand(0, 100),
    trailAcc: 0,
    initialized: false
  };

  function computeWhaleLength() {
    if (W < 640) {
      return clamp(Math.max(W, H) * 0.68, 460, 620);
    }
    return clamp(W * 0.72, 740, 1080);
  }

  function pickNextWaypoint(avoidCurrent) {
    // Choose varied organic destinations across the entire viewport so the giant whale
    // glides continuously in huge, sweeping, cinematic arcs from every direction
    const padX = W * 0.10;
    const padY = H * 0.12;
    let tx = rand(padX, W - padX);
    let ty = rand(padY, H - padY);

    if (avoidCurrent && whale.nodes.length) {
      const hx = whale.nodes[0].x;
      const hy = whale.nodes[0].y;
      for (let tries = 0; tries < 10; tries++) {
        const cx = rand(padX, W - padX);
        const cy = rand(padY, H - padY);
        const dist = Math.hypot(cx - hx, cy - hy);
        if (dist > Math.max(W, H) * 0.48) {
          tx = cx;
          ty = cy;
          break;
        }
      }
    }
    whale.targetX = tx;
    whale.targetY = ty;
    whale.targetTimer = rand(7.5, 13.0);
  }

  function resetWhalePose(startX, startY, heading, curveRate) {
    whale.length = computeWhaleLength();
    const segLen = whale.length / (SPINE_COUNT - 1);
    whale.heading = heading;
    whale.angVel = 0;
    whale.roll = Math.cos(heading) >= 0 ? 0 : Math.PI;
    whale.targetRoll = whale.roll;
    whale.nodes = [];

    let cx = startX;
    let cy = startY;
    let ang = heading + Math.PI; // trailing behind the head
    for (let i = 0; i < SPINE_COUNT; i++) {
      const u = i / (SPINE_COUNT - 1);
      whale.nodes.push({ x: cx, y: cy, roll: whale.roll });
      const bend = (curveRate || 0) * Math.sin(u * Math.PI * 1.15);
      ang += bend;
      cx += Math.cos(ang) * segLen;
      cy += Math.sin(ang) * segLen;
    }
    whale.initialized = true;
  }

  function initWhale(forIntro) {
    whale.length = computeWhaleLength();
    if (forIntro) {
      // Begin gracefully off lower-left, sweeping upward & rightward into the cosmos
      resetWhalePose(W * 0.06, H * 0.66, -0.26, 0.008);
      whale.opacity = 0;
      whale.targetX = W * 0.84;
      whale.targetY = H * 0.30;
      whale.targetTimer = 6;
    } else if (!whale.initialized) {
      // Start already gliding majestically across the scene (no intro wait)
      resetWhalePose(W * 0.62, H * 0.38, -0.18, 0.012);
      whale.opacity = 0.92;
      pickNextWaypoint(true);
    } else {
      // Keep continuity on resize! Just rescale segment spacing gently
      whale.length = computeWhaleLength();
    }
  }

  function stepWhalePhysics(dt, t, now) {
    if (!whale.nodes.length) initWhale(false);

    const L = whale.length;
    const segLen = L / (SPINE_COUNT - 1);
    const head = whale.nodes[0];

    if (!reducedMotion) {
      whale.swimPhase += dt * 1.48;
    }

    if (state.phase === 'intro') {
      const p = clamp((now - state.introStart) / state.introDuration, 0, 1);
      whale.opacity = clamp(p / 0.22, 0, 1) * 0.95;

      // Guide the giant whale smoothly across the hero center during intro
      // then seamlessly release it into free-roaming steering at p = 1 (zero jump!)
      const guideX = lerp(W * 0.14, W * 0.88, easeOutQuart(p));
      const guideY = lerp(H * 0.64, H * 0.32, p) - Math.sin(p * Math.PI) * H * 0.10;
      const desired = Math.atan2(guideY - head.y, guideX - head.x);
      const diff = wrapAngle(desired - whale.heading);
      whale.angVel = lerp(whale.angVel, clamp(diff * 1.4, -0.58, 0.58), Math.min(1, dt * 3.2));
      whale.heading = wrapAngle(whale.heading + whale.angVel * dt);

      const baseSpd = clamp(W * 0.115, 76, 155);
      whale.speed = lerp(whale.speed, baseSpd * (0.92 + 0.14 * Math.sin(whale.swimPhase)), dt * 2.5);
    } else {
      whale.opacity = lerp(whale.opacity, 0.90, Math.min(1, dt * 2.5));

      if (!reducedMotion) {
        whale.targetTimer -= dt;
        const distToTarget = Math.hypot(whale.targetX - head.x, whale.targetY - head.y);
        if (whale.targetTimer <= 0 || distToTarget < Math.min(W, H) * 0.24) {
          pickNextWaypoint(true);
        }

        // Organic layered wandering steering toward shifting waypoints
        const desiredAngle = Math.atan2(whale.targetY - head.y, whale.targetX - head.x);
        const angleDiff = wrapAngle(desiredAngle - whale.heading);

        // Multi-frequency non-repeating drift so motion never feels mechanical
        const s = whale.wanderSeed;
        const organicWander =
          Math.sin(t * 0.23 + s) * 0.18 +
          Math.sin(t * 0.41 + s * 1.7) * 0.11 +
          Math.cos(t * 0.13 + s * 0.6) * 0.09;

        // Soft wide-arena boundary steering: lets the giant whale sweep majestically
        // slightly past the edges and bank back smoothly in huge graceful arcs
        // (never folding sharply in half, never teleporting!)
        let boundaryTurn = 0;
        const padOutX = W * 0.22;
        const padOutY = H * 0.20;
        if (head.x < -padOutX || head.x > W + padOutX || head.y < -padOutY || head.y > H + padOutY) {
          const toCenter = Math.atan2(H * 0.5 - head.y, W * 0.5 - head.x);
          const centerDiff = wrapAngle(toCenter - whale.heading);
          const outX = Math.max(0, -padOutX - head.x, head.x - (W + padOutX)) / Math.max(1, W * 0.35);
          const outY = Math.max(0, -padOutY - head.y, head.y - (H + padOutY)) / Math.max(1, H * 0.35);
          const urgency = clamp(0.45 + Math.max(outX, outY) * 1.1, 0.45, 1.35);
          boundaryTurn = clamp(centerDiff, -0.85, 0.85) * urgency * 0.42;
        }

        // Gentle rhythmic swim yaw from body undulation
        const swimYaw = Math.sin(whale.swimPhase) * 0.04;

        // Majestic slow turning radius (real humpback proportions: smooth sweeping arches)
        const targetAngVel = clamp(
          angleDiff * 0.22 + organicWander * 0.65 + boundaryTurn + swimYaw,
          -0.23,
          0.23
        );
        whale.angVel = lerp(whale.angVel, targetAngVel, Math.min(1, dt * 1.5));
        whale.heading = wrapAngle(whale.heading + whale.angVel * dt);

        // Serene, living cruise speed with subtle propulsion breathing
        const cruise = clamp(Math.min(W, H) * 0.095, 58, 96);
        const turnSlowdown = 1 - Math.abs(whale.angVel) * 0.35;
        const strokePulse = 0.91 + 0.13 * Math.sin(whale.swimPhase - 0.7);
        whale.speed = lerp(whale.speed, cruise * turnSlowdown * strokePulse, Math.min(1, dt * 2.0));
      }
    }

    if (reducedMotion) return;

    // Advance head smoothly along heading
    head.x += Math.cos(whale.heading) * whale.speed * dt;
    head.y += Math.sin(whale.heading) * whale.speed * dt;

    // Smooth 3D axial roll when heading turns between rightward and leftward
    // Uses hysteresis so it never jitters near vertical, always gliding upright!
    const cosH = Math.cos(whale.heading);
    if (cosH > 0.18) whale.targetRoll = 0;
    else if (cosH < -0.18) whale.targetRoll = Math.PI;

    const rollDiff = whale.targetRoll - whale.roll;
    whale.roll += clamp(rollDiff * 1.35, -1.2, 1.2) * dt;
    whale.roll = clamp(whale.roll, 0, Math.PI);
    head.roll = whale.roll;

    // Follow-the-leader kinematic spine with realistic whale backbone stiffness
    // and subtle natural tail propulsion wave (max ~68 deg total body arch)
    const maxBendPerSeg = 0.029;
    for (let i = 1; i < SPINE_COUNT; i++) {
      const prev = whale.nodes[i - 1];
      const curr = whale.nodes[i];
      const u = i / (SPINE_COUNT - 1);

      let dx = curr.x - prev.x;
      let dy = curr.y - prev.y;
      let segAngle = Math.atan2(dy, dx);

      // Reference backward tangent from the previous segment
      let refAngle;
      if (i === 1) {
        refAngle = wrapAngle(whale.heading + Math.PI);
      } else {
        const prev2 = whale.nodes[i - 2];
        refAngle = Math.atan2(prev.y - prev2.y, prev.x - prev2.x);
      }

      // Limit curvature so the whale's torso bends realistically like a living skeleton
      let bend = wrapAngle(segAngle - refAngle);
      bend = clamp(bend, -maxBendPerSeg, maxBendPerSeg);

      // Add subtle hydrodynamic dorsal-ventral propulsion flex growing toward the tail
      const waveTorque =
        Math.pow(u, 1.6) *
        0.0095 *
        Math.sin(whale.swimPhase - u * 4.4) *
        Math.cos(curr.roll);

      const finalAngle = refAngle + bend * 0.985 + waveTorque;
      curr.x = prev.x + Math.cos(finalAngle) * segLen;
      curr.y = prev.y + Math.sin(finalAngle) * segLen;

      // Propagate 3D axial roll smoothly down the spine from head to tail
      curr.roll = lerp(curr.roll, prev.roll, Math.min(1, dt * 6.5));
    }
  }

  /* ---------- Continuous Spine Frame Sampler (with 3D Roll Projection) ---------- */
  // Returns screen position for local whale coordinates (u, v, z):
  //   u ∈ [0..1] : snout (0) -> tail notch (1); values > 1 extrapolate gracefully off tail
  //   v          : dorsal (-) / ventral (+) as fraction of whale length L
  //   z          : near-side (+) / far-side (-) lateral offset as fraction of L
  function sampleWhalePoint(u, v, z) {
    const nodes = whale.nodes;
    const L = whale.length;
    const maxIdx = SPINE_COUNT - 1;

    const fIdx = u * maxIdx;
    let sx, sy, tx, ty, roll;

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
      roll = n0.roll;
    } else if (fIdx >= maxIdx) {
      const nA = nodes[maxIdx - 1];
      const nB = nodes[maxIdx];
      const dx = nA.x - nB.x; // forward direction
      const dy = nA.y - nB.y;
      const len = Math.hypot(dx, dy) || 1;
      tx = dx / len;
      ty = dy / len;
      const extra = (u - 1) * L;
      sx = nB.x - tx * extra;
      sy = nB.y - ty * extra;
      roll = nB.roll;
    } else {
      const i0 = Math.floor(fIdx);
      const frac = fIdx - i0;
      const n0 = nodes[i0];
      const n1 = nodes[i0 + 1];
      sx = lerp(n0.x, n1.x, frac);
      sy = lerp(n0.y, n1.y, frac);
      roll = lerp(n0.roll, n1.roll, frac);

      // Smooth centered tangent
      const pPrev = nodes[Math.max(0, i0 - 1)];
      const pNext = nodes[Math.min(maxIdx, i0 + 2)];
      const dx = pPrev.x - pNext.x; // forward tangent (towards nose)
      const dy = pPrev.y - pNext.y;
      const len = Math.hypot(dx, dy) || 1;
      tx = dx / len;
      ty = dy / len;
    }

    // Clockwise 90° normal relative to forward tangent (points ventral/down when swimming right)
    const nx = -ty;
    const ny = tx;

    // Smooth 3D roll around spine axis:
    // At roll = 0 (rightward): proj = +v (dorsal up, ventral down)
    // At roll = π (leftward):  proj = -v, combined with flipped N -> STILL dorsal up, ventral down!
    // At roll = π/2 (mid-bank): proj = +z (shows full 3D breadth of torso, wings & horizontal flukes!)
    const proj = (v * Math.cos(roll) + (z || 0) * Math.sin(roll)) * L;

    return [
      sx + nx * proj - pointer.x * 26,
      sy + ny * proj - pointer.y * 18
    ];
  }

  /* ==========================================================================
     REALISTIC HUMPBACK BALEEN WHALE ANATOMY (Pure Luminous Outline / Zero Fill)
     Carefully crafted from the reference silhouette:
       • Broad rounded rostrum with dorsal tubercles + tip jaw tubercles
       • Sweeping arched mouthline curving into an expressive almond eye & brow
       • 11 deep parallel ventral throat grooves (pleats) following belly fullness
       • Sculpted humpback back with realistic rounded-stepped dorsal fin
       • Long knobby scalloped pectoral flippers (near & far) with gentle glide sway
       • Dramatic broad 3/4-view winged tail flukes with central notch & keel ridge
     ========================================================================== */

  // Dorsal silhouette with rostrum tubercles & characteristic humpback dorsal fin
  const DORSAL_PROFILE = [
    [0.000,  0.004, 0.00],
    [0.006, -0.011, 0.00],
    [0.018, -0.022, 0.00],
    // Rostrum tubercles (organic subtle bumps on top of snout)
    [0.032, -0.027, 0.00],
    [0.042, -0.035, 0.00], // tubercle 1
    [0.052, -0.030, 0.00],
    [0.066, -0.039, 0.00], // tubercle 2
    [0.078, -0.034, 0.00],
    [0.095, -0.044, 0.00], // tubercle 3
    [0.109, -0.039, 0.00],
    [0.128, -0.049, 0.00], // tubercle 4
    [0.143, -0.045, 0.00],
    // Smooth rising head crest & blowhole ridge
    [0.190, -0.053, 0.00],
    [0.255, -0.062, 0.00],
    [0.340, -0.070, 0.00],
    [0.435, -0.071, 0.00],
    [0.530, -0.065, 0.00],
    [0.605, -0.056, 0.00],
    // Authentic humpback dorsal fin (gentle hump step + falcate peak)
    [0.642, -0.056, 0.00],
    [0.668, -0.066, 0.00],
    [0.692, -0.081, 0.00],
    [0.703, -0.068, 0.00],
    [0.716, -0.050, 0.00],
    // Sweeping muscular tail peduncle
    [0.768, -0.036, 0.00],
    [0.822, -0.025, 0.00],
    [0.876, -0.016, 0.00]
  ];

  // Smooth rounded ventral throat & belly contour (from rounded chin to tail stock)
  const VENTRAL_PROFILE = [
    [0.000,  0.004, 0.00],
    [0.008,  0.024, 0.00],
    [0.030,  0.048, 0.00],
    [0.072,  0.074, 0.00],
    [0.132,  0.098, 0.00],
    [0.205,  0.114, 0.00],
    [0.285,  0.118, 0.00],
    [0.370,  0.110, 0.00],
    [0.460,  0.095, 0.00],
    [0.555,  0.076, 0.00],
    [0.645,  0.056, 0.00],
    [0.730,  0.038, 0.00],
    [0.808,  0.024, 0.00],
    [0.876,  0.014, 0.00]
  ];

  // Sweeping upper jaw / mouthline curving gracefully back beneath the eye
  const MOUTH_UPPER = [
    [0.002,  0.006, 0.018],
    [0.038, -0.005, 0.028],
    [0.095, -0.008, 0.042],
    [0.165, -0.002, 0.052],
    [0.225,  0.010, 0.056],
    [0.268,  0.027, 0.054],
    [0.300,  0.034, 0.050]
  ];

  // Subtle lower jaw lip rim right below the mouthline
  const MOUTH_LOWER = [
    [0.005,  0.013, 0.018],
    [0.052,  0.006, 0.029],
    [0.120,  0.007, 0.043],
    [0.195,  0.016, 0.052],
    [0.260,  0.031, 0.053]
  ];

  // Organic longitudinal flank & back muscle contours (like the reference drawing)
  const FLANK_UPPER_CONTOUR = [
    [0.175, -0.042, 0.032],
    [0.245, -0.030, 0.048],
    [0.335, -0.014, 0.058],
    [0.455, -0.008, 0.055],
    [0.575, -0.012, 0.042],
    [0.680, -0.016, 0.026]
  ];

  const FLANK_LOWER_CONTOUR = [
    [0.375,  0.042, 0.056],
    [0.490,  0.044, 0.048],
    [0.605,  0.032, 0.034],
    [0.715,  0.018, 0.020],
    [0.825,  0.006, 0.010],
    [0.895, -0.002, 0.004]
  ];

  const TAIL_KEEL_CONTOUR = [
    [0.695,  0.036, 0.018],
    [0.775,  0.020, 0.012],
    [0.848,  0.008, 0.006],
    [0.915, -0.004, 0.000]
  ];

  // Precompute 11 realistic curved ventral throat pleats (các đường kẻ dưới hàm)
  // They fan cleanly from the rounded chin tip across the full throat pouch to the belly
  const PLEAT_COUNT = 11;
  const THROAT_PLEATS = [];
  for (let p = 0; p < PLEAT_COUNT; p++) {
    const f = (p + 0.5) / PLEAT_COUNT; // 0 = near mouthline, 1 = near outer chin edge
    const uStart = lerp(0.009, 0.026, Math.pow(f, 1.35));
    const uEnd = lerp(0.57, 0.44, Math.abs(f - 0.35) * 1.15);
    const pts = [];
    const steps = 12;
    for (let s = 0; s <= steps; s++) {
      const k = s / steps;
      const u = lerp(uStart, uEnd, k);

      // Approximate upper jaw-to-belly boundary & lower ventral profile at station u
      const vTop =
        u < 0.27
          ? lerp(0.010, 0.034, Math.pow(u / 0.27, 1.15))
          : lerp(0.034, 0.058, (u - 0.27) / 0.35);
      const vBot =
        0.016 +
        0.102 * Math.sin(clamp(u / 0.54, 0, 1) * Math.PI * 0.68) * (1 - 0.14 * u);

      // Smooth 3D cylindrical spacing across the rounded throat pouch
      const arc = Math.sin(f * Math.PI * 0.5);
      const v = lerp(vTop, vBot, arc);
      const z = Math.cos(f * Math.PI * 0.52) * 0.054 * Math.sin(clamp(u / 0.58, 0.06, 0.95) * Math.PI);
      pts.push([u, v, z]);
    }
    THROAT_PLEATS.push({ pts, f });
  }

  // Smooth quadratic path tracer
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

  // Fast 3-layer luminous neon stroke (pure white core + soft icy-blue aura, ZERO fill)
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

  function mapCoords(arr) {
    const out = new Array(arr.length);
    for (let i = 0; i < arr.length; i++) {
      out[i] = sampleWhalePoint(arr[i][0], arr[i][1], arr[i][2]);
    }
    return out;
  }

  function drawRealisticWhale(ctx) {
    const alpha = whale.opacity;
    if (alpha <= 0.008 || !whale.nodes.length) return;

    const L = whale.length;
    const phase = whale.swimPhase;
    const baseW = clamp(L * 0.0022, 1.25, 2.25);
    const fineW = baseW * 0.66;
    const core = '#f5fdff';
    const glow = '#7edfff';

    // Gentle wing-like glide sway for the iconic long humpback pectoral flippers
    const finSwayNear = Math.sin(phase - 1.15) * 0.022;
    const finSwayFar = Math.sin(phase - 1.55) * 0.018;
    // Elastic hydrodynamic lag on the broad winged tail flukes
    const flukeFlex = Math.sin(phase - 4.35) * 0.026;

    // --- 1. Far Pectoral Flipper (slender, graceful diagonal sweep with knobby leading edge) ---
    const farFinCoords = [
      [0.232, 0.112, -0.040],
      // Scalloped knobby leading edge sweeping backward & downward at graceful ~48° angle
      [0.252, 0.140 + finSwayFar * 0.25, -0.072],
      [0.264, 0.156 + finSwayFar * 0.40, -0.092],
      [0.278, 0.178 + finSwayFar * 0.55, -0.114],
      [0.296, 0.194 + finSwayFar * 0.70, -0.136],
      [0.314, 0.214 + finSwayFar * 0.85, -0.158],
      [0.338, 0.228 + finSwayFar * 0.95, -0.176],
      // Sleek tapered tip
      [0.362, 0.234 + finSwayFar,        -0.186],
      [0.354, 0.214 + finSwayFar * 0.85, -0.168],
      // Smooth curved trailing edge back into belly
      [0.332, 0.186 + finSwayFar * 0.65, -0.136],
      [0.308, 0.152 + finSwayFar * 0.40, -0.098],
      [0.282, 0.118, -0.052]
    ];
    const farFinPts = mapCoords(farFinCoords);
    traceSmooth(ctx, farFinPts, false);
    glowStroke(ctx, core, glow, baseW * 0.86, alpha * 0.74, 3.2);

    // Subtle contour detail inside far flipper
    const farFinFold = mapCoords([
      [0.272, 0.158 + finSwayFar * 0.45, -0.098],
      [0.306, 0.192 + finSwayFar * 0.72, -0.136],
      [0.338, 0.218 + finSwayFar * 0.90, -0.166]
    ]);
    traceSmooth(ctx, farFinFold, false);
    glowStroke(ctx, glow, glow, fineW * 0.78, alpha * 0.32, 2.2);

    // --- 2. Deep Ventral Throat Grooves (11 sweeping parallel pleats under the jaw/belly) ---
    for (let i = 0; i < THROAT_PLEATS.length; i++) {
      const pleat = THROAT_PLEATS[i];
      const pPts = mapCoords(pleat.pts);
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

    // --- 3. Sculpted Open Winged Tail Flukes (realistic wide 3/4 butterfly wings + crisp V-notch) ---
    // Far/upper fluke blade: sweeps upward & back to a delicate pointed wingtip (v < 0, z < 0)
    const upperFlukeCoords = [
      [0.874, -0.016, -0.008],
      [0.910, -0.052 + flukeFlex * 0.35, -0.062],
      [0.950, -0.104 + flukeFlex * 0.72, -0.128],
      [0.994, -0.154 + flukeFlex,        -0.184], // upper graceful pointed wingtip
      [0.986, -0.102 + flukeFlex * 0.72, -0.124],
      [0.974, -0.052 + flukeFlex * 0.42, -0.060],
      [0.952, -0.006 + flukeFlex * 0.20,  0.000]  // central V-notch
    ];
    // Near/lower fluke blade: sweeps OPEN downward & outward-back (v > 0, z > 0) — zero overlap!
    const lowerFlukeCoords = [
      [0.952, -0.006 + flukeFlex * 0.20,  0.000], // central V-notch
      [0.996,  0.036 + flukeFlex * 0.45,  0.068],
      [1.044,  0.084 + flukeFlex * 0.78,  0.142],
      [1.088,  0.126 + flukeFlex * 1.05,  0.198], // lower sweeping pointed wingtip
      [1.046,  0.104 + flukeFlex * 0.80,  0.156],
      [0.996,  0.072 + flukeFlex * 0.50,  0.104],
      [0.942,  0.042 + flukeFlex * 0.26,  0.054],
      [0.902,  0.024 + flukeFlex * 0.12,  0.022],
      [0.874,  0.014,  0.006]
    ];

    const upperFlukePts = mapCoords(upperFlukeCoords);
    const lowerFlukePts = mapCoords(lowerFlukeCoords);

    traceSmooth(ctx, upperFlukePts, false);
    glowStroke(ctx, core, glow, baseW * 0.98, alpha * 0.94, 3.8);

    traceSmooth(ctx, lowerFlukePts, false);
    glowStroke(ctx, core, glow, baseW * 1.05, alpha * 0.98, 4.0);

    // Sculptural peduncle-to-notch ridge & subtle fluke wing veins
    const tailRidgePts = mapCoords([
      [0.855, -0.001, 0.006],
      [0.905, -0.004 + flukeFlex * 0.12, 0.003],
      [0.950, -0.006 + flukeFlex * 0.20, 0.000]
    ]);
    traceSmooth(ctx, tailRidgePts, false);
    glowStroke(ctx, core, glow, fineW * 0.9, alpha * 0.62, 2.5);

    const upperFlukeVein = mapCoords([
      [0.896, -0.018 + flukeFlex * 0.14, -0.022],
      [0.942, -0.066 + flukeFlex * 0.48, -0.082],
      [0.976, -0.114 + flukeFlex * 0.78, -0.138]
    ]);
    traceSmooth(ctx, upperFlukeVein, false);
    glowStroke(ctx, glow, glow, fineW * 0.74, alpha * 0.34, 2.2);

    const lowerFlukeVein = mapCoords([
      [0.904,  0.014 + flukeFlex * 0.12,  0.024],
      [0.966,  0.048 + flukeFlex * 0.42,  0.082],
      [1.032,  0.088 + flukeFlex * 0.76,  0.144]
    ]);
    traceSmooth(ctx, lowerFlukeVein, false);
    glowStroke(ctx, glow, glow, fineW * 0.78, alpha * 0.38, 2.2);

    // --- 4. Organic Flank & Muscle Contours (gives sculptural realism without wireframe grid) ---
    traceSmooth(ctx, mapCoords(FLANK_UPPER_CONTOUR), false);
    glowStroke(ctx, core, glow, fineW * 0.85, alpha * 0.36, 2.2);

    traceSmooth(ctx, mapCoords(FLANK_LOWER_CONTOUR), false);
    glowStroke(ctx, core, glow, fineW * 0.85, alpha * 0.38, 2.2);

    traceSmooth(ctx, mapCoords(TAIL_KEEL_CONTOUR), false);
    glowStroke(ctx, core, glow, fineW * 0.85, alpha * 0.45, 2.2);

    // --- 5. Main Dorsal & Ventral Silhouettes ---
    const dorsalPts = mapCoords(DORSAL_PROFILE);
    const ventralPts = mapCoords(VENTRAL_PROFILE);

    traceSmooth(ctx, dorsalPts, false);
    glowStroke(ctx, core, glow, baseW * 1.12, alpha, 4.2);

    traceSmooth(ctx, ventralPts, false);
    glowStroke(ctx, core, glow, baseW * 1.02, alpha * 0.96, 3.8);

    // --- 6. Sweeping Jawline / Mouthline & Snout Tip Tubercles ---
    traceSmooth(ctx, mapCoords(MOUTH_UPPER), false);
    glowStroke(ctx, core, glow, baseW * 0.95, alpha * 0.95, 3.4);

    traceSmooth(ctx, mapCoords(MOUTH_LOWER), false);
    glowStroke(ctx, core, glow, fineW * 0.88, alpha * 0.62, 2.4);

    // 3 tiny iconic circular tubercles near the tip of the jaw (just like the reference image)
    const tipBeads = [
      [0.008, 0.012, 0.020],
      [0.021, 0.007, 0.024],
      [0.036, 0.003, 0.028]
    ];
    const beadR = clamp(L * 0.0036, 1.5, 3.1);
    for (let i = 0; i < tipBeads.length; i++) {
      const b = sampleWhalePoint(tipBeads[i][0], tipBeads[i][1], tipBeads[i][2]);
      ctx.save();
      ctx.beginPath();
      ctx.arc(b[0], b[1], beadR, 0, Math.PI * 2);
      ctx.strokeStyle = core;
      ctx.lineWidth = Math.max(0.9, fineW * 0.85);
      ctx.globalAlpha = alpha * 0.86;
      ctx.stroke();
      ctx.restore();
    }

    // --- 7. Realistic Expressive Almond Eye + Curved Eyelid & Brow Folds ---
    const eyeCenter = sampleWhalePoint(0.285, 0.009, 0.056);
    const eyeUpper = mapCoords([
      [0.264, 0.009, 0.055],
      [0.282, 0.000, 0.057],
      [0.304, 0.011, 0.055]
    ]);
    const eyeLower = mapCoords([
      [0.266, 0.011, 0.055],
      [0.284, 0.018, 0.057],
      [0.302, 0.012, 0.055]
    ]);
    const eyeBrow = mapCoords([
      [0.254, -0.005, 0.054],
      [0.280, -0.012, 0.057],
      [0.312,  0.000, 0.055]
    ]);
    const eyeUnder = mapCoords([
      [0.266, 0.023, 0.054],
      [0.288, 0.026, 0.055],
      [0.314, 0.020, 0.053]
    ]);

    traceSmooth(ctx, eyeBrow, false);
    glowStroke(ctx, core, glow, fineW * 0.85, alpha * 0.65, 2.2);
    traceSmooth(ctx, eyeUpper, false);
    glowStroke(ctx, core, glow, fineW * 1.0, alpha * 0.96, 2.6);
    traceSmooth(ctx, eyeLower, false);
    glowStroke(ctx, core, glow, fineW * 0.9, alpha * 0.86, 2.4);
    traceSmooth(ctx, eyeUnder, false);
    glowStroke(ctx, glow, glow, fineW * 0.72, alpha * 0.42, 2.0);

    // Crisp luminous iris/pupil ring (stroke-only) + pinpoint glint
    const irisR = clamp(L * 0.0052, 2.0, 4.4);
    ctx.save();
    ctx.beginPath();
    ctx.arc(eyeCenter[0], eyeCenter[1], irisR, 0, Math.PI * 2);
    ctx.strokeStyle = core;
    ctx.lineWidth = Math.max(0.95, fineW * 0.9);
    ctx.globalAlpha = alpha * 0.95;
    ctx.stroke();

    // Subtle tiny starlight catchlight
    ctx.beginPath();
    ctx.arc(eyeCenter[0] - irisR * 0.22, eyeCenter[1] - irisR * 0.22, irisR * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = alpha * 0.95;
    ctx.fill();
    ctx.restore();

    // --- 8. Iconic Long Knobby Near Pectoral Flipper (sweeping wing with organic tubercles) ---
    // Shoulder socket fold
    const shoulderCrease = mapCoords([
      [0.318, 0.050, 0.056],
      [0.344, 0.040, 0.062],
      [0.376, 0.048, 0.060]
    ]);
    traceSmooth(ctx, shoulderCrease, false);
    glowStroke(ctx, core, glow, fineW * 0.95, alpha * 0.68, 2.4);

    // Long dramatic near flipper with authentic scalloped/knobby leading edge
    const nearFinCoords = [
      [0.338, 0.056, 0.062],
      // Knobby scalloped leading edge sweeping down and back
      [0.374, 0.104 + finSwayNear * 0.30, 0.105],
      [0.398, 0.120 + finSwayNear * 0.42, 0.125],
      [0.415, 0.146 + finSwayNear * 0.55, 0.148],
      [0.442, 0.164 + finSwayNear * 0.68, 0.168],
      [0.464, 0.192 + finSwayNear * 0.80, 0.190],
      [0.494, 0.208 + finSwayNear * 0.90, 0.212],
      [0.520, 0.232 + finSwayNear * 0.98, 0.234],
      [0.554, 0.246 + finSwayNear * 1.05, 0.255],
      [0.586, 0.264 + finSwayNear * 1.12, 0.275],
      // Graceful curved wingtip
      [0.624, 0.268 + finSwayNear * 1.15, 0.290],
      [0.630, 0.250 + finSwayNear * 1.08, 0.276],
      // Smooth sweeping trailing edge back to shoulder
      [0.586, 0.230 + finSwayNear * 0.92, 0.244],
      [0.542, 0.198 + finSwayNear * 0.72, 0.206],
      [0.494, 0.156 + finSwayNear * 0.50, 0.162],
      [0.448, 0.108 + finSwayNear * 0.28, 0.118],
      [0.402, 0.068 + finSwayNear * 0.10, 0.078],
      [0.362, 0.052, 0.062]
    ];
    const nearFinPts = mapCoords(nearFinCoords);
    traceSmooth(ctx, nearFinPts, false);
    glowStroke(ctx, core, glow, baseW * 1.08, alpha, 4.0);

    // Delicate inner wing contour line
    const nearFinVein = mapCoords([
      [0.376, 0.074 + finSwayNear * 0.15, 0.084],
      [0.466, 0.148 + finSwayNear * 0.52, 0.158],
      [0.562, 0.222 + finSwayNear * 0.88, 0.232]
    ]);
    traceSmooth(ctx, nearFinVein, false);
    glowStroke(ctx, glow, glow, fineW * 0.75, alpha * 0.34, 2.2);

    // Emit gentle stardust particles from the sweeping fluke tips & flipper tip
    if (!reducedMotion && alpha > 0.3) {
      whale.trailAcc += 1;
      if (whale.trailAcc >= 3) {
        whale.trailAcc = 0;
        const tipA = lowerFlukePts[3];
        const tipB = upperFlukePts[3];
        const tipFin = nearFinPts[10];
        const backVx = -Math.cos(whale.heading) * 14;
        const backVy = -Math.sin(whale.heading) * 14;
        emitTrailParticle(tipA[0], tipA[1], backVx, backVy, 0.55, rand(0.8, 1.9));
        if (Math.random() < 0.65) {
          emitTrailParticle(tipB[0], tipB[1], backVx, backVy, 0.45, rand(0.7, 1.5));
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
    whale.length = computeWhaleLength();
    if (!whale.initialized) {
      initWhale(false);
    }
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
    state.cameraZoom = 1.11;
    whaleTrails.length = 0;

    // Start the single giant whale cleanly for the cinematic sweep
    initWhale(true);

    root.classList.remove('is-ready');
    root.classList.add('is-intro');
    introEl.classList.remove('t-in', 't-out');
    introEl.setAttribute('aria-hidden', 'false');

    introTimers.push(setTimeout(() => {
      if (state.phase === 'intro') introEl.classList.add('t-in');
    }, 420));

    introTimers.push(setTimeout(() => {
      if (state.phase === 'intro') introEl.classList.add('t-out');
    }, 3450));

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

    // Seamlessly hand off the EXACT SAME giant whale into endless free-roaming!
    if (wasIntro) {
      pickNextWaypoint(true);
    } else if (!whale.initialized) {
      initWhale(false);
    }

    if (instant) {
      root.classList.remove('is-intro');
      root.classList.add('is-ready');
      state.cameraZoom = 1;
      whale.opacity = 0.90;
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

    // Cinematic camera zoom during intro -> seamless settle
    if (state.phase === 'intro') {
      const p = clamp((now - state.introStart) / state.introDuration, 0, 1);
      state.cameraZoom = lerp(1.11, 1.0, easeOutQuart(p));
    } else {
      state.cameraZoom = lerp(state.cameraZoom, 1.0, 0.05);
    }

    // Update continuous whale physics
    stepWhalePhysics(dt, t, now);

    // Clear canvas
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

    // 5. The Single Monumental White Humpback Baleen Whale
    drawRealisticWhale(ctx);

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
