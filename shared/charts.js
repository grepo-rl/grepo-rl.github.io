/* GREPO charts — one small canvas chart engine shared by the film and the site.

   Nothing here is a picture of a figure. The data in shared/figdata.js was read out of the paper's vector PDFs
   (tools/extract_figs.py); this file draws it, and every chart takes a progress value p in [0, 1] so that curves
   extend, bars grow and points arrive instead of sitting still.

     GrepoCharts.draw(ctx, x, y, w, h, spec, p, { font, lw })   draw one chart into a rectangle of the canvas
     GrepoCharts.spec.<name>(...)                                 the charts of the paper, built from GREPO_FIG
     GrepoCharts.readout(spec, xValue)                            values of the named lines at one x (for a tooltip)
     GrepoCharts.drawTrials(ctx, x, y, w, h, fig5Task, k, { ... })  the hardware evaluation as a unit chart: one dot per trial
*/
(function (root) {
'use strict';
const C = {
  ink: '#0b132b', slate: '#52647a', mute: '#8c96a2', line: '#dce2ee', hair: '#e7e3d9', paper: '#ffffff',
  grepo: '#8e56b7', full: '#761b46', residual: '#4c7bbf', steer: '#1e3a6e', select: '#e09a2b',
  ogpo: '#761b46', dice: '#4c7bbf', dsrl: '#1e3a6e', qc: '#e09a2b',
  norescale: '#bfa159', base: '#8c96a2', dppo: '#526d83', fpo: '#a35657', reinflow: '#378b87', one: '#62b7cd', success: '#4c7bbf', star: '#c0392b',
};
const NAME = {
  grepo: 'GREPO', full: 'Full (OGPO)', residual: 'Residual (DICE-RL)', steer: 'Steer (DSRL-NA)', select: 'Select (QC)',
  ogpo: 'OGPO', dice: 'DICE-RL', dsrl: 'DSRL-NA', qc: 'QC', dppo: 'DPPO', fpo: 'FPO++', reinflow: 'ReinFlow',
  norescale: 'GREPO without rescaling', base: 'Base policy', one: 'ρ = 1', cal: 'Calibrated ρ',
};
const SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => 1 - Math.pow(1 - clamp(x), 3);
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const xsOf = m => m.x || (m.xs = m.xs || Array.from({ length: m.y ? m.y.length : m.lo.length }, (_, i) => m.x0 + i * m.dx));
const local = (p, at) => at ? clamp((p - at[0]) / (at[1] - at[0])) : clamp(p);

function yAt(xs, ys, xv) {
  if (xv <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (xv <= xs[i]) { const k = (xv - xs[i - 1]) / (xs[i] - xs[i - 1] || 1); return ys[i - 1] + (ys[i] - ys[i - 1]) * k; }
  return ys[ys.length - 1];
}
function shape(ctx, kind, x, y, r) {
  ctx.beginPath();
  if (kind === 'diamond') { ctx.moveTo(x, y - r * 1.25); ctx.lineTo(x + r * 1.05, y); ctx.lineTo(x, y + r * 1.25); ctx.lineTo(x - r * 1.05, y); ctx.closePath(); }
  else if (kind === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .62 : r * 1.5; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); }
  else ctx.arc(x, y, r, 0, Math.PI * 2);
}

function draw(ctx, X, Y, W, H, spec, p, o = {}) {
  const f = o.font || 12, lw = (o.lw || 1) * f / 12, ax = spec.x, ay = spec.y, ay2 = spec.y2, hide = spec.hide || {};
  const tickF = f * .94, font = (w, s) => `${w} ${s}px ${SANS}`;
  const pad = Object.assign({
    l: (hide.yTicks ? .7 : 2.7) * f + (ay.label && !hide.yLabel ? 1.5 * f : 0),
    r: (ay2 ? 3.1 * f + (ay2.label ? 1.5 * f : 0) : .9 * f),
    t: (spec.title ? 1.9 * f : .7 * f),
    b: (hide.xTicks ? .6 : 1.9) * f + (ax.label && !hide.xLabel ? 1.45 * f : 0),
  }, spec.pad ? Object.fromEntries(Object.entries(spec.pad).map(([k, v]) => [k, v * f])) : {});
  const P = { x: X + pad.l, y: Y + pad.t, w: W - pad.l - pad.r, h: H - pad.t - pad.b };
  const sc = (a, lo, len, flip) => { const t = a.log ? Math.log10 : v => v, a0 = t(a.min), a1 = t(a.max); return v => { const k = (t(v) - a0) / (a1 - a0); return flip ? lo + len * (1 - k) : lo + len * k; }; };
  const px = sc(ax, P.x, P.w, false), py = sc(ay, P.y, P.h, true), py2 = ay2 ? sc(ay2, P.y, P.h, true) : py;
  const intro = clamp((o.frame == null ? 1 : o.frame));          // axes and labels fade with this, independent of the data
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.textBaseline = 'middle';

  // ---- frame: title, grid, ticks, labels
  ctx.globalAlpha = intro;
  if (spec.title) { ctx.font = font(600, f * 1.06); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.fillText(spec.title, P.x, Y + f * .85);
    if (spec.sub) { const w0 = ctx.measureText(spec.title).width; ctx.font = font(400, f * .96); ctx.fillStyle = C.slate; ctx.fillText(spec.sub, P.x + w0 + f * .5, Y + f * .86); } }
  const tk = a => (a.ticks || []).map(t => Array.isArray(t) ? t : [t, String(t)]);
  ctx.lineWidth = Math.max(1, lw * .8);
  tk(ay).forEach(([v, s]) => { const y = Math.round(py(v)) + .5; ctx.strokeStyle = C.hair; ctx.beginPath(); ctx.moveTo(P.x, y); ctx.lineTo(P.x + P.w, y); ctx.stroke();
    if (!hide.yTicks) { ctx.font = font(400, tickF); ctx.fillStyle = C.slate; ctx.textAlign = 'right'; ctx.fillText(s, P.x - f * .55, y); } });
  if (ax.grid) tk(ax).forEach(([v]) => { const x = Math.round(px(v)) + .5; ctx.strokeStyle = C.hair; ctx.beginPath(); ctx.moveTo(x, P.y); ctx.lineTo(x, P.y + P.h); ctx.stroke(); });
  if (ay2) tk(ay2).forEach(([v, s]) => { ctx.font = font(400, tickF); ctx.fillStyle = ay2.color || C.slate; ctx.textAlign = 'left'; ctx.fillText(s, P.x + P.w + f * .55, py2(v)); });
  ctx.strokeStyle = C.mute; ctx.lineWidth = Math.max(1, lw); const yb = Math.round(P.y + P.h) + .5;
  ctx.beginPath(); ctx.moveTo(P.x, yb); ctx.lineTo(P.x + P.w, yb); ctx.stroke();
  if (!hide.xTicks) tk(ax).forEach(([v, s], i, all) => { ctx.font = font(400, tickF); ctx.fillStyle = C.slate; const x = px(v);
    ctx.textAlign = ax.edge && i === 0 ? 'left' : ax.edge && i === all.length - 1 ? 'right' : 'center'; ctx.fillText(s, x, P.y + P.h + f * 1.0); });
  if (ax.label && !hide.xLabel) { ctx.font = font(400, f); ctx.fillStyle = C.slate; ctx.textAlign = 'center'; ctx.fillText(ax.label, P.x + P.w / 2, Y + H - f * .7); }
  const vlabel = (txt, x, col) => { ctx.save(); ctx.translate(x, P.y + P.h / 2); ctx.rotate(-Math.PI / 2); ctx.font = font(400, f); ctx.fillStyle = col || C.slate; ctx.textAlign = 'center'; ctx.fillText(txt, 0, 0); ctx.restore(); };
  if (ay.label && !hide.yLabel) vlabel(ay.label, X + f * .75, ay.color);
  if (ay2 && ay2.label) vlabel(ay2.label, X + W - f * .7, ay2.color);
  ctx.globalAlpha = 1;

  // ---- marks
  const dash = d => ctx.setLineDash(d ? d.map(v => v * f / 12) : []);
  const tips = [], ends = [];
  for (const m of spec.marks) {
    const q = local(p, m.at); if (q <= 0 && m.type !== 'text') continue;
    const fy = m.axis === 'y2' ? py2 : py, col = m.color || C.ink, al = m.alpha == null ? 1 : m.alpha;
    ctx.save();
    if (m.type === 'line' || m.type === 'band' || m.type === 'area') {
      const xs = xsOf(m), x0 = px(xs[0]), x1 = px(xs[xs.length - 1]), xr = x0 + (x1 - x0) * q;
      ctx.beginPath(); ctx.rect(P.x - f, P.y - f * 2, xr + (q >= 1 ? f : 0) - (P.x - f), P.h + f * 4); ctx.clip();   // once fully drawn, the last marker is not cut in half
      if (m.type === 'band') {
        ctx.beginPath(); xs.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](px(x), fy(m.hi[i]))); for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(px(xs[i]), fy(m.lo[i]));
        ctx.closePath(); ctx.fillStyle = rgba(col, al); ctx.fill();
      } else {
        if (m.type === 'area' || m.fill) { ctx.beginPath(); xs.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](px(x), fy(m.y[i]))); ctx.lineTo(x1, fy(m.base || 0)); ctx.lineTo(x0, fy(m.base || 0)); ctx.closePath(); ctx.fillStyle = rgba(col, m.fill || .12); ctx.fill(); }
        ctx.beginPath(); xs.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](px(x), fy(m.y[i])));
        ctx.strokeStyle = rgba(col, al); ctx.lineWidth = (m.w || 2) * lw; dash(m.dash); ctx.stroke(); dash();
        if (m.dots) xs.forEach((x, i) => { shape(ctx, m.dots === 'diamond' ? 'diamond' : 'circle', px(x), fy(m.y[i]), (m.r || 3.2) * lw); ctx.fillStyle = m.dots === 'fill' ? col : C.paper; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.5 * lw; ctx.stroke(); });
        const xv = xs[0] + (xs[xs.length - 1] - xs[0]) * q, tipY = fy(yAt(xs, m.y, ax.log ? Math.pow(10, Math.log10(xs[0]) + (Math.log10(xs[xs.length - 1]) - Math.log10(xs[0])) * q) : xv));
        if (m.tip && q > 0 && q < 1) tips.push([xr, tipY, col, (m.w || 2) * lw]);
        if (m.end && q > .02) ends.push({ x: xr, y: tipY + (m.endDy || 0) * f, txt: m.end, col, a: clamp(q * 6), bold: m.bold });
      }
    } else if (m.type === 'hline') {
      const y = fy(m.y), x1 = P.x + P.w * (m.grow === false ? 1 : ease(q));
      ctx.globalAlpha = (m.grow === false ? q : 1) * al; ctx.strokeStyle = col; ctx.lineWidth = (m.w || 1.4) * lw; dash(m.dash); ctx.beginPath(); ctx.moveTo(P.x, y); ctx.lineTo(x1, y); ctx.stroke(); dash();
      if (m.end) ends.push({ x: P.x + P.w - f * .2, y, txt: m.end, col: m.labelColor || col, a: clamp(q * 2 - 1) });
      if (m.label) { ctx.globalAlpha = clamp(q * 2 - 1); ctx.font = font(m.bold ? 600 : 400, tickF); ctx.fillStyle = m.labelColor || col; ctx.textAlign = m.side === 'left' ? 'left' : 'right'; ctx.fillText(m.label, m.side === 'left' ? P.x + f * .4 : P.x + P.w - f * .3, y + (m.below ? 1 : -1) * f * .75); }
    } else if (m.type === 'vline') {
      const x = px(m.x); ctx.globalAlpha = q * al; ctx.strokeStyle = col; ctx.lineWidth = (m.w || 1.2) * lw; dash(m.dash); ctx.beginPath(); ctx.moveTo(x, P.y + P.h); ctx.lineTo(x, P.y + P.h * (1 - ease(q))); ctx.stroke(); dash();
      if (m.label) { ctx.font = font(m.bold ? 600 : 400, tickF); ctx.fillStyle = m.labelColor || col; ctx.textAlign = m.side || 'center'; ctx.fillText(m.label, x + (m.dx || 0) * f, P.y + (m.dy == null ? -.1 : m.dy) * f); }
    } else if (m.type === 'scatter') {
      const n = m.pts.length, r = (m.r || 2.6) * lw, ord = m.ord || (m.ord = m.pts.map((q2, i) => [q2[0], i]).sort((a, b) => a[0] - b[0]).reduce((acc, e, k) => (acc[e[1]] = k, acc), []));
      m.pts.forEach((pt, i) => { const k = clamp((q * (n + n * .15) - ord[i]) / (n * .15 + 1)); if (k <= 0) return;
        shape(ctx, m.shape, px(pt[0]), fy(pt[1]), r * (.4 + .6 * ease(k))); ctx.globalAlpha = k * al;
        if (m.open) { ctx.fillStyle = C.paper; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.2 * lw; ctx.stroke(); } else { ctx.fillStyle = col; ctx.fill(); if (m.ring) { ctx.strokeStyle = C.paper; ctx.lineWidth = lw; ctx.stroke(); } } });
    } else if (m.type === 'rect') {
      const e = ease(q), xa = px(m.x0), xb = px(m.grow === 'x' ? m.x0 + (m.x1 - m.x0) * e : m.x1), ya = fy(m.y0), yb2 = fy(m.grow === 'x' ? m.y1 : m.y0 + (m.y1 - m.y0) * e);
      const rx = Math.min(xa, xb), ry = Math.min(ya, yb2), rw = Math.abs(xb - xa), rh = Math.abs(yb2 - ya);
      if (m.hollow) { ctx.strokeStyle = col; ctx.lineWidth = 1.6 * lw; ctx.fillStyle = C.paper; ctx.fillRect(rx, ry, rw, rh); ctx.strokeRect(rx, ry, rw, rh); } else { ctx.fillStyle = rgba(col, al); ctx.fillRect(rx, ry, rw, rh); }
    } else if (m.type === 'poly') {
      const e = ease(q), bx = m.from == null ? null : m.from;
      ctx.beginPath(); m.pts.forEach((pt, i) => ctx[i ? 'lineTo' : 'moveTo'](px(bx == null ? pt[0] : bx + (pt[0] - bx) * e), fy(pt[1]))); ctx.closePath();
      ctx.fillStyle = rgba(col, al * (bx == null ? e : 1)); ctx.fill();
      if (m.stroke) { ctx.strokeStyle = rgba(m.stroke, bx == null ? e : 1); ctx.lineWidth = (m.w || 1.4) * lw; dash(m.dash); ctx.stroke(); dash(); }
    } else if (m.type === 'box') {
      const e = ease(q), xc = px(m.x), hw = (m.half || 1) * f, y1 = fy(m.q1), y3 = fy(m.q3), ym = fy(m.median);
      ctx.globalAlpha = e; ctx.strokeStyle = col; ctx.lineWidth = 1.5 * lw;
      ctx.beginPath(); ctx.moveTo(xc, fy(m.lo)); ctx.lineTo(xc, y1); ctx.moveTo(xc, y3); ctx.lineTo(xc, fy(m.hi)); ctx.moveTo(xc - hw * .5, fy(m.lo)); ctx.lineTo(xc + hw * .5, fy(m.lo)); ctx.moveTo(xc - hw * .5, fy(m.hi)); ctx.lineTo(xc + hw * .5, fy(m.hi)); ctx.stroke();
      ctx.fillStyle = rgba(col, .28); ctx.fillRect(xc - hw, y3, hw * 2, y1 - y3); ctx.strokeRect(xc - hw, y3, hw * 2, y1 - y3);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2 * lw; ctx.beginPath(); ctx.moveTo(xc - hw, ym); ctx.lineTo(xc + hw, ym); ctx.stroke();
      (m.fliers || []).forEach(v => { shape(ctx, 'circle', xc, fy(v), 2.6 * lw); ctx.fillStyle = C.paper; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.2 * lw; ctx.stroke(); });
    } else if (m.type === 'text') {
      ctx.globalAlpha = (m.at ? q : intro) * al; ctx.font = font(m.weight || 400, f * (m.size || 1)); ctx.fillStyle = col; ctx.textAlign = m.align || 'left';
      const tx = (m.fx != null ? P.x + P.w * m.fx : px(m.x)) + (m.dx || 0) * f, ty = (m.fy != null ? P.y + P.h * (1 - m.fy) : fy(m.y)) + (m.dy || 0) * f;
      if (m.halo) { ctx.lineWidth = f * .45; ctx.strokeStyle = C.paper; ctx.lineJoin = 'round'; ctx.strokeText(m.text, tx, ty); }
      ctx.fillText(m.text, tx, ty);
    }
    ctx.restore();
  }
  // labels at the ends of lines: kept apart vertically, inside the right padding
  if (ends.length) {
    ends.sort((a, b) => a.y - b.y); const gap = f * 1.12;
    for (let k = 0; k < 4; k++) for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < gap) { const mid = (ends[i].y + ends[i - 1].y) / 2; ends[i - 1].y = mid - gap / 2; ends[i].y = mid + gap / 2; }
    ends.forEach(e => { ctx.globalAlpha = e.a; ctx.font = font(e.bold ? 700 : 500, tickF); ctx.fillStyle = e.col; ctx.textAlign = 'left';
      ctx.lineWidth = f * .4; ctx.strokeStyle = C.paper; ctx.lineJoin = 'round'; ctx.strokeText(e.txt, e.x + f * .55, e.y); ctx.fillText(e.txt, e.x + f * .55, e.y); });
    ctx.globalAlpha = 1;
  }
  tips.forEach(([x, y, col, w]) => { ctx.beginPath(); ctx.arc(x, y, w * 1.9, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, w * 3.6, 0, Math.PI * 2); ctx.fillStyle = rgba(col, .18); ctx.fill(); });
  ctx.restore();
  const inv = a => { const t0 = a.log ? Math.log10(a.min) : a.min, t1 = a.log ? Math.log10(a.max) : a.max; return k => a.log ? Math.pow(10, t0 + (t1 - t0) * k) : t0 + (t1 - t0) * k; };
  return { plot: P, px, py, py2, xAt: mx => inv(ax)(clamp((mx - P.x) / P.w)) };
}

