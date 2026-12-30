const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('../src/config');

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bd-cfg-'));

test('first run fills the settings folder with the defaults', () => {
  const dir = tmpDir();
  const cfg = config.load(dir);
  assert.ok(fs.existsSync(path.join(dir, 'config.json')));
  assert.ok(fs.existsSync(path.join(dir, 'quotes.json')));
  assert.strictEqual(cfg.modes[0].look, 'stick');
  assert.deepStrictEqual(cfg.errors, []);
});

test('a typo in config.json falls back to the defaults and reports it', () => {
  const dir = tmpDir();
  config.load(dir);
  fs.writeFileSync(path.join(dir, 'config.json'), '{ "name": "Sam", oops }');
  const cfg = config.load(dir);
  assert.strictEqual(cfg.modes.length, 7);
  assert.match(cfg.errors[0], /config\.json/);
});

test('your own look wins over a built-in one, and missing looks fall back to the stick figure', () => {
  const dir = tmpDir();
  config.load(dir);
  fs.mkdirSync(path.join(dir, 'looks', 'stick'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'looks', 'stick', 'scene.svg'), '<svg>mine</svg>');
  assert.strictEqual(config.readScene(dir, 'stick'), '<svg>mine</svg>');
  assert.match(config.readScene(tmpDir(), 'no-such-look'), /stick figure/);
});

test('an uploaded picture becomes a look whose picture loads from its own folder', () => {
  const dir = tmpDir();
  config.load(dir);
  const pic = path.join(dir, 'My Dog!.png');
  fs.writeFileSync(pic, 'not really a png');
  const id = config.addPictureLook(dir, pic, { width: 400, height: 300 });
  assert.strictEqual(id, 'my-dog');
  assert.strictEqual(config.addPictureLook(dir, pic, { width: 400, height: 300 }), 'my-dog-2');
  const scene = config.readScene(dir, id);
  assert.match(scene, /href="file:\/\/.*\/looks\/my-dog\/picture\.png"/);
  assert.match(scene, /class="work-only"/);
  assert.ok(config.listLooks(dir).includes('my-dog'));
});
