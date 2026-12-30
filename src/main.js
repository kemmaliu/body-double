// Main process: owns the windows, the menu-bar (tray) menu, time tracking, and loading
// each person's customizations (see config.js).
const { app, BrowserWindow, Tray, Menu, nativeImage, screen, ipcMain, powerMonitor, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const config = require('./config');
const { Tracker, totalsByDay, dayKey, dayStart } = require('./timelog');

// One fixed settings folder, whether run from source or installed:
//   macOS ~/Library/Application Support/body-double · Windows %APPDATA%\body-double · Linux ~/.config/body-double
// Set BODY_DOUBLE_DATA to use a different folder (for testing, or a portable setup).
app.setPath('userData', process.env.BODY_DOUBLE_DATA || path.join(app.getPath('appData'), 'body-double'));

// Only ever one companion. Starting it again just shows the running one.
if (!app.requestSingleInstanceLock()) app.exit(0);

const SIZE = { width: 240, height: 304 };   // room for the companion plus a multi-line bubble
const DATA_DIR = app.getPath('userData');
const LAST_MODE_FILE = path.join(DATA_DIR, 'last-mode.txt');
const TRAY_FILE = path.join(DATA_DIR, 'tray.png');
const isMac = process.platform === 'darwin';

let win, statsWin, tray, tracker;
let cfg;               // { name, modes, quotes, errors } from config.js
let currentMode;

function loadConfig({ showErrors = false } = {}) {
  cfg = config.load(DATA_DIR);
  currentMode = cfg.modes.find(m => m.id === currentMode?.id) || cfg.modes[0];
  if (showErrors && cfg.errors.length) {
    dialog.showMessageBox({
      type: 'warning', message: 'Some settings couldn’t be read',
      detail: cfg.errors.join('\n') + '\n\nUsing the defaults for those until the file is fixed.'
    });
  }
}

function createWindow() {
  const { workArea } = screen.getPrimaryDisplay();
  win = new BrowserWindow({
    ...SIZE,
    x: workArea.x + workArea.width - SIZE.width - 16,   // bottom-right corner
    y: workArea.y + workArea.height - SIZE.height - 16,
    transparent: true,        // only the companion is visible, not a window
    frame: false,             // no title bar
    resizable: false,
    hasShadow: false,
    alwaysOnTop: true,        // floats above your other apps
    skipTaskbar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  win.setAlwaysOnTop(true, 'floating');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }); // follows you across Spaces
  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.on('did-finish-load', () => setMode(currentMode.id));
}

function setMode(id) {
  currentMode = cfg.modes.find(m => m.id === id) || cfg.modes[0];
  tracker.switchTo(currentMode.id);
  fs.writeFileSync(LAST_MODE_FILE, currentMode.id);
  sendMode();
  sendTimer();
  buildTray();
}

// Everything the companion window needs to draw this mode.
function sendMode() {
  if (!win || win.isDestroyed()) return;
  const look = currentMode.look || 'stick';
  win.webContents.send('mode', {
    mode: currentMode,
    modes: cfg.modes.map(({ id }) => id),
    look,
    scene: config.readScene(DATA_DIR, look),
    name: cfg.name,
    quotes: cfg.quotes
  });
}

// The companion counts the seconds itself; this just tells it what it's counting.
function sendTimer() {
  if (!win || win.isDestroyed()) return;
  const now = Date.now();
  const s = tracker.state();
  win.webContents.send('timer', s && {
    ...s,
    todayFinishedMs: tracker.finishedToday(s.mode, now),
    dayStart: dayStart(now)
  });
}

function reload() {
  loadConfig({ showErrors: true });
  setMode(currentMode.id);
}

function openStats() {
  if (statsWin && !statsWin.isDestroyed()) return statsWin.focus();
  statsWin = new BrowserWindow({
    width: 760, height: 640, title: 'Time spent',
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  statsWin.loadFile(path.join(__dirname, 'stats.html'));
}

// ---- customizing from the menu ----

async function usePicture() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Choose a picture for your companion',
    message: 'A picture with a transparent background (PNG) looks best.',
    filters: [{ name: 'Pictures', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] }],
    properties: ['openFile']
  });
  if (canceled || !filePaths[0]) return;
  const img = nativeImage.createFromPath(filePaths[0]);
  const size = img.isEmpty() ? { width: 500, height: 500 } : img.getSize();
  const look = config.addPictureLook(DATA_DIR, filePaths[0], size);

  const { response } = await dialog.showMessageBox({
    message: 'Where should this picture appear?',
    detail: `It’s saved as the look “${look}”. You can also choose looks per mode in config.json.`,
    buttons: [`This mode (${currentMode.name})`, 'All modes', 'Not now'],
    defaultId: 0, cancelId: 2
  });
  if (response === 2) return;
  const file = path.join(DATA_DIR, 'config.json');
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const m of json.modes) if (response === 1 || m.id === currentMode.id) m.look = look;
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + '\n');
  reload();
}