/* values of every named line at one x, for a tooltip */
function readout(spec, xv) {
  const out = [];
  for (const m of spec.marks) {
    if (m.type === 'line' && m.name) { const xs = xsOf(m); if (xv >= xs[0] - 1e-9 && xv <= xs[xs.length - 1] + 1e-9) out.push({ name: m.name, color: m.color, value: yAt(xs, m.y, xv), unit: m.unit }); }
    else if (m.type === 'hline' && m.name) out.push({ name: m.name, color: m.color, value: m.y, unit: m.unit, dashed: true });
  }
  return out;
}

/* the schematic beside Fig. 2(a): where each strategy's action distribution sits relative to the base policy */
function drawInset(ctx, X, Y, W, H, D, p, o = {}) {
  const f = o.font || 12, lw = f / 12, u = q => [X + q[0] * W, Y + (1 - q[1]) * H], e = k => ease(clamp(k));
  const blob = (pts, col, fa, a) => { if (a <= 0) return; ctx.beginPath(); pts.forEach((q, i) => { const [x, y] = u(q); ctx[i ? 'lineTo' : 'moveTo'](x, y); }); ctx.closePath(); ctx.fillStyle = rgba(col, fa * a); ctx.fill(); ctx.strokeStyle = rgba(col, a); ctx.lineWidth = 1.6 * lw; ctx.stroke(); };
  ctx.save(); ctx.lineJoin = 'round';
  ctx.globalAlpha = e(p * 5); ctx.strokeStyle = C.line; ctx.lineWidth = lw; ctx.strokeRect(X + .5, Y + .5, W - 1, H - 1);
  // the base-proximal cluster at true scale, bottom right
  const s0 = u([D.small[0], D.small[3]]), s1 = u([D.small[2], D.small[1]]), z0 = u([D.zoom[0], D.zoom[3]]), z1 = u([D.zoom[2], D.zoom[1]]);
  const a1 = e((p - .12) * 4);
  ctx.globalAlpha = 1;
  ['base', 'residual', 'select', 'steer'].forEach(k => blob(D.smallEll[k], C[k], .3, a1));
  ctx.globalAlpha = a1; ctx.strokeStyle = C.slate; ctx.lineWidth = 1.2 * lw; ctx.strokeRect(s0[0], s0[1], s1[0] - s0[0], s1[1] - s0[1]);
  // zoomed copy
  const a2 = e((p - .3) * 3.2);
  ctx.globalAlpha = a2 * .9; ctx.fillStyle = '#eff2fa'; ctx.fillRect(z0[0], z0[1], z1[0] - z0[0], z1[1] - z0[1]);
  ctx.globalAlpha = a2 * .75; ctx.strokeStyle = C.slate; ctx.lineWidth = .9 * lw; ctx.beginPath(); ctx.moveTo(z1[0], z0[1]); ctx.lineTo(s0[0], s0[1]); ctx.moveTo(z1[0], z1[1]); ctx.lineTo(s0[0], s1[1]); ctx.stroke();
  ctx.globalAlpha = a2; ctx.setLineDash([4 * lw, 3 * lw]); ctx.strokeRect(z0[0], z0[1], z1[0] - z0[0], z1[1] - z0[1]); ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ['base', 'residual', 'select', 'steer'].forEach((k, i) => blob(D.zoomEll[k], C[k], .3, e((p - .36 - i * .05) * 4)));
  // full finetuning, far away
  const a3 = e((p - .62) * 3.4); blob(D.full, C.full, .55, a3);
  if (o.labels !== false) {
    ctx.font = `500 ${f * .94}px ${SANS}`; ctx.textBaseline = 'middle';
    const lab = (txt, q, col, a, al = 'left') => { if (a <= 0) return; const [x, y] = u(q); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(txt, x, y); };
    lab('Full', [.14, .955], C.full, a3);
    [['Select', C.select], ['Residual', C.residual], ['Steer', C.steer], ['Base policy', C.slate]].forEach(([t, c], i) => lab(t, [.56, .86 - i * .075], c, e((p - .4 - i * .05) * 4)));
    ctx.font = `400 ${f * .88}px ${SANS}`; lab('zoomed in', [D.zoom[0] + .005, D.zoom[1] - .035], C.slate, a2);
  }
  ctx.restore();
}

