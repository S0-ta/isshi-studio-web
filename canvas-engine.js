// ISSHI STUDIO v4 — Unified 3D Scrollytelling Particle & Diegetic HUD Canvas Engine
// One continuous space morphing smoothly across 6 scroll scenes (progress 0.0 -> 1.0).

(function () {
  var PALETTES = {
    "cyan-red": { accent: "#66DCE4", accentRgb: "102, 220, 228", alert: "#FF2E4C", alertRgb: "255, 46, 76" },
    cyan: { accent: "#66DCE4", accentRgb: "102, 220, 228", alert: "#66DCE4", alertRgb: "102, 220, 228" },
    red: { accent: "#FF2E4C", accentRgb: "255, 46, 76", alert: "#FF2E4C", alertRgb: "255, 46, 76" }
  };

  var COUNT = 760;
  var ANCHORS = [0.0, 0.24, 0.45, 0.65, 0.82, 0.96];

  var state = {
    theme: "b",
    accent: "cyan-red",
    progress: 0,
    velocity: 0,
    blend: 0.5, // Two Perspectives split ratio (0 = Solid/Sota, 1 = Line/Machi)
    pointer: { x: 0.55, y: 0.48, tx: 0.55, ty: 0.48, active: false },
    reducedMotion: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    particles: [],
    workCards: [],
    modalCanvas: null,
    modalType: null,
    modalHover: { x: 0.5, y: 0.5 },
    rafId: null,
    startTime: performance.now()
  };

  function getPal() {
    if (state.theme === "a") {
      return {
        bg: "#F0F0F0",
        ink: "#0F0F0F",
        inkRgb: "15, 15, 15",
        accent: "#0F0F0F",
        accentRgb: "15, 15, 15",
        alert: "#0F0F0F",
        alertRgb: "15, 15, 15"
      };
    }
    var p = PALETTES[state.accent] || PALETTES["cyan-red"];
    return {
      bg: "#080A0E",
      ink: "#EEF3F8",
      inkRgb: "238, 243, 248",
      accent: p.accent,
      accentRgb: p.accentRgb,
      alert: p.alert,
      alertRgb: p.alertRgb
    };
  }

  function hash(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function easeInOut(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(e0, e1, x) {
    var t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  function rot3D(v, rx, ry, rz) {
    var x = v[0], y = v[1], z = v[2];
    var cy = Math.cos(ry), sy = Math.sin(ry);
    var x1 = x * cy - z * sy;
    var z1 = x * sy + z * cy;
    var cx = Math.cos(rx), sx = Math.sin(rx);
    var y2 = y * cx - z1 * sx;
    var z2 = y * sx + z1 * cx;
    var cz = Math.cos(rz), sz = Math.sin(rz);
    return [x1 * cz - y2 * sz, x1 * sz + y2 * cz, z2];
  }

  function resizeCanvasToDisplay(canvas) {
    if (!canvas) return null;
    var rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var tw = Math.round(rect.width * dpr);
    var th = Math.round(rect.height * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: rect.width, h: rect.height };
  }

  // Generate 6 3D coordinate targets per particle for continuous morphing
  function initParticles() {
    var arr = [];
    for (var i = 0; i < COUNT; i++) {
      var r1 = hash(i * 5 + 1);
      var r2 = hash(i * 5 + 2);
      var r3 = hash(i * 5 + 3);
      var r4 = hash(i * 5 + 4);

      // 0: GENESIS — Floating crystalline cluster + cosmic dust biased right
      var a0 = r1 * Math.PI * 2;
      var rad0 = 0.14 + Math.pow(r2, 0.7) * 0.62;
      var t0 = [
        0.16 + Math.cos(a0) * rad0 * 0.95,
        -0.02 + (r3 - 0.5) * 0.68,
        (Math.sin(a0) * rad0 - 0.15) * 0.9
      ];

      // 1: TWO PERSPECTIVES — Split into Left Solid Cluster vs Right Planar Blueprint Grid
      var isLeft = i % 2 === 0;
      var t1;
      if (isLeft) {
        var phi = r1 * Math.PI * 2;
        var costh = r2 * 2 - 1;
        var sinth = Math.sqrt(Math.max(0, 1 - costh * costh));
        var radS = 0.15 + r3 * 0.16;
        t1 = [-0.32 + sinth * Math.cos(phi) * radS, costh * radS * 0.9, sinth * Math.sin(phi) * radS];
      } else {
        var col = Math.floor(r1 * 14) - 7;
        var row = Math.floor(r2 * 14) - 7;
        t1 = [0.32 + col * 0.032, row * 0.032, (r3 - 0.5) * 0.04];
      }

      // 2: FRAGMENTS — Wide horizontal horizon tunnel
      var t2 = [
        (r1 - 0.5) * 1.9,
        (r2 > 0.5 ? 0.28 : -0.28) + (r3 - 0.5) * 0.22,
        -0.3 + r4 * 1.6
      ];

      // 3: IDENTITY — ISSHI Wedge + Dither Dissolve + Orbital Ring hologram
      var t3;
      if (i < COUNT * 0.72) {
        var u = r1;
        var spread = Math.pow(u, 1.35);
        t3 = [
          -0.28 + u * 0.56 + (r3 - 0.5) * spread * 0.24,
          (r2 - 0.5) * (0.1 + u * 0.58) + (r4 - 0.5) * spread * 0.12,
          (r3 - 0.5) * 0.16
        ];
      } else {
        var ra = r1 * Math.PI * 2;
        t3 = [
          0.02 + Math.cos(ra) * 0.52,
          Math.sin(ra) * 0.18,
          Math.sin(ra + 0.5) * 0.25
        ];
      }

      // 4: STANDBY UNIT — Twin orbital containment rings + flanking telemetry columns
      var t4;
      if (i < COUNT * 0.65) {
        var ra4 = r1 * Math.PI * 2;
        var ringIdx = i % 2;
        t4 = [
          Math.cos(ra4) * (ringIdx === 0 ? 0.32 : 0.44),
          Math.sin(ra4) * (ringIdx === 0 ? 0.34 : 0.14),
          Math.sin(ra4 + ringIdx) * 0.28
        ];
      } else {
        t4 = [
          (r1 > 0.5 ? 0.58 : -0.58) + (r2 - 0.5) * 0.14,
          (r3 - 0.5) * 0.78,
          (r4 - 0.5) * 0.25
        ];
      }

      // 5: QUIET COMMS — Horizon line serenity
      var t5 = [
        (r1 - 0.5) * 1.85,
        0.18 + (r2 - 0.5) * 0.035,
        (r3 - 0.5) * 1.1
      ];

      arr.push({
        targets: [t0, t1, t2, t3, t4, t5],
        size: 1.4 + r4 * 2.1,
        phase: r2 * Math.PI * 2,
        role: r1 > 0.975 ? "alert" : (r1 > 0.87 ? "accent" : "base")
      });
    }
    state.particles = arr;
  }

  function renderWorld(t) {
    var canvas = document.getElementById("world-canvas");
    var info = resizeCanvasToDisplay(canvas);
    if (!info) return;
    var ctx = info.ctx, w = info.w, h = info.h;
    var pal = getPal();
    var p = state.progress;

    // Smooth pointer ease
    state.pointer.x += (state.pointer.tx - state.pointer.x) * 0.06;
    state.pointer.y += (state.pointer.ty - state.pointer.y) * 0.06;
    var px = state.pointer.x;
    var py = state.pointer.y;

    ctx.clearRect(0, 0, w, h);

    // Subtle atmospheric radial depth
    if (state.theme === "b") {
      var bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.46, 20, w * 0.5, h * 0.46, Math.max(w, h) * 0.75);
      bgGrad.addColorStop(0, "rgba(" + pal.accentRgb + ", 0.065)");
      bgGrad.addColorStop(0.55, "rgba(12, 16, 24, 0.22)");
      bgGrad.addColorStop(1, "rgba(8, 10, 14, 0)");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // 1. CONTINUOUS 3D PERSPECTIVE FLOOR MESH (Scroll velocity shifts Z lines)
    ctx.save();
    var horizonY = h * lerp(0.62, 0.56, p);
    var floorBottom = h + 20;
    var vpX = w * (0.5 + (px - 0.5) * 0.08);
    ctx.strokeStyle = "rgba(" + pal.accentRgb + ", " + (state.theme === "a" ? "0.065" : "0.10") + ")";
    ctx.lineWidth = 1;

    // Perspective radial rays
    for (var gx = -8; gx <= 8; gx++) {
      ctx.beginPath();
      ctx.moveTo(vpX + gx * 28, horizonY);
      ctx.lineTo(vpX + gx * (w * 0.16), floorBottom);
      ctx.stroke();
    }

    // Scrolling horizontal Z-depth lines
    var zScroll = (p * 18 + t * 0.15) % 1;
    for (var gz = 0; gz < 10; gz++) {
      var zNorm = ((gz + zScroll) / 10);
      var yLine = horizonY + Math.pow(zNorm, 2.2) * (floorBottom - horizonY);
      ctx.globalAlpha = 0.18 + zNorm * 0.55;
      ctx.beginPath();
      ctx.moveTo(0, yLine);
      ctx.lineTo(w, yLine);
      ctx.stroke();
    }
    ctx.restore();

    // 2. DETERMINE MORPH SEGMENT BETWEEN SCENE ANCHORS
    var segIdx = 0;
    for (var s = 0; s < ANCHORS.length - 1; s++) {
      if (p >= ANCHORS[s]) segIdx = s;
    }
    var segEnd = Math.min(ANCHORS.length - 1, segIdx + 1);
    var segSpan = Math.max(0.001, ANCHORS[segEnd] - ANCHORS[segIdx]);
    var segT = easeInOut(Math.max(0, Math.min(1, (p - ANCHORS[segIdx]) / segSpan)));

    var scale = Math.min(w, h) * 0.85;
    var camYaw = (px - 0.5) * 0.35 + Math.sin(t * 0.25) * 0.08;
    var camPitch = (py - 0.5) * 0.22;
    var velocityKick = Math.min(18, Math.abs(state.velocity) * 280);

    // 3. DRAW ALL 760 MORPHING 3D PARTICLES
    var mX = px * w;
    var mY = py * h;
    for (var i = 0; i < state.particles.length; i++) {
      var pt = state.particles[i];
      var A = pt.targets[segIdx];
      var B = pt.targets[segEnd];

      var wx = lerp(A[0], B[0], segT);
      var wy = lerp(A[1], B[1], segT);
      var wz = lerp(A[2], B[2], segT);

      // Gentle ambient breathing
      wx += Math.sin(t * 0.65 + pt.phase) * 0.012;
      wy += Math.cos(t * 0.55 + pt.phase) * 0.012;

      var r = rot3D([wx, wy, wz], camPitch, camYaw, 0);
      var depth = 2.2 - r[2];
      if (depth < 0.25) continue;
      var persp = 1.65 / depth;

      var sx = w * 0.5 + r[0] * scale * persp;
      var sy = h * 0.5 + r[1] * scale * persp;

      // Subtle cursor repulsion
      var dx = sx - mX, dy = sy - mY;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 110 && dist > 1) {
        var push = (1 - dist / 110) * 16;
        sx += (dx / dist) * push;
        sy += (dy / dist) * push;
      }

      // Slit velocity glitch streak during fast scrolling
      var drawW = pt.size * Math.min(1.8, persp);
      if (velocityKick > 1.5 && hash(i + Math.floor(t * 10)) > 0.88) {
        drawW += velocityKick;
      }

      var alpha = Math.max(0.12, Math.min(0.92, persp * 0.45));
      if (pt.role === "alert") {
        ctx.fillStyle = "rgba(" + pal.alertRgb + ", " + Math.min(0.95, alpha + 0.3) + ")";
      } else if (pt.role === "accent") {
        ctx.fillStyle = "rgba(" + pal.accentRgb + ", " + Math.min(0.88, alpha + 0.2) + ")";
      } else {
        ctx.fillStyle = "rgba(" + pal.inkRgb + ", " + (alpha * 0.58) + ")";
      }
      ctx.fillRect(Math.round(sx), Math.round(sy), drawW, pt.size);
    }

    // 4. SCENE-SPECIFIC WIREFRAME OVERLAYS (Fading smoothly in/out per progress window)
    // A. Genesis Core Polyhedron (0.00 -> 0.20)
    var wGen = 1 - smoothstep(0.06, 0.22, p);
    if (wGen > 0.02) {
      drawGenesisCore(ctx, w * 0.64, h * 0.44, Math.min(w, h) * 0.24 * (1 + p * 1.4), t, px, py, pal, wGen);
    }

    // B. Two Perspectives Split Wireframe & Red Laser Axis (0.14 -> 0.38)
    var wPersp = smoothstep(0.12, 0.20, p) * (1 - smoothstep(0.30, 0.39, p));
    if (wPersp > 0.02) {
      drawPerspectivesOverlay(ctx, w, h, t, pal, wPersp);
    }

    // C. Standby Tactical Containment Reticle behind Character Silhouette (0.70 -> 0.92)
    var wStandby = smoothstep(0.70, 0.78, p) * (1 - smoothstep(0.88, 0.94, p));
    if (wStandby > 0.02) {
      drawStandbyReticle(ctx, w * 0.5, h * 0.5, Math.min(w, h) * 0.32, t, pal, wStandby);
    }
  }

  function drawGenesisCore(ctx, cx, cy, rad, t, px, py, pal, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var rx = 0.42 + (py - 0.5) * 0.5 + Math.sin(t * 0.3) * 0.1;
    var ry = t * 0.28 + (px - 0.5) * 0.8;
    var raw = [[0,-1.1,0],[1,0.1,0.2],[0,0.2,1],[-1,0.1,0.1],[0,0.2,-1],[0,1.1,0]];
    var proj = raw.map(function (v) {
      var r = rot3D(v, rx, ry, -0.18);
      var k = 3.5 / (3.5 - r[2]);
      return [cx + r[0] * rad * k, cy + r[1] * rad * k, r[2]];
    });
    var edges = [[0,1],[0,2],[0,3],[0,4],[1,2],[2,3],[3,4],[4,1],[5,1],[5,2],[5,3],[5,4]];
    ctx.strokeStyle = "rgba(" + pal.accentRgb + ", 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    edges.forEach(function (e) {
      ctx.moveTo(proj[e[0]][0], proj[e[0]][1]);
      ctx.lineTo(proj[e[1]][0], proj[e[1]][1]);
    });
    ctx.stroke();

    // Orbital ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.34);
    ctx.setLineDash([24, 10, 6, 14]);
    ctx.lineDashOffset = -t * 14;
    ctx.strokeStyle = "rgba(" + pal.inkRgb + ", 0.25)";
    ctx.beginPath();
    ctx.ellipse(0, 0, rad * 1.48, rad * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Single Red Target Lock dot on orbital
    var ang = t * 0.45;
    ctx.fillStyle = pal.alert;
    ctx.fillRect(Math.cos(ang) * rad * 1.48 - 3, Math.sin(ang) * rad * 0.44 - 3, 6, 6);
    ctx.restore();
    ctx.restore();
  }

  function drawPerspectivesOverlay(ctx, w, h, t, pal, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var cx = w * 0.5;
    var cy = h * 0.48;
    var rad = Math.min(w, h) * 0.22;
    var splitX = w * (1 - state.blend);

    var raw = [[0,-1.15,0],[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,1.15,0]];
    var ry = t * 0.35 + (state.pointer.x - 0.5) * 0.9;
    var rx = 0.36 + (state.pointer.y - 0.5) * 0.5;
    var verts = raw.map(function (v) {
      var r = rot3D(v, rx, ry, 0.1);
      var k = 4.0 / (4.0 - r[2]);
      return [cx + r[0] * rad * k, cy + r[1] * rad * k, r[2]];
    });
    var faces = [[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]];
    var edges = [[0,1],[0,2],[0,3],[0,4],[1,2],[2,3],[3,4],[4,1],[5,1],[5,2],[5,3],[5,4]];

    // Left of Split: Solid Mass + FDM Layers
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, splitX, h); ctx.clip();
    faces.forEach(function (f, i) {
      var a = verts[f[0]], b = verts[f[1]], c = verts[f[2]];
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) {
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
        ctx.closePath();
        ctx.fillStyle = "rgba(" + pal.inkRgb + ", " + (0.09 + (i % 4) * 0.06) + ")";
        ctx.fill();
        ctx.strokeStyle = "rgba(" + pal.accentRgb + ", 0.42)";
        ctx.stroke();
      }
    });
    ctx.restore();

    // Right of Split: Machi Drafting Wireframe + Compass Arc
    ctx.save();
    ctx.beginPath(); ctx.rect(splitX, 0, w - splitX, h); ctx.clip();
    ctx.strokeStyle = "rgba(" + pal.accentRgb + ", 0.26)";
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 1.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    edges.forEach(function (e) {
      ctx.moveTo(verts[e[0]][0], verts[e[0]][1]);
      ctx.lineTo(verts[e[1]][0], verts[e[1]][1]);
    });
    ctx.stroke();
    ctx.restore();

    // Red Laser Split Divider
    ctx.strokeStyle = pal.alert;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX, h * 0.16);
    ctx.lineTo(splitX, h * 0.84);
    ctx.stroke();
    ctx.fillStyle = pal.alert;
    ctx.fillRect(splitX - 3, cy - 10, 6, 20);
    ctx.restore();
  }

  function drawStandbyReticle(ctx, cx, cy, rad, t, pal, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "rgba(" + pal.accentRgb + ", 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 1.05, -0.5 + t * 0.2, 2.1 + t * 0.2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(" + pal.alertRgb + ", 0.55)";
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 1.18, 1.2 - t * 0.15, 2.4 - t * 0.15);
    ctx.stroke();
    ctx.restore();
  }

  // Procedural Work Card & Modal Artwork (Diegetic Tactical Tone)
  function drawWorkArtwork(canvas, type, t, hoverPt) {
    var info = resizeCanvasToDisplay(canvas);
    if (!info) return;
    var ctx = info.ctx, w = info.w, h = info.h;
    var pal = getPal();

    ctx.clearRect(0, 0, w, h);

    var hx = (hoverPt ? hoverPt.x - 0.5 : 0) * 16;
    var hy = (hoverPt ? hoverPt.y - 0.5 : 0) * 16;
    var cx = w * 0.5;
    var cy = h * 0.5;
    var s = Math.min(w, h) * 0.31;

    ctx.save();
    ctx.strokeStyle = "rgba(" + pal.accentRgb + ", 0.14)";
    ctx.lineWidth = 1;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    if (type === "modular") {
      for (var gx = -1; gx <= 1; gx++) {
        for (var gy = -1; gy <= 1; gy++) {
          var ox = cx + (gx - gy) * s * 0.68 + hx * (0.4 + Math.abs(gx) * 0.2);
          var oy = cy + (gx + gy) * s * 0.36 + hy * (0.4 + Math.abs(gy) * 0.2);
          var lift = Math.sin(t * 1.1 + gx + gy) * 4;
          ctx.beginPath();
          ctx.moveTo(ox, oy - s * 0.28 + lift);
          ctx.lineTo(ox + s * 0.52, oy + lift);
          ctx.lineTo(ox, oy + s * 0.28 + lift);
          ctx.lineTo(ox - s * 0.52, oy + lift);
          ctx.closePath();
          ctx.fillStyle = (gx === 0 && gy === 0) ? "rgba(" + pal.accentRgb + ", 0.18)" : "rgba(" + pal.inkRgb + ", 0.05)";
          ctx.fill();
          ctx.strokeStyle = (gx === 0 && gy === 0) ? pal.alert : "rgba(" + pal.accentRgb + ", 0.42)";
          ctx.stroke();
        }
      }
    } else if (type === "arch") {
      var cols = 6, rows = 4;
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          var bx = cx + (c - (cols - 1) / 2) * (s * 0.46) - (r - 1.5) * 12 + hx * 0.35;
          var by = cy + (r - (rows - 1) / 2) * (s * 0.28) + 28 + hy * 0.35;
          var pillarH = (18 + hash(r * 10 + c) * s * 0.85) + Math.sin(t * 0.9 + c * 0.6 + r) * 5;
          ctx.fillStyle = "rgba(" + pal.inkRgb + ", " + (0.07 + (r / rows) * 0.12) + ")";
          ctx.fillRect(bx - 10, by - pillarH, 20, pillarH);
          ctx.strokeStyle = "rgba(" + pal.accentRgb + ", 0.45)";
          ctx.strokeRect(bx - 10, by - pillarH, 20, pillarH);
          if (c === 3 && r === 1) {
            ctx.fillStyle = pal.alert;
            ctx.fillRect(bx - 10, by - pillarH, 20, 3);
          }
        }
      }
    } else if (type === "graphite") {
      ctx.strokeStyle = "rgba(" + pal.accentRgb + ", 0.38)";
      ctx.beginPath();
      ctx.arc(cx + hx * 0.3, cy + hy * 0.3, s * 0.95, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx + hx * 0.3, cy + hy * 0.3, s * 0.72, 0, Math.PI * 2);
      ctx.clip();
      for (var i = -24; i < 24; i++) {
        var offset = i * 7;
        ctx.strokeStyle = "rgba(" + pal.inkRgb + ", " + (0.1 + hash(i + 50) * 0.28) + ")";
        ctx.beginPath();
        ctx.moveTo(cx - s + offset, cy - s);
        ctx.lineTo(cx + s + offset * 0.35, cy + s);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = pal.alert;
      ctx.beginPath();
      ctx.moveTo(cx - s * 1.25, cy + s * 0.45);
      ctx.lineTo(cx + s * 1.25, cy - s * 0.45);
      ctx.stroke();
    } else if (type === "shadow") {
      var angle = t * 0.45 + hx * 0.04;
      var lx = cx + Math.cos(angle) * s * 0.95;
      var ly = cy + Math.sin(angle) * s * 0.55;
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.65);
      ctx.lineTo(cx + s * 0.55, cy + s * 0.55);
      ctx.lineTo(cx - s * 0.55, cy + s * 0.55);
      ctx.closePath();
      ctx.fillStyle = "rgba(" + pal.inkRgb + ", 0.25)";
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.65);
      ctx.lineTo(cx + (cx - lx) * 1.35, cy + (cy - ly) * 1.35);
      ctx.lineTo(cx + s * 0.55, cy + s * 0.55);
      ctx.closePath();
      ctx.fillStyle = "rgba(" + pal.accentRgb + ", 0.10)";
      ctx.fill();

      ctx.fillStyle = pal.alert;
      ctx.beginPath();
      ctx.arc(lx, ly, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === "layered") {
      for (var layer = -1; layer <= 1; layer++) {
        var px = cx + layer * (22 + hx * 0.6);
        var py = cy + layer * (10 + hy * 0.6);
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = "rgba(" + pal.inkRgb + ", 0.04)";
        ctx.strokeStyle = layer === 0 ? pal.alert : "rgba(" + pal.accentRgb + ", 0.48)";
        ctx.fillRect(-s * 0.52, -s * 0.72, s * 1.04, s * 1.44);
        ctx.strokeRect(-s * 0.52, -s * 0.72, s * 1.04, s * 1.44);
        for (var sl = -4; sl <= 4; sl++) {
          ctx.beginPath();
          ctx.moveTo(-s * 0.35, sl * 11);
          ctx.lineTo(s * 0.35, sl * 11 + layer * 4);
          ctx.stroke();
        }
        ctx.restore();
      }
    } else if (type === "identity") {
      ctx.fillStyle = "rgba(" + pal.inkRgb + ", 0.78)";
      ctx.beginPath();
      ctx.moveTo(cx - s * 1.0, cy + s * 0.45);
      ctx.lineTo(cx, cy - s * 0.75);
      ctx.lineTo(cx, cy + s * 0.45);
      ctx.closePath();
      ctx.fill();

      for (var p = 0; p < 110; p++) {
        var rx = cx + hash(p * 3) * s * 0.95 + hx * 0.4;
        var ry = cy - s * 0.7 + hash(p * 7) * s * 1.35;
        ctx.fillStyle = hash(p * 11) > 0.92 ? pal.alert : "rgba(" + pal.accentRgb + ", 0.6)";
        ctx.fillRect(Math.round(rx), Math.round(ry), 4, 4);
      }

      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(cx + s * 0.15, cy, s * 1.15, s * 0.32, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function tick(now) {
    var t = (now - state.startTime) * 0.001;
    renderWorld(t);

    for (var i = 0; i < state.workCards.length; i++) {
      var wc = state.workCards[i];
      drawWorkArtwork(wc.canvas, wc.type, t, wc.hover);
    }

    if (state.modalCanvas && state.modalType) {
      drawWorkArtwork(state.modalCanvas, state.modalType, t, state.modalHover);
    }

    if (!state.reducedMotion) {
      state.rafId = requestAnimationFrame(tick);
    }
  }

  window.ISSHI_CANVAS = {
    init: function () {
      initParticles();
      window.addEventListener("mousemove", function (e) {
        state.pointer.tx = e.clientX / Math.max(1, window.innerWidth);
        state.pointer.ty = e.clientY / Math.max(1, window.innerHeight);
        state.pointer.active = true;
      }, { passive: true });
      if (state.rafId) cancelAnimationFrame(state.rafId);
      if (state.reducedMotion) {
        tick(performance.now());
      } else {
        state.rafId = requestAnimationFrame(tick);
      }
    },
    setTheme: function (theme, accent) {
      state.theme = theme;
      if (accent) state.accent = accent;
      if (state.reducedMotion) tick(performance.now());
    },
    setProgress: function (p, vel) {
      state.progress = p;
      state.velocity = vel;
      if (state.reducedMotion) tick(performance.now());
    },
    setBlend: function (val) {
      state.blend = Math.max(0, Math.min(1, val));
      if (state.reducedMotion) tick(performance.now());
    },
    registerWorkCards: function (items) {
      state.workCards = items;
      if (state.reducedMotion) tick(performance.now());
    },
    setModalWork: function (canvas, type) {
      state.modalCanvas = canvas;
      state.modalType = type;
      if (state.reducedMotion) tick(performance.now());
    }
  };
})();
