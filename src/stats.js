// "Time spent" window: one day's split + trends over longer ranges.
const $ = (id) => document.getElementById(id);
const dark = matchMedia('(prefers-color-scheme: dark)');
const NS = 'http://www.w3.org/2000/svg';

const RANGES = [
  { id: '14d', label: '2 weeks',  days: 14,  unit: 'day' },
  { id: '30d', label: 'Month',    days: 30,  unit: 'day' },
  { id: '6m',  label: '6 months', days: 182, unit: 'week' },
  { id: 'all', label: 'All time', days: null, unit: 'month' }
];

let data, viewDay, range = RANGES[0];

// ---- small helpers ----
const color = (m) => m.chart[dark.matches ? 1 : 0];
const parse = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const fmtKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (key, n) => { const d = parse(key); d.setDate(d.getDate() + n); return fmtKey(d); };
const weekOf = (key) => { const d = parse(key); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return fmtKey(d); }; // Monday
const monthOf = (key) => key.slice(0, 7);

function dur(ms) {
  const mins = Math.round(ms / 60000);
  if (mins < 1) return '<1m';
  const h = Math.floor(mins / 60), m = mins % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}
const longDate = (key) => parse(key).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
const el = (tag, attrs = {}, ns) => {
  const e = ns ? document.createElementNS(NS, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const swatch = (m) => `<span class="swatch" style="background:${color(m)}"></span>`;

// ---- one day ----
function renderDay() {
  const totals = data.days[viewDay] || {};
  const sum = Object.values(totals).reduce((a, b) => a + b, 0);
  const rest = data.modes.filter(m => m.pose === 'rest').reduce((a, m) => a + (totals[m.id] || 0), 0);

  $('day-title').textContent = viewDay === data.today ? `Today · ${parse(viewDay).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : longDate(viewDay);
  $('next').disabled = viewDay >= data.today;
  $('day-headline').textContent = sum
    ? `${dur(sum)} tracked · work ${dur(sum - rest)} (that's ${dur(sum - rest)} Future ${data.name} won't have to do) · rest ${dur(rest)}`
    : 'Nothing tracked this day.';

  // 100% stacked bar, 2px surface gaps between segments, rounded ends.
  const bar = $('day-bar');
  bar.innerHTML = '';
  if (sum) {
    const W = bar.clientWidth, H = 22;
    const svg = el('svg', { width: W, height: H }, true);
    const clip = el('clipPath', { id: 'round' }, true);
    clip.appendChild(el('rect', { width: W, height: H, rx: 4 }, true));
    svg.appendChild(clip);
    const g = el('g', { 'clip-path': 'url(#round)' }, true);
    let x = 0;
    for (const m of data.modes) {
      const v = totals[m.id];
      if (!v) continue;
      const w = (v / sum) * W;
      const r = el('rect', { x, y: 0, width: Math.max(w - 2, 1), height: H, fill: color(m) }, true);
      hover(r, () => `<b>${m.name}</b><div><span>${dur(v)}</span><span>${Math.round((v / sum) * 100)}%</span></div>`);
      g.appendChild(r);
      x += w;
    }
    svg.appendChild(g);
    bar.appendChild(svg);
  }

  // The table doubles as the legend and the accessible view.
  const rows = data.modes.filter(m => totals[m.id]).sort((a, b) => totals[b.id] - totals[a.id]);
  $('day-table').innerHTML = rows.length
    ? `<tr><th>Mode</th><th>Time</th><th>Share</th></tr>` +
      rows.map(m => `<tr><td>${swatch(m)}${m.name}</td><td>${dur(totals[m.id])}</td><td>${Math.round((totals[m.id] / sum) * 100)}%</td></tr>`).join('')
    : '';
}

// ---- trends ----
function buckets() {
  const keyOf = { day: (k) => k, week: weekOf, month: monthOf }[range.unit];
  let first = range.days ? addDays(data.today, -(range.days - 1)) : Object.keys(data.days).sort()[0] || data.today;
  const list = [];
  for (let k = first; k <= data.today; k = addDays(k, 1)) {
    const b = keyOf(k);
    if (list.at(-1)?.key !== b) list.push({ key: b, days: [], totals: {} });
    list.at(-1).days.push(k);
    for (const [mode, ms] of Object.entries(data.days[k] || {})) {
      list.at(-1).totals[mode] = (list.at(-1).totals[mode] || 0) + ms;
    }
  }
  return list;
}

function bucketLabel(b, short) {
  const d = parse(b.key);
  if (range.unit === 'month') return d.toLocaleDateString(undefined, { month: 'short', year: short ? '2-digit' : 'numeric' });
  if (range.unit === 'week') return (short ? '' : 'Week of ') + d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return short ? d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }) : longDate(b.key);
}

function niceMax(v) {
  if (v <= 0) return 1;
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(s => v / s <= 5) || 1000;
  return Math.ceil(v / step) * step;
}

// Path for a rect with only its top corners rounded (the data end).
function topRounded(x, y, w, h, r) {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function renderTrend() {
  const list = buckets();
  const box = $('trend');
  box.innerHTML = '';
  const W = box.clientWidth, H = 240, L = 36, B = 22, T = 8;
  const iw = W - L, ih = H - B - T;
  const hours = (ms) => ms / 3600000;
  const max = niceMax(Math.max(0, ...list.map(b => hours(Object.values(b.totals).reduce((a, c) => a + c, 0)))));
  const y = (h) => T + ih - (h / max) * ih;

  const svg = el('svg', { width: W, height: H }, true);
  const axis = el('g', { class: 'axis' }, true);
  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i;
    axis.appendChild(el('line', { x1: L, x2: W, y1: y(v), y2: y(v) }, true));
    const t = el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, true);
    t.textContent = `${+v.toFixed(1)}h`;
    axis.appendChild(t);
  }
  svg.appendChild(axis);

  const band = iw / list.length;
  const bw = Math.max(2, Math.min(28, band * 0.7));
  const labelEvery = Math.ceil(list.length / Math.floor(iw / 48));
  list.forEach((b, i) => {
    const cx = L + band * i + band / 2;
    const g = el('g', { class: 'col' }, true);
    g.appendChild(el('rect', { class: 'hit', x: L + band * i, y: T, width: band, height: ih, fill: 'transparent' }, true));
    const segs = data.modes.filter(m => b.totals[m.id]);
    let top = y(0);
    segs.forEach((m, j) => {
      const h = (hours(b.totals[m.id]) / max) * ih;
      const gap = j < segs.length - 1 && h > 3 ? 2 : 0;
      const yTop = top - h;
      const attrs = j === segs.length - 1
        ? { d: topRounded(cx - bw / 2, yTop, bw, h, 4), fill: color(m) }
        : { d: `M${cx - bw / 2},${yTop + gap}h${bw}V${top}h${-bw}Z`, fill: color(m) };
      g.appendChild(el('path', attrs, true));
      top = yTop;
    });
    hover(g, () => {
      const sum = Object.values(b.totals).reduce((a, c) => a + c, 0);
      return `<b>${bucketLabel(b)}</b>` +
        (sum ? data.modes.filter(m => b.totals[m.id]).map(m => `<div><span>${swatch(m)}${m.name}</span><span>${dur(b.totals[m.id])}</span></div>`).join('') +
               `<div><span>Total</span><span>${dur(sum)}</span></div>`
             : '<div>Nothing tracked</div>');
    });
    if (range.unit === 'day') g.addEventListener('click', () => { viewDay = b.key; renderDay(); scrollTo({ top: 0, behavior: 'smooth' }); });
    if (i % labelEvery === 0) {
      const t = el('text', { x: cx, y: H - 6, 'text-anchor': 'middle', class: 'axis' }, true);
      t.textContent = bucketLabel(b, true);
      t.style.fill = 'var(--muted)'; t.style.fontSize = '11px';
      g.appendChild(t);
    }
    svg.appendChild(g);
  });
  box.appendChild(svg);

  // Legend in fixed mode order.
  $('legend').innerHTML = data.modes.map(m => `<span>${swatch(m)}${m.name}</span>`).join('');

  // Range totals table.
  // Average only over days since tracking began, so early empty days don't drag it down.
  const firstTracked = Object.keys(data.days).sort()[0] || data.today;
  const totals = {};
  let nDays = 0;
  for (const b of list) {
    nDays += b.days.filter(d => d >= firstTracked).length;
    for (const [k, v] of Object.entries(b.totals)) totals[k] = (totals[k] || 0) + v;
  }
  const sum = Object.values(totals).reduce((a, c) => a + c, 0);
  const rows = data.modes.filter(m => totals[m.id]).sort((a, b) => totals[b.id] - totals[a.id]);
  $('range-table').innerHTML = rows.length
    ? `<tr><th>Mode</th><th>Total</th><th>Avg / day</th><th>Share</th></tr>` +
      rows.map(m => `<tr><td>${swatch(m)}${m.name}</td><td>${dur(totals[m.id])}</td><td>${dur(totals[m.id] / nDays)}</td><td>${Math.round((totals[m.id] / sum) * 100)}%</td></tr>`).join('')
    : '<tr><td class="muted">Nothing tracked in this range yet.</td></tr>';
}

function renderRanges() {
  $('ranges').innerHTML = '';
  for (const r of RANGES) {
    const b = el('button', { 'aria-pressed': r === range });
    b.textContent = r.label;
    b.onclick = () => { range = r; renderRanges(); renderTrend(); };
    $('ranges').appendChild(b);
  }
}

// ---- tooltip ----
function hover(target, html) {
  const tip = $('tip');
  target.addEventListener('mousemove', (e) => {
    tip.innerHTML = html();
    tip.hidden = false;
    const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
    tip.style.left = x + 'px';
    tip.style.top = (e.clientY + 14) + 'px';
  });
  target.addEventListener('mouseleave', () => { tip.hidden = true; });
}

// ---- wiring ----
function renderAll() { renderDay(); renderRanges(); renderTrend(); }

$('prev').onclick = () => { viewDay = addDays(viewDay, -1); renderDay(); };
$('next').onclick = () => { viewDay = addDays(viewDay, 1); renderDay(); };
addEventListener('resize', renderAll);
dark.addEventListener('change', renderAll);

async function load() {
  data = await window.bodyDouble.getStats();
  viewDay ??= data.today;
  $('data-dir').textContent = `Data: ${data.dataDir}/sessions.jsonl`;
  renderAll();
}
load();
setInterval(load, 60 * 1000);   // keep "today" live while the window is open
