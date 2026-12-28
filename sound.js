'use strict';
// Every sound is synthesised sample by sample as small physical events
// (noise contact + damped resonances), then played with random variation.
const Sound = (() => {
  let ac, out, bank, on = true;
  const R = (a, b) => a + Math.random() * (b - a);

  // A short burst of filtered contact noise. lp: 0..1 one-pole coefficient (higher = brighter)
  function click(d, sr, at, amp, decay, lp) {
    let y = 0, prev = 0;
    for (let i = Math.floor(at * sr), k = 0; i < d.length && k < decay * 9 * sr; i++, k++) {
      const t = k / sr, x = Math.random() * 2 - 1;
      y += lp * (x - y);
      d[i] += (y - prev * .6) * amp * Math.exp(-t / decay) * Math.min(1, t * 9000);
      prev = y;
    }
  }
  // A damped resonance, optionally gliding down in pitch
  function ring(d, sr, at, amp, f, decay, glide = 0) {
    let ph = 0;
    for (let i = Math.floor(at * sr), k = 0; i < d.length && k < decay * 8 * sr; i++, k++) {
      const t = k / sr;
      ph += 2 * Math.PI * f * (1 + glide * Math.exp(-t / .008)) / sr;
      d[i] += Math.sin(ph) * amp * Math.exp(-t / decay) * Math.min(1, t * 5000);
    }
  }
  function make(dur, fn) {
    const sr = ac.sampleRate, b = ac.createBuffer(1, Math.ceil(dur * sr), sr), d = b.getChannelData(0);
    fn(d, sr);
    const fade = Math.floor(.01 * sr);
    for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * 1.2) * .8 * Math.min(1, (d.length - i) / fade);
    return b;
  }
  const set = (n, dur, fn) => Array.from({ length: n }, () => make(dur, fn));

  function strike(d, sr) {
    const hit = R(.009, .014);
    click(d, sr, 0, .3, .0018, .5);                       // key lever
    click(d, sr, hit, 1.5, .0035, .75);                   // type slug on paper
    click(d, sr, hit, .7, .016, .22);                     // paper and ribbon slap
    ring(d, sr, hit, .75, R(118, 140), .024, .6);         // platen thump
    ring(d, sr, hit, .42, R(380, 460), .011);             // rubber knock
    for (const [f, a, t] of [[1180, .16, .013], [2140, .13, .01], [3260, .1, .014], [4720, .06, .009]])
      ring(d, sr, hit, a * R(.6, 1.2), f * R(.97, 1.03), t);
    const esc = hit + R(.024, .032);                      // escapement advances one tooth
    click(d, sr, esc, .45, .0014, .8);
    ring(d, sr, esc, .07, R(3500, 4100), .009);
    const back = hit + R(.048, .06);                      // typebar falls back in the basket
    click(d, sr, back, .28, .004, .35);
    ring(d, sr, back, .13, R(240, 300), .014);
  }
  function space(d, sr) {
    click(d, sr, 0, .35, .003, .35);
    ring(d, sr, .004, .6, R(92, 108), .03, .4);
    ring(d, sr, .004, .25, R(270, 320), .014);
    click(d, sr, .022, .6, .0016, .75);
    ring(d, sr, .022, .08, 3300, .008);
    click(d, sr, .06, .16, .004, .3);
  }
  function ratchet(d, sr, at, a) {
    click(d, sr, at, a, .0015, .8);
    ring(d, sr, at, a * .16, R(2500, 2900), .007);
    ring(d, sr, at, a * .22, R(560, 680), .006);
  }
  function build() {
    bank = {
      key: set(8, .16, strike),
      space: set(3, .16, space),
      up: set(4, .05, (d, sr) => { click(d, sr, 0, .3, .0022, .45); ring(d, sr, .001, .07, R(700, 900), .006); }),
      shift: set(2, .13, (d, sr) => { click(d, sr, 0, .5, .004, .3); ring(d, sr, .002, .5, 88, .03, .3); ring(d, sr, .002, .12, 1450, .012); click(d, sr, .035, .3, .002, .6); }),
      back: set(3, .1, (d, sr) => { ratchet(d, sr, 0, .5); ratchet(d, sr, .022, .8); ring(d, sr, .022, .3, 150, .016); }),
      feed: set(3, .16, (d, sr) => { for (let i = 0; i < 3; i++) ratchet(d, sr, i * .03 + R(0, .004), .7 + i * .12); ring(d, sr, .06, .3, 130, .02); }),
      stop: set(1, .14, (d, sr) => { click(d, sr, 0, .7, .004, .3); ring(d, sr, 0, .7, 105, .025); }),
      thud: set(2, .3, (d, sr) => { click(d, sr, 0, 1.2, .006, .4); ring(d, sr, 0, 1, 82, .045, .5); ring(d, sr, 0, .3, 310, .02); ring(d, sr, 0, .12, 1720, .04); click(d, sr, .055, .35, .004, .4); }),
      bell: set(1, 1.9, (d, sr) => {
        click(d, sr, 0, .3, .001, .9);
        for (const [m, a, t] of [[1, .3, .42], [1.003, .2, .36], [2.41, .16, .2], [3.9, .1, .12], [5.35, .06, .06]]) ring(d, sr, 0, a, 2230 * m, t);
      }),
      paper: set(1, .75, (d, sr) => {
        let y = 0, z = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / d.length, n = Math.random() * 2 - 1;
          y += .45 * (n - y); z += .06 * (y - z);
          d[i] += (y - z) * .22 * Math.sin(Math.PI * t) * (.7 + .3 * Math.sin(t * 90 + 4 * Math.sin(t * 17)));
        }
        for (let t = .03; t < .68; t += .026) ratchet(d, sr, t + R(0, .004), .28);
      }),
    };
  }
  function zip(dur) { // carriage return: escapement teeth streaming past, speeding up
    return make(dur + .02, (d, sr) => {
      const n = Math.max(3, Math.round(dur * 95));
      for (let i = 0; i < n; i++) ratchet(d, sr, dur * Math.pow(i / n, .85), .13 + .14 * i / n);
      let y = 0;
      for (let i = 0; i < d.length; i++) { y += .16 * (Math.random() * 2 - 1 - y); d[i] += y * .2 * Math.sin(Math.PI * i / d.length); }
    });
  }
  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch (e) {}
    ac = new AC({ latencyHint: 'interactive' });
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -10; comp.ratio.value = 4; comp.attack.value = .002; comp.release.value = .08;
    comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = .8; out.connect(comp);
    // small wooden room
    const sr = ac.sampleRate, ir = ac.createBuffer(2, Math.floor(.28 * sr), sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let y = 0;
      for (let i = 0; i < d.length; i++) { y += .3 * (Math.random() * 2 - 1 - y); d[i] = i < .004 * sr ? 0 : y * Math.exp(-i / sr / .05); }
    }
    const rev = ac.createConvolver(), wet = ac.createGain();
    rev.buffer = ir; wet.gain.value = .22; out.connect(rev); rev.connect(wet); wet.connect(comp);
    build();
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
    return !!ac;
  };
  return {
    unlock: ready,
    set enabled(v) { on = v; },
    get enabled() { return on; },
    // pan: -1..1 position of the carriage
    play(name, { gain = 1, pan = 0, delay = 0 } = {}) {
      if (!ready()) return;
      const a = bank[name], fixed = name === 'bell';
      start(a[Math.floor(Math.random() * a.length)], gain * (fixed ? .7 : R(.82, 1)), pan * .45, delay, fixed ? 1 : R(.95, 1.05));
    },
    zip(dur) { if (ready()) { start(zip(dur), .9, 0, 0, 1); this.play('thud', { delay: dur, pan: -.8, gain: .8 }); } },
  };
})();
