/* GREPO value landscape — the film and the site draw Fig. 1 of the paper with this one module.
   A fixed scalar field (sum of Gaussians) is contoured once with marching squares. Every contour level is drawn as one
   sheet of cut paper, stacked from the ground up, so the high-value region is literally the highest place on the page.
   Three update rules are then drawn on the surface as arrows: (a) base-proximal RL, (b) pure RL, (c) GREPO.
   The field is an illustration, exactly as in the paper's Fig. 1. No measured data is plotted here.

   World coordinates: x in [0, 1.5], y in [0, 1], y down.  draw(ctx, W, H, state) fits the world, with a small margin, into W x H.
   state: { reveal 0..1, relief 0..1 (0 = flat contour map, 1 = stacked sheets), lean -1..1 (sideways parallax),
            oy (vertical nudge, in world heights), mode 'a'|'b'|'c'|null, u 0..1, island 0..1, labels 0..1, pulse 0..1, pathAlpha, font px, lw px } */
(function (root) {
  'use strict';
  const WX = 1.5, WY = 1.0;
  const VX0 = -0.075, VW = 1.56, VH = 1.04, YB = 1.02;        // the window that is fitted to the canvas: the world plus room for the lowest contour
  const C = { grape: '#8e56b7', deep: '#693f90', amber: '#ffb347', ochre: '#bb862d', sum: '#567895', slate: '#52647a', ink: '#0b132b', paper: '#ffffff' };
  //           cx    cy    sx    sy   rot   amp
  const HILLS = [
    [0.37, 0.70, 0.235, 0.130, -8, 0.56],     // where the base policy lives
    [1.03, 0.37, 0.195, 0.140, 22, 1.00],     // the high-value region
    [0.69, 0.56, 0.175, 0.072, -30, 0.36],    // the ridge between them
  ];
  const ISLAND = [0.275, 0.185, 0.062, 0.052, 0, 0.50];   // a local optimum of past successes

  const gauss = (g, x, y) => {
    const a = g[4] * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), dx = x - g[0], dy = y - g[1];
    const u = (dx * c + dy * s) / g[2], v = (-dx * s + dy * c) / g[3];
    return g[5] * Math.exp(-0.5 * (u * u + v * v));
  };
  const value = (x, y) => { let v = 0; for (const g of HILLS) v += gauss(g, x, y); return v; };
  const islandValue = (x, y) => gauss(ISLAND, x, y);

  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, u) => a.map((v, i) => Math.round(v + (b[i] - v) * u));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const stops = list => { const s = list.map(([t, h]) => [t, hex(h)]); return t => { t = Math.min(1, Math.max(0, t)); for (let i = 1; i < s.length; i++) if (t <= s[i][0]) return mix(s[i - 1][1], s[i][1], (t - s[i - 1][0]) / (s[i][0] - s[i - 1][0])); return s[s.length - 1][1]; }; };
  const LINE = stops([[0, '#c9d6e4'], [.5, '#8fb0d8'], [1, '#925eb9']]);                                   // contour lines: the colour bar of Fig. 1
  const SHEET = stops([[0, '#f7f9fe'], [.22, '#edf2fa'], [.5, '#d9e7f8'], [.72, '#d1c8ed'], [1, '#a779ce']]);   // the paper each level is cut from

  /* ---- contours as closed loops, once. The field is sampled on a grid wider than the world so that every loop closes. ---- */
  function sample(f, nx, ny, x0, y0, x1, y1) {
    const dx = (x1 - x0) / nx, dy = (y1 - y0) / ny, g = new Float32Array((nx + 1) * (ny + 1));
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) g[j * (nx + 1) + i] = f(x0 + i * dx, y0 + j * dy);
    return { g, nx, ny, x0, y0, dx, dy };
  }
  function loopsAt(F, L) {
    const { g, nx, ny, x0, y0, dx, dy } = F, W1 = nx + 1, pts = new Map(), adj = new Map(), A = [], B = [];
    // a crossing is named by the grid edge it lies on, so the two cells that share the edge agree on it exactly
    const put = (id, x, y) => { if (!pts.has(id)) pts.set(id, [x, y]); return id; };
    const link = (a, b) => { const k = A.length; A.push(a); B.push(b); for (const e of [a, b]) { let l = adj.get(e); if (!l) adj.set(e, l = []); l.push(k); } };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = g[j * W1 + i], b = g[j * W1 + i + 1], c = g[(j + 1) * W1 + i + 1], d = g[(j + 1) * W1 + i];
      const k = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
      if (k === 0 || k === 15) continue;
      const X = x0 + i * dx, Y = y0 + j * dy;
      const T = () => put((j * W1 + i) * 2, X + dx * (L - a) / (b - a), Y), Bt = () => put(((j + 1) * W1 + i) * 2, X + dx * (L - d) / (c - d), Y + dy);
      const Lf = () => put((j * W1 + i) * 2 + 1, X, Y + dy * (L - a) / (d - a)), R = () => put((j * W1 + i + 1) * 2 + 1, X + dx, Y + dy * (L - b) / (c - b));
      switch (k) {
        case 1: case 14: link(Lf(), Bt()); break;
        case 2: case 13: link(Bt(), R()); break;
        case 3: case 12: link(Lf(), R()); break;
        case 4: case 11: link(T(), R()); break;
        case 6: case 9: link(T(), Bt()); break;
        case 7: case 8: link(Lf(), T()); break;
        case 5: link(Lf(), T()); link(Bt(), R()); break;
        case 10: link(Lf(), Bt()); link(T(), R()); break;
      }
    }
    const seen = new Uint8Array(A.length), out = [];
    for (let s = 0; s < A.length; s++) {
      if (seen[s]) continue; seen[s] = 1;
      const loop = [...pts.get(A[s])]; let cur = B[s];
      for (;;) {
        const p = pts.get(cur); loop.push(p[0], p[1]);
        const nxt = adj.get(cur).find(k => !seen[k]); if (nxt == null) break;
        seen[nxt] = 1; cur = A[nxt] === cur ? B[nxt] : A[nxt];
      }
      if (loop.length >= 8) out.push(new Float32Array(loop));
    }
    return out;
  }
  const L0 = 0.115, DL = 0.046, LEVELS = []; for (let v = L0; v < 0.99; v += DL) LEVELS.push(+v.toFixed(3));
  const N = LEVELS.length, I0 = 0.07, IDL = 0.07, ILEVELS = [0.07, 0.14, 0.21, 0.28, 0.35, 0.42];
  const FMAIN = sample(value, 300, 200, -0.18, -0.14, 1.68, 1.14), FISL = sample(islandValue, 70, 58, 0.08, 0.02, 0.47, 0.35);
  const MAIN = LEVELS.map(L => loopsAt(FMAIN, L)), ISL = ILEVELS.map(L => loopsAt(FISL, L));
  // how many sheets lie under a point (continuous, so that a moving arrow tip does not jump from sheet to sheet)
  const sheets = (x, y, isl) => Math.max(Math.min(N, Math.max(0, (value(x, y) - L0) / DL + .5)), isl > 0 ? isl * Math.min(ILEVELS.length, Math.max(0, (islandValue(x, y) - I0) / IDL + .5)) : 0);

  /* ---- drawing primitives. World units in; PR projects a point of the surface to pixels. ---- */
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const seg = (u, a, b) => clamp((u - a) / (b - a));
  const ease = u => 1 - Math.pow(1 - u, 3);
  let PR = (x, y) => [x, y], DS = 1, REL = 0;
  // Marks on the surface throw a small shadow of their own, but only at full strength: WebKit paints a shadowed shape
  // opaque whatever globalAlpha says, so a mark that is being faded (a pathway shown earlier) is drawn flat.
  const lift = (ctx, on) => on && REL > 0 && ctx.globalAlpha > .995;

  function arrow(ctx, x0, y0, x1, y1, color, w, u, o = {}) {
    if (u <= 0) return;
    u = ease(clamp(u));
    const p = PR(x0, y0), q = PR(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u), L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 1) return;
    const ang = Math.atan2(q[1] - p[1], q[0] - p[0]), hw = (o.head || 3.4) * w, hl = Math.min(hw * 1.25, L * .8);
    ctx.save(); ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
    if (lift(ctx, !o.dash)) { ctx.shadowColor = `rgba(38,44,78,${.22 * REL})`; ctx.shadowBlur = w * 1.5 * DS; ctx.shadowOffsetY = w * .9 * DS; }
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
    if (o.dash) ctx.setLineDash(o.dash.map(d => d * w));
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0] - Math.cos(ang) * hl * .7, q[1] - Math.sin(ang) * hl * .7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(q[0], q[1]); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-hl, hw / 2); ctx.lineTo(-hl * .78, 0); ctx.lineTo(-hl, -hw / 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // a quadratic bend from p to q, drawn up to u, with a head; it follows the surface
  function bend(ctx, p, q, k, color, w, u) {
    if (u <= 0) return;
    u = ease(clamp(u));
    const mx = (p[0] + q[0]) / 2 + (q[1] - p[1]) * k, my = (p[1] + q[1]) / 2 - (q[0] - p[0]) * k;
    const at = t => [(1 - t) * (1 - t) * p[0] + 2 * (1 - t) * t * mx + t * t * q[0], (1 - t) * (1 - t) * p[1] + 2 * (1 - t) * t * my + t * t * q[1]];
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    if (lift(ctx, true)) { ctx.shadowColor = `rgba(38,44,78,${.22 * REL})`; ctx.shadowBlur = w * 1.5 * DS; ctx.shadowOffsetY = w * .9 * DS; }
    const n = 28; for (let i = 0; i <= n; i++) { const t = u * i / n, a = at(t), s = PR(a[0], a[1]); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); }
    ctx.stroke(); ctx.restore();
    const a = at(Math.max(0, u - .06)), b = at(u);
    arrow(ctx, a[0], a[1], b[0], b[1], color, w, 1);
  }
  function node(ctx, p, u, r = 5.5, w = 2.6) {
    if (u <= 0) return; const k = ease(clamp(u)), s = PR(p[0], p[1]);
    ctx.save(); ctx.beginPath(); ctx.arc(s[0], s[1], r * k, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = w; ctx.strokeStyle = C.sum; ctx.stroke(); ctx.restore();
  }
  function ring(ctx, p, r, pulse = 0) {
    const s = PR(p[0], p[1]);
    ctx.save();
    if (pulse > 0) { ctx.beginPath(); ctx.arc(s[0], s[1], r * (1.2 + pulse * 1.5), 0, 7); ctx.strokeStyle = `rgba(86,120,149,${.4 * (1 - pulse)})`; ctx.lineWidth = r * .22; ctx.stroke(); }
    if (lift(ctx, true)) { ctx.shadowColor = `rgba(38,44,78,${.28 * REL})`; ctx.shadowBlur = r * .9 * DS; ctx.shadowOffsetY = r * .35 * DS; }
    ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.lineWidth = r * .42; ctx.strokeStyle = C.sum; ctx.stroke(); ctx.restore();
  }
  function dot(ctx, p, r, u = 1) {
    if (u <= 0) return; const k = ease(clamp(u)), b = 1 + .35 * Math.sin(Math.PI * clamp(u)), s = PR(p[0], p[1]);
    ctx.save(); if (lift(ctx, true)) { ctx.shadowColor = `rgba(38,44,78,${.3 * REL})`; ctx.shadowBlur = r * .9 * DS; ctx.shadowOffsetY = r * .35 * DS; }
    ctx.beginPath(); ctx.arc(s[0], s[1], r * k * (u < 1 ? b : 1), 0, 7); ctx.fillStyle = C.deep; ctx.fill(); ctx.restore();
  }
  function label(ctx, text, x, y, px, o = {}) {
    if ((o.alpha == null ? 1 : o.alpha) <= 0) return;
    const s = PR(x, y, o.on ? undefined : 0), dy = o.rise || 0;       // free-standing labels stay on the ground plane unless told to ride the surface
    ctx.save(); ctx.globalAlpha *= (o.alpha == null ? 1 : o.alpha);
    ctx.font = `${o.style || 'italic'} ${o.weight || 400} ${px}px "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif`;
    ctx.fillStyle = o.color || C.slate; ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'middle';
    String(text).split('\n').forEach((l, i) => ctx.fillText(l, s[0], s[1] - dy + i * px * 1.12));
    ctx.restore();
  }
  const leader = (ctx, a, b, w, alpha) => { if (alpha <= 0) return; const p = PR(a[0], a[1], a[2]), q = PR(b[0], b[1], b[2]); ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = C.slate; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.restore(); };

  /* ---- the three update rules ---- */
  const BASE = [0.26, 0.765];
  const A_STEPS = [   // [from, RL tip, to]  — base BC pulls every step back
    [BASE, [0.335, 0.47], [0.345, 0.635]],
    [[0.345, 0.635], [0.765, 0.455], [0.665, 0.615]],
  ];
  const B_PATH = [BASE, [0.43, 0.665], [0.545, 0.715], [0.665, 0.545], [0.775, 0.605], [1.015, 0.39], [1.185, 0.745]];
  const C_STEPS = [   // [from, RL tip, to]  — scaled success BC trims every step
    [BASE, [0.535, 0.745], [0.455, 0.655]],
    [[0.455, 0.655], [0.775, 0.585], [0.675, 0.505]],
    [[0.675, 0.505], [0.935, 0.525], [0.865, 0.44]],
    [[0.865, 0.44], [1.075, 0.46], [1.025, 0.375]],
  ];
  const C_LABELS = ['t', 't+1', 't+2', 't+n'];
  const ISLAND_TIP = [0.285, 0.245];

  // one sheet of paper: the region above a contour level, lifted by z, with the shadow it throws on the sheet below
  function sheet(ctx, loops, S, gy, z, sx, fill, line, a, sh) {
    ctx.beginPath();
    for (const l of loops) { for (let i = 0; i < l.length; i += 2) { const X = l[i] * S + sx, Y = gy(l[i + 1]) - z; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.closePath(); }
    ctx.save(); ctx.globalAlpha *= a;
    if (sh) { ctx.shadowColor = sh.c; ctx.shadowBlur = sh.b; ctx.shadowOffsetX = sh.x; ctx.shadowOffsetY = sh.y; }
    ctx.fillStyle = fill; ctx.fill('evenodd'); ctx.shadowColor = 'transparent';
    ctx.strokeStyle = line; ctx.stroke(); ctx.restore();
  }

  // Only the cover has a fine texture. Sample the same contours that cast
  // the shadows, so the grain follows the terrain as the camera moves.
  const grains = [];
  function texture(ctx, S, gy, dz, tx, time, strength) {
    if (!grains.length) {
      let seed = 79;
      const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (const level of [0, 3, 7, 12, 16]) {
        for (const loop of MAIN[level]) {
          for (let j = 0; j < loop.length; j++) {
            const spread = .003 + .042 * random() ** 2;
            grains.push({loop, h: level + 1, start: random(), speed: .7 + random(),
              x: spread * (random() - random()), y: spread * (random() - random()),
              size: .00052 + random() * .00076});
          }
        }
      }
    }
    ctx.save();
    ctx.globalAlpha *= .88 * strength;
    ctx.fillStyle = C.grape;
    for (const g of grains) {
      const n = g.loop.length / 2 - 1;
      const u = (g.start * n + time * g.speed) % n;
      const i = Math.floor(u) * 2, t = u % 1, l = g.loop;
      const x = (1-t)*l[i] + t*l[i+2] + g.x;
      const y = (1-t)*l[i+1] + t*l[i+3] + g.y;
      ctx.fillRect(x*S + g.h*tx, gy(y) - g.h*dz, g.size*S, g.size*S);
    }
    ctx.restore();
  }

  function draw(ctx, W, H, st) {
    const S = Math.min(W / VW, H / VH), ox = (W - VW * S) / 2 - VX0 * S, oy = (H - VH * S) / 2;
    const lw = st.lw || Math.max(2.2, S / 190), fpx = st.font || S / 21, rev = st.reveal == null ? 1 : st.reveal;
    const rel = st.relief == null ? 1 : st.relief, lean = st.lean || 0, isl = st.island || 0;
    // an oblique view: the ground plane is foreshortened a little and every sheet sits dz higher than the one below
    const k = 1 - .13 * rel, dz = .0078 * S * rel, tx = lean * dz * .5, m = ctx.getTransform ? ctx.getTransform() : { a: 1, b: 0 };
    DS = Math.hypot(m.a, m.b) || 1; REL = clamp(rel);
    const up = h => ease(seg(rev, h / N * .7, h / N * .7 + .3));                // sheets rise one after another as the landscape is revealed
    const nudge = (st.oy == null ? -.05 * clamp(rel) : st.oy) * S, gy = y => S * (VH - (YB - y) * k) + nudge;   // the ground plane, foreshortened towards the bottom edge
    PR = (x, y, h) => { if (h == null) h = sheets(x, y, isl); const r = up(h); return [x * S + h * tx * r, gy(y) - h * dz * r]; };
    const shadow = a => rel > 0 ? { c: `rgba(44,50,86,${.21 * clamp(rel) * a})`, b: (dz * 2.6 + 1) * DS, x: (dz * .5 - tx * 1.4) * DS, y: dz * 1.5 * DS } : null;
    ctx.save(); ctx.translate(ox, oy); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // camera: zoom about a point of the landscape (it stays where it is on the canvas), optionally carried towards the canvas centre
    const zoom = st.zoom || 1;
    if (zoom !== 1 || st.center) {
      const f = st.focus || BASE, P = PR(f[0], f[1]), c = st.center || 0;
      ctx.translate(P[0] + (W / 2 - ox - P[0]) * c, P[1] + (H / 2 - oy - P[1]) * c); ctx.scale(zoom, zoom); ctx.translate(-P[0], -P[1]); DS *= zoom;
    }
    ctx.lineWidth = Math.max(1, S / 620);

    // the local optimum of past successes stands behind the main relief, so it is drawn first
    if (isl > 0) ISL.forEach((loops, i) => {
      const a = seg(isl, i / ISL.length * .6, i / ISL.length * .6 + .4); if (a <= 0) return;
      const t = .16 + i / ISL.length * .5, z = (i + 1) * dz * ease(a);
      sheet(ctx, loops, S, gy, z, (i + 1) * tx * ease(a), rgba(SHEET(t), 1), rgba(LINE(.25 + ILEVELS[i] * 1.6), .7), a, shadow(a));
    });
    MAIN.forEach((loops, i) => {
      const a = seg(rev, i / N * .7, i / N * .7 + .3); if (a <= 0) return;
      const r = ease(a), t = i / (N - 1);
      sheet(ctx, loops, S, gy, (i + 1) * dz * r, (i + 1) * tx * r, rgba(SHEET(t), 1), rgba(LINE(LEVELS[i]), .78), a, shadow(a));
    });

    if (st.grain > 0) texture(ctx, S, gy, dz, tx, st.time, st.grain);
    const R = S / 52;
    const path = (mode, u, lab, isl) => {
    if (mode === 'a') {
      // the neighbourhood the policy is held in, draped over the surface
      const e = seg(u, 0, .16);
      if (e > 0) {
        const g = .92 + .08 * ease(e), ca = Math.cos(-12 * Math.PI / 180), sa = Math.sin(-12 * Math.PI / 180);
        ctx.save(); ctx.setLineDash([lw * 3.2, lw * 2.6]); ctx.lineDashOffset = -u * lw * 12; ctx.strokeStyle = `rgba(82,100,122,${.9 * e})`; ctx.lineWidth = lw * .85; ctx.beginPath();
        for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, ex = Math.cos(a) * .345 * g, ey = Math.sin(a) * .215 * g, s = PR(.475 + ex * ca - ey * sa, .655 + ex * sa + ey * ca); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); }
        ctx.stroke(); ctx.restore();
      }
      A_STEPS.forEach((s, i) => {
        const a = .16 + i * .36, b = a + .36;
        arrow(ctx, s[0][0], s[0][1], s[1][0], s[1][1], C.grape, lw * 1.25, seg(u, a, a + .15));
        arrow(ctx, s[1][0], s[1][1], s[2][0], s[2][1], C.ochre, lw * 1.25, seg(u, a + .13, a + .25));
        bend(ctx, s[0], s[2], i ? -.02 : -.16, C.sum, lw * 1.25, seg(u, a + .22, b));
        if (i < A_STEPS.length - 1) node(ctx, s[2], seg(u, b - .05, b), R * .42, lw);
      });
      const la = seg(u, .05, .2) * lab;
      label(ctx, 'Limited by\nbase policy', 0.035, 0.335, fpx, { alpha: la });
      leader(ctx, [0.245, 0.43, 0], [0.268, 0.468], lw * .5, la);
      dot(ctx, A_STEPS[1][2], R, seg(u, .88, 1));
    }
    if (mode === 'b') {
      const n = B_PATH.length - 1;
      for (let i = 0; i < n; i++) {
        const a = i / n * .92, b = (i + 1) / n * .92, p = B_PATH[i], q = B_PATH[i + 1];
        arrow(ctx, p[0], p[1], q[0], q[1], C.grape, lw * 1.25, seg(u, a, b));
        if (i < n - 1) node(ctx, q, seg(u, b - .03, b + .02), R * .42, lw);
      }
      const end = B_PATH[n], kk = seg(u, .93, 1);
      dot(ctx, end, R, kk);
      label(ctx, 'Collapse', end[0] - 0.10, end[1] + 0.115, fpx, { alpha: kk * lab });
      leader(ctx, [end[0] - .005, end[1] + .035], [end[0] - .02, end[1] + .085, 0], lw * .5, kk * lab);
    }
    if (mode === 'c') {
      // what an unscaled success-BC gradient would do: drag the update to a local optimum of past successes
      const d = seg(u, 0, .14) * isl;
      arrow(ctx, C_STEPS[1][0][0], C_STEPS[1][0][1], ISLAND_TIP[0] + .03, ISLAND_TIP[1] + .02, C.amber, lw * .95, d, { dash: [2.6, 2.2], alpha: .95 });
      arrow(ctx, C_STEPS[0][0][0] + .1, C_STEPS[0][0][1] - .05, ISLAND_TIP[0] - .005, ISLAND_TIP[1] + .03, C.sum, lw * .95, seg(u, .04, .18) * isl, { dash: [2.6, 2.2], alpha: .95 });
      label(ctx, 'Local optimum', 0.165, 0.075, fpx, { alpha: seg(isl, .5, 1) * lab, rise: ILEVELS.length * dz * .9 });
      const n = C_STEPS.length;
      C_STEPS.forEach((s, i) => {
        const a = .16 + i / n * .78, b = .16 + (i + 1) / n * .78, w = b - a;
        arrow(ctx, s[0][0], s[0][1], s[1][0], s[1][1], C.grape, lw * 1.25, seg(u, a, a + w * .42));
        arrow(ctx, s[1][0], s[1][1], s[2][0], s[2][1], C.amber, lw * 1.25, seg(u, a + w * .36, a + w * .68));
        bend(ctx, s[0], s[2], i === 2 ? .1 : 0, C.sum, lw * 1.25, seg(u, a + w * .6, b));
        if (i < n - 1) node(ctx, s[2], seg(u, b - .03, b + .01), R * .42, lw);
        const lp = i ? [C_STEPS[i - 1][1][0] + .024, C_STEPS[i - 1][1][1] + .004] : [BASE[0] + .004, BASE[1] + .082];
        label(ctx, C_LABELS[i], lp[0], lp[1], fpx * .92, { alpha: seg(u, a, a + .05) * lab, color: C.ink, on: true });
      });
      dot(ctx, C_STEPS[n - 1][2], R, seg(u, .93, 1));
    }
    };
    // pathways already shown stay on the same landscape, faint, so the three can be compared where they ran
    (st.ghosts || []).forEach(g => { if (!(g.alpha > 0)) return; ctx.save(); ctx.globalAlpha *= g.alpha; path(g.mode, g.u == null ? 1 : g.u, g.labels || 0, 0); ctx.restore(); });
    ctx.save(); ctx.globalAlpha *= (st.pathAlpha == null ? 1 : st.pathAlpha);
    path(st.mode, st.u || 0, st.labels == null ? 1 : st.labels, isl);
    ctx.restore();
    ring(ctx, BASE, R, st.pulse || 0);
    ctx.restore();
  }

  root.GrepoLandscape = { draw, value, WX, WY, colors: C, BASE };
})(typeof window !== 'undefined' ? window : globalThis);
