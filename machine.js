'use strict';
// Draws the typewriter itself as SVG, sized from the geometry worked out in app.js.
// G: {W, H, full, k, cx, half, pc, P, deck, D, MW, rx, ry, by, spoolR, spoolX, spoolY, bailY, kb}
const Machine = (() => {
  const BARS = 44, f = n => n.toFixed(1);
  const grad = (id, stops, dir = 'x2="0" y2="1"') => `<linearGradient id="${id}" x1="0" y1="0" ${dir}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const rect = (x, y, w, h, r, fill, more = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(Math.max(0, w))}" height="${f(Math.max(0, h))}" rx="${f(r)}" fill="${fill}" ${more}/>`;
  const STEEL = [[0, '#6d7174'], [.18, '#f4f5f5'], [.4, '#b4b8ba'], [.7, '#6b7073'], [.9, '#a9adaf'], [1, '#3f4346']];

  // Behind the sheet: paper table and rubber platen. Drawn around x = 0 and moved with the carriage.
  function back(G) {
    const { k, half: h, pc, P } = G, top = pc - P * .5 - k * 1.55, w = h + k * .3;
    return `<defs>${grad('tb', [[0, '#4a4a4b'], [.06, '#1d1d1e'], [.6, '#101011'], [1, '#050505']])}
      ${grad('pl', [[0, '#0b0b0c'], [.16, '#3c3d3f'], [.3, '#5a5c5e'], [.42, '#333436'], [.75, '#151516'], [1, '#040404']])}</defs>
      ${rect(-w, top, w * 2, pc - top, k * .35, 'url(#tb)')}
      ${rect(-w + k * .1, top + k * .1, w * 2 - k * .2, pc - top, k * .27, 'none', 'stroke="#c39a4a" stroke-width="1" opacity=".75"')}
      ${rect(-h - k * .32, pc - P / 2, h * 2 + k * .64, P, P * .08, 'url(#pl)')}`;
  }

  // Fixed bed the carriage rides on
  function bed(G) {
    const { k, cx, pc, P, MW, deck } = G, w = MW / 2 - k * .5, y = pc - P * .3;
    return `<defs>${grad('bd', [[0, '#3b3c3e'], [.2, '#161617'], [1, '#060606']])}${grad('st3', STEEL)}</defs>${rect(cx - w, y, w * 2, deck - y + k, k * .2, 'url(#bd)')}${rect(cx - w - k * .25, pc + P * .44, w * 2 + k * .5, Math.max(3, k * .13), 1, 'url(#st3)')}`;
  }

  // In front of the sheet: bail, end plates, knobs, return lever
  function carriage(G) {
    const { k, half: h, pc, P, bailY: b, cw } = G, e = h + k * .3, rod = Math.max(1.5, cw * .15);
    const knob = s => {
      const x = s < 0 ? -e - k * .98 : e + k * .38, w = k * .6, H = P * .98; let ridges = '';
      for (let i = 1; i < 9; i++) { const y = pc - H / 2 * Math.cos(i / 9 * Math.PI); ridges += `<path d="M${f(x + 2)} ${f(y)}h${f(w - 4)}" stroke="#000" stroke-width="1.3" opacity=".6"/>`; }
      return rect(s < 0 ? x + w - 1 : e, pc - P * .14, k * .4, P * .28, 1, 'url(#st)') + rect(x, pc - H / 2, w, H, k * .12, 'url(#kn)') + ridges + rect(s < 0 ? x : x + w - k * .1, pc - H / 2, k * .1, H, k * .05, 'url(#st)');
    };
    const plate = s => rect(s < 0 ? -e - k * .12 : e - k * .24, pc - P * .82, k * .36, P * 1.6, k * .12, 'url(#tb2)', 'stroke="#6a6b6d" stroke-width=".8"') +
      `<circle cx="${f(s * (e - k * .06))}" cy="${f(pc)}" r="${f(k * .1)}" fill="url(#st)"/><circle cx="${f(s * (e - k * .06))}" cy="${f(pc - P * .58)}" r="${f(k * .06)}" fill="url(#st)"/>`;
    const lx = -e + k * .06, ly = pc - P * .6;
    const lever = `M${f(lx)} ${f(ly)}C${f(lx - k * .1)} ${f(ly - k * .9)} ${f(lx - k * .3)} ${f(ly - k * 1.25)} ${f(lx - k * .95)} ${f(ly - k * 1.45)}`;
    const roller = s => rect(s * h * .915 - h * .05, b - cw * .42, h * .1, cw * .84, cw * .2, 'url(#pl2)') ;
    return `<defs>${grad('st', STEEL)}${grad('kn', [[0, '#19191a'], [.25, '#6a6b6c'], [.45, '#2b2b2c'], [1, '#050505']])}${grad('tb2', [[0, '#58595b'], [.12, '#1f1f20'], [1, '#080808']])}${grad('pl2', [[0, '#222'], [.35, '#6c6c6c'], [1, '#0a0a0a']])}</defs>
      <path d="M${f(-e)} ${f(b + rod * 1.6)}H${f(e)}" stroke="#3a2a10" stroke-width="${f(rod)}" opacity=".1"/>
      ${rect(-e, b - rod / 2, e * 2, rod, rod / 2, 'url(#st)')}${roller(-1)}${roller(1)}
      <path d="M${f(-e + k * .05)} ${f(b)}V${f(pc - P * .4)}M${f(e - k * .05)} ${f(b)}V${f(pc - P * .4)}" stroke="#8d9194" stroke-width="${f(Math.max(2, k * .07))}"/>
      ${rect(-e, pc + P * .4, e * 2, k * .2, 1, 'url(#tb2)')}${rect(-e, pc + P * .4, e * 2, k * .06, 1, 'url(#st)')}${knob(-1)}${knob(1)}${plate(-1)}${plate(1)}
      <g id="lever" style="transform-origin:${f(lx)}px ${f(ly)}px" fill="none" stroke-linecap="round">
        <path d="${lever}" stroke="#4b4f52" stroke-width="${f(k * .2)}"/><path d="${lever}" stroke="#d9dcdd" stroke-width="${f(k * .13)}"/><path d="${lever}" stroke="#fff" stroke-width="${f(k * .04)}"/>
        <circle cx="${f(lx)}" cy="${f(ly)}" r="${f(k * .16)}" fill="url(#st)" stroke="#333" stroke-width=".6"/></g>`;
  }

  // Resting typebar i: slug end and pivot end, on two arcs around the printing point
  function bar(G, i, r) {
    const a = (7 + 166 * i / (BARS - 1)) * Math.PI / 180;
    return [G.cx + Math.cos(a) * G.rx * r, G.by + Math.sin(a) * G.ry * r];
  }

  function chassis(G) {
    const { k, cx, deck, D, MW, H, full, rx, ry, by, kb } = G, bw = MW / 2, dw = bw - k * .22, bottom = full;
    const r = Math.min(k * .8, D * .4), L = cx - dw, R = cx + dw, l = cx - bw, q = cx + bw, yk = H - k * .1;
    const r2 = k * .3, shape = !kb ? `M${f(L)} ${f(deck + r)}Q${f(L)} ${f(deck)} ${f(L + r)} ${f(deck)}H${f(R - r)}Q${f(R)} ${f(deck)} ${f(R)} ${f(deck + r)}V${f(bottom - r2)}Q${f(R)} ${f(bottom)} ${f(R - r2)} ${f(bottom)}H${f(L + r2)}Q${f(L)} ${f(bottom)} ${f(L)} ${f(bottom - r2)}Z` : `M${f(L)} ${f(deck + r)}Q${f(L)} ${f(deck)} ${f(L + r)} ${f(deck)}H${f(R - r)}Q${f(R)} ${f(deck)} ${f(R)} ${f(deck + r)}V${f(yk - k * .5)}C${f(R)} ${f(yk)} ${f(q)} ${f(yk - k * .2)} ${f(q)} ${f(yk + k * .4)}V${f(bottom - k * .3)}Q${f(q)} ${f(bottom)} ${f(q - k * .3)} ${f(bottom)}H${f(l + k * .3)}Q${f(l)} ${f(bottom)} ${f(l)} ${f(bottom - k * .3)}V${f(yk + k * .4)}C${f(l)} ${f(yk - k * .2)} ${f(L)} ${f(yk)} ${f(L)} ${f(yk - k * .5)}Z`;
    const bowl = s => `M${f(cx - rx * s)} ${f(by)}A${f(rx * s)} ${f(ry * s)} 0 0 0 ${f(cx + rx * s)} ${f(by)}Z`;
    let bars = '', slugs = '';
    for (let i = 0; i < BARS; i++) {
      const [x1, y1] = bar(G, i, .4), [x2, y2] = bar(G, i, .9), [x3, y3] = bar(G, i, .8), a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      bars += `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
      slugs += `<rect x="${f(-k * .1)}" y="${f(-k * .055)}" width="${f(k * .22)}" height="${f(k * .11)}" rx="1" transform="translate(${f((x2 + x3) / 2)} ${f((y2 + y3) / 2)}) rotate(${f(a)})"/>`;
    }
    const spool = s => {
      const x = cx + s * G.spoolX, y = G.spoolY, R = G.spoolR;
      return `<circle cx="${f(x)}" cy="${f(y + R * .08)}" r="${f(R * 1.12)}" fill="#000"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(R * 1.05)}" fill="#070707" stroke="#5d5f61" stroke-width="1"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(R * .86)}" fill="#1b1a1a" stroke="#322f2e" stroke-width="${f(R * .05)}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(R * .74)}" fill="none" stroke="#34302f" stroke-width="1"/>`;
    };
    // levers running from each key up under the type basket
    let levers = '', well = '';
    if (kb) {
      const x = kb.x, w = kb.w;
      well = rect(x, H, w, kb.b - H, k * .4, 'url(#well)', 'stroke="#000" stroke-width="2"') + rect(x - 1.5, H - 1.5, w + 3, kb.b - H + 3, k * .43, 'none', 'stroke="#6b6b6c" stroke-width=".8"');
      for (const [kx, ky] of kb.keys) levers += `M${f(kx)} ${f(ky)}V${f(H + 2)}`;
    }
    const strip = (kb ? k * .05 : k * -.15) + by + ry + (H - by - ry) / 2, fs = Math.min(k * .46, (H - by - ry) * .8);
    return `<defs>${grad('en', [[0, '#5b5c5e'], [.025, '#2c2c2e'], [.12, '#171718'], [.4, '#0e0e0f'], [1, '#1b1b1c']])}
      ${grad('well', [[0, '#000'], [.25, '#121110'], [1, '#1d1b19']])}${grad('st2', STEEL)}${grad('gold', [[0, '#f3dc9b'], [.5, '#c79a45'], [1, '#e6c67a']])}
      ${grad('sh', [[0, 'rgba(255,255,255,.34)'], [1, 'rgba(255,255,255,0)']])}
      <radialGradient id="bo" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#000"/><stop offset=".8" stop-color="#151413"/><stop offset="1" stop-color="#000"/></radialGradient></defs>
      <ellipse cx="${f(cx)}" cy="${f(bottom - 1)}" rx="${f(bw * 1.03)}" ry="${f(k * .3)}" fill="#000" opacity=".5" style="filter:blur(${f(k * .12)}px)"/>
      <path d="${shape}" fill="url(#en)" stroke="#000" stroke-width="1"/>
      <path d="M${f(L + 3)} ${f(H - k * .8)}V${f(deck + r)}Q${f(L + 3)} ${f(deck + 3)} ${f(L + r)} ${f(deck + 3)}H${f(R - r)}Q${f(R - 3)} ${f(deck + 3)} ${f(R - 3)} ${f(deck + r)}V${f(H - k * .8)}" fill="none" stroke="#fff" stroke-width="1.6" opacity=".4" style="filter:blur(.7px)"/>
      ${rect(L + k * .16, deck + r, k * .22, (H - deck - r) * .7, k * .11, 'url(#sh)', 'opacity=".7"')}${rect(R - k * .38, deck + r, k * .22, (H - deck - r) * .7, k * .11, 'url(#sh)', 'opacity=".7"')}
      ${spool(-1)}${spool(1)}
      <path d="${bowl(1.06)}" fill="url(#st2)"/><path d="${bowl(1.02)}" fill="url(#bo)"/>
      <path d="${bars}" stroke="#000" stroke-width="${f(k * .1)}"/><path d="${bars}" stroke="#85898b" stroke-width="${f(k * .045)}"/>
      <g fill="#c9cccd" stroke="#2a2b2c" stroke-width=".6">${slugs}</g>
      <path d="${bowl(.42)}" fill="url(#st2)" stroke="#222" stroke-width="1"/><path d="${bowl(.3)}" fill="#0a0a0a"/>
      <path d="M${f(cx - rx * 1.1)} ${f(by + ry * .5)}C${f(cx - rx)} ${f(by + ry * 1.13)} ${f(cx - rx * .5)} ${f(by + ry * 1.11)} ${f(cx)} ${f(by + ry * 1.11)}S${f(cx + rx)} ${f(by + ry * 1.13)} ${f(cx + rx * 1.1)} ${f(by + ry * .5)}" fill="none" stroke="url(#gold)" stroke-width="1" opacity=".8"/>
      <text x="${f(cx)}" y="${f(strip + fs * .42)}" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-style="italic" font-weight="700" letter-spacing="${f(fs * .06)}" font-size="${f(fs)}" fill="url(#gold)">Typewriter</text>
      ${well}<path d="${levers}" stroke="#000" stroke-width="${f(k * .15)}"/><path d="${levers}" stroke="#7d8183" stroke-width="${f(k * .07)}"/>
      <path d="M${f(l + k * .35)} ${f(bottom - k * .17)}H${f(q - k * .35)}" stroke="url(#gold)" stroke-width="1.2" opacity=".85"/><path d="M${f(l + k * .35)} ${f(bottom - k * .17)}h${f(MW - k * .7)}" stroke="#d3ab59" stroke-width="1" opacity=".8"/>`;
  }

  // Moving parts: ribbon, ribbon guide, spool hubs and the typebar in flight
  function moving(G, s) { // s: {x, y, lift 0..1, turn, red, bars:[{i, p 0..1}]}
    const { k, cx, spoolX, spoolY, spoolR: R, cw } = G, h = Math.max(5, k * .24), y = s.y + cw * .38 - s.lift * cw * 1.25;
    const g = Math.max(cw * .95, k * .3); let o = '';
    const band = (d0, d1, col) => {
      const sy = spoolY - R * .8, L = cx - spoolX, Q = cx + spoolX;
      return `<path fill="${col}" d="M${f(L)} ${f(sy + h * d0)}L${f(s.x - g)} ${f(y + h * d0)}H${f(s.x + g)}L${f(Q)} ${f(sy + h * d0)}V${f(sy + h * d1)}L${f(s.x + g)} ${f(y + h * d1)}H${f(s.x - g)}L${f(L)} ${f(sy + h * d1)}Z"/>`;
    };
    o += band(-.04, 1.1, '#000') + band(0, .5, '#262425') + band(.5, 1, '#8e1f18') + band(0, .1, '#565252');
    for (const d of [-1, 1]) {
      const x = cx + d * spoolX;
      o += `<g transform="translate(${f(x)} ${f(spoolY)}) rotate(${f(s.turn)})"><circle r="${f(R * .62)}" fill="#a9adaf" stroke="#3b3d3f"/><circle r="${f(R * .54)}" fill="#d5d8d9"/>`;
      for (let i = 0; i < 3; i++) o += `<ellipse cx="0" cy="${f(-R * .33)}" rx="${f(R * .15)}" ry="${f(R * .12)}" fill="#1a1a1a" transform="rotate(${i * 120})"/>`;
      o += `<circle r="${f(R * .15)}" fill="#6f7375" stroke="#222"/><path d="M${f(-R * .1)} 0H${f(R * .1)}" stroke="#111" stroke-width="1.4"/></g>`;
    }
    // guide: two prongs either side of the printing point
    const t = y - h * .15, b = G.by + G.ry * .34;
    for (const d of [-1, 1]) o += `<path d="M${f(s.x + d * g)} ${f(t)}V${f(y + h * 1.3)}L${f(cx + (s.x - cx) * .6 + d * g * .5)} ${f(b)}" fill="none" stroke="#33373a" stroke-width="${f(k * .13)}" stroke-linejoin="round" stroke-linecap="round"/><path d="M${f(s.x + d * g)} ${f(t)}V${f(y + h * 1.3)}L${f(cx + (s.x - cx) * .6 + d * g * .5)} ${f(b)}" fill="none" stroke="#d4d7d8" stroke-width="${f(k * .07)}" stroke-linejoin="round" stroke-linecap="round"/>`;
    for (const m of s.bars) {
      const [px, py] = bar(G, m.i, .4), [rx, ry] = bar(G, m.i, .9), tx = rx + (s.x - rx) * m.p, ty = ry + (s.y - cw * .45 - ry) * m.p, a = Math.atan2(ty - py, tx - px) * 180 / Math.PI, z = 1 + .5 * Math.sin(m.p * Math.PI);
      o += `<path d="M${f(px)} ${f(py)}L${f(tx)} ${f(ty)}" stroke="#1b1c1d" stroke-width="${f(k * .15 * z)}"/><path d="M${f(px)} ${f(py)}L${f(tx)} ${f(ty)}" stroke="#c6cacc" stroke-width="${f(k * .085 * z)}"/>
        <rect x="${f(-k * .16)}" y="${f(-k * .13)}" width="${f(k * .3)}" height="${f(k * .26)}" rx="2" fill="#e4e6e7" stroke="#2c2e2f" transform="translate(${f(tx)} ${f(ty)}) rotate(${f(a)}) scale(${f(z)})"/>`;
    }
    return o;
  }
  return { bed, back, carriage, chassis, moving, BARS };
})();