/* Fig. 5 as a unit chart. Every evaluation in the paper is 20 trials, so every column is 20 dots and the filled ones are the successes;
   a line joins the tops of the columns. k is the number of online iterations shown so far (0..5, fractional while a column fills). */
function drawTrials(ctx, X, Y, W, H, d, k, o = {}) {
  const f = o.font || 12, lw = f / 12, dark = !!o.dark, intro = clamp(o.frame == null ? 1 : o.frame), N = 20, sans = (w, s) => `${w} ${s}px ${SANS}`;
  const K = dark ? { g: '#b98be0', d: '#7fa8e6', b: 'rgba(255,255,255,.62)', txt: 'rgba(255,255,255,.7)', grid: 'rgba(255,255,255,.13)', empty: 'rgba(255,255,255,.2)', axis: 'rgba(255,255,255,.4)' }
    : { g: C.grepo, d: C.dice, b: C.mute, txt: C.slate, grid: C.hair, empty: '#d6d2c6', axis: C.mute };
  const pad = { l: 2.7 * f + (o.yLabel === false ? 0 : 1.5 * f), r: 3.3 * f, t: 1.0 * f, b: 1.9 * f + (o.xLabel === false ? 0 : 1.45 * f) };
  const P = { x: X + pad.l, y: Y + pad.t, w: W - pad.l - pad.r, h: H - pad.t - pad.b }, gw = P.w / 6, pitch = P.h / N, r = Math.min(pitch * .38, gw * .12), off = Math.max(r * 1.5, Math.min(gw * .19, pitch * .66));
  const gx = i => P.x + (i + .5) * gw, yv = v => P.y + P.h * (1 - v / 100), stop = d.dice.length < d.grepo.length;
  const xG = i => i ? gx(i) - off : gx(0), xD = i => i ? gx(i) + off : gx(0), fill = i => i ? clamp(k - (i - 1)) : clamp((k + .6) / .6);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.textBaseline = 'middle';
  // frame
  ctx.globalAlpha = intro; ctx.lineWidth = Math.max(1, lw * .8);
  [0, 50, 100].forEach(v => { const y = Math.round(yv(v)) + .5; ctx.strokeStyle = v ? K.grid : K.axis; ctx.beginPath(); ctx.moveTo(P.x, y); ctx.lineTo(P.x + P.w, y); ctx.stroke(); ctx.font = sans(400, f * .94); ctx.fillStyle = K.txt; ctx.textAlign = 'right'; ctx.fillText(String(v), P.x - f * .55, y); });
  for (let i = 0; i <= 5; i++) { ctx.font = sans(400, f * .94); ctx.fillStyle = K.txt; ctx.textAlign = 'center'; ctx.fillText(i ? String(i) : 'Base', gx(i), P.y + P.h + f * 1.0); }
  if (o.xLabel !== false) { ctx.font = sans(400, f); ctx.fillStyle = K.txt; ctx.textAlign = 'center'; ctx.fillText('Online RL iteration', P.x + P.w / 2 + gw / 2, Y + H - f * .7); }
  if (o.yLabel !== false) { ctx.save(); ctx.translate(X + f * .75, P.y + P.h / 2); ctx.rotate(-Math.PI / 2); ctx.font = sans(400, f); ctx.fillStyle = K.txt; ctx.textAlign = 'center'; ctx.fillText('Success (%)', 0, 0); ctx.restore(); }
  ctx.globalAlpha = 1;
  // columns: 20 trials each, successes filled from the bottom
  const column = (cx, v, color, q) => { if (q <= 0) return; const n = Math.round(v / 100 * N), shown = n * ease(q), a = clamp(q * 5);
    for (let j = 0; j < N; j++) { const cy = P.y + P.h - (j + .5) * pitch, on = clamp(shown - j);
      if (on < 1) { ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(cx, cy, r * .46, 0, 7); ctx.fillStyle = K.empty; ctx.fill(); }
      if (on > 0) { ctx.globalAlpha = on; ctx.beginPath(); ctx.arc(cx, cy, r * (.55 + .45 * on), 0, 7); ctx.fillStyle = color; ctx.fill(); } }
    ctx.globalAlpha = 1; };
  column(gx(0), d.grepo[0], K.b, fill(0));
  for (let i = 1; i <= 5; i++) { column(xG(i), d.grepo[i], K.g, fill(i)); if (i < d.dice.length) column(xD(i), d.dice[i], K.d, fill(i)); }
  // the line over the column tops, drawn as far as the columns have filled
  const kk = clamp(k, 0, 5);
  const path = (arr, xf, color, w, dash) => { const n = Math.min(arr.length - 1, kk); if (n <= 0) return null; let px = xf(0), py = yv(arr[0]); ctx.beginPath(); ctx.moveTo(px, py);
    for (let i = 1; i <= Math.ceil(n); i++) { const u = clamp(n - (i - 1)), e = ease(u); px = lerp(xf(i - 1), xf(i), e); py = lerp(yv(arr[i - 1]), yv(arr[i]), e); ctx.lineTo(px, py); }
    ctx.strokeStyle = color; ctx.lineWidth = w * lw; ctx.setLineDash(dash ? dash.map(v => v * lw) : []); ctx.stroke(); ctx.setLineDash([]); return [px, py]; };
  ctx.globalAlpha = .9; const eD = path(d.dice, xD, K.d, 1.8, [5, 4]), eG = path(d.grepo, xG, K.g, 2.6); ctx.globalAlpha = 1;
  // the two final success rates, beside the last column of each series
  const endLabel = (arr, xf, color, weight, dy) => { const i = arr.length - 1, a = clamp((kk - (i - 1) - .7) / .3); if (a <= 0) return; ctx.globalAlpha = a; ctx.font = sans(weight, f * 1.1); ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.fillText(arr[i] + '%', xf(i) + r + f * .5, yv(arr[i]) + dy); ctx.globalAlpha = 1; };
  const close = !stop && Math.abs(yv(d.grepo[5]) - yv(d.dice[5])) < f * 1.2;
  endLabel(d.grepo, xG, K.g, 700, close ? -f * .7 : 0); endLabel(d.dice, xD, K.d, 600, stop ? -f * .75 : close ? f * .7 : 0);
  ctx.restore();
  return { plot: P, px: gx, xAt: mx => clamp((mx - P.x) / gw - .5, 0, 5), py: yv, py2: yv };
}
const lerp = (a, b, u) => a + (b - a) * u;
/* the two series of drawTrials at one iteration, for a tooltip */
function trialsReadout(d, i) {
  const n = v => `${Math.round(v / 5)} of 20`;
  if (i === 0) return [{ name: `Base policy · ${n(d.grepo[0])}`, color: C.base, value: d.grepo[0], unit: '%', digits: 0 }];
  const out = [{ name: `GREPO · ${n(d.grepo[i])}`, color: C.grepo, value: d.grepo[i], unit: '%', digits: 0 }];
  if (i < d.dice.length) out.push({ name: `DICE-RL · ${n(d.dice[i])}`, color: C.dice, value: d.dice[i], unit: '%', digits: 0 });
  return out;
}

