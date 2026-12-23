/* GREPO project page. Every chart is drawn by shared/charts.js from shared/figdata.js, the data read out of the paper's
   vector figures (tools/extract_figs.py). Nothing is fetched at run time, so the page also works when opened from disk. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
const lerp = (a, b, u) => a + (b - a) * u;
const NS = 'http://www.w3.org/2000/svg';
const S = (tag, attrs = {}, parent, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const C = { ink: '#0b132b', slate: '#52647a', mute: '#8c96a2', line: '#dce2ee', grape: '#8e56b7', amber: '#ffb347', amberDeep: '#c97a12', sum: '#567895', dice: '#4c7bbf' };
const whenVisible = (el, fn, opts = { threshold: .25 }) => { const io = new IntersectionObserver(es => es.forEach(e => fn(e.isIntersecting, e)), opts); io.observe(el); return io; };

$('bib').textContent = `@article{xia2026grepo,
  title  = {What Truly Matters in Reinforcement Learning Finetuning
            of Generative Robot Policies?},
  author = {Xia, Jiawei and Yang, Feiyang and Niu, Haoyi and Xu, Haoran and
            Li, Dayou and Fan, Zhiwen and Tomizuka, Masayoshi and
            Wu, Ruihai and Sreenath, Koushil},
  year   = {2026},
  note   = {Under review}
}`;
$('bibCopy').addEventListener('click', async () => {
  const b = $('bibCopy'), txt = $('bib').textContent;
  try { await navigator.clipboard.writeText(txt); }
  catch (e) { const r = document.createRange(); r.selectNodeContents($('bib')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); let copied=false; try { copied=document.execCommand('copy'); } catch (_) {} if(!copied){ b.textContent='Select and copy'; setTimeout(()=>b.textContent='Copy BibTeX',1800); return; } }
  b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy BibTeX', 1600);
});
/* ---------- nav ---------- */
const nav = $('nav'), links = $$('.nav nav a');
const onScroll = () => {
  nav.classList.toggle('scrolled', scrollY > 8);
  const max = document.documentElement.scrollHeight - innerHeight; $('navProg').style.transform = `scaleX(${max > 0 ? clamp(scrollY / max) : 0})`;   // how far down the page
};
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();
const spy = new IntersectionObserver(entries => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const active = links.find(a => a.hash === '#' + e.target.id);
    links.forEach(a => a.classList.toggle('on', a === active));
    // Keep the active label clear of the faded edges on a narrow screen.
    const strip = active.parentElement;
    if (strip.scrollWidth <= strip.clientWidth) continue;
    const tab = active.getBoundingClientRect(), bounds = strip.getBoundingClientRect();
    if (tab.left < bounds.left + 23 || tab.right > bounds.right - 27) {
      strip.scrollBy({left: tab.left - bounds.left + (tab.width - bounds.width) / 2,
                      behavior: REDUCED ? 'instant' : 'smooth'});
    }
  }
}, { rootMargin: '-45% 0px -50% 0px' });
links.forEach(a => { const t = document.querySelector(a.getAttribute('href')); if (t) spy.observe(t); });

/* ---------- reveal on scroll ---------- */
// headings arrive word by word, as they do in the film; a heading with markup inside it rises as one block.
// The title block on the first screen does not animate: it and the film are there at once.
const words = el => {
  if (el.children.length) return false;
  const ws = el.textContent.trim().split(/\s+/); el.textContent = '';
  ws.forEach((w, i) => { const sp = document.createElement('span'); sp.className = 'w'; sp.style.setProperty('--i', i); sp.textContent = w; el.append(sp, i < ws.length - 1 ? ' ' : ''); });
  el.classList.add('words'); return true;
};
const rv = $$('.sec > h2, .sec > .lead, .glance, .strategies, .choice, .evidence, .scalebox, .method, .details, .simfig, .pairs, .hw, .notes, .bib');
rv.forEach(e => { if (!(e.tagName === 'H2' && words(e))) e.classList.add('rv'); });
const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
rv.forEach(e => rio.observe(e));

