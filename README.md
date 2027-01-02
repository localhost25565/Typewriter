<img src="icons/wordmark.svg" alt="Typewriter" width="420">

A realistic vintage typewriter for the browser. Plain HTML, CSS and JavaScript: no libraries, no build step.

- On-screen keyboard for phones, plus full support for a physical keyboard
- Moving carriage, swinging typebars, ribbon and spools, drawn as SVG
- Uneven ink, clogged type and speckled paper, all drawn in code
- Sound from recordings of a real typewriter: the strike on key down, the key's return on key up, and the margin bell
- Black and red ribbon, three type sizes
- Save or share the page as a PNG
- Installs as an app (Install button, or Share > Add to Home Screen on iPhone) and works offline; the page is kept between visits

## Run

    python3 -m http.server 8000

Then open <http://localhost:8000>. Any static host works, including GitHub Pages.
Installing and offline use need HTTPS (or localhost).

When you change a file, raise the version in `sw.js` so installed copies update.

## Keys

| Key | Action |
| --- | --- |
| Backspace | Erase with the correction ribbon |
| ← → | Move without erasing, so you can type over a letter |
| ↑ ↓ | Roll the paper one line |
| Paste | The machine types the text out; any key stops it |

Double-tap Shift for shift lock. Tap the chrome lever for a carriage return,
or the platen knobs to roll the paper. Drag the paper to look back over the page.

## Credits

Typeface: Special Elite, Apache License 2.0 (`fonts/LICENSE.txt`).

Sounds (`sounds/typewriter.wav`), all CC0 1.0, trimmed and levelled:

- Keystrokes: `typewriter-1` to `typewriter-5`, OpenGameArt recordings from the
  [game-sound-effects](https://www.npmjs.com/package/game-sound-effects) collection
- Bell: [Typewriter ding](https://commons.wikimedia.org/wiki/File:406243_stubb_typewriter-ding-near-mono.wav) by _stubb