// ------------------------------------------------------------------ the paper's charts
const F = () => root.GREPO_FIG;
const pct = [0, 50, 100].map(v => [v, String(v)]);
const lineOf = (c, key, extra) => Object.assign({ type: 'line', x: c.x, x0: c.x0, dx: c.dx, y: c.m, color: C[key], name: NAME[key], unit: '%' }, extra);
const bandOf = (c, key, a, extra) => Object.assign({ type: 'band', x: c.x, x0: c.x0, dx: c.dx, lo: c.lo, hi: c.hi, color: C[key], alpha: a }, extra);
const spec = {
  /* Fig. 2(a): distance of sampled action chunks from the base policy's action centre, along the task (log axis) */
  dist(o = {}) {
    const d = F().fig2.dist.series, xs = d.full.map((_, i) => i / (d.full.length - 1));
    const L = (k, at) => ({ type: 'line', x: xs, y: d[k], color: C[k], w: 2.2, dots: 'open', tip: true, end: o.ends === false ? null : NAME[k].split(' ')[0], at, name: NAME[k], unit: '×' });
    return { x: { min: -.03, max: 1.03, ticks: [[0, 'start of task'], [1, 'end']], edge: true }, y: { min: .5, max: 70, log: true, ticks: [1, 5, 20, 50], label: 'Distance from the base policy' },
      pad: { r: o.ends === false ? .9 : 5.2 },
      marks: [{ type: 'hline', y: 1, color: C.mute, dash: [5, 4], end: o.ends === false ? null : 'Base = 1', labelColor: C.slate, at: [0, .2] },
        L('steer', [.05, .5]), L('residual', [.12, .6]), L('select', [.2, .7]), L('full', [.45, 1])] };
  },
  /* Fig. 2(b): execution speed of successful rollouts relative to the demonstrations */
  pace() {
    const d = F().fig2.pace, rows = ['full', 'residual', 'steer', 'select'];
    const marks = [{ type: 'vline', x: 0, color: C.slate, w: 1.2, at: [0, .15] }];
    rows.forEach((k, i) => { const y = rows.length - i; marks.push({ type: 'rect', x0: 0, x1: d[k], y0: y - .3, y1: y + .3, color: C[k], alpha: .9, grow: 'x', at: [.1 + i * .08, .7 + i * .08] });
      marks.push({ type: 'text', x: d[k] > 0 ? d[k] : 0, y, dx: .6, text: `${NAME[k]}   ${d[k] > 0 ? '≈ +' : '−'}${Math.abs(d[k]).toFixed(1)}%`, color: k==='select'?'#925602':C[k], weight: 600, at: [.5 + i * .08, .8 + i * .08] }); });
    return { x: { min: -5, max: 24, ticks: [[-5, '−5%'], [0, '0%'], [5, '5%'], [10, '10%'], [15, '15%']], grid: true, label: 'Faster than the demonstrations →' }, y: { min: .4, max: 4.6, ticks: [] }, hide: { yTicks: true }, pad: { l: 1.5 }, marks };
  },
  /* Fig. 2(c): success on critical initial states — one marker per task, the star is Transport */
  critical() {
    const d = F().fig2.critical, keys = ['full', 'residual', 'steer', 'select'], marks = [];
    keys.forEach((k, i) => { const x = i + 1;
      d[k].violin.forEach(v => marks.push({ type: 'poly', pts: v.map(q => [x + .12 + q[0] * .3, q[1]]), from: x + .12, color: C[k], alpha: .5, at: [.05 + i * .1, .6 + i * .1] }));
      const n = d[k].others.length; marks.push({ type: 'scatter', pts: d[k].others.map((v, j) => [x - .2 + (j - (n - 1) / 2) * .09, v]), color: C[k], r: 4.2, ring: true, at: [.3 + i * .1, .7 + i * .1] });
      marks.push({ type: 'scatter', pts: [[x - .02, d[k].transport]], color: C.star, shape: 'star', r: 4.4, ring: true, at: [.45 + i * .1, .8 + i * .1] }); });
    return { x: { min: .45, max: 4.65, ticks: keys.map((k, i) => [i + 1, NAME[k].split(' ')[0]]) }, y: { min: 0, max: 100, ticks: [[0, '0%'], [25, '25%'], [50, '50%'], [75, '75%'], [100, '100%']], label: 'Success on critical initial states' }, title: '★ Transport', sub: '●  the other three tasks', pad: { l: 4.9 }, marks };
  },
  /* Fig. 2(d) left: Transport (Mixed), unflipped -> flipped (hard) hammer */
  flipSlope() {
    const d = F().fig2.flip.slope, keys = ['base', 'full', 'residual', 'select', 'steer'], marks = [];
    keys.forEach((k, i) => { const x = i + 1, at = [.08 * i, .55 + .08 * i];
      marks.push({ type: 'line', x: [x - .2, x + .2], y: d[k], color: C[k], w: 2.4, at });
      marks.push({ type: 'scatter', pts: [[x - .2, d[k][0]]], color: C[k], open: true, r: 5, at: [at[0], at[0] + .1] });
      marks.push({ type: 'scatter', pts: [[x + .2, d[k][1]]], color: C[k], r: 5, at: [at[1] - .1, at[1]] }); });
    return { x: { min: .4, max: 5.6, ticks: keys.map((k, i) => [i + 1, k === 'base' ? 'Base' : NAME[k].split(' ')[0]]) }, y: { min: 35, max: 100, ticks: [[40, '40%'], [60, '60%'], [80, '80%'], [100, '100%']] }, title: 'Success rate', sub: '○ unflipped  →  ● flipped (hard)', pad: { l: 3.4 }, marks };
  },
  /* Fig. 2(d) right: gain over the base policy within each orientation group */
  flipGain() {
    const d = F().fig2.flip.gain, keys = ['full', 'residual', 'select', 'steer'], marks = [];
    keys.forEach((k, i) => { const x = i + 1;
      marks.push({ type: 'rect', x0: x - .34, x1: x - .04, y0: 0, y1: d[k][0], color: C[k], hollow: true, at: [.05 * i, .5 + .05 * i] });
      marks.push({ type: 'rect', x0: x + .04, x1: x + .34, y0: 0, y1: d[k][1], color: C[k], at: [.25 + .05 * i, .8 + .05 * i] }); });
    return { x: { min: .4, max: 4.6, ticks: keys.map((k, i) => [i + 1, NAME[k].split(' ')[0]]) }, y: { min: -4, max: 55, ticks: [0,25,50], label: null }, title: 'Gain over base (points)', sub: '□ unflipped   ■ flipped', pad: { l: 3.0 }, marks };
  },
  /* Fig. 2(e) top: a collapse of full finetuning on ToolHang */
  collapse(o = {}) {
    const d = F().fig2.collapse, xs = d.success.map(q => q[0]), marks = [
      { type: 'line', x: xs, y: d.success.map(q => q[1]), color: C.full, w: 2.6, fill: .14, tip: true, name: 'Success rate', unit: '%', at: [0, o.split ? .78 : 1] }];
    if (o.norm !== false) marks.push({ type: 'line', x: d.norm.map(q => q[0]), y: d.norm.map(q => q[1]), color: C.ink, w: 1.8, dots: 'open', r: 2.8, axis: 'y2', tip: true, name: 'RL gradient norm', unit: '×10⁻³', at: [o.split ? .2 : 0, 1] });
    if (o.marks) d.marks.forEach((x, i) => marks.push({ type: 'vline', x, color: C.slate, dash: [3, 3], at: [.7 + i * .08, .9 + i * .03], label: ['①', '②', '③'][i], side: ['right', 'left', 'left'][i], dx: [-.15, .1, .25][i], dy: -.1 }));
    return { x: { min: 0, max: 1010, ticks: [0, 250, 500, 750, 1000], label: 'Environment steps (thousands)' }, y: { min: 0, max: 34, ticks: [0, 10, 20, 30], label: 'Success (%)', color: C.full },
      y2: o.norm === false ? null : { min: 0, max: 34 / 30 * 5 * (621.7 - 553.3) / (14.68 * 5), ticks: [0, 1, 2, 3, 4, 5], label: 'RL gradient norm (×10⁻³)', color: C.ink }, pad: o.norm === false ? null : null, marks };
  },
  /* Fig. 2(e) bottom: critic value against discounted return at one of the three checkpoints; above Q = 1 the axis is compressed */
  qCollapse(i) { const d = F().fig2.collapse.qg[i]; return qgSpec([{ ok: d.ok, fail: d.fail, color: C.full }], ['①', '②', '③'][i] + '  ' + F().fig2.collapse.marks[i] + 'k steps', i === 0, 'circle'); },
  /* the 12 settings of the controlled comparison */
  curves(task, base, o = {}) {
    const d = F().fig2.curves[task + '/' + base], keys = ['select', 'steer', 'residual', 'full'], marks = [];
    keys.forEach((k, i) => { const at = k === 'full' ? [.25, 1] : [0, .7];
      if (o.bands !== false) marks.push(bandOf(d[k], k, .13, { at }));
      marks.push(lineOf(d[k], k, { w: k === 'full' ? 2.4 : 1.7, dash: k === 'select' ? [5, 3] : null, tip: k === 'full', at })); });
    return { x: { min: 0, max: 1.6, ticks: [0, .8, 1.6], edge: true, label: o.xLabel ? 'Environment steps (millions)' : null }, y: { min: 0, max: 100, ticks: pct, label: o.yLabel ? 'Success (%)' : null }, title: o.title === false ? null : (o.title || base), hide: o.hide, marks };
  },
  /* Fig. 3(a): full finetuning + success BC at equal weight */
  anchor(task, o = {}) {
    const d = F().fig3.success[task];
    return { x: { min: 0, max: 1.6, ticks: [0, .8, 1.6], edge: true, label: o.xLabel === false ? null : 'Environment steps (millions)' }, y: { min: 0, max: 100, ticks: pct, label: o.yLabel === false ? null : 'Success (%)' }, title: task, hide: o.hide,
      marks: [{ type: 'hline', y: d.base, color: C.mute, dash: [5, 4], w: 1.6, at: [0, .25], name: 'Base policy', unit: '%' },
        lineOf(d, 'norescale', { w: 2.8, tip: true, name: 'Full RL + success BC, equal weight', at: [.1, 1] })] };
  },
  /* Fig. 3(b): ||g_succ|| / ||g_RL|| during that training (log axis) */
  ratio(o = {}) {
    const d = F().fig3.ratio, marks = [];
    ['Transport', 'Can'].forEach((t, i) => { marks.push(Object.assign({ type: 'box', x: i + 1, color: '#a88740', half: 1.5, at: [.1 + i * .25, .6 + i * .25] }, d[t]));
      marks.push({ type: 'text', x: i + 1, y: 20000, text: `mean ${d[t].mean.toLocaleString('en-US')}×`, align: 'center', weight: 700, color: C.ink, size: 1.05, at: [.5 + i * .25, .8 + i * .2] }); });
    return { x: { min: .4, max: 2.6, ticks: [[1, 'Transport'], [2, 'Can']] }, y: { min: 100, max: 40000, log: true, ticks: [[100, '10²'], [1000, '10³'], [10000, '10⁴']], label: o.label || 'Success-BC gradient norm ÷ RL gradient norm' }, marks };
  },
  /* Fig. 4: one setting of the simulation benchmark */
  sim(task, base, o = {}) {
    const d = F().fig4[task + '/' + base], hi = o.highlight, dim = k => hi && hi !== k ? .16 : 1, marks = [];
    ['dice', 'dsrl', 'qc', 'ogpo'].forEach(k => marks.push({ type: 'hline', y: d.final[k], color: C[k], dash: k === 'dsrl' ? [2, 3] : k === 'qc' ? [7, 3, 2, 3] : [6, 4], w: hi === k ? 2.2 : 1.3, alpha: dim(k) * .9, at: [0, .35], name: NAME[k], unit: '%' }));
    ['dppo', 'fpo', 'reinflow'].forEach(k => { if (o.bands !== false) marks.push(bandOf(d[k], k, .1 * dim(k), { at: [.05, .6] })); marks.push(lineOf(d[k], k, { w: hi === k ? 2.4 : 1.5, alpha: dim(k), at: [.05, .6] })); });
    if (o.bands !== false) marks.push(bandOf(d.grepo, 'grepo', .14 * dim('grepo'), { at: [.3, 1] }));
    marks.push(lineOf(d.grepo, 'grepo', { w: 3, tip: true, alpha: dim('grepo'), at: [.3, 1] }));
    if (o.note) marks.push({ type: 'text', fx: .98, fy: .9, align: 'right', text: o.note, color: C.grepo, weight: 600, size: .98, halo: true, at: [.85, 1] });
    return { x: { min: 0, max: 4, ticks: [0, 1, 2, 3, 4], label: o.xLabel ? 'Environment steps (millions)' : null }, y: { min: 0, max: 100, ticks: pct, label: o.yLabel ? 'Success (%)' : null }, title: o.title === false ? null : (o.title || task), sub: o.sub, hide: o.hide, marks };
  },
  /* Fig. 5: success per online iteration on the real robot */
  hardware(task, o = {}) {
    const d = F().fig5[task], it = d.grepo.map((_, i) => i);
    const stop = d.dice.length < d.grepo.length;
    const marks = [{ type: 'hline', y: d.grepo[0], color: C.mute, dash: [5, 4], at: [0, .2], label: 'base policy', below: true, labelColor: C.slate },
      { type: 'line', x: d.dice.map((_, i) => i), y: d.dice, color: C.dice, w: 2.2, dash: [7, 5], dots: 'open', r: 4, tip: true, end: o.ends === false ? null : `DICE-RL ${d.dice[d.dice.length - 1]}%${stop ? ', stopped' : ''}`, endDy: stop ? -1 : 0, name: 'DICE-RL', unit: '%', at: [.05, .05 + .6 * (d.dice.length - 1) / 5] },
      { type: 'line', x: it, y: d.grepo, color: C.grepo, w: 3.2, dots: 'fill', r: 4.6, tip: true, end: o.ends === false ? null : `GREPO ${d.grepo[5]}%`, bold: true, name: 'GREPO', unit: '%', at: [.3, 1] }];
    return { x: { min: -.15, max: 5.15, ticks: [0, 1, 2, 3, 4, 5], label: 'Online RL iteration' }, y: { min: 0, max: 100, ticks: pct, label: 'Success (%)' }, pad: { r: o.ends === false ? .9 : 6.4 }, marks };
  },
  /* Fig. 6: calibrated rho against rho = 1 */
  rho(task, o = {}) {
    const d = F().fig6[task];
    return { x: { min: 0, max: 4, ticks: [0, 1, 2, 3, 4], label: o.xLabel ? 'Environment steps (millions)' : null }, y: { min: 0, max: 100, ticks: pct, label: o.yLabel ? 'Success (%)' : null }, title: task, sub: `ρ = ${d.rho}`, hide: o.hide,
      marks: [{ type: 'hline', y: d.base, color: C.mute, dash: [5, 4], at: [0, .2], name: 'Base policy', unit: '%' },
        bandOf(d.one, 'one', .16, { at: [.05, .8] }), lineOf(d.one, 'one', { w: 1.8, at: [.05, .8], name: 'ρ = 1' }),
        bandOf(d.cal, 'grepo', .16, { at: [.2, 1] }), lineOf(d.cal, 'grepo', { w: 2.6, tip: true, at: [.2, 1], name: `Calibrated ρ = ${d.rho}` })] };
  },
  /* Fig. 7(a): GREPO, GREPO without rescaling, OGPO */
  ablation(task, o = {}) {
    const d = F().fig7.ablation[task], marks = [];
    [['ogpo', [0, .7]], ['norescale', [.1, .8]], ['grepo', [.3, 1]]].forEach(([k, at]) => { marks.push(bandOf(d[k], k, .15, { at })); marks.push(lineOf(d[k], k, { w: k === 'grepo' ? 2.8 : 1.9, tip: k === 'grepo', at })); });
    return { x: { min: 0, max: 1600, ticks: [[0, '0'], [800, '0.8'], [1600, '1.6']], edge: true, label: o.xLabel ? 'Environment steps (millions)' : null }, y: { min: 0, max: 100, ticks: pct, label: o.yLabel ? 'Success (%)' : null }, title: task, hide: o.hide, marks };
  },
  /* Fig. 7(b) left: cosine similarity of each BC gradient with the RL gradient */
  cosine() {
    const d = F().fig7.cosine, mk = (k, key, at, lab) => [{ type: 'band', x0: d[k].x0, dx: d[k].dx, x: d[k].x, lo: d[k].lo, hi: d[k].hi, color: C[key], alpha: .2, at }, { type: 'line', x0: d[k].x0, dx: d[k].dx, x: d[k].x, y: d[k].m, color: C[key], w: 2.6, tip: true, end: lab, at, name: lab }];
    return { x: { min: 0, max: 1600, ticks: [[0, '0'], [800, '0.8'], [1600, '1.6']], label: 'Environment steps (millions)' }, y: { min: -.5, max: 1, ticks: [[-.5, '−0.5'], [0, '0'], [.5, '0.5'], [1, '1']], label: 'Cosine with the RL gradient' }, pad: { r: 6.2 },
      marks: [{ type: 'hline', y: 0, color: C.slate, w: 1.1, at: [0, .1] }, ...mk('base', 'base', [.05, .75], 'Base BC'), ...mk('success', 'success', [.25, 1], 'Success BC')] };
  },
  /* Fig. 7(b) right: angle between the applied update and the RL gradient, against the norm ratio (log) */
  angle() {
    const d = F().fig7.angle;
    return { x: { min: .025, max: 30000, log: true, ticks: [[.1, '0.1'], [1, '1'], [10, '10'], [100, '10²'], [1000, '10³'], [10000, '10⁴']], grid: true, label: 'Success-BC norm / RL norm' }, y: { min: 0, max: 112, ticks: [[0, '0°'], [45, '45°'], [90, '90°']], label: 'Angle between update and RL gradient' },
      marks: [{ type: 'vline', x: 1, color: C.slate, dash: [4, 3], at: [0, .15], label: 'equal norms', dy: -.1, side: 'left', dx: .3 },
        { type: 'scatter', pts: d.norescale, color: C.norescale, alpha: .7, r: 2.8, at: [.05, .6] }, { type: 'scatter', pts: d.grepo, color: C.grepo, alpha: .65, r: 2.8, at: [.4, 1] },
        { type: 'text', x: 1500, y: 108, text: 'without rescaling', color: '#8a6f2c', weight: 600, align: 'center', at: [.5, .7] }, { type: 'text', x: .2, y: 52, text: 'GREPO', color: C.grepo, weight: 700, align: 'center', at: [.85, 1] }] };
  },
  /* Fig. 7(c) top: training on Can — success (filled) and update norm (diamonds, log, right axis) */
  stability(o = {}) {
    const d = F().fig7.stability, marks = [];
    [['ogpo', [0, .8]], ['grepo', [.2, 1]]].forEach(([k, at]) => {
      marks.push({ type: 'line', x: d[k].success.map(q => q[0]), y: d[k].success.map(q => q[1]), color: C[k], w: 2.6, fill: .1, tip: true, at, name: NAME[k] + ' success', unit: '%' });
      if (o.norm !== false) marks.push({ type: 'line', x: d[k].norm.map(q => q[0]), y: d[k].norm.map(q => q[1]), color: C[k], w: 1.4, dots: 'diamond', r: 2.4, axis: 'y2', at, name: NAME[k] + ' update norm' }); });
    if (o.marks !== false) d.marks.forEach((x, i) => marks.push({ type: 'vline', x, color: C.slate, dash: [3, 3], at: [.75 + i * .06, .95], label: ['early', 'mid', 'late'][i], dy: -.1 }));
    marks.push({ type: 'text', x: 232, y: 12, text: 'OGPO collapses', color: C.ogpo, weight: 600, at: [.7, .9], halo: true });
    return { x: { min: 0, max: 505, ticks: [0, 100, 200, 300, 400, 500], label: 'Environment steps (thousands)' }, y: { min: 0, max: 100, ticks: pct, label: 'Success (%)' },
      y2: o.norm === false ? null : { min: Math.pow(10, -4 - (292.67 - 277.55) / 15.48), max: Math.pow(10, (358.91 - 354.59) / 15.48), log: true, ticks: [[1e-4, '10⁻⁴'], [1e-2, '10⁻²'], [1, '10⁰']], label: 'Update norm ◇' }, marks };
  },
  /* Fig. 7(c) bottom: critic value against return, early / mid / late */
  qStability(i) { const d = F().fig7.qg[i]; return qgSpec([{ ok: d.ogpo.ok, fail: d.ogpo.fail, color: C.ogpo }, { ok: d.grepo.ok, fail: d.grepo.fail, color: C.grepo }], ['Early', 'Mid', 'Late'][i], i === 0, 'diamond', 12.3 / 44.64); },
  /* Fig. 7(d): execution speed relative to the base policy */
  speed() {
    const d = F().fig7.speed, mk = (k, at, lab, w) => [{ type: 'band', x0: d[k].x0, dx: d[k].dx, x: d[k].x, lo: d[k].lo, hi: d[k].hi, color: C[k], alpha: .18, at }, { type: 'line', x0: d[k].x0, dx: d[k].dx, x: d[k].x, y: d[k].m, color: C[k], w, tip: true, end: lab, bold: k === 'grepo', at, name: NAME[k], unit: '×' }];
    return { x: { min: 0, max: 1600, ticks: [[0, '0'], [400, '0.4'], [800, '0.8'], [1200, '1.2'], [1600, '1.6']], label: 'Environment steps (millions)' }, y: { min: .93, max: 1.45, ticks: [[1, '1.0×'], [1.2, '1.2×'], [1.4, '1.4×']], label: 'Speed relative to the base policy' }, pad: { r: 8.6 },
      marks: [{ type: 'hline', y: 1, color: C.mute, dash: [5, 4], at: [0, .15] }, ...mk('norescale', [.05, .75], 'without rescaling', 2), ...mk('grepo', [.25, 1], 'GREPO', 3)] };
  },
};
/* critic value Q against discounted return G. Q above 1 cannot be a return, so that part of the axis is shaded and compressed. */
function qgSpec(groups, title, first, shp, k2 = 33.0 / 81.3) {
  const top = 1 + 1.55 * k2, u = q => q <= 1 ? q : 1 + (q - 1) * k2, marks = [
    { type: 'poly', pts: [[0, 1], [1, 1], [1, top], [0, top]], color: C.full, alpha: .07 },
    { type: 'line', x: [0, 1], y: [0, 1], color: C.slate, w: 1.1, dash: [4, 3], at: [0, .2] }, { type: 'hline', y: 1, color: C.slate, w: 1, dash: [1.5, 3], at: [0, .2] }];
  groups.forEach((g, gi) => { const at = [.1 + gi * .2, .75 + gi * .25];
    marks.push({ type: 'scatter', pts: g.fail.map(q => [q[0], u(q[1])]), color: g.color, open: true, shape: shp, r: 2.7, alpha: .9, at, ord: g.fail.map((_, i) => i) });
    marks.push({ type: 'scatter', pts: g.ok.map(q => [q[0], u(q[1])]), color: g.color, shape: shp, r: 2.5, alpha: .8, at }); });
  return { x: { min: -.04, max: 1.04, ticks: [[0, '0'], [.5, '0.5'], [1, '1']], grid: true, label: 'Discounted return G' }, y: { min: -.03, max: top, ticks: [[0, '0'], [.5, '0.5'], [1, '1'], [u(2), '2']], label: first ? 'Critic value Q' : null }, title, hide: first ? null : { yLabel: true }, marks };
}

root.GrepoCharts = { draw, drawInset, drawTrials, trialsReadout, readout, spec, C, NAME, ease, clamp };
})(typeof window !== 'undefined' ? window : globalThis);