/* ---------- value landscape (shared with the film) ---------- */
function fit(cv) {
  const r = cv.id==='lsCanvas'?{width:cv.clientWidth,height:cv.clientHeight}:cv.getBoundingClientRect(), dpr = Math.min(2.5, devicePixelRatio || 1);
  const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  return cv.getContext('2d');
}
function paint(cv, st) { const ctx = fit(cv); ctx.clearRect(0, 0, cv.width, cv.height); GrepoLandscape.draw(ctx, cv.width, cv.height, st); }

// Three finetuning paths on one landscape. They are drawn one after another, once, when the figure comes into
// view; a tab then redraws its own path. Nothing here depends on the scroll position.
{
  const section=$('story'),cv=$('lsCanvas'),tabs=$('lsTabs'),copy=$('pathCopy');
  const steps=[
    ['Base-proximal RL','Staying close to the base policy stabilizes training but can preserve its mistakes.'],
    ['Pure RL','With RL alone, the robot can learn better moves, but training can collapse.'],
    ['GREPO','GREPO learns from the robot’s own successes while leaving room to try better moves.']
  ];
  // Each path owns a stretch of one 0..1 timeline; between two stretches the finished path fades to a ghost.
  const modes=['a','b','c'],seg=[[.014,.294],[.356,.615],[.682,.958]];
  const DRAW=3400,HOLD=1300,PASS=500;   // ms: draw a path, let it be read, hand over to the next
  // The tour as [time, position] keys.
  const tour=[];
  seg.forEach(([from,to],i)=>{
    const t=i*(DRAW+HOLD+PASS);
    tour.push([t,from],[t+DRAW,to]);
    if(i<2)tour.push([t+DRAW+HOLD,to]);
  });
  const along=(keys,t)=>{
    if(t<=keys[0][0])return keys[0][1];
    for(let k=1;k<keys.length;k++)if(t<=keys[k][0]){
      const [t0,v0]=keys[k-1],[t1,v1]=keys[k];
      return lerp(v0,v1,(t-t0)/(t1-t0));
    }
    return keys[keys.length-1][1];
  };
  let visible=false,active=-1,raf=0,lean=0,want=0;
  // Until the figure is seen the landscape waits at the start of the first path; reduced motion shows the last picture.
  let keys=REDUCED?[[0,seg[2][1]]]:tour,from=null;
  const buttons=steps.map(([label,words],i)=>{
    const b=document.createElement('button');
    b.textContent=label;b.dataset.mode=modes[i];b.setAttribute('aria-controls','path-'+i);
    tabs.appendChild(b);
    const p=document.createElement('p'); p.id='path-'+i;p.textContent=words;copy.appendChild(p);
    return b;
  });
  const [,bcKey,sumKey]=$$('.vectors .lg',section);
  const select=i=>{
    if(i===active)return;
    active=i;
    // Figure 1a uses Base BC, 1b only the RL term, 1c rescaled Success BC.
    bcKey.hidden=sumKey.hidden=i===1;
    bcKey.lastChild.textContent=i===0?'Base policy':'Recent successes';
    bcKey.firstElementChild.style.setProperty('--c',i===0?'var(--ochre)':'var(--amber)');
    buttons.forEach((b,k)=>{
      b.setAttribute('aria-pressed',String(k===i));
      copy.children[k].setAttribute('aria-hidden',String(k!==i));
    });
  };
  function render(v){
    const i=v<.33?0:v<.65?1:2;
    select(i);
    const [a,b]=seg[i],x=clamp((v-a)/(b-a));
    const u=i!==1?x:x<.72?x/.72*.767:lerp(.767,1,Math.pow((x-.72)/.28,3));
    const ghosts=modes.slice(0,i).map((m,k)=>{
      const f=ease(clamp((v-[.33,.65][k])/.036));
      return {mode:m,u:1,alpha:lerp(1,.23,f),labels:1-f};
    });
    paint(cv,{mode:modes[i],u,ghosts,labels:1,lean:lean+Math.sin(v*Math.PI)*.22,
      island:i===2?clamp((v-.65)/.056):0,reveal:1});
  }
  function tick(now){
    raf=0;
    if(!visible)return;
    lean+=(want-lean)*.075;
    if(Math.abs(want-lean)<.0005)lean=want;
    const t=from===null?0:now-from;
    render(along(keys,t));
    if(lean!==want||(from!==null&&t<keys[keys.length-1][0]))wake();
  }
  function wake(){if(visible&&!raf)raf=requestAnimationFrame(tick)}
  buttons.forEach((b,i)=>b.addEventListener('click',()=>{
    keys=REDUCED?[[0,seg[i][1]]]:[[0,seg[i][0]],[DRAW,seg[i][1]]];
    from=performance.now();wake();
  }));
  cv.addEventListener('pointermove',e=>{
    if(REDUCED||e.pointerType!=='mouse')return;
    const r=cv.getBoundingClientRect();want=clamp((e.clientX-r.left)/r.width-.5,-.5,.5)*1.5;wake();
  });
  cv.addEventListener('pointerleave',()=>{want=0;wake()});
  addEventListener('resize',wake);
  document.fonts.ready.then(wake);
  // Paint whenever any of the canvas shows; start the tour once enough of it is on screen to follow.
  whenVisible(cv,v=>{visible=v;wake()},{threshold:0});
  const start=whenVisible(cv,v=>{if(!v)return;start.disconnect();if(from===null){from=performance.now();wake()}},{threshold:.45});
}

