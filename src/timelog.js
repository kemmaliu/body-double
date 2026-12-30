// Time tracking. Every finished stretch in one mode is a "session":
//   { mode, start, end }   (start/end are ms timestamps)
// Sessions are appended, one JSON per line, to sessions.jsonl and never rewritten,
// so the full history is kept and can be re-analyzed later.
const fs = require('fs');
const path = require('path');

const DAY_START_HOUR = 2;          // a "day" runs 2:00 am → 1:59 am
const CONFIRM_MS = 60 * 1000;      // a mode only counts once you've stayed in it 1 minute

// The day a timestamp belongs to, as 'YYYY-MM-DD' (local time). 1 am Tuesday → Monday.
function dayKey(ts) {
  const d = new Date(ts);
  if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// The 2:00 am that started the day ts belongs to.
function dayStart(ts) {
  const d = new Date(ts);
  if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1);
  d.setHours(DAY_START_HOUR, 0, 0, 0);
  return d.getTime();
}

// The first 2:00 am strictly after ts.
function nextDayStart(ts) {
  const d = new Date(ts);
  d.setHours(DAY_START_HOUR, 0, 0, 0);
  if (d.getTime() <= ts) d.setDate(d.getDate() + 1);
  return d.getTime();
}

// Sessions → { 'YYYY-MM-DD': { modeId: ms } }, cutting sessions that cross 2 am.
function totalsByDay(sessions) {
  const days = {};
  for (const { mode, start, end } of sessions) {
    let t = start;
    while (t < end) {
      const cut = Math.min(end, nextDayStart(t));
      const day = (days[dayKey(t)] ??= {});
      day[mode] = (day[mode] || 0) + (cut - t);
      t = cut;
    }
  }
  return days;
}

// Tracks the live session and persists it. Call tick() regularly.
class Tracker {
  constructor(dir) {
    fs.mkdirSync(dir, { recursive: true });
    this.logFile = path.join(dir, 'sessions.jsonl');
    this.liveFile = path.join(dir, 'current.json');
    this.pending = null;   // { mode, start } — not yet held for a minute
    this.active = null;    // { mode, start } — counting
    this.recover();
  }

  // If the app crashed or the laptop died, close the last session at its last heartbeat.
  recover() {
    try {
      const { mode, start, lastSeen } = JSON.parse(fs.readFileSync(this.liveFile, 'utf8'));
      if (lastSeen > start) this.append({ mode, start, end: lastSeen });
    } catch {}
    fs.rmSync(this.liveFile, { force: true });
  }

  switchTo(mode, now = Date.now()) {
    if (this.active?.mode === mode || this.pending?.mode === mode) return;
    this.stop(now);
    this.pending = { mode, start: now };
  }

  // Ends counting (mode change, sleep, lock, quit).
  stop(now = Date.now()) {
    if (this.active && now > this.active.start) this.append({ ...this.active, end: now });
    this.active = this.pending = null;
    fs.rmSync(this.liveFile, { force: true });
  }

  tick(now = Date.now()) {
    // Once held for a minute, the session counts from the moment you switched.
    if (this.pending && now - this.pending.start >= CONFIRM_MS) {
      this.active = this.pending;
      this.pending = null;
    }
    if (this.active) {
      fs.writeFileSync(this.liveFile, JSON.stringify({ ...this.active, lastSeen: now }));
    }
  }

  append(session) {
    fs.appendFileSync(this.logFile, JSON.stringify(session) + '\n');
  }

  // What's being timed right now: { mode, start, confirmed } or null (stopped/paused).
  state() {
    if (this.active) return { ...this.active, confirmed: true };
    if (this.pending) return { ...this.pending, confirmed: false };
    return null;
  }

  // ms already logged (finished sessions) in this mode on the day containing `now`.
  finishedToday(mode, now = Date.now()) {
    return totalsByDay(this.finished())[dayKey(now)]?.[mode] || 0;
  }

  // All finished sessions plus the live one up to now.
  sessions(now = Date.now()) {
    const all = this.finished();
    if (this.active) all.push({ ...this.active, end: now });
    return all;
  }

  finished() {
    let lines = [];
    try { lines = fs.readFileSync(this.logFile, 'utf8').split('\n'); } catch {}
    // Same mode + start = the same session logged twice (e.g. recovered after a crash, then
    // finished normally). Keep one copy, with the later end.
    const byStart = new Map();
    for (const line of lines) {
      let x;
      try { if (line) x = JSON.parse(line); } catch {}   // skip a corrupt line, keep the rest
      if (!x) continue;
      const key = `${x.mode}@${x.start}`;
      const prev = byStart.get(key);
      if (!prev || x.end > prev.end) byStart.set(key, x);
    }
    return [...byStart.values()];
  }
}

module.exports = { Tracker, totalsByDay, dayKey, dayStart, nextDayStart, CONFIRM_MS };
