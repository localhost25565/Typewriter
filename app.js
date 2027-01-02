'use strict';
const $ = s => document.querySelector(s);
const stage = $('#stage'), canvas = $('#paper'), ctx = canvas.getContext('2d');
const LINE = 1.95, TOP = 6, // blank lines above the first one
  KEY = 'typewriter-v1';
const SIZES = [[30, 'Large'], [42, 'Medium'], [62, 'Small']];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- document ----------
   rows[r] is a list of marks {c:column, ch, red, s:seed, gone}. Marks can overlap, as on paper. */
let doc = { cols: innerWidth > 700 ? 42 : 30, rows: [], row: 0, col: 0 };
let red = false, previous = null;
const margin = d => d.cols / 8;                       // side margin, in characters
const live = r => (doc.rows[r] || []).filter(m => !m.gone);
const rowEnd = r => live(r).reduce((n, m) => Math.max(n, m.c + 1), 0);
const lastRow = d => { for (let r = d.rows.length - 1; r >= 0; r--) if ((d.rows[r] || []).some(m => !m.gone)) return r; return -1; };

let saveT;
function persist() { clearTimeout(saveT); saveT = setTimeout(flush, 400); }
function flush() {
  try { localStorage.setItem(KEY, JSON.stringify({ doc, red, sound: Sound.enabled, keys: !document.body.classList.contains('nokeys') })); } catch (e) {}
}
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s && Array.isArray(s.doc.rows)) {
    doc = s.doc; doc.rows = doc.rows.map(r => r || []); doc.cols = (SIZES.find(z => z[0] >= doc.cols) || SIZES[2])[0]; red = s.red; Sound.enabled = s.sound;
    if (!s.keys) document.body.classList.add('nokeys');
  }
} catch (e) {}

