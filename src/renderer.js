// Renderer: shows the current look, runs the timer and the quotes.

const $ = (id) => document.getElementById(id);
const cat = $('cat');
const MIN = 60 * 1000;

let mode = null;
let look = null;
let quotes = { any: [], rest: [], timing: {} };
let name = 'You';
let timer = null;           // { mode, start, confirmed, todayFinishedMs, dayStart } or null when paused
let quoteUntil = 0;         // the bubble shows a quote until this time
let lastQuoteAt = 0;
let lastQuote = '';

const isRest = (m) => m?.pose === 'rest';

window.bodyDouble.onMode((msg) => {
  const switched = msg.mode.id !== mode?.id;
  mode = msg.mode;
  quotes = msg.quotes;
  name = msg.name;
  if (msg.look !== look || msg.scene !== cat.dataset.sceneSrc) {
    cat.innerHTML = msg.scene;      // the look's scene.svg
    cat.dataset.sceneSrc = msg.scene;
    look = msg.look;
  }
  cat.dataset.pose = mode.pose || 'work';   // 'rest' hides .work-only and shows .rest-only
  cat.dataset.mode = mode.id;               // shows this mode's .mode-<id> pieces
  cat.style.setProperty('--mode-color', (mode.chart && mode.chart[0]) || '#8a8984');
  // One rule per mode, so any mode someone adds gets its own .mode-<id> pieces.
  $('mode-rules').textContent = msg.modes
    .map(id => `#cat[data-mode="${CSS.escape(id)}"] .mode-${CSS.escape(id)} { display: inline; }`).join('\n');
  // Starting a work mode is the moment motivation matters most: open with a quote.
  if (switched) {
    if (isRest(mode)) { quoteUntil = 0; lastQuoteAt = Date.now(); } else showQuote();
  }
  render();
});

window.bodyDouble.onTimer((t) => { timer = t; render(); });

// ---- quotes ----
function timing(key, fallbackMinutes) {
  const v = quotes.timing?.[key];
  return (typeof v === 'number' ? v : fallbackMinutes) * (key === 'showForSeconds' ? 1000 : MIN);
}

function showQuote() {
  const own = quotes[mode.id] || [];
  const pool = isRest(mode) ? (quotes.rest || []) : [...own, ...(quotes.any || [])];
  if (!pool.length) return;
  const options = pool.filter(q => q !== lastQuote);
  lastQuote = (options[Math.floor(Math.random() * options.length)] || pool[0]).replaceAll('{name}', name);
  lastQuoteAt = Date.now();
  quoteUntil = lastQuoteAt + timing('showForSeconds', 25);
}

function maybeQuote(now) {
  if (!mode || now < quoteUntil) return;
  const since = now - lastQuoteAt;
  if (!isRest(mode) && since >= timing('workEveryMinutes', 15)) showQuote();
  if (isRest(mode) && timer && now - timer.start >= timing('restNudgeAfterMinutes', 45) &&
      since >= timing('restNudgeEveryMinutes', 20)) showQuote();
}

// ---- timer ----
function clock(ms) {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}
function dur(ms) {
  const m = Math.floor(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
}

function render() {
  if (!mode) return;
  const now = Date.now();
  maybeQuote(now);

  const quoting = now < quoteUntil;
  $('say').textContent = quoting ? lastQuote : mode.label;
  $('say').classList.toggle('quote', quoting);

  const el = $('timer');
  if (!timer) {
    el.className = 'paused';
    el.textContent = '⏸ paused';
    return;
  }
  const elapsed = now - timer.start;
  const today = timer.todayFinishedMs + (now - Math.max(timer.start, timer.dayStart));
  if (!timer.confirmed && elapsed < 60 * 1000) {
    el.className = 'pending';
    el.textContent = `starts counting in ${60 - Math.floor(elapsed / 1000)}s`;
  } else {
    el.className = '';
    el.textContent = `⏱ ${clock(elapsed)} · ${dur(today)} today`;
  }
}

setInterval(render, 1000);

// Clicking the companion cycles to the next mode.
cat.addEventListener('click', () => window.bodyDouble.nextMode());
