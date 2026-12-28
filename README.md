# Typewriter

A realistic typewriter for the browser. Plain HTML, CSS and JavaScript: no libraries, no build step.

- On-screen keyboard for phones, plus full support for a physical keyboard
- Uneven ink, clogged type and speckled paper, all drawn in code
- Synthesised key, space, bell, carriage return and paper sounds
- Black and red ribbon, three type sizes
- Save or share the page as a PNG
- Installs as an app and works offline; the page is kept between visits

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

Double-tap Shift for shift lock. Drag the paper to look back over the page.

## Credits

Typeface: Special Elite, Apache License 2.0 (`fonts/LICENSE.txt`).