/* ---------- stage & animation ---------- */
let bars = [], turn = 0;
let W, H, dpr, cw, strikeY, G, cache = new Map(), fontReady = false;
const tween = v => ({ v, from: v, to: v, t0: 0, dur: 0 });
const X = tween(0), Y = tween(0), F = tween(0);       // carriage column, paper roll, sheet feed
// The carriage slides past a fixed printing point. On narrow screens it travels
// only part of the way (G.travel < 1) and the printing point covers the rest.
const slide = () => -G.travel * (X.v + .5 - doc.cols / 2) * cw;
const hitX = () => G.cx + (1 - G.travel) * (X.v + .5 - doc.cols / 2) * cw;
function go(t, to, dur, delay = 0) {
  if (calm.matches) dur = delay = 0;
  t.from = t.v; t.to = to; t.t0 = performance.now() + delay; t.dur = dur;
  if (!dur) t.v = to;
  wake();
}
function step(t, now) {
  if (t.v === t.to) return false;
  const k = t.dur ? Math.min(1, Math.max(0, (now - t.t0) / t.dur)) : 1;
  t.v = k === 1 ? t.to : t.from + (t.to - t.from) * (t.ease ? t.ease(k) : 1 - (1 - k) ** 3);
  return t.v !== t.to;
}
X.ease = k => k * k * (3 - 2 * k);
let raf = 0, busy = false;
function wake() { if (!raf) raf = requestAnimationFrame(frame); }
function frame(now) {
  raf = 0;
  const a = step(X, now), b = step(Y, now), c = step(F, now);
  bars = bars.filter(m => now - m.t0 < 125);
  draw(now);
  if (a || b || c || bars.length) wake();
}
function layout() {
  const w = innerWidth, vh = innerHeight, k = Math.min(w * .092, vh * .069, 78);
  document.body.style.setProperty('--k', k + 'px');
  document.body.classList.toggle('wide', w > k * 12);
  const h = stage.clientHeight, d = Math.min(3, devicePixelRatio || 1);
  if (!w || !h) return;
  if (w !== W || d !== dpr) cache.clear();
  W = w; H = h; dpr = d;
  canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
  const sheet = Math.max(k * 10, Math.min(w * .56, 480)), chars = doc.cols + 2 * margin(doc), old = cw;
  cw = sheet / chars; if (cw !== old) cache.clear();
  const D = Math.max(k * 1.5, Math.min(k * 3.2, H * .29)), P = Math.min(k * 1.1, H * .14), MW = Math.min(w - 4, k * 11.6), cx = w / 2;
  const deck = H - D, pc = deck - P * .62, by = deck + k * .12, r = Math.min(k * .92, (D - k * .55) * .42);
  strikeY = pc + cw * .1;
  const box = kb.getBoundingClientRect(), shown = box.height > 0;
  const keys = shown ? [...kb.querySelectorAll('.key')].map(b => { const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }) : [];
  const foot = $('#tools').getBoundingClientRect().top;
  G = { W, H, k, cw, cx, half: sheet / 2, sheet, pc, P, deck, D, MW, by, rx: Math.min(k * 2.95, MW * .275), ry: D - k * (shown ? 1 : 1.35), spoolR: r, spoolX: MW / 2 - k * .4 - r * 1.15, spoolY: deck + k * .16 + r * 1.1,
    bailY: strikeY - cw * (LINE + 1.35), full: foot - 2, travel: Math.min(1, ((w - sheet) / 2 + sheet * .1) / (doc.cols * cw / 2)),
    kb: shown && { x: cx - MW / 2 + k * .16, w: MW - k * .32, b: box.bottom, keys } };
  document.body.style.setProperty('--desk', Math.round(pc - P * .2) + 'px');
  $('#bed').innerHTML = Machine.bed(G); $('#carBack g').innerHTML = Machine.back(G); $('#carFront g').innerHTML = Machine.carriage(G);
  $('#chassis').innerHTML = Machine.chassis(G);
  const e = G.half + k * .3, [lv, up, dn] = $('#grips').children;
  const put = (b, x, y, bw, bh) => b.style.cssText = `left:${x}px;top:${y}px;width:${bw}px;height:${bh}px`;
  put(lv, -e - k * 1.2, pc - P * .6 - k * 1.8, k * 1.4, k * 1.7);
  put(up, -e - k * 1.1, pc - P * .6, k * 1.2, P * 1.2); put(dn, e - k * .1, pc - P * .6, k * 1.2, P * 1.2);
  X.v = X.to = doc.col; Y.v = Y.to = doc.row; F.v = F.to = 0;
  draw(performance.now());
}
function draw(now) {
  if (!G) return;
  const g = ctx, d = dpr, lh = cw * LINE, sx = slide(), left = G.cx - G.half + sx;
  const oy = strikeY - Y.v * lh + F.v;                 // baseline of row 0
  const top = Math.max(-20, oy - TOP * lh), bot = G.pc + G.P * .42 + Math.min(0, F.v);
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
  if (bot > top) {
    g.save(); g.shadowColor = 'rgba(25,15,5,.5)'; g.shadowBlur = 16 * d; g.shadowOffsetY = 5 * d; g.shadowOffsetX = 4 * d;
    g.fillStyle = '#eee9df'; g.fillRect(left, top, G.sheet, bot - top); g.restore();
    g.save(); g.beginPath(); g.rect(left, top, G.sheet, bot - top); g.clip();
    g.translate(left, 0); Paper.fill(g, 0, top, G.sheet, bot - top, oy, .4); 
    if (fontReady) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      const r0 = Math.max(0, Math.floor((-oy) / lh) - 1), r1 = Math.min(doc.rows.length - 1, Math.ceil((bot - oy) / lh) + 1);
      for (let r = r0; r <= r1; r++) for (const m of doc.rows[r] || []) Paper.mark(g, cache, m, (left + (margin(doc) + m.c + .5) * cw) * d, (r * lh + oy) * d, cw * d);
      g.setTransform(d, 0, 0, d, 0, 0);
      g.translate(left, 0);
    }
    // the sheet leans back, then bends over the roller
    const q = g.createLinearGradient(0, G.pc - G.P * 1.1, 0, G.pc + G.P * .42);
    q.addColorStop(0, 'rgba(60,40,15,0)'); q.addColorStop(.3, 'rgba(60,40,15,.13)'); q.addColorStop(.5, 'rgba(255,255,255,.16)'); q.addColorStop(.72, 'rgba(60,40,15,.06)'); q.addColorStop(1, 'rgba(35,20,5,.6)');
    g.fillStyle = q; g.fillRect(0, G.pc - G.P * 1.1, G.sheet, G.P * 1.6);
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(0, top, G.sheet, 1);
    g.restore();
  }
  const t = `translate(${(G.cx + sx).toFixed(2)}px,0)`;
  $('#carBack g').style.transform = $('#carFront g').style.transform = $('#grips').style.transform = t;
  // typebars: fast up, slower fall back into the basket
  const swing = bars.map(m => { const u = Math.max(0, now - m.t0); return { i: m.i, p: u < 26 ? .35 + .65 * u / 26 : u < 42 ? 1 : Math.max(0, 1 - ((u - 42) / 83) ** 1.4) }; });
  const lift = swing.length ? Math.max(...swing.map(m => m.p)) : 0;
  $('#moving').innerHTML = Machine.moving(G, { x: hitX(), y: strikeY, lift, turn, bars: swing });
}