/* ---------- paired simulator replays ---------- */
{
  // steps of the recorded episode at 20 Hz control; each clip starts with a 0.5 s hold
  const PAIRS = {
    can: { name: 'Can', base: 115, grepo: 76 },
    transport: { name: 'Transport', base: 463, grepo: 322 },
    dmg_drawer_cleanup: { name: 'DrawerCleanup', base: 264, grepo: 224 },
    tool_hang: { name: 'ToolHang', base: 521, grepo: 386 },
  };
  const SPEED = 2;
  const PAD = .5, L = $('pairL'), R = $('pairR'), Ls = $('pairLs'), Rs = $('pairRs'), fL = $('raceL'), fR = $('raceR'), btn = $('pairPlay'), note = $('pairNote'), tabs = $$('#pairTabs button');
  let key = 'transport', raf = 0, visiblePair=false, held=false, restart=0;
  const checks=[L,R].map(v=>{
    const badge=document.createElement('span');
    badge.className='pair-success'; badge.textContent='✓'; badge.hidden=true;
    badge.setAttribute('aria-label','Task complete');
    v.parentElement.append(badge);
    return badge;
  });
  const fmt = (v, steps) => { const T = steps / 20, t = clamp(v.currentTime - PAD, 0, T); return { t, txt: `${t.toFixed(2)} s`, done: t >= T - 1e-3 }; };
  // two lanes on one clock: each bar grows with its rollout and stops at the tick where that rollout ends
  const paintT = () => {
    const p = PAIRS[key], Tm = Math.max(p.base, p.grepo) / 20, a = fmt(L, p.base), b = fmt(R, p.grepo);
    checks[0].hidden=!a.done; checks[1].hidden=!b.done;
    Ls.textContent = a.txt + (a.done ? ' ✓' : ''); Ls.classList.toggle('done', a.done); Rs.textContent = b.txt + (b.done ? ' ✓' : ''); Rs.classList.toggle('done', b.done);
    fL.style.width = (a.t / Tm * 100).toFixed(2) + '%'; fR.style.width = (b.t / Tm * 100).toFixed(2) + '%';
  };
  function pause(){
    clearTimeout(restart); restart=0;
    cancelAnimationFrame(raf); raf=0;
    L.pause(); R.pause(); btn.textContent='▶ Play both';
  }
  function loop(){
    raf=0; paintT();
    if(checks.every(c=>!c.hidden)){
      L.pause(); R.pause();
      restart=setTimeout(()=>{restart=0;L.currentTime=R.currentTime=0;paintT();resume()},950);
    }else if(!L.paused||!R.paused) raf=requestAnimationFrame(loop);
  }
  function resume(){
    if(held||!visiblePair||document.hidden||restart||raf||[L,R].some(v=>v.readyState<2))return;
    if(checks.every(c=>!c.hidden)){L.currentTime=R.currentTime=0;paintT()}
    btn.textContent='❚❚ Pause';
    for(const [i,v] of [L,R].entries()){
      v.playbackRate=SPEED;
      if(checks[i].hidden)v.play().catch(e=>{if(e.name==='NotAllowedError')pause()});
    }
    raf=requestAnimationFrame(loop);
  }
  function playBoth(){
    held=!!(raf||restart);
    if(held)pause();else resume();
  }
  const set = k => {
    key = k; const p = PAIRS[k]; tabs.forEach(b => b.setAttribute('aria-selected', b.dataset.t === k));
    pause(); held=false; checks.forEach(c=>c.hidden=true);
    L.poster = `media/pair_${k}_bc.jpg`; R.poster = `media/pair_${k}_ogpo_sg.jpg`;
    L.preload=R.preload=visiblePair?'auto':'none';
    L.src = `media/pair_${k}_bc.mp4`; R.src = `media/pair_${k}_ogpo_sg.mp4`;
    btn.textContent = '▶ Play both'; Ls.classList.remove('done'); Rs.classList.remove('done');
    const Tm = Math.max(p.base, p.grepo) / 20; fL.style.width = fR.style.width = '0%';
    $('raceLend').style.left = (p.base / 20 / Tm * 100).toFixed(2) + '%'; $('raceRend').style.left = (p.grepo / 20 / Tm * 100).toFixed(2) + '%';
    Ls.textContent = `${(p.base / 20).toFixed(2)} s`; Rs.textContent = `${(p.grepo / 20).toFixed(2)} s`;
    note.textContent = `${p.name}: this episode takes the base policy ${p.base} control steps (${(p.base / 20).toFixed(2)} s) and GREPO ${p.grepo} (${(p.grepo / 20).toFixed(2)} s). Drag the bars to scrub both.`;
  };
  tabs.forEach(b => b.addEventListener('click', () => {set(b.dataset.t); $('pairs').scrollIntoView({block:'start',behavior:'instant'})}));
  btn.addEventListener('click', playBoth);
  [L, R].forEach(v => v.addEventListener('click', playBoth));
  // drag along the lanes to move both replays on one clock
  const race = $('race'); let drag = false;
  const scrub = e => {
    const p = PAIRS[key], Tm = Math.max(p.base, p.grepo) / 20, r = fL.parentElement.getBoundingClientRect(), t = clamp((e.clientX - r.left) / r.width) * Tm;
    held=true; pause(); L.currentTime = PAD + Math.min(t, p.base / 20); R.currentTime = PAD + Math.min(t, p.grepo / 20); btn.textContent = '▶ Play both';
    paintT();
  };
  race.addEventListener('pointerdown', e => { drag = true; race.setPointerCapture(e.pointerId); scrub(e); });
  race.addEventListener('pointermove', e => { if (drag) scrub(e); });
  ['pointerup', 'pointercancel'].forEach(n => race.addEventListener(n, () => { drag = false; }));
  [L, R].forEach(v => v.addEventListener('seeked', paintT));
  [L,R].forEach(v=>{
    v.muted=true;
    v.defaultPlaybackRate=SPEED;
    v.addEventListener('canplay',resume);
  });
  set('transport');
  whenVisible(L.closest('.pair-grid'),(v,e)=>{
    visiblePair=v;
    [L,R].forEach(x=>x.preload=visiblePair?'auto':'none');
    if(visiblePair)resume();else pause();
  },{threshold:0});
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
}

