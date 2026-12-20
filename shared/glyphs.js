/* GREPO motion diagrams — small looping drawings shared by the film and the site.
   Each one shows what a finetuning strategy, or an anchor, does to the policy. They are illustrations of the definitions
   in the paper's Sec. III and IV (and of the inset of Fig. 2a); no measured data is plotted here.

     GrepoGlyphs.draw(ctx, name, x, y, w, h, t, { dark })      t in seconds; every diagram is a pure function of t
     names: select, steer, residual, full  (the four strategies)   ·   baseBC, successBC  (the two anchors)
     GrepoGlyphs.period[name]                                    loop length in seconds

   Vocabulary, the same as in the value landscape: an open ring is the base policy, a filled dot the finetuned policy,
   a grey dashed outline the base policy's action distribution, purple the RL gradient, ochre base BC, amber success BC. */
(function (root) {
'use strict';
const C = { ink: '#0b132b', slate: '#52647a', mute: '#8c96a2', line: '#dce2ee', paper: '#ffffff', card: '#ffffff', grape: '#8e56b7', deep: '#693f90', amber: '#ffb347', amberDeep: '#c97a12', ochre: '#bb862d', sum: '#567895',
  select: '#e09a2b', steer: '#1e3a6e', residual: '#4c7bbf', full: '#761b46' };
const SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (u, a, b) => clamp((u - a) / (b - a));
const out = u => 1 - Math.pow(1 - clamp(u), 3);
const io = u => { u = clamp(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const lerp = (a, b, u) => a + (b - a) * u;
const rnd = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const period = { select: 3.6, steer: 6, residual: 3.2, full: 6.4, baseBC: 7, successBC: 7 };

/* ---- primitives, in the diagram's own units (the box is 100 units high) ---- */
function ell(ctx, cx, cy, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot * Math.PI / 180, 0, Math.PI * 2); }
function disc(ctx, x, y, r, fill, a = 1) { if (a <= 0 || r <= 0) return; ctx.save(); ctx.globalAlpha *= a; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.restore(); }
function ringMark(ctx, x, y, r, P, a = 1) { if (a <= 0) return; ctx.save(); ctx.globalAlpha *= a; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = P.dark ? '#141826' : '#fff'; ctx.fill(); ctx.lineWidth = r * .46; ctx.strokeStyle = P.sum; ctx.stroke(); ctx.restore(); }
function arrow(ctx, x0, y0, x1, y1, col, w, a = 1, dash) {
  const L = Math.hypot(x1 - x0, y1 - y0); if (L < .6 || a <= 0) return;
  const ang = Math.atan2(y1 - y0, x1 - x0), hw = Math.min(3.3 * w, L * 1.2), hl = Math.min(hw * 1.25, L * .85);
  ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.min(w, L * .5); ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(ang) * hl * .7, y1 - Math.sin(ang) * hl * .7); ctx.stroke(); ctx.setLineDash([]);
  ctx.translate(x1, y1); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-hl, hw / 2); ctx.lineTo(-hl * .78, 0); ctx.lineTo(-hl, -hw / 2); ctx.closePath(); ctx.fill(); ctx.restore();
}
function text(ctx, s, x, y, size, col, align = 'left', a = 1, weight = 400) { if (a <= 0) return; ctx.save(); ctx.globalAlpha *= a; ctx.font = `${weight} ${size}px ${SANS}`; ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); ctx.restore(); }
// the base policy's action distribution: the place the three base-proximal strategies stay in
const BLOB = { rx: 37, ry: 25, rot: -16 };
function base(ctx, cx, cy, P, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ell(ctx, cx, cy, BLOB.rx, BLOB.ry, BLOB.rot); ctx.fillStyle = P.baseFill; ctx.fill();
  ctx.setLineDash([3.2, 2.8]); ctx.lineWidth = 1.1; ctx.strokeStyle = P.baseLine; ctx.stroke(); ctx.restore();
}
const inBlob = (cx, cy, u, v) => { const r = BLOB.rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), x = u * BLOB.rx, y = v * BLOB.ry; return [cx + x * c - y * s, cy + x * s + y * c]; };

