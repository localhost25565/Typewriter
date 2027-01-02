'use strict';
// Real typewriter recordings (sounds/typewriter.wav), cut into the separate events of a
// keystroke: the strike, the key coming back up, single ratchet ticks and the bell.
// Everything else the machine does is assembled from those pieces.
const Sound = (() => {
  const SR = 32000;
  // [first sample, length] of each piece in the file
  const CUTS = {
    hit: [[0, 4160], [4160, 4096], [8256, 4576], [12832, 4256], [17088, 4416]],
    up: [[21504, 4960], [26464, 4160], [30624, 3616], [34240, 3264], [37504, 3840]],
    tick: [[41344, 1024], [42368, 1312], [43680, 928], [44608, 1088]],
    bell: [[45696, 32912]],
  };
  let ac, out, pcm, cut, bank, loading, on = true;
  const last = {};
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // The file is plain 16-bit WAV, so it is read directly: no decoder, no delay
  function load() {
    if (pcm || loading) return;
    loading = fetch('sounds/typewriter.wav').then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); })
      .then(b => { pcm = Float32Array.from(new Int16Array(b, 44), v => v / 32768); if (ac) build(); })
      .catch(() => {}).then(() => { loading = null; });
  }

  // Mix a recorded piece into d. A rate below 1 is lower and slower, like a heavier part;
  // lp (0..1) dulls it, like a part deeper inside the machine.
  function add(d, src, at, gain, rate = 1, lp = 1) {
    let y = 0;
    for (let i = Math.max(0, Math.round(at * SR)), p = 0; i < d.length && p < src.length - 1; i++, p += rate) {
      const k = p | 0, x = src[k] + (src[k + 1] - src[k]) * (p - k);
      y += lp * (x - y); d[i] += y * gain;
    }
  }
  // Low body of the platen and frame, which the recordings are thin on
  function thump(d, at, amp, f, decay) {
    let ph = 0;
    for (let i = Math.round(at * SR), k = 0; i < d.length && k < decay * 7 * SR; i++, k++) {
      const t = k / SR;
      ph += 2 * Math.PI * f * (1 + .5 * Math.exp(-t / .008)) / SR;
      d[i] += Math.sin(ph) * amp * Math.exp(-t / decay) * Math.min(1, t * 1500);
    }
  }
  function make(dur, fn) {
    const b = ac.createBuffer(1, Math.ceil(dur * SR), SR), d = b.getChannelData(0), fade = .01 * SR;
    fn(d);
    for (let i = 0; i < d.length; i++) {
      const x = d[i], a = Math.abs(x);                       // round off only the peaks above .8
      d[i] = (a > .8 ? Math.sign(x) * (.8 + .2 * Math.tanh((a - .8) / .2)) : x) * Math.min(1, (d.length - i) / fade);
    }
    return b;
  }
  const set = (n, dur, fn) => Array.from({ length: n }, (_, i) => make(dur, d => fn(d, i)));

  function build() {
    cut = {};
    for (const k in CUTS) cut[k] = CUTS[k].map(([a, n]) => pcm.subarray(a, a + n));
    const { hit, up, tick, bell } = cut, n = hit.length;
    const land = [.028, .02, .008, .023, .03];               // when the type reaches the paper in each strike
    bank = {
      key: set(n, .16, (d, i) => { add(d, hit[i], 0, .9); thump(d, land[i], .2, 125, .018); }),
      up: set(n, .16, (d, i) => add(d, up[i], 0, .8)),
      space: set(n, .22, (d, i) => { add(d, up[i], 0, .5, .8, .5); add(d, hit[i], .004, .35, .78, .35); add(d, tick[i % 4], .03, .5); thump(d, .012, .4, 95, .026); }),
      shift: set(n, .24, (d, i) => { add(d, hit[i], 0, .5, .62, .3); add(d, tick[i % 4], .05, .3, .8); thump(d, .015, .4, 82, .03); }),
      back: set(4, .11, (d, i) => { add(d, tick[i], 0, .5); add(d, tick[(i + 1) % 4], .026, .9, .92); thump(d, .03, .18, 150, .014); }),
      feed: set(4, .2, (d, i) => { for (let j = 0; j < 3; j++) add(d, tick[(i + j) % 4], j * .034 + R(0, .005), .7 + j * .12, .86); thump(d, .075, .22, 120, .02); }),
      stop: set(2, .2, (d, i) => { add(d, hit[i + 3], 0, .55, .7, .3); thump(d, .02, .45, 100, .025); }),
      // the carriage runs into the margin stop and the whole frame rings
      thud: set(3, .42, (d, i) => { add(d, hit[i], 0, .9, .55, .5); add(d, hit[(i + 2) % n], .004, .4, .9); add(d, up[i], .07, .3, .7, .6); thump(d, .01, .55, 74, .045); }),
      bell: set(1, 1.03, d => add(d, bell[0], 0, 1)),
      paper: set(1, .75, d => {
        let y = 0, z = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / d.length;
          y += .5 * (Math.random() * 2 - 1 - y); z += .08 * (y - z);
          d[i] = (y - z) * .15 * Math.sin(Math.PI * t) * (.7 + .3 * Math.sin(t * 90 + 4 * Math.sin(t * 17)));
        }
        for (let t = .03; t < .68; t += .03) add(d, pick(tick), t + R(0, .005), R(.25, .4), .86);
      }),
    };
  }
  // Carriage return: the rack streams past the pawl, faster and faster, over the rumble of the rails
  function zip(dur) {
    return make(dur + .03, d => {
      const n = Math.max(3, Math.round(dur * 70));
      for (let i = 0; i < n; i++) add(d, pick(cut.tick), dur * Math.pow(i / n, .8), (.2 + .2 * i / n) * R(.75, 1.1), R(.95, 1.15));
      let y = 0;
      for (let i = 0; i < d.length; i++) { y += .12 * (Math.random() * 2 - 1 - y); d[i] += y * .22 * Math.sin(Math.PI * i / d.length); }
    });
  }
  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch (e) {}
    ac = new AC({ latencyHint: 'interactive' });
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -8; comp.ratio.value = 3; comp.attack.value = .004; comp.release.value = .09;
    comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = .9; out.connect(comp);
    // small wooden room
    const sr = ac.sampleRate, ir = ac.createBuffer(2, Math.floor(.3 * sr), sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let y = 0;
      for (let i = 0; i < d.length; i++) { y += .3 * (Math.random() * 2 - 1 - y); d[i] = i < .004 * sr ? 0 : y * Math.exp(-i / sr / .055); }
    }
    const rev = ac.createConvolver(), wet = ac.createGain();
    rev.buffer = ir; wet.gain.value = .15; out.connect(rev); rev.connect(wet); wet.connect(comp);
    if (pcm) build();
  }
  function start(buf, gain, pan, delay, rate) {
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain;
    s.connect(g);
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out);
    s.start(ac.currentTime + delay);
  }
  const ready = () => {
    if (!on) return false;
    if (!ac) init();
    if (ac && ac.state !== 'running') ac.resume().catch(() => {});
    if (!pcm) load();
    return !!(ac && bank);
  };
  load();
  return {
    unlock: ready,
    set enabled(v) { on = v; },
    get enabled() { return on; },
    // pan: -1..1 position of the carriage. id: the character, as every typebar has its own voice
    play(name, { gain = 1, pan = 0, delay = 0, id } = {}) {
      if (!ready()) return;
      const a = bank[name], bell = name === 'bell';
      let i = Math.floor(Math.random() * a.length);
      if (i === last[name]) i = (i + 1) % a.length;          // never the same recording twice running
      last[name] = i;
      const voice = id ? (id.toLowerCase().codePointAt(0) * 37 % 11 - 5) * .011 : 0;
      start(a[i], gain * (bell ? .75 : R(.78, 1)), pan * .45, delay, bell ? 1 : 1 + voice + R(-.02, .02));
    },
    zip(dur) { if (ready()) { start(zip(dur), .9, 0, 0, 1); this.play('thud', { delay: dur, pan: -.8, gain: .85 }); } },
  };
})();