/* ---------- charts: drawn from the paper's data, animated when they come into view ---------- */
const GC = window.GrepoCharts, FIG = window.GREPO_FIG, tipEl = $('tip');
const memo = new Map(), cached = (k, fn) => { if (!memo.has(k)) memo.set(k, fn()); return memo.get(k); };
const fmtV = q => q.unit === '%' ? q.value.toFixed(q.digits ?? 1) + '%' : q.unit === '×' ? q.value.toFixed(2) + '×' : Math.abs(q.value) < .01 ? q.value.toExponential(1) : q.value.toFixed(2) + (q.unit ? ' ' + q.unit : '');
class Chart {
  constructor(host, def) {
    this.host = host; this.def = def; this.p = REDUCED ? 1 : 0; this.played = REDUCED; this.raf = 0; this.hx = null; this.L = null;
    this.cv = document.createElement('canvas'); this.ctx = this.cv.getContext('2d'); host.appendChild(this.cv); host._chart = this;
    if (def.hover) { this.cv.addEventListener('pointermove', e => this.hover(e)); this.cv.addEventListener('pointerleave', () => this.unhover()); }
    new ResizeObserver(() => this.render()).observe(host);          // first layout, window resizes, and a hidden pane being shown
    visible.observe(host);
  }
  render() {
    const r = this.cv.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    const dpr = Math.min(2.5, devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr), ctx = this.ctx;
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    const o = { font: (r.width < 250 ? 11 : 12.5) * dpr }; this.dpr = dpr; ctx.clearRect(0, 0, W, H);
    this.L = this.def.paint ? this.def.paint(ctx, W, H, this.p, o) : GC.draw(ctx, 0, 0, W, H, this.def.spec(), this.p, o);
    if (this.hx != null && this.L) { const P = this.L.plot; ctx.strokeStyle = this.def.dark ? 'rgba(255,255,255,.42)' : 'rgba(11,19,43,.32)'; ctx.lineWidth = dpr; ctx.beginPath(); ctx.moveTo(this.hx, P.y); ctx.lineTo(this.hx, P.y + P.h); ctx.stroke(); }
  }
  play() {
    this.played = true; cancelAnimationFrame(this.raf);
    if (REDUCED) { this.p = 1; this.render(); return; }
    let t0 = null; const step = now => { if (t0 == null) t0 = now; this.p = clamp((now - t0) / (this.def.dur || 1800)); this.render(); if (this.p < 1) this.raf = requestAnimationFrame(step); };
    this.p = 0; this.raf = requestAnimationFrame(step);
  }
  unhover() { if (this.hx != null) { this.hx = null; this.render(); } tipEl.hidden = true; }
  hover(e) {
    if (!this.L || this.p < 1) return;
    const r = this.cv.getBoundingClientRect(), P = this.L.plot, mx = (e.clientX - r.left) * this.dpr;
    if (mx < P.x - 2 || mx > P.x + P.w + 2) return this.unhover();
    let xv = this.L.xAt(mx); if (this.def.snap) xv = Math.round(xv);
    const all = (this.def.readout ? this.def.readout(xv) : GC.readout(this.def.spec(), xv).sort((a, b) => b.value - a.value)), ref = this.def.ref;
    this.hx = this.def.snap ? this.L.px(xv) : mx; this.render();
    if (!all.length) { tipEl.hidden = true; return; }
    // a reference line has one value for the whole axis; when the chart says what it is, list those apart from the curves
    const row = q => `<div><i class="${q.dashed ? 'd' : ''}" style="--c:${q.color}"></i>${q.name}<span>${fmtV(q)}</span></div>`, refs = ref ? all.filter(q => q.dashed) : [];
    tipEl.innerHTML = `<b>${this.def.xfmt ? this.def.xfmt(xv) : ''}</b>` + all.filter(q => !refs.includes(q)).map(row).join('') + (refs.length ? `<b class="sub">${ref}</b>` + refs.map(row).join('') : '');
    tipEl.hidden = false; const tw = tipEl.offsetWidth, th = tipEl.offsetHeight, right = e.clientX + 18 + tw < innerWidth - 8;
    tipEl.style.left = (right ? e.clientX + 18 : Math.max(8, e.clientX - 18 - tw)) + 'px'; tipEl.style.top = clamp(e.clientY - th / 2, 8, innerHeight - th - 8) + 'px';
  }
}
const visible = new IntersectionObserver(es => es.forEach(e => { const c = e.target._chart; if (e.isIntersecting && c && !c.played) c.play(); }), { threshold: .3 });
const mount = (host, def) => new Chart(host, def);
const replay = root => $$('.chart', root).forEach(h => h._chart && h._chart.play());
const M = v => `${v.toFixed(2)}M steps`, K = v => `${Math.round(v)}k steps`, KM = v => `${(v / 1000).toFixed(2)}M steps`;
const one = (key, make, extra) => Object.assign({ spec: () => cached(key, make) }, extra);
const DEFS = {
  dist: () => one('dist', () => GC.spec.dist(), { dur: 2400, hover: true, xfmt: v => `${Math.round(clamp(v) * 100)}% through the task` }),
  inset: () => ({ dur: 2400, paint(ctx, W, H, p, o) { const D = FIG.fig2.dist.inset, w = Math.min(W * .98, H * .94 * D.aspect), h = w / D.aspect; GC.drawInset(ctx, (W - w) / 2, (H - h) / 2, w, h, D, p, o); return null; } }),
  pace: () => one('pace', () => GC.spec.pace(), { dur: 1500 }),
  critical: () => one('critical', () => GC.spec.critical(), { dur: 1900 }),
  flipSlope: () => one('flipSlope', () => GC.spec.flipSlope(), { dur: 1700 }),
  flipGain: () => one('flipGain', () => GC.spec.flipGain(), { dur: 1700 }),
  collapse: () => one('collapse', () => GC.spec.collapse({ marks: true }), { dur: 2800, hover: true, xfmt: K }),
  qCollapse: a => one('qc' + a, () => GC.spec.qCollapse(+a), { dur: 1500 }),
};
$$('[data-chart]').forEach(h => mount(h, DEFS[h.dataset.chart](h.dataset.arg)));

