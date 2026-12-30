// Everything a person can customize lives in their own settings folder, not in the app:
//   config.json   their name, their modes, which look each mode uses
//   quotes.json   what the companion says
//   looks/<id>/   their own art (scene.svg plus any pictures it uses)
//   tray.png      (optional) their own menu-bar icon
// On first run the folder is filled from src/defaults. Built-in looks ship in /looks.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const DEFAULTS = path.join(__dirname, 'defaults');
const BUILTIN_LOOKS = path.join(__dirname, '..', 'looks');

function ensureUserFiles(dir) {
  fs.mkdirSync(path.join(dir, 'looks'), { recursive: true });
  for (const f of ['config.json', 'quotes.json']) {
    const target = path.join(dir, f);
    if (!fs.existsSync(target)) fs.copyFileSync(path.join(DEFAULTS, f), target);
  }
}

// Read a JSON file, falling back to the default copy if it's missing or has a typo,
// so one bad edit never stops the app from starting.
function readJson(dir, file) {
  try {
    return { data: JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')), error: null };
  } catch (e) {
    return { data: JSON.parse(fs.readFileSync(path.join(DEFAULTS, file), 'utf8')), error: `${file}: ${e.message}` };
  }
}

function load(dir) {
  ensureUserFiles(dir);
  const cfg = readJson(dir, 'config.json');
  const quotes = readJson(dir, 'quotes.json');
  const modes = (cfg.data.modes || []).filter(m => m && m.id && m.name);
  return {
    name: cfg.data.name || 'You',
    modes: modes.length ? modes : readJson(DEFAULTS, 'config.json').data.modes,
    quotes: quotes.data,
    errors: [cfg.error, quotes.error].filter(Boolean)
  };
}

// A look's folder: the person's own looks win over built-in ones with the same id.
function lookDir(dir, id) {
  for (const base of [path.join(dir, 'looks'), BUILTIN_LOOKS]) {
    const d = path.join(base, id);
    if (fs.existsSync(path.join(d, 'scene.svg'))) return d;
  }
  return path.join(BUILTIN_LOOKS, 'stick');
}

function listLooks(dir) {
  const ids = new Set();
  for (const base of [BUILTIN_LOOKS, path.join(dir, 'looks')]) {
    try {
      for (const id of fs.readdirSync(base)) {
        if (fs.existsSync(path.join(base, id, 'scene.svg'))) ids.add(id);
      }
    } catch {}
  }
  return [...ids].sort();
}

// The scene's markup, with relative file references (href="black.png") turned into
// full file URLs so pictures load from the look's own folder.
function readScene(dir, id) {
  const d = lookDir(dir, id);
  const base = pathToFileURL(d + path.sep).href;
  return fs.readFileSync(path.join(d, 'scene.svg'), 'utf8')
    .replace(/(href=")(?![a-z]+:|#|\/)([^"]+)"/gi, (_m, attr, rel) => `${attr}${new URL(rel, base).href}"`);
}

// A new look made from an uploaded picture: the picture sitting behind a laptop,
// with a sticker in the mode's color. Edit its scene.svg to add blinking or a tail.
function addPictureLook(dir, picturePath, size) {
  const stem = path.basename(picturePath, path.extname(picturePath)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'picture';
  let id = stem, n = 2;
  while (fs.existsSync(path.join(dir, 'looks', id))) id = `${stem}-${n++}`;
  const d = path.join(dir, 'looks', id);
  fs.mkdirSync(d, { recursive: true });
  const file = 'picture' + path.extname(picturePath).toLowerCase();
  fs.copyFileSync(picturePath, path.join(d, file));
  fs.writeFileSync(path.join(d, 'scene.svg'), pictureScene(file, size.width, size.height));
  return id;
}

function pictureScene(file, w, h) {
  // Laptop sized to the picture: lid across the middle 60%, covering the bottom 30%.
  const lw = Math.round(w * 0.6), lh = Math.round(h * 0.3), lx = Math.round((w - lw) / 2), ly = h - lh;
  const sw = Math.max(2, Math.round(w / 120)), r = Math.round(lh * 0.12);
  return `<!-- A look made from your picture. See docs/CUSTOMIZING.md to add blinking eyes or a moving tail. -->
<svg class="scene" viewBox="0 0 ${w} ${h + sw * 4}">
  <g class="breathe">
    <image href="${file}" x="0" y="0" width="${w}" height="${h}"/>
  </g>
  <g class="work-only">
    <rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="${r}" fill="#d3d7dc" stroke="#222" stroke-width="${sw}"/>
    <rect x="${lx - sw * 3}" y="${h - sw}" width="${lw + sw * 6}" height="${sw * 4}" rx="${sw}" fill="#9ea5ae" stroke="#222" stroke-width="${sw}"/>
    <circle class="mode-sticker" cx="${lx + lw * 0.22}" cy="${ly + lh * 0.62}" r="${lh * 0.13}" stroke="#fff" stroke-width="${sw * 1.5}"/>
  </g>
</svg>
`;
}

module.exports = { load, listLooks, readScene, addPictureLook, lookDir };
