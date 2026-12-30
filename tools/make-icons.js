// Renders the app and menu-bar icons from the SVG drawings below.
//   npx electron tools/make-icons.js
// Writes assets/trayTemplate.png (+@2x) for the macOS menu bar, assets/tray.png (+@2x) for
// Windows/Linux, and build/icon.png (the app icon; electron-builder makes .icns/.ico from it).
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

// A stick figure behind a laptop, drawn to read at 16–18 px.
const figure = (stroke, extra = '') => `
  ${extra}
  <circle cx="32" cy="15" r="9.5" fill="none" stroke="${stroke}" stroke-width="5"/>
  <path d="M32,25 V40 M32,29 L10,40 L20,48 M32,29 L54,40 L44,48" fill="none" stroke="${stroke}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="21" y="38" width="22" height="18" rx="3" fill="${stroke}"/>
  <rect x="9" y="56" width="46" height="5" rx="2.5" fill="${stroke}"/>`;

const TRAY_TEMPLATE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${figure('#000')}</svg>`;
// Light halo underneath so it shows on dark taskbars too.
const TRAY_COLOR = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <g opacity=".9">${figure('#fff').replace(/stroke-width="5"/g, 'stroke-width="9"').replace(/rx="3" fill="#fff"/, 'rx="3" fill="#fff" stroke="#fff" stroke-width="4"').replace(/rx="2.5" fill="#fff"/, 'rx="2.5" fill="#fff" stroke="#fff" stroke-width="4"')}</g>
  ${figure('#2b2b2b')}</svg>`;

const APP_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <rect x="64" y="64" width="896" height="896" rx="200" fill="#f3ead8"/>
  <g fill="none" stroke="#222" stroke-width="34" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="512" cy="300" r="118" fill="#fff"/>
    <path d="M512,418 V700 M512,470 L300,590 L410,680 M512,470 L724,590 L614,680"/>
  </g>
  <circle cx="470" cy="318" r="16" fill="#222"/><circle cx="554" cy="318" r="16" fill="#222"/>
  <rect x="318" y="520" width="388" height="250" rx="22" fill="#e6e8eb" stroke="#222" stroke-width="30"/>
  <rect x="250" y="762" width="524" height="40" rx="16" fill="#a3aab3" stroke="#222" stroke-width="26"/>
  <circle cx="420" cy="680" r="48" fill="#2a78d6" stroke="#222" stroke-width="12"/>
  <path d="M392,665 Q406,658 420,665 L420,700 Q406,693 392,700 Z M448,665 Q434,658 420,665 L420,700 Q434,693 448,700 Z" fill="#fff"/>
</svg>`;

let win;
async function render(svg, width, height, out) {
  win.setContentSize(width, height);
  const html = `<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${width}" height="${height}" `)}</body></html>`;
  const tmp = path.join(require('os').tmpdir(), 'body-double-icon.html');
  fs.writeFileSync(tmp, html);
  await win.loadFile(tmp);
  await new Promise(r => setTimeout(r, 250));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width, height });
  fs.writeFileSync(path.join(ROOT, out), img.resize({ width, height, quality: 'best' }).toPNG());
  console.log('wrote', out);
}

app.whenReady().then(async () => {
  win = new BrowserWindow({ width: 64, height: 64, show: false, frame: false, transparent: true,
    backgroundColor: '#00000000', webPreferences: { offscreen: true } });
  await render(TRAY_TEMPLATE, 18, 18, 'assets/trayTemplate.png');
  await render(TRAY_TEMPLATE, 36, 36, 'assets/trayTemplate@2x.png');
  await render(TRAY_COLOR, 16, 16, 'assets/tray.png');
  await render(TRAY_COLOR, 32, 32, 'assets/tray@2x.png');
  await render(APP_ICON, 1024, 1024, 'build/icon.png');
  app.quit();
});
