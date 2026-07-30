/* ==========================================================================
   Appunite — "what the wait costs" calculator
   Honest by construction: every input is the visitor's own estimate, and the
   result is nothing but their numbers multiplied. No Appunite turnaround, price
   or guarantee is baked into the maths — only the cost of standing still.
   Updates instantly on input (no rAF dependency), so it works everywhere.
   ========================================================================== */

export function initWaitCalc() {
  const root = document.getElementById('waitCalc');
  if (!root) return;

  const devs = root.querySelector('#wcDevs');
  const months = root.querySelector('#wcMonths');
  const value = root.querySelector('#wcValue');
  const outDevs = root.querySelector('[data-out="devs"]');
  const outMonths = root.querySelector('[data-out="months"]');
  const outValue = root.querySelector('[data-out="value"]');
  const total = root.querySelector('#wcTotal');
  const sub = root.querySelector('#wcSub');
  if (!devs || !months || !value || !total) return;

  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const short = (n) => (n % 1000 === 0 ? '$' + (n / 1000) + 'k' : money(n));

  const ranges = [devs, months, value];
  const paintFill = (r) => {
    const pct = ((+r.value - +r.min) / (+r.max - +r.min)) * 100;
    r.style.setProperty('--fill', pct.toFixed(1) + '%');
  };

  function update() {
    const d = +devs.value, m = +months.value, v = +value.value;
    if (outDevs) outDevs.textContent = d;
    if (outMonths) outMonths.textContent = m;
    if (outValue) outValue.textContent = short(v);
    total.textContent = money(d * m * v);
    if (sub) sub.textContent = money(d * v) + ' every month it drags on';
    ranges.forEach(paintFill);
  }

  ranges.forEach((r) => r.addEventListener('input', update));
  update();
}