async function chooseTrayIcon() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Choose a menu-bar icon',
    message: 'A small black drawing on a transparent background works best.',
    filters: [{ name: 'Pictures', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }],
    properties: ['openFile']
  });
  if (canceled || !filePaths[0]) return;
  const img = nativeImage.createFromPath(filePaths[0]);
  if (img.isEmpty()) return dialog.showMessageBox({ type: 'warning', message: 'That picture couldn’t be opened.' });
  fs.writeFileSync(TRAY_FILE, img.toPNG());
  setTrayIcon();
}

function resetTrayIcon() {
  fs.rmSync(TRAY_FILE, { force: true });
  setTrayIcon();
}

// Your own icon if you've chosen one; otherwise the stick figure. On macOS the default is a
// "Template" image, which the system recolors to match a light or dark menu bar.
function trayIcon() {
  const height = isMac ? 18 : 16;
  if (fs.existsSync(TRAY_FILE)) {
    const own = nativeImage.createFromPath(TRAY_FILE);
    if (!own.isEmpty()) {
      const icon = own.resize({ height, quality: 'best' });
      // A dark one-color drawing becomes a Template too, so it shows on dark menu bars.
      if (isMac && isDarkDrawing(own)) icon.setTemplateImage(true);
      return icon;
    }
  }
  if (isMac) {
    const icon = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'trayTemplate.png'));
    icon.setTemplateImage(true);
    return icon;
  }
  return nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'tray.png'));
}

// True when every visible pixel is dark and gray (a black line drawing), not a colored picture.
function isDarkDrawing(img) {
  const px = img.toBitmap();   // BGRA
  let seen = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 64) continue;
    const [b, g, r] = [px[i], px[i + 1], px[i + 2]];
    if (Math.max(r, g, b) > 110 || Math.max(r, g, b) - Math.min(r, g, b) > 40) return false;
    seen++;
  }
  return seen > 0;
}

function setTrayIcon() {
  tray?.setImage(trayIcon());
}

function buildTray() {
  if (!tray) {
    tray = new Tray(trayIcon());
    tray.setToolTip('Body Double');
  }
  tray.setContextMenu(Menu.buildFromTemplate([
    ...cfg.modes.map(m => ({
      label: m.name, type: 'radio', checked: m.id === currentMode.id,
      click: () => setMode(m.id)
    })),
    { type: 'separator' },
    { label: 'Time spent…', click: openStats },
    { label: 'Customize', submenu: [
      { label: 'Use a picture of your own…', click: usePicture },
      { label: 'Change the menu-bar icon…', click: chooseTrayIcon },
      { label: 'Use the default menu-bar icon', click: resetTrayIcon, enabled: fs.existsSync(TRAY_FILE) },
      { type: 'separator' },
      { label: 'Open settings folder', click: () => shell.openPath(DATA_DIR) },
      { label: 'How to customize', click: () => shell.openExternal('https://github.com/kemmaliu/body-double/blob/main/docs/CUSTOMIZING.md') },
      { label: 'Reload settings', click: reload }
    ] },
    { label: 'Hide / Show', click: () => (win.isVisible() ? win.hide() : win.show()) },
    { label: 'Quit', role: 'quit' }
  ]));
}

// Clicking the companion cycles to the next mode.
ipcMain.on('next-mode', () => {
  const i = cfg.modes.indexOf(currentMode);
  setMode(cfg.modes[(i + 1) % cfg.modes.length].id);
});

// The stats page asks for everything it needs in one go.
ipcMain.handle('get-stats', () => ({
  modes: cfg.modes.map(({ id, name, chart, pose }) => ({ id, name, pose, chart: chart || ['#8a8984', '#8f8e86'] })),
  days: totalsByDay(tracker.sessions()),
  today: dayKey(Date.now()),
  dataDir: DATA_DIR,
  name: cfg.name
}));

app.whenReady().then(() => {
  if (app.dock) app.dock.hide();   // no Dock icon; lives in the menu bar
  tracker = new Tracker(DATA_DIR);
  loadConfig({ showErrors: true });
  try { currentMode = cfg.modes.find(m => m.id === fs.readFileSync(LAST_MODE_FILE, 'utf8').trim()) || currentMode; } catch {}
  setInterval(() => { tracker.tick(); sendTimer(); }, 15 * 1000);

  // Don't count time while the computer is asleep or locked; resume in the same mode.
  const pause = () => { tracker.stop(); sendTimer(); };
  const resume = () => { tracker.switchTo(currentMode.id); sendTimer(); };
  powerMonitor.on('suspend', pause);
  powerMonitor.on('lock-screen', pause);
  powerMonitor.on('resume', resume);
  powerMonitor.on('unlock-screen', resume);

  // Saving config.json or quotes.json updates the companion right away.
  let pending;
  for (const f of ['config.json', 'quotes.json']) {
    fs.watchFile(path.join(DATA_DIR, f), { interval: 1000 }, () => {
      clearTimeout(pending);
      pending = setTimeout(reload, 300);
    });
  }

  createWindow();
});

app.on('second-instance', () => win?.show());

app.on('before-quit', () => tracker?.stop());
// Ctrl+C in the terminal (or `kill`) quits properly, saving the current session.
process.on('SIGINT', () => app.quit());
process.on('SIGTERM', () => app.quit());
// Closing the stats window shouldn't quit the app.
app.on('window-all-closed', () => {});