/* ---------- the machine ---------- */
const pan = () => doc.col / doc.cols * 2 - 1;
const buzz = n => { if (navigator.vibrate) try { navigator.vibrate(n); } catch (e) {} };
function swing(ch) {
  turn = (turn + 9) % 360;
  if (!calm.matches) bars.push({ i: ch.toLowerCase().codePointAt(0) * 17 % Machine.BARS, t0: performance.now() });
  wake();
}
function after() {
  persist(); wake();
}
function moveTo(col, dur, delay) { doc.col = col; go(X, col, dur, delay); }
function roll(row) { if (Y.to !== row || Y.v !== row) go(Y, row, 130); doc.row = row; }

function carriageReturn() {
  const dur = .1 + .3 * doc.col / doc.cols;
  if (doc.col > 1) Sound.zip(dur); else Sound.play('thud', { pan: -.8, gain: .7 });
  Sound.play('feed', { delay: .02 });
  roll(doc.row + 1); moveTo(0, dur * 1000);
  const lv = $('#lever'); lv.classList.add('pull'); setTimeout(() => lv.classList.remove('pull'), 90);
  buzz(14); after();
}
// Out of room in the middle of a word: carry the word down to the next line
function wrap() {
  const list = doc.rows[doc.row] || [], filled = new Set(live(doc.row).map(m => m.c));
  let c = doc.cols; while (c > 0 && filled.has(c - 1)) c--;
  const from = doc.row;
  carriageReturn();
  if (c > 0 && c < doc.cols && doc.cols - c < doc.cols * .6 && !live(doc.row).length) {
    const word = list.filter(m => m.c >= c);
    doc.rows[from] = list.filter(m => m.c < c);
    word.forEach(m => m.c -= c);
    (doc.rows[doc.row] = doc.rows[doc.row] || []).push(...word);
    moveTo(doc.cols - c, 90, 0); 
  }
}
function type(ch) {
  if (busy) return;
  if (ch === '\n') return carriageReturn();
  if (ch === ' ') {
    if (doc.col >= doc.cols) return carriageReturn();
    Sound.play('space', { pan: pan() }); buzz(6);
    roll(doc.row); moveTo(doc.col + 1, 45);
  } else {
    if (doc.col >= doc.cols) wrap();
    X.v = X.to = doc.col;
    while (doc.rows.length <= doc.row) doc.rows.push([]);
    doc.rows[doc.row].push({ c: doc.col, ch, red, s: Math.random() * 1e9 | 0 });
    Sound.play('key', { id: ch, pan: pan(), gain: '.,\'-:;`'.includes(ch) ? .8 : 1 }); buzz(9);
    swing(ch); roll(doc.row); moveTo(doc.col + 1, 45, 45);
  }
  if (doc.col === doc.cols - 5) Sound.play('bell', { delay: .05, pan: .5 });
  after();
}
function back() {
  if (busy) return;
  roll(doc.row);
  if (doc.col > 0) { moveTo(doc.col - 1, 50); Sound.play('back', { pan: pan() }); } else Sound.play('stop', { pan: -.8 });
  after();
}
function forward() { if (!busy && doc.col < doc.cols) { roll(doc.row); moveTo(doc.col + 1, 45); Sound.play('back', { pan: pan(), gain: .7 }); after(); } }
function rollBy(n) {
  if (busy) return;
  if (doc.row + n < 0) return Sound.play('stop');
  roll(doc.row + n); Sound.play('feed'); buzz(6); after();
}
// Correction ribbon: step back and lift the ink off, leaving a faint dent
function correct() {
  if (busy) return;
  if (doc.col === 0) {
    if (!doc.row) return Sound.play('stop', { pan: -.8 });
    roll(doc.row - 1); moveTo(rowEnd(doc.row), 220); Sound.play('feed'); return after();
  }
  const c = doc.col - 1, list = doc.rows[doc.row] || [], hit = list.filter(m => m.c === c && !m.gone);
  X.v = X.to = c; roll(doc.row); doc.col = c;
  if (hit.length) {
    const ghost = { ...hit[hit.length - 1], gone: true };
    doc.rows[doc.row] = list.filter(m => m.c !== c).concat(ghost);
    swing(hit[0].ch); Sound.play('key', { id: hit[0].ch, pan: pan(), gain: .55 });
  }
  Sound.play('back', { pan: pan() }); buzz(9); wake(); after();
}

