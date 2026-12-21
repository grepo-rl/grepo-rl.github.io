(() => {
  'use strict';
  const root = document.getElementById('method');
  const at = id => root.querySelector('#' + id);
  const modes = at('rsTabs');
  const buttons = Array.from(modes.querySelectorAll('button'));
  const slider = at('rsRho');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const O = [67, 245];
  const direction = degrees => [Math.cos(degrees * Math.PI / 180), -Math.sin(degrees * Math.PI / 180)];
  const rlAxis = direction(66);
  const bcAxis = direction(17);
  const add = (start, axis, length) => [start[0] + length * axis[0], start[1] + length * axis[1]];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const attrs = (el, properties) => {
    for (const [key, val] of Object.entries(properties)) el.setAttribute(key, val);
  };
  function arrow(id, end) {
    const group = at(id);
    const dx = end[0] - O[0], dy = end[1] - O[1];
    const length = Math.hypot(dx, dy);
    const axis = [dx / length, dy / length];
    const normal = [-axis[1], axis[0]];
    const head = Math.min(18, length * .48);
    const base = add(end, axis, -head);
    attrs(group.firstElementChild, { d: 'M' + O + 'L' + add(end, axis, -head * .73) });
    attrs(group.lastElementChild, { points: [end, add(base, normal, head * .44), add(base, normal, -head * .44)].join(' ') });
  }
  // Draw the sum as a parallelogram. Only the BC length changes with rho.
  function paint({ rl, bc, progress }) {
    const r = add(O, rlAxis, rl);
    const b = add(O, bcAxis, bc);
    const u = add(r, bcAxis, bc);
    arrow('gm-sum', u);
    arrow('gm-rl', r);
    arrow('gm-bc', b);
    attrs(at('gm-guides'), { d: 'M' + r + 'L' + u + 'L' + b, opacity: .44 });
    attrs(at('gm-ring'), { cx: O[0], cy: O[1], r: rl, opacity: progress * .62 });
    attrs(at('gm-rl-tag'), { x: r[0] - 43, y: r[1] - 12 });
    attrs(at('gm-sum-tag'), { x: Math.max(185, u[0] - 8), y: u[1] - 22 });
    attrs(at('gm-bc-tag'), { x: Math.max(134, b[0] - 58), y: b[1] + 40 });
  }

  // Pacing of the pinned stage, as shares of its travel (--travel in method.css): the unnormalized picture rests for
  // HOLD, the change takes MORPH, and the rest is left for the normalized picture and its slider. However fast the
  // page is flicked, the whole change takes at least SLOWEST seconds.
  const HOLD = .08, MORPH = .6, SLOWEST = .8;

  // One number describes the diagram: mix = 0 is the unnormalized picture, mix = 1 the normalized one.
  // A click or the first view plays it over time; on a pinned stage the scroll position sets it.
  let mix = 0, goal = 0, normalized = null, timed = null, raf = 0, last = 0;
  let pinned = false, pinTop = 0, demoRho = null;
  // While scrolling carries the picture from one state to the other, the caption says what is changing (phase 1).
  let phase = 0;
  const say = (id, text) => { const el = at(id); if (el.textContent !== text) el.textContent = text; };
  function render() {
    paint({ rl: lerp(36, 105, mix), bc: lerp(389, 105 * (demoRho ?? Number(slider.value)), mix), progress: mix });
  }
  function describe() {
    const v = Number(slider.value);
    at('rsRhoOut').value = v.toFixed(2);
    say('rsCap', phase === 1
      ? 'Success BC shrinks to the dotted circle, the RL gradient’s norm. Its direction stays.'
      : !normalized
        ? 'With equal loss weights, success BC dominates the update.'
        : v === 1
          ? 'With ρ = 1, the two gradients have equal norms. Both directions contribute to the update.'
          : 'At ρ = ' + v.toFixed(2) + ', the weighted success BC gradient is ' + v.toFixed(2) + '× the length of the RL gradient.');
    say('gm-hint', normalized
      ? 'Drag the slider to change how strongly imitation guides the update.'
      : (pinned ? 'Keep scrolling to normalize.' : 'Select Normalized to adjust ρ.') + ' The unscaled arrows are schematic.');
  }
  function setNormalized(enable) {
    if (enable === normalized) return;
    normalized = enable;
    slider.disabled = !enable;
    modes.dataset.mode = enable ? 'normalized' : 'raw';
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(enable === (i === 1))));
    at('gm-scale').textContent = enable ? 'ρ λ' : '';
    at('gm-index').textContent = enable ? 't' : '';
    at('gm-factor').setAttribute('dy', enable ? '-6' : '0');
    if (!enable) stopDemo();
    describe();
  }
  // Scroll-driven: the switch, the label and the slider change when the arrow has landed on the circle, not half-way.
  const EDGE = .03;
  function sync() {
    const next = mix <= EDGE ? 0 : mix >= 1 - EDGE ? 2 : 1;
    if (next === phase) return;
    phase = next;
    setNormalized(next === 2);
    describe();
  }
  function step(now) {
    raf = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if (timed) {
      const t = reduced.matches ? 1 : clamp((now - timed.start) / timed.ms);
      mix = lerp(timed.from, timed.to, smooth(t));
      if (t >= 1) timed = null;
    } else {
      // Ease toward the scroll position, no faster than SLOWEST allows.
      const want = lerp(mix, goal, 1 - Math.pow(.8, dt * 60)), most = dt / SLOWEST;
      mix = Math.abs(goal - mix) < .002 ? goal : mix + clamp(want - mix, -most, most);
      sync();
    }
    // The unnormalized picture does not depend on rho, so that is the moment to put the slider back.
    if (mix === 0 && slider.value !== '1') { slider.value = '1'; describe(); }
    render();
    if (timed || mix !== goal) raf = requestAnimationFrame(step);
    else { last = 0; if (mix === 1) demo(); }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(step); };
  // A click answers at once: the switch flips now and the arrows follow.
  function play(enable, ms) {
    goal = enable ? 1 : 0;
    timed = { from: mix, to: goal, start: performance.now(), ms };
    phase = enable ? 2 : 0;
    setNormalized(enable);
    describe();
    wake();
  }

  // The first time the normalized picture arrives on its own, the slider moves once so a reader sees what it does.
  let demoDone = false, demoRaf = 0;
  function stopDemo(restore = true) {
    if (!demoRaf) return;
    cancelAnimationFrame(demoRaf); demoRaf = 0; demoRho = null;
    if (restore) { slider.value = '1'; at('rsRhoOut').value = '1.00'; render(); }
  }
  function demo() {
    if (demoDone || demoRaf || reduced.matches || !demoWanted) return;
    demoDone = true;
    const start = performance.now() + 350;
    const tick = now => {
      const t = clamp((now - start) / 1500);
      demoRho = 1 + .5 * Math.sin(Math.PI * smooth(t));
      slider.value = String(demoRho);
      at('rsRhoOut').value = Number(slider.value).toFixed(2);
      if (t < 1) demoRaf = requestAnimationFrame(tick);
      else { demoRaf = 0; demoRho = null; slider.value = '1'; at('rsRhoOut').value = '1.00'; }
      render();
    };
    demoRaf = requestAnimationFrame(tick);
  }
  let demoWanted = false;
  ['pointerdown', 'keydown'].forEach(type => slider.addEventListener(type, () => stopDemo(false)));

  // Wide, tall-enough screens hold the two columns still while scrolling turns one picture into the other.
  const pin = root.querySelector('.method-pin'), grid = root.querySelector('.method'), nav = document.getElementById('nav');
  const wide = matchMedia('(min-width: 900px) and (prefers-reduced-motion: no-preference)');
  const travel = () => pin.offsetHeight - grid.offsetHeight;
  let ready = false;
  function follow(snap) {
    if (!pinned) return;
    const p = clamp((pinTop - pin.getBoundingClientRect().top) / Math.max(1, travel()));
    const next = smooth(clamp((p - HOLD) / MORPH));
    if (next === goal && !timed && !snap) return;
    goal = next; timed = null;
    if (goal > 0) demoWanted = true;
    if (snap) { mix = goal; sync(); render(); }
    else wake();
  }
  function layout() {
    const navBottom = Math.round(nav.getBoundingClientRect().bottom), height = grid.offsetHeight;
    const fits = !!pin && wide.matches && height + navBottom + 32 <= innerHeight;
    pinTop = Math.round(navBottom + Math.max(16, (innerHeight - navBottom - height) / 2));
    root.style.setProperty('--pin-top', pinTop + 'px');
    const changed = fits !== pinned || !ready;
    if (fits !== pinned) {
      pinned = fits;
      root.classList.toggle('pinned', pinned);
      if (!pinned) { goal = normalized ? 1 : 0; timed = null; wake(); }
      describe();
    }
    ready = true;
    follow(changed);
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    seen = true;
    if (!pinned) { play(i === 1, 600); return; }
    if ((i === 1) === normalized) return;
    // On the pinned stage the scroll position is the switch, so a click moves the page to that picture.
    scrollTo({ top: scrollY + pin.getBoundingClientRect().top - pinTop + travel() * (i ? HOLD + MORPH + .04 : .02), behavior: 'smooth' });
  }));
  slider.addEventListener('input', () => {
    stopDemo(false);
    describe();
    render();
  });

  // Without a pinned stage the change plays once, shortly after the diagram comes into view.
  let seen = false, waiting = 0;
  new IntersectionObserver(([entry]) => {
    if (pinned || seen || reduced.matches) return;
    if (entry.isIntersecting && entry.intersectionRatio >= .6) {
      waiting ||= setTimeout(() => {
        if (seen || pinned) return;
        seen = true; demoWanted = true;
        if (!normalized) play(true, 1600);
      }, 700);
    } else { clearTimeout(waiting); waiting = 0; }
  }, { threshold: [0, .6] }).observe(at('rsSvg'));

  setNormalized(false);
  render();
  layout();
  addEventListener('scroll', () => follow(false), { passive: true });
  addEventListener('resize', layout);
  wide.addEventListener('change', layout);
  new ResizeObserver(layout).observe(grid);
})();
