# Body Double

A little companion that sits in the corner of your screen while you work, so it feels like someone is working alongside you. It keeps track of where your time goes, too.

- **A body double that works when you do.** By default it's a stick figure at a laptop that blinks and types, with something different for each kind of work: glasses for research, headphones for music, a top hat for finances. Swap in a picture of anything you like.
- **Modes for different kinds of work.** Pick one from the menu bar (or click the companion to cycle through). The default modes are research, recruiting prep, schoolwork, music, emails, finances and resting. You can rename them, remove them or add your own.
- **A visible timer.** The speech bubble shows how long you've been at it and your total for today.
- **Notes from Future You.** Short reminders that doing it now saves tomorrow-you from doing it later. Write your own.
- **Where your time went.** A chart of each day's split, and trends over weeks and months. Everything stays on your computer.

## Download

Get the latest version from the [Releases page](https://github.com/kemmaliu/body-double/releases/latest):

| Your computer | Download |
|---|---|
| Mac with Apple Silicon (M1 and later) | `Body-Double-…-arm64.dmg` |
| Mac with Intel | `Body-Double-….dmg` |
| Windows | `Body-Double-Setup-….exe` |
| Linux | `Body-Double-….AppImage` |

The app isn't signed by Apple or Microsoft (that costs money every year), so the first launch needs one extra step:

- **Mac:** open the `.dmg` and drag Body Double into Applications. The first time, **right-click** the app and choose **Open**, then **Open** again. If macOS says the app is damaged, run `xattr -cr "/Applications/Body Double.app"` in Terminal, then open it.
- **Windows:** if SmartScreen appears, click **More info → Run anyway**.
- **Linux:** make the file executable (`chmod +x Body-Double-*.AppImage`) and run it. The menu-bar icon needs a desktop with tray support (on GNOME, the AppIndicator extension).

The companion has no Dock or taskbar icon. It lives in your **menu bar** (Mac) or **system tray** (Windows/Linux): click the little stick figure there to switch modes, see your time, customize or quit.

## Using it

- **Switch modes** from the menu-bar icon, or click the companion to go to the next mode.
- **Move it** by dragging its speech bubble.
- **Time counts** once you've stayed in a mode for a minute, so clicking through modes doesn't record anything. It pauses while your computer is asleep or locked.
- **A day runs from 2 am to 1:59 am**, so a late night counts toward the day it started.
- **Time spent…** in the menu shows any day's split and your trends over two weeks, a month, six months or all time.

## Making it yours

Everything is in the menu under **Customize**:

- **Use a picture of your own…** turns any picture into a companion: your pet, a drawing, a character. It sits behind the laptop with a sticker in the mode's color. A PNG with a transparent background looks best.
- **Change the menu-bar icon…** uses any small picture as the icon.
- **Open settings folder** is where everything else lives. Edit `config.json` to set your name and modes, and `quotes.json` for what the companion says. The companion updates as soon as you save.

[docs/CUSTOMIZING.md](docs/CUSTOMIZING.md) explains every setting, and how to give your own art blinking eyes, a moving tail, or different outfits for each mode.

Your settings and time history are kept here, and are never sent anywhere:

| | Folder |
|---|---|
| Mac | `~/Library/Application Support/body-double` |
| Windows | `%APPDATA%\body-double` |
| Linux | `~/.config/body-double` |

Your time history is `sessions.jsonl` in that folder: one line per session, which you can open in a spreadsheet, pandas or R.

## Running from source

You'll need [Node.js](https://nodejs.org) 20 or later.

```sh
git clone https://github.com/kemmaliu/body-double.git
cd body-double
npm install
npm start
```

| Command | What it does |
|---|---|
| `npm start` | Run the app |
| `npm test` | Run the tests |
| `npm run dist` | Build an installer for your computer into `dist/` |
| `npm run icons` | Redraw the app and menu-bar icons (`tools/make-icons.js`) |

Pushing a tag like `v1.2.0` builds the Mac, Windows and Linux versions on GitHub and attaches them to a new release (`.github/workflows/release.yml`).

### How it's put together

| File | What it does |
|---|---|
| `src/main.js` | Opens the transparent, always-on-top window and the menu-bar menu; switches modes; tracks time |
| `src/config.js` | Loads your settings and looks, and fills in defaults on first run |
| `src/defaults/` | The settings a new person starts with |
| `looks/stick/scene.svg` | The default stick-figure companion |
| `src/index.html`, `src/renderer.js`, `src/style.css` | The companion window: shows the current look, the timer and the quotes |
| `src/timelog.js` | Time tracking and the 2 am day boundary |
| `src/stats.*` | The "Time spent" window |

## License

[MIT](LICENSE). If you share a look you made, only include art you have the right to share.
