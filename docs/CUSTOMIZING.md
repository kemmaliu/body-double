# Customizing Body Double

Everything you can change lives in your settings folder. Open it from the menu-bar icon: **Customize → Open settings folder**.

```
body-double/
├── config.json     your name, your modes, which look each mode uses
├── quotes.json     what the companion says
├── looks/          your own companions (one folder each)
├── tray.png        your menu-bar icon, if you've chosen one
└── sessions.jsonl  your time history (written by the app; don't edit while it's running)
```

Save a change to `config.json` or `quotes.json` and the companion updates within a second. After changing a look's files, choose **Customize → Reload settings**. If a file has a typo, the app tells you and uses the defaults for that file until it's fixed.

## Your name and modes: `config.json`

```json
{
  "name": "Sam",
  "modes": [
    { "id": "thesis", "name": "Research / Thesis", "look": "stick", "pose": "work", "label": "deep research", "chart": ["#2a78d6", "#3987e5"] },
    { "id": "rest",   "name": "Resting",           "look": "stick", "pose": "rest", "label": "zzz…",          "chart": ["#6250d6", "#9085e9"] }
  ]
}
```

| Field | What it does |
|---|---|
| `name` | Fills in `{name}` in the quotes, as in "Future Sam". |
| `id` | A short, unique name for the mode. Your time is saved under it, so **don't change an id** once you've used it, or its history will appear as a separate mode. |
| `name` (in a mode) | Shown in the menu and the charts. Safe to change any time. |
| `look` | Which companion appears in this mode: `stick`, or the name of a folder in `looks/`. |
| `pose` | `work` (at the laptop) or `rest` (no laptop, eyes closed). Rest time is shown separately in the charts. |
| `label` | The text in the speech bubble. |
| `chart` | The mode's color in the charts, for light and dark mode. Also colors the sticker on the laptop. |

The order of `modes` is the order in the menu. To add a mode, copy a line and give it a new `id`. To remove one, delete its line; its past time stays in your history.

## What it says: `quotes.json`

```json
{
  "timing": { "showForSeconds": 25, "workEveryMinutes": 15, "restNudgeAfterMinutes": 45, "restNudgeEveryMinutes": 20 },
  "any":    ["Doing this now means Future {name} doesn't have to."],
  "thesis": ["Every paragraph now is one Future {name} doesn't write the night before."],
  "rest":   ["Is there one small thing you could save Future {name} from tomorrow?"]
}
```

- When you switch into a work mode, the bubble shows a quote, then a new one every `workEveryMinutes`.
- Quotes are picked from that mode's own list (keyed by its `id`) plus `any`.
- In a rest mode, nothing is said until you've rested `restNudgeAfterMinutes`; then a gentle nudge from `rest` at most every `restNudgeEveryMinutes`.
- `{name}` is replaced with your `name` from `config.json`.

## Your own companion

### The quick way: a picture

**Customize → Use a picture of your own…** and pick any picture. The app makes a new look from it in `looks/<picture-name>/`, then asks whether to use it for the current mode or for all modes. A PNG with a transparent background looks best, since anything else shows its background as a rectangle.

The picture sits behind a laptop, with a sticker in each mode's color, and gently breathes. To make it blink or wag a tail, read on.

### How a look works

A look is a folder in `looks/` containing `scene.svg`, plus any pictures that file uses. The app places the scene in the corner of your screen, 200 pixels tall. Built-in looks are in the app's own `looks/` folder (the stick figure is [`looks/stick/scene.svg`](../looks/stick/scene.svg), a good example to copy). A look of yours with the same name replaces the built-in one.

Pictures are referenced by file name, relative to the look's folder: `<image href="picture.png" .../>`.

Give elements these classes, and the app animates and shows them for you:

| Class | What happens |
|---|---|
| `work-only` | Shown only in work modes. Put the laptop and open eyes here. |
| `rest-only` | Shown only in rest modes. Closed eyes, a blanket, folded arms. |
| `mode-only mode-<id>` | Shown only in the mode with that `id`, like `mode-only mode-music` for headphones. Works for any mode you add. |
| `mode-sticker` | Filled with the current mode's chart color. |
| `breathe` | Rises and falls very slightly. Wrap the whole body in this. |
| `blink` | Squashes shut for a moment every few seconds. Use it on simple eyes, like dots. |
| `lid` | Starts invisible and drops down from the top to cover an eye, then lifts: a blink with a real eyelid. Draw it as the eye-shaped patch of fur that covers the eye, with the closed lash line at its bottom edge. In rest modes it stays down, so the eyes stay closed. |
| `flick` | Swings back and forth, like a tail. Set where it pivots with `style="transform-origin: 596px 872px"`, using the point where the tail meets the body, in the scene's own coordinates. Put it behind the body so the pivot is hidden. |
| `drift` | Each `float` inside it drifts up and fades, one after another, like music notes or "z z z". |

You can also add your own `<style>` inside `scene.svg` for anything else. Start your selectors with a class unique to your look (the stick figure uses `.look-stick`), since every look shares the page.

### Example: a picture that blinks and wags its tail

```svg
<svg class="scene" viewBox="0 0 600 700">
  <g class="breathe">
    <!-- the tail, behind the picture; it pivots where it meets the body -->
    <path class="flick" style="transform-origin: 430px 610px" d="M420,600 C500,620 560,560 540,480" fill="none" stroke="#333" stroke-width="30" stroke-linecap="round"/>
    <image href="picture.png" x="0" y="0" width="600" height="700"/>
    <!-- eyelids: fur-colored patches over each eye, with the closed lash line at the bottom -->
    <g class="lid">
      <ellipse cx="230" cy="260" rx="40" ry="36" fill="#a0825f"/>
      <path d="M192,264 Q230,300 268,264" fill="none" stroke="#222" stroke-width="5" stroke-linecap="round"/>
    </g>
    <g class="lid">
      <ellipse cx="370" cy="260" rx="40" ry="36" fill="#a0825f"/>
      <path d="M332,264 Q370,300 408,264" fill="none" stroke="#222" stroke-width="5" stroke-linecap="round"/>
    </g>
    <!-- headphones, only in the music mode -->
    <path class="mode-only mode-music" d="M170,250 C150,80 450,80 430,250" fill="none" stroke="#e05a4f" stroke-width="18"/>
  </g>
  <!-- the laptop in front, while working -->
  <g class="work-only">
    <rect x="150" y="500" width="300" height="190" rx="14" fill="#d3d7dc" stroke="#222" stroke-width="5"/>
    <circle class="mode-sticker" cx="215" cy="620" r="24" stroke="#fff" stroke-width="6"/>
  </g>
</svg>
```

To find coordinates on your picture, open it in an image editor that shows the cursor's pixel position (Preview's Inspector, GIMP, Photopea and most others). With `viewBox="0 0 <width> <height>"` matching the picture's size, those pixel positions are the scene's coordinates.

## The menu-bar icon

**Customize → Change the menu-bar icon…** uses any picture, shrunk to menu-bar size. On a Mac, a black drawing on a transparent background is automatically recolored to match a light or dark menu bar, like the built-in icon. **Use the default menu-bar icon** switches back.

## Sharing a look

A look is just a folder, so you can zip it up and send it to a friend, who drops it into their own `looks/` folder. Only share art you made or have permission to share.
