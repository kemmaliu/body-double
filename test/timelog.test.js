const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Tracker, totalsByDay, dayKey, dayStart, CONFIRM_MS } = require('../src/timelog');

const at = (s) => new Date(s).getTime();   // local time
const MIN = 60 * 1000;
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bd-'));

test('a day runs 2 am to 1:59 am', () => {
  assert.strictEqual(dayKey(at('2026-03-10T01:59:00')), '2026-03-09');
  assert.strictEqual(dayKey(at('2026-03-10T02:00:00')), '2026-03-10');
  assert.strictEqual(dayKey(at('2026-03-10T23:30:00')), '2026-03-10');
});

test('a session crossing 2 am is split between the two days', () => {
  const days = totalsByDay([{ mode: 'thesis', start: at('2026-03-10T01:00:00'), end: at('2026-03-10T03:00:00') }]);
  assert.deepStrictEqual(days, {
    '2026-03-09': { thesis: 60 * MIN },
    '2026-03-10': { thesis: 60 * MIN }
  });
});

test('a mode held under a minute is not counted', () => {
  const t = new Tracker(tmpDir());
  const s = at('2026-03-10T10:00:00');
  t.switchTo('music', s);
  t.tick(s + 30 * 1000);
  t.switchTo('thesis', s + 40 * 1000);
  t.tick(s + 40 * 1000 + CONFIRM_MS);
  t.stop(s + 40 * 1000 + 5 * MIN);
  const sessions = t.sessions();
  assert.strictEqual(sessions.length, 1);
  assert.strictEqual(sessions[0].mode, 'thesis');
  assert.strictEqual(sessions[0].end - sessions[0].start, 5 * MIN);   // counted from the switch
});

test('after a crash, the live session is recovered up to its last heartbeat', () => {
  const dir = tmpDir();
  const s = at('2026-03-10T10:00:00');
  const t = new Tracker(dir);
  t.switchTo('finance', s);
  t.tick(s + CONFIRM_MS);
  t.tick(s + 20 * MIN);
  // no stop(): simulate a crash, then relaunch
  const sessions = new Tracker(dir).sessions();
  assert.deepStrictEqual(sessions, [{ mode: 'finance', start: s, end: s + 20 * MIN }]);
});

test('dayStart is the 2 am that opened the day', () => {
  assert.strictEqual(dayStart(at('2026-03-10T01:30:00')), at('2026-03-09T02:00:00'));
  assert.strictEqual(dayStart(at('2026-03-10T14:00:00')), at('2026-03-10T02:00:00'));
});

test('state and finishedToday drive the on-screen timer', () => {
  const t = new Tracker(tmpDir());
  const s = at('2026-03-10T10:00:00');
  t.switchTo('school', s);
  assert.deepStrictEqual(t.state(), { mode: 'school', start: s, confirmed: false });
  t.tick(s + CONFIRM_MS);
  assert.strictEqual(t.state().confirmed, true);
  t.switchTo('rest', s + 30 * MIN);      // finishes a 30-minute school session
  t.switchTo('school', s + 40 * MIN);
  assert.strictEqual(t.finishedToday('school', s + 41 * MIN), 30 * MIN);
  t.stop(s + 50 * MIN);
  assert.strictEqual(t.state(), null);
});

test('a session logged twice (recovered, then finished) is counted once', () => {
  const dir = tmpDir();
  const s = at('2026-03-10T10:00:00');
  fs.writeFileSync(path.join(dir, 'sessions.jsonl'),
    JSON.stringify({ mode: 'school', start: s, end: s + 5 * MIN }) + '\n' +
    JSON.stringify({ mode: 'school', start: s, end: s + 30 * MIN }) + '\n');
  assert.deepStrictEqual(new Tracker(dir).sessions(), [{ mode: 'school', start: s, end: s + 30 * MIN }]);
});