const wait = ms => new Promise(r => setTimeout(r, calm.matches ? 0 : ms));
async function changeSheet(next, message, undo) {
  if (busy) return; busy = true; pasteQ = [];
  Sound.play('paper'); go(F, -H - 40, 330); await wait(350);
  previous = doc; doc = next; 
  const x = X.v; layout(); label(); X.v = x;
  F.v = (doc.row + TOP) * cw * LINE + G.P; go(X, doc.col, 250); go(F, 0, 420); await wait(430);
  busy = false; after(); toast(message, undo);
}
function newSheet() {
  if (!doc.rows.some(r => r.length)) return toast('This sheet is already blank');
  changeSheet({ cols: doc.cols, rows: [], row: 0, col: 0 }, 'New sheet', () => changeSheet(previous, 'Sheet restored'));
}
let toastT;
function toast(text, undo) {
  const t = $('#toast'), b = t.lastElementChild;
  t.firstElementChild.textContent = text; b.hidden = !undo; t.style.paddingRight = undo ? '' : '18px';
  b.onclick = () => { t.classList.remove('show'); undo(); };
  t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), undo ? 7000 : 2200);
}

// Change characters per line; lines that no longer fit are broken at a space
function resize(cols) {
  const rows = []; let row = doc.row, col = doc.col;
  doc.rows.forEach((list, r) => {
    let rest = list, cur = r === doc.row ? doc.col : -1;
    if (r === doc.row) row = rows.length;
    for (;;) {
      const used = new Set(rest.filter(m => !m.gone).map(m => m.c)), end = Math.max(-1, ...used) + 1;
      if (end <= cols) { rows.push(rest.filter(m => m.c < cols)); break; }
      let cut = cols; while (cut > 0 && used.has(cut)) cut--;
      cut = cut > 0 ? cut + (used.has(cut) ? 0 : 1) : cols;
      rows.push(rest.filter(m => m.c < cut && m.c < cols));
      rest = rest.filter(m => m.c >= cut).map(m => ({ ...m, c: m.c - cut }));
      if (cur >= cut) { cur -= cut; row = rows.length; }
    }
    if (r === doc.row) col = cur;
  });
  if (doc.row >= doc.rows.length) row = doc.row + rows.length - doc.rows.length;
  doc = { cols, rows, row, col: Math.min(cols, col) };
  cache.clear(); layout(); label(); after();
}
function label() {
  $('#bSize span').textContent = (SIZES.find(s => s[0] === doc.cols) || SIZES[0])[1];
  $('#bRibbon span').textContent = red ? 'Red' : 'Black';
  $('#bRibbon').toggleAttribute('data-red', red);
  $('#bSound').setAttribute('aria-pressed', Sound.enabled);
  $('#bKeys').setAttribute('aria-pressed', !document.body.classList.contains('nokeys'));
}