/* ---- the four strategies ---- */
const SPOTS = [[-.52, -.26], [.08, -.56], [.56, -.06], [-.22, .44], [.36, .5]];
const G = {
  // Select: the base policy proposes several action chunks; the one with the highest estimated Q-value is executed
  select(ctx, U, t, P) {
    const T = period.select, c = Math.floor(t / T), tt = t - c * T, cx = U * .46, cy = 50, best = [2, 1, 4][c % 3];        // a candidate on the right, so its label sits outside the outline
    const gone = 1 - seg(tt, T - .5, T - .1), pick = io(seg(tt, 1.15, 1.6));
    base(ctx, cx, cy, P);
    SPOTS.forEach((s, i) => {
      const p = inBlob(cx, cy, s[0] + (rnd(c * 9 + i) - .5) * .22, s[1] + (rnd(c * 5 + i * 7) - .5) * .22), a = out(seg(tt, .1 + i * .14, .38 + i * .14)) * gone;
      if (i === best) {
        const pulse = seg(tt, 1.5, 2.4);
        if (pulse > 0 && pulse < 1) { ctx.save(); ctx.globalAlpha = (1 - pulse) * .5 * gone; ctx.beginPath(); ctx.arc(p[0], p[1], 5 + pulse * 9, 0, 7); ctx.strokeStyle = C.select; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore(); }
        disc(ctx, p[0], p[1], lerp(3.4, 5.2, pick) * a, pick > 0 ? C.select : P.sample, a);
        if (pick > 0) { ctx.save(); ctx.globalAlpha = pick * gone; ctx.beginPath(); ctx.arc(p[0], p[1], 8.6, 0, 7); ctx.strokeStyle = C.select; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); }
        text(ctx, 'highest Q', cx + BLOB.rx + 7, p[1] - 1, 9.5, P.dark ? '#f0b65a' : '#a86e12', 'left', pick * gone, 600);
      } else disc(ctx, p[0], p[1], 3.4 * a, P.sample, a * lerp(1, .32, pick));
    });
  },
  // Steer: the base policy is frozen; a learned noise policy moves its input noise, so the action moves inside the base distribution
  steer(ctx, U, t, P) {
    const cx = U * .6, cy = 50, nx = U * .15, ny = 50, nr = 15, a1 = t * 1.05, u = Math.cos(a1) * .58 + Math.cos(a1 * 2.3 + 1) * .12, v = Math.sin(a1 * 1.37 + .6) * .56;
    base(ctx, cx, cy, P);
    ctx.save(); ctx.beginPath(); ctx.arc(nx, ny, nr, 0, 7); ctx.fillStyle = P.baseFill; ctx.fill(); ctx.setLineDash([1.2, 2.6]); ctx.lineCap = 'round'; ctx.lineWidth = 1.2; ctx.strokeStyle = P.baseLine; ctx.stroke(); ctx.restore();
    text(ctx, 'input noise', nx, ny + nr + 9, 9.5, P.text, 'center');
    const n = [nx + u * nr * .9, ny + v * nr * .9], p = inBlob(cx, cy, u, v);
    // the trail of the action over the last second and a half
    ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 1.6;
    for (let i = 14; i >= 1; i--) { const b = a1 - i * .075, c = a1 - (i - 1) * .075, q0 = inBlob(cx, cy, Math.cos(b) * .58 + Math.cos(b * 2.3 + 1) * .12, Math.sin(b * 1.37 + .6) * .56), q1 = inBlob(cx, cy, Math.cos(c) * .58 + Math.cos(c * 2.3 + 1) * .12, Math.sin(c * 1.37 + .6) * .56);
      ctx.strokeStyle = rgba(P.steer, .5 * (1 - i / 15)); ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.stroke(); }
    ctx.restore();
    // through the frozen policy: noise in, action out
    ctx.save(); ctx.strokeStyle = rgba(P.steer, .42); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(n[0], n[1]); ctx.bezierCurveTo(lerp(n[0], p[0], .45), n[1] - 16, lerp(n[0], p[0], .6), p[1] - 14, p[0], p[1]); ctx.stroke(); ctx.restore();
    disc(ctx, n[0], n[1], 2.9, P.steer); disc(ctx, p[0], p[1], 4.6, P.steer);
  },
  // Residual: a learned correction is added to the frozen base policy's action chunk
  residual(ctx, U, t, P) {
    const T = period.residual, c = Math.floor(t / T), tt = t - c * T, cx = U * .46, cy = 50, s = SPOTS[(c * 2 + 1) % 5];
    const gone = 1 - seg(tt, T - .5, T - .1), p = inBlob(cx, cy, s[0] * .5, s[1] * .5), ang = Math.atan2(s[1], s[0]) + (BLOB.rot + (rnd(c * 4.7) - .5) * 50) * Math.PI / 180, L = 23 + rnd(c * 2.9) * 6;
    const g = out(seg(tt, .65, 1.35)), q = [p[0] + Math.cos(ang) * L * g, p[1] + Math.sin(ang) * L * g * .72];     // the correction is small: the action ends near the edge of the base distribution
    base(ctx, cx, cy, P);
    disc(ctx, p[0], p[1], 3.6 * out(seg(tt, .1, .4)), P.sample, gone);
    arrow(ctx, p[0], p[1], q[0], q[1], C.residual, 2.1, gone * (g > 0 ? 1 : 0));
    disc(ctx, q[0], q[1], 4.6 * out(seg(tt, 1.15, 1.5)), C.residual, gone);
  },
  // Full: the generative policy itself is updated, so its whole action distribution leaves the base distribution
  full(ctx, U, t, P) {
    const T = period.full, c = Math.floor(t / T), tt = t - c * T, cx = U * .3, cy = 54, k = io(seg(tt, .7, 3.5)), gone = 1 - seg(tt, T - .6, T - .1), born = out(seg(tt, 0, .5));
    const x = lerp(cx, U * .8, k), y = cy - Math.sin(k * Math.PI) * 13 - k * 10, col = P.full;
    base(ctx, cx, cy, P);
    arrow(ctx, cx, cy, lerp(cx, x, .86), lerp(cy, y, .86), rgba(col, .55), 1.5, gone * seg(k, .08, .2), [3, 3]);
    ctx.save(); ctx.globalAlpha = gone * born; ell(ctx, x, y, lerp(BLOB.rx, 24, k), lerp(BLOB.ry, 17, k), lerp(BLOB.rot, 24, k)); ctx.fillStyle = rgba(col, .2); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = col; ctx.stroke(); ctx.restore();
    for (let i = 0; i < 4; i++) { const ph = (tt * .55 + i * .25) % 1, r = lerp(.55, .3, k), a = i * 1.9 + c; disc(ctx, x + Math.cos(a) * BLOB.rx * r * .62, y + Math.sin(a) * BLOB.ry * r * .62, 2.9, col, gone * born * Math.sin(ph * Math.PI) * .9); }
  },

  /* ---- the two anchors, on the same stage: the base policy on the left, a high-value region on the right ---- */
  // Base BC: the anchor is fixed at the base policy. RL pushes the policy out; the pull back grows until the two cancel.
  baseBC(ctx, U, t, P) {
    const T = period.baseBC, tt = t % T, gone = 1 - seg(tt, T - .6, T - .1), o = stage(ctx, U, P), R = Math.min(96, (o.gx - o.bx) * .36);
    const k = 1 - Math.exp(-tt * 1.15), strain = seg(tt, 1.6, 2.4), d = R * k * (1 + .035 * Math.sin(tt * 5.2) * strain), dir = Math.atan2(o.gy - o.by, o.gx - o.bx);
    const x = o.bx + Math.cos(dir) * d, y = o.by + Math.sin(dir) * d;
    // how far the leash lets it go
    ctx.save(); ctx.globalAlpha = .75 * gone * seg(tt, .2, .8); ctx.setLineDash([3, 3.4]); ctx.lineWidth = 1.1; ctx.strokeStyle = C.ochre; ctx.beginPath(); ctx.arc(o.bx, o.by, R + 7, -1.25, 1.25); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.globalAlpha = gone; ctx.strokeStyle = C.ochre; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(o.bx, o.by); ctx.quadraticCurveTo((o.bx + x) / 2, (o.by + y) / 2 + (1 - k) * 12, x, y); ctx.stroke(); ctx.restore();
    const push = 26 * (1 + .12 * Math.sin(tt * 5.2)), pull = 26 * k * k;
    arrow(ctx, x, y, x + Math.cos(dir) * push, y + Math.sin(dir) * push, C.grape, 2.3, gone * seg(tt, .15, .5));
    arrow(ctx, x, y, x - Math.cos(dir) * pull, y - Math.sin(dir) * pull - 7 * k, C.ochre, 2.3, gone * seg(k, .25, .5));
    ringMark(ctx, o.bx, o.by, 6.4, P); disc(ctx, x, y, 5.6, C.deep, gone);
    text(ctx, 'held here', x + 2, y + 20, 10.5, P.text, 'right', gone * seg(tt, 2.6, 3.2));
  },
  // Success BC: the anchor is the policy's own successful rollouts, so it follows the policy as it improves
  successBC(ctx, U, t, P) {
    const T = period.successBC, tt = t % T, gone = 1 - seg(tt, T - .6, T - .1), o = stage(ctx, U, P), k = io(seg(tt, .3, 4.9));
    const at = q => [lerp(o.bx, o.gx, q), lerp(o.by, o.gy, q) - Math.sin(q * Math.PI) * 9], p = at(k), N = 10, lag = .17;
    // successful rollouts are left behind as the policy moves; the recent ones are what it imitates
    let ax = 0, ay = 0, wsum = 0;
    for (let i = 0; i < N; i++) { const q = (i + .5) / N * .96, s = at(q), on = out(seg(k, q + .015, q + .06)); if (on <= 0) continue;
      const recent = clamp(1 - (k - q) / (lag * 2.1)), a = lerp(.28, 1, recent);
      disc(ctx, s[0] + (rnd(i * 5.1) - .5) * 7, s[1] + (rnd(i * 3.3 + 2) - .5) * 17, 2.7 * on, C.amber, gone * a); ax += s[0] * recent; ay += s[1] * recent; wsum += recent; }
    const an = wsum > .05 ? [ax / wsum, ay / wsum] : [o.bx, o.by], dir = Math.atan2(o.gy - o.by, o.gx - o.bx), moving = seg(k, .02, .1) * (1 - seg(k, .93, 1));
    ctx.save(); ctx.globalAlpha = gone * seg(k, .06, .14); ctx.strokeStyle = C.amberDeep; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(an[0], an[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    ctx.setLineDash([3, 3.4]); ctx.lineWidth = 1.1; ctx.strokeStyle = C.amberDeep; ctx.globalAlpha *= .8; ctx.beginPath(); ctx.arc(an[0], an[1], 15, 0, 7); ctx.stroke(); ctx.restore();
    arrow(ctx, p[0], p[1], p[0] + Math.cos(dir) * 26, p[1] + Math.sin(dir) * 26 - 3, C.grape, 2.3, gone * moving);
    arrow(ctx, p[0], p[1], p[0] - Math.cos(dir) * 13, p[1] - Math.sin(dir) * 13 - 11, C.amber, 2.3, gone * moving);
    ringMark(ctx, o.bx, o.by, 6.4, P); disc(ctx, p[0], p[1], 5.6 * (1 + .25 * Math.sin(Math.PI * seg(tt, 4.9, 5.4))), C.deep, gone);
    text(ctx, 'the anchor follows', an[0], an[1] + 27, 10.5, P.text, 'center', gone * seg(k, .3, .42) * (1 - seg(k, .86, .95)));
  },
};
// base policy on the left, a high-value region (three contours, as in the landscape) on the right
function stage(ctx, U, P) {
  const o = { bx: U * .12, by: 62, gx: U * .86, gy: 40 };
  [[30, 21, .13], [20, 14, .2], [10, 7, .32]].forEach(([rx, ry, a]) => { ctx.save(); ell(ctx, o.gx, o.gy, rx, ry, 18); ctx.fillStyle = rgba(C.grape, a * (P.dark ? 1.5 : 1)); ctx.fill(); ctx.lineWidth = .8; ctx.strokeStyle = rgba(C.grape, .45); ctx.stroke(); ctx.restore(); });
  return o;
}

function draw(ctx, name, x, y, w, h, t, o = {}) {
  const s = h / 100, dark = !!o.dark;
  const P = { dark, text: dark ? 'rgba(255,255,255,.7)' : C.slate, sum: dark ? '#9db6cc' : C.sum, sample: dark ? '#aeb6c2' : '#8c96a2', baseFill: dark ? 'rgba(255,255,255,.08)' : 'rgba(140,150,162,.13)', baseLine: dark ? 'rgba(255,255,255,.45)' : '#8c96a2',
    steer: dark ? '#8fb0e6' : C.steer, full: dark ? '#d4719b' : C.full };
  ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); ctx.scale(s, s); ctx.lineJoin = 'round';
  G[name](ctx, w / s, Math.max(0, t), P);
  ctx.restore();
}
root.GrepoGlyphs = { draw, period, names: Object.keys(G) };
})(typeof window !== 'undefined' ? window : globalThis);
