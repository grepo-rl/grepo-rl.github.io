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
  let normalized = false;
  const target = () => normalized
    ? { rl: 105, bc: 105 * Number(slider.value), progress: 1 }
    : { rl: 36, bc: 389, progress: 0 };
  let state = target();
  let raf;
  function draw(animate) {
    cancelAnimationFrame(raf);
    const from = state;
    const to = target();
    const start = performance.now();
    function tick(now) {
      const t = !animate || reduced.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 600));
      const p = t * t * (3 - 2 * t);
      for (const k of Object.keys(to)) state[k] = from[k] + p * (to[k] - from[k]);
      paint(state);
      if (t < 1) raf = requestAnimationFrame(tick);
    }
    state = { ...state };
    tick(start);
  }
  function describe() {
    const v = Number(slider.value);
    at('rsRhoOut').value = v.toFixed(2);
    at('rsCap').textContent = !normalized
      ? 'With equal loss weights, success BC dominates the update.'
      : v === 1
        ? 'With ρ = 1, the two gradients have equal norms. Both directions contribute to the update.'
        : 'At ρ = ' + v.toFixed(2) + ', the weighted success BC gradient is ' + v.toFixed(2) + '× the length of the RL gradient.';
    at('gm-hint').textContent = normalized
      ? 'Drag the slider to change how strongly imitation guides the update.'
      : 'Select Normalized to adjust ρ. The unscaled arrows are schematic.';
  }
  function setMode(enable, animate) {
    normalized = enable;
    slider.value = '1';
    slider.disabled = !enable;
    modes.dataset.mode = enable ? 'normalized' : 'raw';
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(enable === (i === 1))));
    at('gm-scale').textContent = enable ? 'ρ λ' : '';
    at('gm-index').textContent = enable ? 't' : '';
    at('gm-factor').setAttribute('dy', enable ? '-6' : '0');
    describe();
    draw(animate);
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => setMode(i === 1, true)));
  slider.addEventListener('input', () => {
    describe();
    draw(false);
  });
  setMode(false, false);
})();