$$('[data-replay]').forEach(b => b.addEventListener('click', () => replay(b.closest('.plot'))));
// simulation: GREPO and seven baselines; pick the base policy, single out a method
{
  const TASKS = ['Transport', 'Can', 'DrawerCleanup', 'ToolHang'], NOTE = { Focused: '90.4% in 10M', Diverse: '90.9% in 10M', Mixed: '91.1% in 10M' };
  const tabs = $$('#simTabs button'), legend = $('simLegend'), chips = $$('button', legend); let base = 'Focused', hi = null, pinned = null;
  const cs = $$('#simCharts .chart').map((h, i) => mount(h, { dur: 2800, hover: true, xfmt: M, ref: 'Peak in the controlled comparison',
    spec: () => cached(`sim${base}${i}${hi}`, () => GC.spec.sim(TASKS[i], base, { highlight: hi, yLabel: i === 0, xLabel: true, note: TASKS[i] === 'ToolHang' ? NOTE[base] : null })) }));
  const single = k => { hi = k; legend.classList.toggle('has', !!k); chips.forEach(c => c.classList.toggle('on', c.dataset.k === k)); cs.forEach(c => { if (c.p >= 1) c.render(); }); };
  chips.forEach(c => {
    c.addEventListener('pointerenter', e => { if (!pinned && e.pointerType === 'mouse') single(c.dataset.k); });
    c.addEventListener('pointerleave', e => { if (!pinned && e.pointerType === 'mouse') single(null); });
    c.addEventListener('click', () => { pinned = pinned === c.dataset.k ? null : c.dataset.k; single(pinned); });
  });
  tabs.forEach(b => b.addEventListener('click', () => { base = b.dataset.b; tabs.forEach(x => x.setAttribute('aria-pressed', x === b)); cs.forEach(c => c.play()); }));
}

