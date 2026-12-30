/* Kerf: every sound is synthesised, so there are no audio files. */
(function () {
  const K = window.K; let ac, master, noise; const S = (K.sound = {});
  S.on = true;
  S.init = function () {
    if (ac) { ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); master = ac.createGain(); master.gain.value = S.on ? 0.6 : 0; const cp = ac.createDynamicsCompressor(); master.connect(cp); cp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const r = src('lowpass', 240, 0.6); r.g.gain.value = 0.02; // room tone
  };
  S.mute = (m) => { S.on = !m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.6, ac.currentTime, 0.05); };
  function src(type, f, q) { const n = ac.createBufferSource(); n.buffer = noise; n.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ac.createGain(); g.gain.value = 0; n.connect(b); b.connect(g); g.connect(master); n.start(0, Math.random()); return { n, b, g }; }
  const none = { load() {}, stop() {} };
  /* a running machine: hum plus the noise it makes when it bites */
  S.machine = function (kind) {
    if (!ac) return none; const c = { saw: [118, 2600, 1.2, 0.055], band: [92, 1700, 0.9, 0.04], lathe: [74, 900, 0.8, 0.045], sander: [150, 3400, 0.7, 0.035], planer: [96, 2100, 0.7, 0.06], router: [232, 3900, 1.3, 0.035], laser: [58, 5600, 2.2, 0.016] }[kind], t = ac.currentTime;
    const o = [1, 2.01, 3.02].map((m, i) => { const x = ac.createOscillator(), g = ac.createGain(); x.type = i ? 'triangle' : 'sawtooth'; x.frequency.setValueAtTime(c[0] * m * 0.2, t); x.frequency.exponentialRampToValueAtTime(c[0] * m, t + 0.8); g.gain.value = 0; g.gain.setTargetAtTime(c[3] / (i + 1), t, 0.3); const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 700; x.connect(l); l.connect(g); g.connect(master); x.start(); return { x, g, f: c[0] * m }; });
    const air = src('bandpass', c[1] * 0.5, 0.5), cut = src('bandpass', c[1], c[2]), scr = src('highpass', 4200, 0.4); air.g.gain.setTargetAtTime(0.018, t, 0.4);
    return {
      load(v) { const n = ac.currentTime; cut.g.gain.setTargetAtTime(v * 0.3, n, 0.04); scr.g.gain.setTargetAtTime(v * 0.05, n, 0.04); cut.b.frequency.setTargetAtTime(c[1] * (1 - v * 0.18 + Math.random() * 0.1), n, 0.05); o.forEach((q) => q.x.frequency.setTargetAtTime(q.f * (1 - v * 0.07), n, 0.1)); },
      stop() { const n = ac.currentTime; o.forEach((q) => { q.x.frequency.setTargetAtTime(q.f * 0.15, n, 0.35); q.g.gain.setTargetAtTime(0, n, 0.3); q.x.stop(n + 2); }); [air, cut, scr].forEach((q) => { q.g.gain.setTargetAtTime(0, n, 0.12); q.n.stop(n + 2); }); },
    };
  };
  S.brush = function () { if (!ac) return none; const a = src('bandpass', 1100, 0.7); return { load(v) { a.g.gain.setTargetAtTime(v * 0.1, ac.currentTime, 0.05); a.b.frequency.setTargetAtTime(800 + v * 900, ac.currentTime, 0.06); }, stop() { a.g.gain.setTargetAtTime(0, ac.currentTime, 0.05); a.n.stop(ac.currentTime + 1); } }; };
  function hit(f, dur, vol, type = 'bandpass', q = 1.2) { if (!ac) return; const n = ac.createBufferSource(); n.buffer = noise; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); n.connect(b); b.connect(g); g.connect(master); n.start(t, Math.random()); n.stop(t + dur + 0.05); }
  function tone(f, dur, vol, type = 'sine', at = 0, f2) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05); }
  S.step = () => hit(170 + Math.random() * 90, 0.09, 0.11, 'lowpass', 0.8);
  S.knock = () => { hit(420, 0.12, 0.5); tone(150, 0.14, 0.25, 'sine', 0, 80); };
  S.click = () => hit(2400, 0.03, 0.22);
  S.tape = (out) => { for (let i = 0; i < 9; i++) setTimeout(() => hit(3000 + i * 160, 0.025, 0.05), i * (out ? 26 : 13)); if (!out) setTimeout(() => hit(1500, 0.06, 0.24), 130); };
  S.bell = () => { [2093, 4186.6, 5919].forEach((f, i) => tone(f, 1.4 - i * 0.3, 0.13 / (i + 1))); };
  S.stamp = () => { hit(210, 0.18, 0.8, 'lowpass', 0.7); tone(90, 0.2, 0.4, 'sine', 0, 45); };
  S.cash = () => { [1318, 1760, 2637].forEach((f, i) => tone(f, 0.5, 0.09, 'triangle', i * 0.07)); };
  S.sizzle = () => { for (let i = 0; i < 7; i++) setTimeout(() => hit(4200 + Math.random() * 2500, 0.22, 0.13 * (1 - i / 8), 'highpass', 0.6), i * 90); };
  S.buzz = () => tone(140, 0.16, 0.12, 'square');
  /* the radio: slow chords and a wandering melody */
  let rad = null;
  S.radio = function (on) {
    if (!ac) return; if (!on) { if (rad) { clearInterval(rad.t); rad.g.gain.setTargetAtTime(0, ac.currentTime, 0.1); rad = null; hit(1800, 0.08, 0.1); } return; } if (rad) return;
    const g = ac.createGain(); g.gain.value = 0.5; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1050; f.Q.value = 0.45; const w = ac.createDelay(1); w.delayTime.value = 0.23; const fb = ac.createGain(); fb.gain.value = 0.25; g.connect(f); f.connect(master); f.connect(w); w.connect(fb); fb.connect(w); fb.connect(master);
    const n = (m, at, d, v, ty) => { const o = ac.createOscillator(), e = ac.createGain(), t = ac.currentTime + at; o.type = ty; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12); o.detune.value = Math.sin(t) * 6; e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(v, t + 0.03); e.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(e); e.connect(g); o.start(t); o.stop(t + d + 0.1); };
    const CH = [[50, 57, 60, 65, 69], [43, 53, 59, 64, 69], [48, 55, 59, 64, 67], [45, 55, 60, 64, 67]], SC = [72, 74, 76, 79, 81, 84]; let b = 0, bar = 0, last = 2;
    const tick = () => { if (b === 0) CH[bar % 4].forEach((m, i) => n(m, i * 0.035, 2.8, i ? 0.05 : 0.1, i ? 'triangle' : 'sine')); if (b === 5) CH[bar % 4].slice(1).forEach((m) => n(m, 0, 0.7, 0.03, 'triangle')); if (b === 4) n(CH[bar % 4][0] + 7, 0, 0.8, 0.08, 'sine'); if (Math.random() < 0.42) { last = K.clamp(last + Math.floor(Math.random() * 5) - 2, 0, 5); n(SC[last], b % 2 ? 0.04 : 0, 0.8, 0.05, 'sine'); } b = (b + 1) % 8; if (!b) bar++; };
    rad = { g, t: setInterval(tick, 340) }; tick();
  };
  S.radioOn = () => !!rad;
})();