/* ---------- on-screen keyboard ---------- */
const svg = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const LAYOUT = [
  [...'1!|2@|3#|4$|5%|6+|7&|8*|9(|0)'.split('|')],
  [...'qwertyuiop'],
  [...'asdfghjkl', '\'"'],
  [{ act: 'shift', u: 1.5, html: svg('M12 4 4 12h4.500v7h7v-7H20z'), name: 'Shift' }, ...'zxcvbnm', { act: 'correct', u: 1.5, html: svg('M9 5h12v14H9l-6-7zM12.500 9.500l5 5m0-5-5 5'), name: 'Erase' }],
  [{ act: 'back', html: svg('M20 12H5m6-6-6 6 6 6'), name: 'Move back without erasing' }, ',;', '-_', { ch: ' ', u: 3.5, cls: 'space', html: '', name: 'Space' }, '.:', '/?', { act: 'enter', u: 1.5, html: svg('M20 6v7H5m5-5-5 5 5 5'), name: 'Return' }],
];
const byChar = {}, byAct = {}, kb = $('#keyboard');
for (const line of LAYOUT) {
  const row = document.createElement('div'); row.className = 'kr'; kb.append(row);
  for (const k of line) {
    const o = typeof k === 'string' ? { ch: k[0], up: k[1] || k.toUpperCase(), html: k[1] ? `<span>${k[1].replace('&', '&amp;')}</span><span>${k[0]}</span>` : k.toUpperCase(), two: k[1], name: k[1] ? `${k[0]}, shift ${k[1]}` : k.toUpperCase() } : k;
    const b = document.createElement('button');
    b.className = 'key ' + (o.cls || ''); b.tabIndex = -1; b.setAttribute('aria-label', o.name);
    b.style.setProperty('--u', o.u || 1); b.innerHTML = `<b class="${o.two ? 'two' : ''}">${o.html}</b>`; b.o = o;
    if (o.ch) { byChar[o.ch] = b; if (o.up) byChar[o.up] = b; } else byAct[o.act] = b;
    row.append(b);
  }
}
const shift = { once: false, lock: false, held: false, used: false, t: 0 };
function showShift() { const k = byAct.shift.classList; k.toggle('once', shift.once && !shift.lock); k.toggle('lock', shift.lock); }
function shiftDown() {
  const now = performance.now();
  Sound.play('shift', { gain: .7, pan: -.5 }); buzz(6);
  if (shift.lock) shift.lock = shift.once = false;
  else if (shift.once) { shift.lock = now - shift.t < 400; shift.once = shift.lock; }
  else shift.once = true;
  shift.t = now; shift.held = true; shift.used = false; showShift();
}
function press(o) {
  pasteQ = [];
  if (o.act === 'shift') return shiftDown();
  if (o.act === 'enter') return type('\n');
  if (o.act === 'correct') return correct();
  if (o.act === 'back') return back();
  type(shift.once && o.up ? o.up : o.ch);
  if (shift.held) shift.used = true; else if (shift.once && !shift.lock) { shift.once = false; showShift(); }
}
const held = new Map();
kb.addEventListener('pointerdown', e => {
  const b = e.target.closest('.key'); if (!b || e.button) return;
  e.preventDefault(); Sound.unlock();
  b.classList.add('down'); press(b.o);
  const h = { b }; held.set(e.pointerId, h);
  if (['correct', 'back'].includes(b.o.act) || b.o.ch === ' ') h.t = setTimeout(() => { h.i = setInterval(() => press(b.o), 95); }, 420);
});
function release(e) {
  const h = held.get(e.pointerId); if (!h) return;
  held.delete(e.pointerId); clearTimeout(h.t); clearInterval(h.i); h.b.classList.remove('down');
  Sound.unlock(); Sound.play('up', { gain: .6 });
  if (h.b.o.act === 'shift') { shift.held = false; if (shift.used && !shift.lock) { shift.once = false; showShift(); } }
}
addEventListener('pointerup', release); addEventListener('pointercancel', release);
kb.addEventListener('click', e => { const b = e.target.closest('.key'); if (b && e.detail === 0 && !e.pointerType) press(b.o); }); // assistive tech
addEventListener('contextmenu', e => { if (!e.target.closest('.prev')) e.preventDefault(); });