/* ---------- tabs: one pill slides to the selected tab ---------- */
function pillify(tabs) {
  if (REDUCED || tabs.classList.contains('has-pill')) return;
  const pill = document.createElement('i'); pill.className = 'pill'; pill.setAttribute('aria-hidden', 'true'); tabs.prepend(pill); tabs.classList.add('has-pill');
  let first = true;
  const place = () => {
    const b = tabs.querySelector('button[aria-selected="true"]'); if (!b || !b.offsetWidth) { pill.style.opacity = 0; first = true; return; }
    if (first) pill.style.transition = 'none';
    pill.style.opacity = 1; pill.style.width = b.offsetWidth + 'px'; pill.style.height = b.offsetHeight + 'px'; pill.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`;
    if (first) { pill.offsetWidth; pill.style.transition = ''; first = false; }
  };
  new MutationObserver(place).observe(tabs, { attributes: true, subtree: true, attributeFilter: ['aria-selected'] });
  new ResizeObserver(place).observe(tabs); place();
}
$$('.tabs').forEach(pillify);

/* ---------- a soft light under the pointer on the cards ---------- */
$$('.strategies article, .choice article, .scalebox, .rescale').forEach(el => {
  el.classList.add('spot');
  el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px'); el.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px'); });
});

/* ---------- motion diagrams: the four strategies and the two anchors (shared/glyphs.js), on one clock ---------- */
{
  const GG = window.GrepoGlyphs, STILL = { select: 2.1, steer: 1.2, residual: 1.9, full: 4.2, baseBC: 4, successBC: 3.1 };
  const items = $$('canvas[data-glyph]').map(cv => ({ cv, name: cv.dataset.glyph, vis: false })); let raf = 0, t0 = null;
  const paintG = (it, t) => { const ctx = fit(it.cv); ctx.clearRect(0, 0, it.cv.width, it.cv.height); GG.draw(ctx, it.name, 0, 0, it.cv.width, it.cv.height, t); };
  const frame = now => { raf = 0; if (t0 == null) t0 = now; let any = false; items.forEach(it => { if (it.vis) { any = true; paintG(it, (now - t0) / 1000); } }); if (any) raf = requestAnimationFrame(frame); };
  if (REDUCED) { const all = () => items.forEach(it => paintG(it, STILL[it.name])); all(); addEventListener('resize', all); }
  else items.forEach(it => whenVisible(it.cv, v => { it.vis = v; if (v && !raf) raf = requestAnimationFrame(frame); }, { threshold: .15 }));
}
// The film lives in the page so a viewer can watch it locally without leaving the paper.
{
  const film=$('filmVideo'), marks=[[0,'Opening'],[7.5,'Full finetuning'],[24,'Anchor'],[36,'Gradients'],[46,'GREPO'],[55,'Simulation'],[64.5,'Real robots']];
  // Keep the native controls off the poster until playback starts.
  const start=document.createElement('button');
  start.type='button';
  start.className='film-start';
  start.setAttribute('aria-label','Play the GREPO film');
  const showControls=()=>{
    film.controls=true;
    if(document.activeElement===start)film.focus({preventScroll:true});
    start.remove();
  };
  start.addEventListener('click',()=>film.play().catch(showControls));
  film.addEventListener('play',showControls,{once:true});
  film.controls=false;
  film.parentNode.appendChild(start);
  const buttons=marks.map(([time,label])=>{
    const b=document.createElement('button');
    const stamp=[Math.floor(time/60),Math.floor(time%60)].map(n=>String(n).padStart(2,'0')).join(':');
    b.innerHTML='<span class="bar"><i></i></span><span class="nm">'+label+'</span><span class="tm">'+stamp+'</span>';
    b.setAttribute('aria-label',label+' at '+stamp);
    b.onclick=()=>{film.currentTime=time;film.play().catch(()=>{})};
    $('chapters').appendChild(b);
    return b;
  });
  const update=()=>buttons.forEach((b,i)=>{
    const t=marks[i][0], next=marks[i+1]?.[0]??(film.duration||80);
    b.style.setProperty('--f',clamp((film.currentTime-t)/(next-t)));
    b.classList.toggle('on',film.currentTime>=t&&film.currentTime<next);
  });
  update();
  film.addEventListener('timeupdate',update);
  // The film is on the first screen; the button in the title block brings it fully into view and starts it.
  document.querySelector('.hero .primary').addEventListener('click',e=>{
    e.preventDefault();
    film.scrollIntoView({block:'nearest',behavior:REDUCED?'instant':'smooth'});
    film.play().catch(()=>{});
  });
  whenVisible($('ink'),v=>{if(v&&!REDUCED)$('ink').play().catch(()=>{});else $('ink').pause()},{threshold:0.03});
}

// No scroll trapping. Wide screens share a sticky plot area. On small screens
// all findings are in document order and the sticky index follows them.
{
  const area=$('findings'), stage=area.firstElementChild;
  const tabs=$$('[data-tab]',stage), panes=$$('[data-pane]',stage);
  const wide=matchMedia('(min-width: 1021px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)');
  let index=-1, frame=0;
  // Scrolling down fast never skips a finding: once the stage has locked in place, each finding stays up for DWELL ms
  // before the next one replaces it. Scrolling back up, a tab, or arriving from elsewhere shows the right one at once.
  const DWELL=1100;
  let since=0, engaged=false, away=true, timer=0;
  const select=i=>{
    if(i===index)return;
    index=i;
    since=performance.now();
    tabs.forEach((b,k)=>{
      b.setAttribute('aria-selected',i===k);
      if(wide.matches)panes[k].hidden=k!==i;
    });
    if(wide.matches && area.getBoundingClientRect().top<innerHeight*.8)requestAnimationFrame(()=>replay(panes[i]));
  };
  const top=80;
  const span=()=>area.offsetHeight-stage.offsetHeight;
  function sync(){
    frame=0;
    const rect=area.getBoundingClientRect();
    if(rect.top>innerHeight || rect.bottom<0){away=true;engaged=false;return}
    if(wide.matches){
      const p=(top-rect.top)/span(), want=Math.min(3,Math.floor(4*clamp(p))), now=performance.now();
      if(p>0&&!engaged)since=now;
      engaged=p>0;
      if(away||!engaged||want<=index){away=false;select(want);return}
      const left=since+DWELL-now;
      clearTimeout(timer);
      if(left>0){timer=setTimeout(tick,left+10);return}
      select(index+1);
      if(want>index)timer=setTimeout(tick,DWELL+10);
    }else{
      let k=0;
      panes.forEach((p,i)=>{if(p.getBoundingClientRect().top<=Math.max(200,innerHeight*.34))k=i});
      select(k);
    }
  }
  function tick(){if(!frame)frame=requestAnimationFrame(sync)}
  function setup(){
    area.classList.toggle('pinned',wide.matches);
    index=-1; away=true;
    panes.forEach(p=>p.hidden=false);
    select(0);
    sync();
  }
  tabs.forEach((b,i)=>{
    const p=panes[i];
    p.id='finding-'+b.dataset.tab;
    b.setAttribute('aria-controls',p.id);
    b.onclick=()=>{
      if(wide.matches){
        select(i);
        scrollTo({top:scrollY+area.getBoundingClientRect().top-top+span()*(i+.5)/4,behavior:'instant'});
      }else p.scrollIntoView({behavior:REDUCED?'instant':'smooth'});
    };
    b.addEventListener('keydown',e=>{
      if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
      e.preventDefault();
      const next=tabs[(i+(e.key==='ArrowRight'?1:3))%4];
      next.focus({preventScroll:true}); next.click();
    });
  });
  addEventListener('scroll',tick,{passive:true});
  addEventListener('resize',tick);
  wide.addEventListener('change',setup);
  setup();
}

// Keep the brand clear of the horizontally scrollable index on narrow screens.
{
  const index=nav.querySelector('nav');
  function edges(){
    const extra=index.scrollWidth-index.clientWidth;
    index.classList.toggle('overflow',extra>1);
    index.style.setProperty('--start',index.scrollLeft>1?'23px':'0px');
    index.style.setProperty('--end',extra-index.scrollLeft>2?'27px':'0px');
  }
  index.addEventListener('scroll',edges,{passive:true});
  new ResizeObserver(edges).observe(index);
  edges();
}

/* ---------- videos: below the first screen, nothing is fetched until a clip is about one screen away ----------
   The film is on the first screen, so it reads its metadata with the page (preload="metadata" in the markup) and
   starts quickly when played. Every other <video> starts with preload="none", so a visitor who never scrolls
   downloads no other video. A clip that comes within a screen of the viewport (or whose task tab opens) reads its
   metadata, so the first frame, the duration and seeking are ready by the time it is on screen. */
addEventListener('DOMContentLoaded', () => {
  const ahead = new IntersectionObserver((es, io) => es.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    if (e.target.preload === 'none') e.target.preload = 'metadata';
  }), { rootMargin: '100% 0px' });
  document.querySelectorAll('video').forEach(v => { if (v.id !== 'filmVideo') ahead.observe(v); });
});

})();
