'use strict';
// Paper texture and inked glyphs, used by both the screen and the exported picture.
const Paper = (() => {
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // Tileable smooth noise lattice
  const N = 64, r0 = rng(7), lat = Float32Array.from({ length: N * N }, r0);
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = xi & N - 1, b = xi + 1 & N - 1, c = (yi & N - 1) * N, d = (yi + 1 & N - 1) * N;
    return (lat[c + a] * (1 - u) + lat[c + b] * u) * (1 - v) + (lat[d + a] * (1 - u) + lat[d + b] * u) * v;
  }

  let tile;
  function texture() {
    if (tile) return tile;
    const S = 1024, r = rng(42), c = tile = mk(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), p = im.data;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i += 4) {
      const n = (noise(x / 64, y / 64) - .5) * 5 + (noise(x / 8, y / 8) - .5) * 5 + (r() - .5) * 9;
      p[i] = 238 + n; p[i + 1] = 233 + n; p[i + 2] = 223 + n; p[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    g.lineCap = 'round';
    // draw something at x,y repeated over the edges so the tile is seamless
    const wrap = (x, y, m, f) => { for (const dx of [0, x < m ? S : x > S - m ? -S : 0]) for (const dy of [0, y < m ? S : y > S - m ? -S : 0]) { g.save(); g.translate(x + dx, y + dy); f(); g.restore(); if (!(y < m || y > S - m)) break; } };
    const fibre = (n, len, w, dark, light) => {
      for (let i = 0; i < n; i++) {
        const x = r() * S, y = r() * S, a = r() * 6.28, l = len * (.4 + r()), b = (r() - .5) * l * .9;
        g.lineWidth = w;
        const path = o => { g.beginPath(); g.moveTo(o, o); g.quadraticCurveTo(Math.cos(a) * l / 2 - Math.sin(a) * b + o, Math.sin(a) * l / 2 + Math.cos(a) * b + o, Math.cos(a) * l + o, Math.sin(a) * l + o); g.stroke(); };
        g.beginPath();
        const f = () => { g.strokeStyle = light; path(-.8); g.strokeStyle = dark; path(0); };
        if (x > 30 && x < S - 30 && y > 30 && y < S - 30) { g.setTransform(1, 0, 0, 1, x, y); f(); g.setTransform(1, 0, 0, 1, 0, 0); } else wrap(x, y, 30, f);
      }
    };
    fibre(9000, 9, .8, 'rgba(120,105,80,.13)', 'rgba(255,255,255,.4)');
    fibre(500, 15, .7, 'rgba(110,90,60,.22)', 'rgba(255,255,255,.3)');
    fibre(45, 18, .8, 'rgba(185,120,50,.4)', 'rgba(255,255,255,0)');
    const speck = (n, col, max) => {
      for (let i = 0; i < n; i++) {
        const s = .7 + Math.pow(r(), 4) * max, k = 5 + Math.floor(r() * 4), pts = Array.from({ length: k }, (_, j) => { const a = j / k * 6.28, q = s * (.35 + r() * .9); return [Math.cos(a) * q * 1.25, Math.sin(a) * q * .8]; }), rot = r() * 6.28, al = .5 + r() * .45;
        wrap(r() * S, r() * S, 12, () => { g.rotate(rot); g.globalAlpha = al; g.fillStyle = col; g.beginPath(); pts.forEach(q => g.lineTo(...q)); g.fill(); });
      }
    };
    speck(110, '#2c2620', 3.4); speck(80, '#9a6426', 3);
    return c;
  }
  // Fill a rectangle with paper; oy scrolls the texture, k scales it
  function fill(g, x, y, w, h, oy, k) {
    const p = g.createPattern(texture(), 'repeat');
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(0, oy); g.scale(k, k);
    g.fillStyle = p; g.fillRect(x / k, (y - oy) / k, w / k, h / k); g.restore();
  }

  const VARIANTS = 6;
  // One worn, unevenly inked impression of a character
  function impression(ch, v, red, cw) {
    const w = Math.ceil(cw * 2), h = Math.ceil(cw * 2.8), c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.font = `${cw * 1.72}px Elite`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText(ch, w / 2, h * .66);
    const im = g.getImageData(0, 0, w, h), p = im.data, n = w * h, a = new Float32Array(n);
    for (let i = 0; i < n; i++) a[i] = p[i * 4 + 3] / 255;
    // blurred copy tells how deep inside a stroke we are
    const rad = Math.max(1, Math.round(cw * .055)), t = new Float32Array(n), b = new Float32Array(n), q = 2 * rad + 1;
    for (let y = 0; y < h; y++) for (let x = 0, s = 0; x < w + rad; x++) { if (x < w) s += a[y * w + x]; if (x >= q) s -= a[y * w + x - q]; if (x >= rad) t[y * w + x - rad] = s / q; }
    for (let x = 0; x < w; x++) for (let y = 0, s = 0; y < h + rad; y++) { if (y < h) s += t[y * w + x]; if (y >= q) s -= t[(y - q) * w + x]; if (y >= rad) b[(y - rad) * w + x] = s / q; }
    // clogged type: find closed counters by flooding from outside
    let open = null;
    if (v === 0) {
      open = new Uint8Array(n); const st = [0]; open[0] = 1;
      while (st.length) { const i = st.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !open[j] && a[j] < .5) { open[j] = 1; st.push(j); } }
    }
    const seed = ch.codePointAt(0) * 7.3 + v * 31.7, ang = seed, s = 1 / cw, [R, G, B] = red ? [158, 30, 24] : [34, 32, 30];
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      let al = 0;
      if (a[i] > 0) {
        const nx = x * s, ny = y * s;
        const blot = noise(nx * 4.5 + seed, ny * 4.5), fine = noise(nx * 17 + seed, ny * 17 + 9), weave = Math.sin((nx + ny) * 48) * Math.sin((nx - ny) * 48);
        const press = (nx - 1) * Math.cos(ang) + (ny - 1.5) * Math.sin(ang); // uneven pressure
        const edge = 1 - Math.min(1, b[i]);
        let k = .74 + edge * .55 + (blot - .5) * .7 + (fine - .5) * .55 + weave * .07 + press * .28;
        if (blot * .5 + fine * .5 < .27) k *= .5;
        al = a[i] * Math.max(.12, Math.min(.96, k));
      }
      if (open && !open[i]) al = Math.max(al, (1 - a[i]) * (((x + y) * s * 9 % 1) < .5 ? .5 : .34));
      p[i * 4] = R; p[i * 4 + 1] = G; p[i * 4 + 2] = B; p[i * 4 + 3] = al * 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  // Draw a typed mark m={c:col,ch,red,s:seed,gone} centred on x with its baseline at y
  function mark(g, cache, m, x, y, cw) {
    const r = rng(m.s), v = Math.floor(r() * VARIANTS), key = m.ch + v + (m.red ? 'r' : 'k');
    let c = cache.get(key);
    if (!c) cache.set(key, c = impression(m.ch, v, m.red, cw));
    g.save();
    g.globalAlpha = m.gone ? .075 : .8 + r() * .2;
    g.translate(x + (r() - .5) * cw * .07, y + (r() - .5) * cw * .09);
    g.rotate((r() - .5) * .035);
    g.drawImage(c, -c.width / 2, -c.height * .66);
    g.restore();
  }
  return { fill, mark, mk };
})();