/* ---------- physical keyboard ---------- */
const down = new Map();
const flash = (code, b) => { if (b) { b.classList.add('down'); down.set(code, b); } };
addEventListener('keydown', e => {
  if ($('dialog[open]') || e.ctrlKey && !e.altKey || e.metaKey || e.isComposing) return;
  const k = e.key, onButton = document.activeElement !== document.body && document.activeElement.matches('button');
  if (onButton && (k === 'Enter' || k === ' ')) return;
  const acts = { Enter: () => type('\n'), Backspace: correct, ArrowLeft: back, ArrowRight: forward, ArrowUp: () => rollBy(-1), ArrowDown: () => rollBy(1) };
  if (k === 'Shift') { if (!e.repeat) { Sound.play('shift', { gain: .5, pan: -.5 }); flash(e.code, byAct.shift); } return; }
  if (acts[k]) {
    e.preventDefault(); if (k === 'Enter' && e.repeat) return;
    pasteQ = []; acts[k](); flash(e.code, byAct[{ Enter: 'enter', Backspace: 'correct', ArrowLeft: 'back' }[k]]);
  } else if ([...k].length === 1) {
    e.preventDefault(); if (e.repeat && !' .-_='.includes(k)) return;
    pasteQ = []; type(k); flash(e.code, byChar[k]);
  }
});
addEventListener('keyup', e => { const b = down.get(e.code); if (b) { b.classList.remove('down'); down.delete(e.code); Sound.play('up', { gain: .6 }); } });
addEventListener('blur', () => { down.forEach(b => b.classList.remove('down')); down.clear(); });

// Pasted text is typed out by the machine; any key stops it
let pasteQ = [], pasting = false;
addEventListener('paste', async e => {
  if ($('dialog[open]')) return;
  pasteQ = [...e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n').replace(/\t/g, '    ')].slice(0, 20000);
  if (pasting) return; pasting = true;
  while (pasteQ.length) { const c = pasteQ.shift(); type(c); if (c > ' ') Sound.play('up', { gain: .45, delay: .07 }); await new Promise(r => setTimeout(r, c === '\n' ? 380 : 60 + Math.random() * 45)); }
  pasting = false;
});

/* ---------- looking back over the page ---------- */
const clampY = y => Math.max(-1, Math.min(Math.max(doc.row, lastRow(doc)) + 1, y));
let drag;
const scrollTo = y => { if (!busy) { Y.v = Y.to = clampY(y); wake(); } };
canvas.addEventListener('pointerdown', e => { drag = { y: e.clientY, v: Y.v }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (drag) scrollTo(drag.v - (e.clientY - drag.y) / (cw * LINE)); });
canvas.addEventListener('pointerup', () => drag = null); canvas.addEventListener('pointercancel', () => drag = null);
canvas.addEventListener('wheel', e => { e.preventDefault(); scrollTo(Y.v + e.deltaY * (e.deltaMode ? 20 : 1) / (cw * LINE)); }, { passive: false });
$('#grips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pasteQ = []; b.blur(); if (b.dataset.act === 'return') type('\n'); else rollBy(b.dataset.act === 'up' ? -1 : 1); });

/* ---------- toolbar ---------- */
$('#tools').addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail) b.blur(); });
$('#bNew').onclick = newSheet;
$('#bRibbon').onclick = () => { red = !red; Sound.play('shift', { gain: .6 }); label(); persist(); };
$('#bSize').onclick = () => { if (busy) return; const i = SIZES.findIndex(s => s[0] === doc.cols); Sound.play('stop'); resize(SIZES[(i + 1) % SIZES.length][0]); };
$('#bSound').onclick = () => { Sound.enabled = !Sound.enabled; label(); persist(); Sound.play('key'); };
$('#bKeys').onclick = () => { document.body.classList.toggle('nokeys'); layout(); label(); persist(); };

/* ---------- picture ---------- */
function picture(crop) {
  const used = doc.rows.flatMap((r, i) => r.some(m => !m.gone) ? [i] : []);
  const first = crop && used.length ? used[0] : 0, last = used.length ? used[used.length - 1] : 0;
  let width = 1800;
  const measure = () => { const c = width / (doc.cols + 2 * margin(doc)), m = margin(doc) * c; const h = (last - first) * c * LINE + 2 * m + c * 1.1; return [c, m, crop ? h : Math.max(h, width * 11 / 8.5)]; };
  let [c, m, h] = measure();
  const shrink = Math.min(1, Math.sqrt(15e6 / (width * h)), 16000 / h);
  if (shrink < 1) { width = Math.floor(width * shrink); [c, m, h] = measure(); } // stay inside iOS canvas limits
  const cv = Paper.mk(width, Math.round(h)), g = cv.getContext('2d', { alpha: false }), store = new Map();
  Paper.fill(g, 0, 0, width, cv.height, 0, 1.35);
  for (let r = first; r <= last; r++) for (const k of doc.rows[r] || []) Paper.mark(g, store, k, (margin(doc) + k.c + .5) * c, m + c * 1.1 + (r - first) * c * LINE, c);
  return new Promise(ok => cv.toBlob(ok, 'image/png'));
}
let url, file;
async function preview(crop) {
  document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.crop === '1') === crop));
  const blob = await picture(crop);
  if (!blob) { $('#dlg').close(); return toast('Could not make the picture'); }
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(blob); $('#prev').src = url; $('#dSave').href = url;
  file = new File([blob], 'typewriter.png', { type: 'image/png' });
  $('#dShare').hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
}
$('#bSave').onclick = async () => {
  if (busy) return;
  if (lastRow(doc) < 0) return toast('Type something first');
  pasteQ = []; await document.fonts.ready; await preview(true); 
  if (!$('#dlg').open) { $('#dlg').showModal(); $('#dSave').focus({ focusVisible: false }); }
};
$('.seg').onclick = e => { const b = e.target.closest('button'); if (b) preview(b.dataset.crop === '1'); };
$('#dClose').onclick = () => $('#dlg').close();
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === e.currentTarget) { const r = e.currentTarget.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) e.currentTarget.close(); } });
for (const d of document.querySelectorAll('dialog')) d.addEventListener('close', () => document.activeElement.blur());
$('#dShare').onclick = () => navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') toast('Sharing failed. Use Save PNG'); });

/* ---------- start ---------- */
label(); layout(); after();
new ResizeObserver(layout).observe(stage); addEventListener('resize', layout);
document.fonts.load('40px Elite').catch(() => {}).then(() => { fontReady = true; cache.clear(); wake(); });

/* ---------- install as an app ---------- */
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// iPhone and iPad have no install prompt, only the Share menu. iPads report themselves as Macs.
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
let offer;
function showInstall(v) { if ($('#bInstall').hidden === v) { $('#bInstall').hidden = !v; layout(); } }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; showInstall(true); });
addEventListener('appinstalled', () => { offer = null; showInstall(false); toast('Typewriter is installed'); });
if (ios && !installed) showInstall(true);
$('#bInstall').onclick = async () => {
  if (!offer) { pasteQ = []; return $('#how').showModal(); }
  const e = offer; offer = null;
  e.prompt(); await e.userChoice; showInstall(false); // a prompt works once; the browser sends a new one if it was dismissed
};
$('#hClose').onclick = () => $('#how').close();
