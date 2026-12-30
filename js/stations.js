/* Kerf: the machines you can use. Each one has a camera view, enter / update / leave, and its own controls. */
(function () {
  const T = THREE, K = window.K, IN = K.IN, PI = Math.PI, rnd = K.rnd; const S = (K.stations = {});
  const v3 = (x, y, z) => new T.Vector3(x, y, z);
  const G = () => K.game; const ray = new T.Raycaster(), pl = new T.Plane(), hit = v3();
  function onPlane(n, p) { pl.setFromNormalAndCoplanarPoint(n, p); ray.setFromCamera(K.mouse, K.camera); return ray.ray.intersectPlane(pl, hit); }
  const UP = v3(0, 1, 0);
  const mesh = (g, m) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };
  const jobKind = () => (G().job ? K.prod(G().job.prod).kind : null);
  const prodIf = (kind) => (jobKind() === kind ? K.prod(G().job.prod) : null);
  const isBoard = (p) => p && !p.round;
  // campaign: 'line' always shows the drawing, 'memory' hides it after the first cut, 'eye' never shows it
  const show = { mode: 'line', begun: false, peek: 0, start(pr) { this.mode = pr ? K.modeOf(G().job) : 'line'; this.begun = false; this.peek = 0; }, get on() { return this.mode === 'line' || (this.mode === 'memory' && (!this.begun || this.peek > 0)); } };
  K.show = show;
  const peekAct = (then) => (show.mode === 'memory' ? [{ key: 'F', name: 'Peek at the drawing', pick: () => { if (show.on) return; show.peek = 3; const j = G().job; j.peeks = (j.peeks || 0) + 1; K.sound.click(); then(); } }] : []);
  K.isLocked = (o) => (o.chapter !== undefined ? !G().chapterDone(o.chapter) : o.jobs > G().done);

  /* models of the tools you hold, built once */
  K.buildTools = function (scene) {
    const M = K.M, d = K.dyn; const add = (o) => { o.visible = false; scene.add(o); return o; };
    // lathe chisel, tip at origin, handle along +z
    d.chisels = ['gouge', 'part', 'skew'].map((k) => {
      const g = new T.Group(); let blade;
      if (k === 'gouge') { const c = new T.CylinderGeometry(0.0085, 0.0085, 0.2, 18, 1, true, -PI / 2 - 0.3, PI + 0.6); c.rotateX(PI / 2); blade = mesh(c, new T.MeshStandardMaterial({ color: '#dfe3e6', metalness: 1, roughness: 0.25, side: T.DoubleSide })); blade.position.set(0, -0.006, 0.1); }
      else { const s = new T.Shape(k === 'part' ? [[0, 0.004], [0.02, -0.007], [0.2, -0.007], [0.2, 0.009], [0.02, 0.009]].map((p) => new T.Vector2(...p)) : [[0, 0], [0.016, -0.011], [0.2, -0.008], [0.2, 0.008], [0.016, 0.011]].map((p) => new T.Vector2(...p))); const e = new T.ExtrudeGeometry(s, { depth: 0.0034, bevelEnabled: false }); e.translate(0, 0, -0.0017); if (k === 'part') e.rotateY(-PI / 2); else { e.rotateX(PI / 2); e.rotateY(-PI / 2); } blade = mesh(e, M.chrome); }
      g.add(blade); const f = mesh(new T.CylinderGeometry(0.0105, 0.009, 0.03, 18), M.brass); f.rotation.x = PI / 2; f.position.z = 0.21; g.add(f);
      const hg = new T.LatheGeometry([[0, 0], [0.011, 0], [0.0165, 0.04], [0.013, 0.12], [0.0175, 0.21], [0.014, 0.25], [0, 0.256]].map((p) => new T.Vector2(...p)), 22); K.addWp(hg, undefined, 'y'); const h = mesh(hg, M.handle); h.rotation.x = PI / 2; h.position.z = 0.22; g.add(h); return add(g);
    });
    // random-orbit sander
    { const g = new T.Group(); const pad = mesh(new T.CylinderGeometry(0.056, 0.056, 0.009, 32), M.kraft); pad.position.y = 0.005; const b1 = mesh(new T.CylinderGeometry(0.05, 0.056, 0.032, 32), M.black); b1.position.y = 0.026; const b2 = mesh(new T.CylinderGeometry(0.04, 0.047, 0.07, 32), M.enamel); b2.position.y = 0.075; const b3 = mesh(new T.SphereGeometry(0.041, 28, 14, 0, 7, 0, PI / 2), M.enamel); b3.position.y = 0.109; const sw = mesh(K.cbox(0.02, 0.012, 0.012), M.red); sw.position.set(0, 0.078, 0.045); const bag = mesh(new T.CapsuleGeometry(0.026, 0.05, 6, 16), M.black); bag.rotation.z = PI / 2 - 0.3; bag.position.set(0.09, 0.045, 0); g.add(pad, b1, b2, b3, sw, bag); d.sander = add(g); }
    // sanding block for turned pieces
    { const g = new T.Group(); const p = mesh(new T.CylinderGeometry(0.05, 0.05, 0.05, 24, 1, true, PI * 0.72, PI * 0.56), new T.MeshStandardMaterial({ color: '#b98a55', roughness: 0.95, side: T.DoubleSide })); p.rotation.z = PI / 2; const b = mesh(K.cbox(0.06, 0.03, 0.055, 0.01), M.cork); b.position.y = 0.062; g.add(p, b); d.block = add(g); }
    // brush
    { const g = new T.Group(); d.bristle = new T.MeshStandardMaterial({ color: '#d9a441', roughness: 0.8 }); const br = mesh(K.cbox(0.055, 0.05, 0.014, 0.004), d.bristle); br.position.y = 0.024; const fe = mesh(K.cbox(0.057, 0.03, 0.018, 0.003), M.brass); fe.position.y = 0.06; const h = mesh(K.addWp(K.cbox(0.03, 0.14, 0.013, 0.005), undefined, 'y'), M.handle); h.position.y = 0.14; g.add(br, fe, h); d.brush = add(g); }
    // cradle that holds turned work on the finishing bench
    { const g = new T.Group(); for (const x of [-0.13, 0.13]) for (const s of [-1, 1]) { const r = mesh(new T.CylinderGeometry(0.014, 0.014, 0.03, 18), M.rubber); r.rotation.z = PI / 2; r.position.set(x, 0.018, s * 0.026); const f = mesh(K.cbox(0.05, 0.014, 0.1), M.enamel); f.position.set(x, 0.007, 0); g.add(r, f); } g.position.set(5.38, 0.926, -0.3); g.rotation.y = -PI / 2; d.cradle = add(g); }
    // hovering carpenter's pencil that points at the next thing to do
    { const g = new T.Group(); const m = new T.MeshStandardMaterial({ color: '#ffc21a', emissive: '#ffae00', emissiveIntensity: 0.55, roughness: 0.5 }); const b = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.2, 6), m); b.position.y = 0.17; const c = new T.Mesh(new T.CylinderGeometry(0.022, 0.006, 0.05, 6), new T.MeshStandardMaterial({ color: '#e8c48a', emissive: '#7a5a30', emissiveIntensity: 0.4 })); c.position.y = 0.045; const t = new T.Mesh(new T.CylinderGeometry(0.006, 0, 0.018, 6), M.black); t.position.y = 0.011; const e = new T.Mesh(new T.CylinderGeometry(0.0225, 0.0225, 0.03, 6), M.red); e.position.y = 0.28; g.add(b, c, t, e); d.pointer = add(g); }
  };

  /* =============== table saw =============== */
  const BLADE = v3(0, 0.885, 0.3), KERF = 0.0032, CHORD = 0.1145;
  S.saw = {
    shadow: 'both', focus: v3(0, 0.95, 0.35), mark: v3(0, 1.35, 0.3), reach: 2.0, fov: 44, cam: v3(-0.22, 1.86, 1.42), look: v3(-0.17, 0.86, 0.22),
    prompt() { const p = G().piece; return !p ? { text: 'Table saw. Bring it a board.' } : p.isBuild ? { text: 'This is already glued up' } : p.round ? { text: 'This blank belongs on the lathe' } : p.poly ? { text: 'This piece is already shaped' } : p.edge || p.burn ? { text: 'Cut boards before you rout or engrave them' } : { text: 'Use the table saw', ok: true }; },
    enter(p) {
      this.p = p; K.scene.add(p.obj); p.obj.scale.setScalar(1); p.obj.rotation.set(0, 0, 0); this.z0 = BLADE.z + CHORD + p.w / 2 + 0.012; this.z1 = BLADE.z - CHORD - p.w / 2 - 0.004; this.z = this.z0; this.L = p.len * 0.6; this.nudge = 0; this.mx = null; this.phase = 'set'; this.m = K.sound.machine('saw'); this.parts = []; if (K.has('laser')) { this.beam = new T.Mesh(new T.PlaneGeometry(0.0034, p.w - 0.004).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#ff0400', transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 })); this.beam.userData.noAO = true; this.beam.position.set(0, BLADE.y + p.t + 0.0015, this.z); K.scene.add(this.beam); } this.spin = 0; this.place(); this.ui();
    },
    target() { const q = prodIf('saw'); return q ? q.inches : null; },
    ui() {
      const again = { key: 'F', name: 'Cut again', pick: () => { this.phase = 'set'; if (this.beam) this.beam.visible = true; this.L = this.p.len - 1 * IN; this.goal = this.L; this.mx = K.mouse.x; this.nudge = 0; this.z = this.z0; this.ui(); } };
      K.ui.tools({ hint: { cut: 'Keep holding until the board is all the way through.', after: 'Clean cut. Take the board, or trim it again.', set: 'Move the mouse to set the length. Scroll for 1/16 inch steps. Hold the button to cut.' }[this.phase], acts: [{ key: 'E', name: this.p.cut ? 'Take the board' : 'Step away', main: this.p.cut, pick: () => G().leave() }, ...(this.phase === 'after' && this.p.len > 4 * IN && !K.tut.on ? [again] : [])] });
    },
    place() { const p = this.p; this.x = BLADE.x - KERF / 2 - this.L + p.len / 2; p.obj.position.set(this.x, BLADE.y + p.t / 2 + 0.0006, this.z); K.dyn.sled.position.set(-0.12, 0.9235, this.z + p.w / 2 + 0.016); if (this.beam) this.beam.position.z = this.z; },
    split() {
      const p = this.p, xl = p.cx - p.len / 2, R = p.len - this.L - KERF; const mk = (len, cx) => { const g = p.boardGeo(len, cx); const m = mesh(g, p.mat); m.receiveShadow = true; K.scene.add(m); return m; };
      this.a = mk(this.L, xl + this.L / 2); this.b = mk(R, xl + this.L + KERF + R / 2); this.f = mk(KERF, xl + this.L + KERF / 2); this.lb = R; if (this.beam) this.beam.visible = false; p.obj.visible = false; this.phase = 'cut'; this.ui();
    },
    update(dt) {
      const p = this.p, d = K.dyn; this.spin += dt * 46; d.blade.rotation.x = -this.spin; let load = 0;
      if (this.phase === 'set') {
        const min = 2 * IN, max = p.len - 0.6 * IN; if (this.mx === null) this.mx = K.mouse.x; if (Math.abs(K.mouse.x - this.mx) > 0.0015) { this.mx = K.mouse.x; this.nudge = 0; this.goal = T.MathUtils.lerp(min, max, K.clamp((K.mouse.x + 0.72) / 1.44, 0, 1)); }
        if (K.wheel) { this.nudge += K.wheel; K.wheel = 0; K.sound.click(); } let g = K.clamp(Math.round(((this.goal ?? this.L) / IN) * 16 + this.nudge) / 16, 2, max / IN) * IN; const tg = K.tut.on && this.target() ? this.target() * IN : 0, off = tg && Math.abs(g - tg) > 0.3 * IN; if (tg && !off) g = tg; const was = Math.floor(this.L / IN); this.L = Math.abs(g - this.L) < 0.0004 ? g : K.damp(this.L, g, 14, dt); if (Math.floor(this.L / IN) !== was) K.sound.click();
        if (K.down && off) K.tut.wait(); this.set = !off; if (K.down && !off) this.z -= 0.24 * dt; else this.z = K.damp(this.z, this.z0, 6, dt); this.place(); if (this.z - p.w / 2 < BLADE.z + CHORD) { this.L = g; this.place(); this.split(); }
      }
      if (this.phase === 'cut') {
        if (K.down) { this.z -= (K.has('blade') ? 0.23 : 0.115) * dt; load = 1; }
        const y = p.obj.position.y, xl = BLADE.x - KERF / 2 - this.L; this.a.position.set(xl + this.L / 2, y, this.z); this.b.position.set(BLADE.x + KERF / 2 + this.lb / 2, y, this.z);
        const back = this.z + p.w / 2, tip = Math.max(BLADE.z + CHORD, this.z - p.w / 2), left = Math.max(0, back - tip); this.f.visible = left > 0.001; this.f.scale.z = left / p.w; this.f.position.set(BLADE.x, y, back - left / 2); d.sled.position.z = back + 0.016;
        if (load) { K.fx.dust(p.species, 0, 0.93, 0.36, 7, rnd(-0.1, 0.1), 0.9, 1.0, 0.55); if (Math.random() < 0.25) K.fx.dust(p.species, 0, 0.92, 0.2, 4, 0, 0.3, 0.3, 0.3); }
        if (this.z <= this.z1) { // through
          const xl0 = p.cx - p.len / 2; const off = this.b; off.userData.v = v3(0.35, 0.1, -0.1); this.parts.push(off); if (this.lb / IN >= 6 && !G().run) { const o = p.toJSON(); Object.assign(o, { len: this.lb, cx: xl0 + this.L + KERF + this.lb / 2, sand: 0, fin: 0, finish: null, cut: false, cost: 0, mark: undefined, w: p.w }); G().offcuts.unshift(o); G().offcuts.length = Math.min(9, G().offcuts.length); if (!G().told) { G().told = true; setTimeout(() => K.ui.toast('The offcut is saved on the lumber rack.'), 3400); } }
          p.cx = xl0 + this.L / 2; p.len = this.L; p.cut = true; p.build(); p.obj.visible = true; this.a.geometry.dispose(); this.a.removeFromParent(); this.f.geometry.dispose(); this.f.removeFromParent(); this.a = this.f = null; this.phase = 'after'; p.obj.position.set(xl + this.L / 2, y, this.z); K.sound.knock(); G().changed(); this.t = 0; this.ui(); const tg = this.target(); if (tg) { const e = Math.abs(p.len / IN - tg); K.ui.toast(e < 0.04 ? 'Dead on.' : `${K.frac(p.len / IN)} in. The ticket says ${K.frac(tg)}.`); } else K.ui.toast(`Cut to ${K.frac(p.len / IN)} in.`);
        }
      }
      if (this.phase === 'after') { this.t += dt; p.obj.position.x = K.damp(p.obj.position.x, -p.len / 2 - 0.06, 5, dt); d.sled.position.z = K.damp(d.sled.position.z, 0.73, 4, dt); if (this.t > 0.7) { this.z = K.damp(this.z, this.z0, 5, dt); p.obj.position.z = this.z; } }
      this.parts = this.parts.filter((o) => { const v = o.userData.v; v.y -= (o.position.x > 0.78 ? 7 : 0) * dt; if (o.position.x <= 0.78) v.y = 0; o.position.addScaledVector(v, dt); if (o.position.x > 0.78) { o.rotation.z -= 2.4 * dt; } if (o.position.y < 0.03) { o.geometry.dispose(); o.removeFromParent(); K.sound.knock(); return false; } return true; });
      this.m.load(load); const val = (this.phase === 'set' || this.phase === 'cut' ? this.L : p.len) / IN; K.ui.tape.show({ mode: 'len', value: val, max: 28, target: this.target(), text: K.frac(val), label: 'inches' });
    },
    leave() { this.m.stop(); if (this.beam) { this.beam.removeFromParent(); this.beam.geometry.dispose(); this.beam = null; } if (this.a) { [this.a, this.b, this.f].forEach((m) => { m.geometry.dispose(); m.removeFromParent(); }); this.a = this.f = null; } this.parts.forEach((m) => { m.geometry.dispose(); m.removeFromParent(); }); this.parts = []; this.p.obj.visible = true; K.dyn.sled.position.set(-0.12, 0.9235, 0.73); },
    busy() { return this.phase === 'cut'; },
  };

  /* =============== lathe =============== */
  const AX = v3(-2.6, 1.12, -3.65), LC = v3(-2.6, 1.47, -2.96), LL = v3(-2.6, 1.095, -3.65);
  const LD = LL.clone().sub(LC).normalize(), LU = v3(1, 0, 0).cross(LD).normalize(); // up, in the plane facing you
  S.lathe = {
    shadow: 'sun', focus: v3(-2.6, 1.15, -3.5), mark: v3(-2.6, 1.5, -3.6), reach: 1.9,
    view() { const pr = prodIf('turn'); return { cam: LC, look: LL, fov: pr && pr.len && pr.len < 12 ? 27 : 37 }; },
    prompt() { const p = G().piece; return !p ? { text: 'Lathe. Bring it a turning blank.' } : p.isBuild ? { text: 'This is already glued up' } : !p.round ? { text: 'The lathe needs a turning blank' } : p.len < 17.9 * IN ? { text: 'This piece is already cut from its blank' } : p.sand > 0.3 ? { text: 'This piece is already sanded' } : { text: 'Use the lathe', ok: true }; },
    enter(p) {
      this.p = p; K.scene.add(p.obj); p.obj.scale.setScalar(1); p.obj.position.copy(AX); p.obj.rotation.set(0, 0, 0); this.m = K.sound.machine('lathe'); this.tool = this.tool || 0; this.r = 0.075; this.x = 0; this.a = 0; this.ft = 0; p.mat.userData.u.uSpin.value = 1; K.dyn.chisels.forEach((c, i) => (c.visible = i === this.tool)); this.guide = null; const pr = prodIf('turn'); this.pr = pr; show.start(pr);
      if (pr) { const t = (this.tg = K.onBlank(pr)); const pos = [], ix = []; const N = K.LN, w = 0.0009; for (const s of [1, -1]) for (let i = 0; i <= N; i++) { if (t[i] === null) continue; const T0 = (k) => t[K.clamp(k, 0, N)] ?? t[i]; const x = (i / N - 0.5) * p.len, r = t[i], k = K.clamp((T0(i + 1) - T0(i - 1)) / ((2 * p.len) / N), -4, 4), n = 1 / Math.hypot(1, k); for (const q of [-1, 1]) { const o = v3(x - k * n * w * q, 0, 0).addScaledVector(LU, s * (r + n * w * q)); pos.push(o.x, o.y, o.z); } if (i < N && t[i + 1] !== null) { const b = pos.length / 3 - 2; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); this.guide = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#0a3cff', side: T.DoubleSide, depthTest: false, transparent: true, opacity: 0.95 })); this.guide.userData.noAO = true; this.guide.position.copy(AX); this.guide.renderOrder = 9; K.scene.add(this.guide); } else this.tg = null;
      this.ui();
    },
    ui() { const p = this.p; K.ui.tools({ hint: this.firstHint(), tools: [['Gouge', 0], ['Parting tool', 1], ['Skew', 2]].map(([name, i]) => ({ name, on: this.tool === i, pick: () => { this.tool = i; K.dyn.chisels.forEach((c, j) => (c.visible = j === i)); K.sound.click(); this.ui(); } })), acts: [{ key: 'E', name: p.turned ? (G().run ? 'Hand it in' : 'Take the piece') : 'Step away', main: p.turned, pick: () => G().leave() }, ...peekAct(() => {})] }); },
    firstHint() { return !this.tg ? 'Hold the button and push the chisel into the wood. Any shape you like.' : show.mode === 'memory' ? 'Study the blue line. It disappears when you start cutting.' : show.mode === 'eye' ? 'Copy the drawing on the left. There is no line to follow.' : 'Hold the button and push the chisel into the wood. Stop at the blue line.'; },
    shape(dx) { const a = Math.abs(dx); if (this.tool === 0) { const R = 0.011; return a > R * 0.93 ? 1 : R - Math.sqrt(R * R - a * a); } if (this.tool === 1) return a < 0.0021 ? 0 : 1; return a > 0.011 ? 1 : a * 0.75; },
    update(dt) {
      const p = this.p, N = K.LN; this.a += (K.reduced ? 0.4 : 2.15) * Math.min(1, dt * 60); p.obj.rotation.x = this.a; K.dyn.spur.parent.rotation.x = this.a;
      const h = onPlane(LD, AX); let mr = 0.08, mx = this.x; if (h) { const o = h.clone().sub(AX); mx = o.x; mr = -o.dot(LU); }
      this.x = K.damp(this.x, K.clamp(mx, -p.len / 2 - 0.02, p.len / 2 + 0.02), 26, dt); const want = K.clamp(mr, 0.006, 0.11);
      const i0 = Math.round((this.x / p.len + 0.5) * N); let top = 0; const reach = Math.ceil((0.012 / p.len) * N); for (let i = Math.max(0, i0 - reach); i <= Math.min(N, i0 + reach); i++) { const s = this.shape((i / N - 0.5) * p.len - this.x); if (s < 1) top = Math.max(top, Math.min(p.R[i], p.S * 1.4143) - s); }
      let load = 0;
      if (K.down) {
        this.r = want < this.r ? Math.max(want, this.r - (K.has('carbide') ? 0.24 : 0.16) * dt) : K.damp(this.r, want, 20, dt); let vol = 0;
        for (let i = Math.max(0, i0 - reach); i <= Math.min(N, i0 + reach); i++) { const s = this.shape((i / N - 0.5) * p.len - this.x); if (s >= 1) continue; const lim = this.r + s; let cur = p.R[i]; if (cur <= lim) continue; const soft = this.tg && show.on && this.tg[i] !== null && cur < this.tg[i] + 0.0012 ? 0.22 : 1; const nr = Math.max(lim, cur - (K.has('carbide') ? 0.08 : 0.05) * soft * dt, 0.0064); vol += cur - nr; p.R[i] = nr; }
        if (vol > 0) {
          load = K.clamp(vol * 700, 0.25, 1); p.updateLathe(undefined, i0 - reach - 2, i0 + reach + 2); show.begun = true; if (!p.turned) { let m = 0; for (const r of p.R) if (r < p.S * 1.15) m++; if (m > N * 0.12) { p.turned = true; this.ui(); } }
          let t2 = 0; for (let i = Math.max(0, i0 - 2); i <= Math.min(N, i0 + 2); i++) t2 = Math.max(t2, p.R[i]); this.r = Math.max(this.r, t2 - 0.004); const tip = AX.clone().addScaledVector(LU, -t2); K.fx.dust(p.species, AX.x + this.x, tip.y + 0.004, tip.z, 3, rnd(-0.1, 0.1), 0.7, 0.9, 0.4); if (Math.random() < (6 + 16 * load) * dt) K.fx.curl(p.species, AX.x + this.x, tip.y + 0.008, tip.z + 0.008, rnd(-0.2, 0.2), rnd(0.9, 1.5), rnd(0.5, 1.1), this.tool === 1 ? 0.55 : 0.85);
        }
      } else this.r = K.damp(this.r, Math.max(want, top + 0.006), 18, dt);
      if (show.peek > 0) show.peek -= dt; if (this.guide) this.guide.visible = show.on;
      const c = K.dyn.chisels[this.tool], jit = load ? 0.0006 : 0; c.position.copy(AX).addScaledVector(LU, -this.r + rnd(-jit, jit)); c.position.x += this.x; c.rotation.set(-Math.atan2(1.058 - c.position.y, AX.z + 0.12 - c.position.z), this.tool === 2 ? 0.25 : 0, 0); // pivot on the tool rest
      this.m.load(load); this.ft -= dt; const ii = K.clamp(i0, 0, N), dia = (2 * Math.min(p.R[ii], p.S * 1.4143)) / IN;
      if (this.ft <= 0) { this.ft = 0.3; if (this.tg) { const f = K.fit(p, G().job); K.ui.hint(!p.turned ? this.firstHint() : show.mode !== 'line' ? (f.q > 0.5 ? 'It looks like the drawing. Take it when you\u2019re happy.' : 'Not there yet. Keep shaping.') : f.q > 0.97 ? 'That matches the drawing. Take the piece when you\u2019re happy.' : `Match: ${Math.round(f.q * 100)}%. ${f.text}.`); } G().refresh(); }
      K.ui.tape.show({ mode: 'dia', value: dia, max: 4.7, target: this.tg && show.on && this.tg[ii] !== null ? (2 * this.tg[ii]) / IN : null, text: K.frac(dia), label: 'thick' });
    },
    leave() { this.m.stop(); this.p.mat.userData.u.uSpin.value = 0; K.dyn.chisels.forEach((c) => (c.visible = false)); if (this.guide) { this.guide.removeFromParent(); this.guide.geometry.dispose(); } this.p.fill(0, 0);
      const pr = this.pr, run = !!G().run; if (pr && pr.len && pr.len < 17.9 && (run ? show.begun : this.p.turned && K.fit(this.p, G().job).q > 0.45)) { this.p.trim(9 - pr.len / 2, 9 + pr.len / 2); K.sound.knock(); if (!run) K.ui.toast('You part it off the blank at both ends.'); }
    },
  };

  /* =============== bandsaw =============== */
  const BS = v3(4.3, 1.0205, -3.1);
  S.band = {
    focus: v3(4.3, 1.15, -2.95), mark: v3(4.3, 1.42, -2.75), reach: 1.9, fov: 40, cam: v3(4.4, 1.78, -2.46), look: v3(4.3, 1.02, -3.0),
    prompt() { const p = G().piece; return !p ? { text: 'Bandsaw. Bring it a short board.' } : p.isBuild ? { text: 'This is already glued up' } : p.round ? { text: 'This blank belongs on the lathe' } : p.poly ? { text: 'This piece is already shaped' } : p.edge || p.burn ? { text: 'Shape boards before you rout or engrave them' } : p.len > 18.1 * IN ? { text: 'Too long to swing here. Cut it under 18 in on the table saw.' } : { text: 'Use the bandsaw', ok: true }; },
    enter(p) {
      this.p = p; this.g = new T.Group(); K.scene.add(this.g); p.obj.scale.setScalar(1); p.obj.position.set(0, 0, 0); p.obj.rotation.set(0, 0, 0); this.g.add(p.obj); this.m = K.sound.machine('band'); const pr = prodIf('shape'); this.tg = pr ? K.outline(pr) : null; show.start(pr); this.was = null; this.done = false; this.parts = []; this.lenCut = 0;
      const W = 1024, H = Math.round((W * p.w) / p.len); this.px = W / p.len; this.cv = K.canvas(W, H, () => {}); this.tx = K.tex(this.cv, true); this.cx = this.cv.getContext('2d'); const pg = new T.PlaneGeometry(p.len, p.w); pg.rotateX(-PI / 2); this.ov = new T.Mesh(pg, new T.MeshBasicMaterial({ map: this.tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); this.ov.userData.noAO = true; this.ov.position.y = p.t / 2 + 0.0004; this.g.add(this.ov);
      this.start = this.tg ? this.tg[0].slice() : [p.len / 2 - 0.02, 0]; const n = this.tg ? this.tg[3] : [this.start[0], 0.02]; this.pos = this.start.slice(); this.ang = Math.atan2(n[1] - this.start[1], n[0] - this.start[0]); this.path = [this.start.slice()]; this.per = 0; if (this.tg) for (let i = 0; i < this.tg.length; i++) { const a = this.tg[i], b = this.tg[(i + 1) % this.tg.length]; this.per += Math.hypot(a[0] - b[0], a[1] - b[1]); }
      this.draw(true); this.setPose(1); this.ui();
    },
    ui() { K.ui.tools({ hint: this.done ? G().run ? 'Clean cut. Hand it in to see your score.' : 'Clean cut. Take the piece to the finishing bench.' : show.mode === 'memory' ? 'Study the pencil line. It disappears when you start cutting.' : show.mode === 'eye' ? 'Copy the drawing on the left. Start and finish at the red dot.' : this.tg ? 'Hold the button to feed the wood. Keep the mouse on the pencil line just in front of the blade.' : 'Hold the button to feed the wood and steer with the mouse. Come back to the red dot to finish the shape.', acts: [{ key: 'E', name: this.done ? (G().run ? 'Hand it in' : 'Take the piece') : 'Step away', main: this.done, pick: () => G().leave() }, ...(this.done ? [] : peekAct(() => {}))] }); },
    toPx(a) { return [(a[0] + this.p.len / 2) * this.px, (a[1] + this.p.w / 2) * this.px]; },
    draw(all) {
      const c = this.cx; if (all) { c.clearRect(0, 0, this.cv.width, this.cv.height); if (this.tg && show.on) { c.lineJoin = 'round'; c.beginPath(); this.tg.forEach((a, i) => c[i ? 'lineTo' : 'moveTo'](...this.toPx(a))); c.closePath(); c.strokeStyle = 'rgba(255,248,232,.62)'; c.lineWidth = 13; c.stroke(); c.strokeStyle = '#23262b'; c.lineWidth = 5; c.stroke(); } const s = this.toPx(this.start); c.fillStyle = '#d4311f'; c.beginPath(); c.arc(s[0], s[1], 11, 0, 7); c.fill(); c.strokeStyle = '#140c06'; c.lineWidth = 6; c.beginPath(); c.moveTo(...s); c.lineTo(this.start[0] > 0 ? this.cv.width : 0, s[1]); c.stroke(); if (this.path.length > 2) { c.strokeStyle = '#0c0603'; c.lineWidth = 12; c.lineCap = c.lineJoin = 'round'; c.beginPath(); this.path.forEach((a, i) => c[i ? 'lineTo' : 'moveTo'](...this.toPx(a))); c.stroke(); } }
      const n = this.path.length; if (n > 1) { c.strokeStyle = '#0c0603'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(...this.toPx(this.path[n - 2])); c.lineTo(...this.toPx(this.path[n - 1])); c.stroke(); } this.tx.needsUpdate = true;
    },
    setPose() { const f = this.ang - PI / 2, c = Math.cos(f), s = Math.sin(f), [x, z] = this.pos; this.g.rotation.y = f; this.g.position.set(BS.x - (x * c + z * s), BS.y + this.p.t / 2 + 0.0005, BS.z - (-x * s + z * c)); },
    update(dt) {
      if (show.peek > 0) show.peek -= dt; if (!this.done && this.was !== null && this.was !== show.on) this.draw(true); this.was = show.on; const p = this.p, d = K.dyn; d.band.position.x = BS.x + rnd(-0.0003, 0.0003); let load = 0;
      if (!this.done) {
        const h = onPlane(UP, v3(0, BS.y + p.t, 0)); let del = 0; if (h) { const dx = h.x - BS.x, dz = h.z - BS.z; if (Math.hypot(dx, dz) > 0.006) { del = Math.atan2(dz, dx) - PI / 2; while (del > PI) del -= 2 * PI; while (del < -PI) del += 2 * PI; } }
        if (K.down) {
          const st = K.clamp(del, -1.5, 1.5); this.ang += st * (K.has('band') ? 5.6 : 4.2) * dt; const sp = (K.has('band') ? 0.082 : 0.062) * (1 - 0.72 * Math.min(1, Math.abs(st) / 1.2)); const q = [this.pos[0] + Math.cos(this.ang) * sp * dt, this.pos[1] + Math.sin(this.ang) * sp * dt]; const bx = p.len / 2 - 0.004, bz = p.w / 2 - 0.004; q[0] = K.clamp(q[0], -bx, bx); q[1] = K.clamp(q[1], -bz, bz); const mv = Math.hypot(q[0] - this.pos[0], q[1] - this.pos[1]); this.lenCut += mv; if (mv > 0) show.begun = true; this.pos = q; load = mv > 0 ? 0.75 : 0.1; const l = this.path[this.path.length - 1];
          if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.0022) { this.path.push(q.slice()); this.draw(); }
          K.fx.dust(p.species, BS.x, BS.y + p.t + 0.004, BS.z + 0.008, 2, rnd(-0.2, 0.2), 0.25, 0.35, 0.2); if (Math.random() < 0.6) K.fx.dust(p.species, BS.x, BS.y - 0.04, BS.z, 3, 0, -0.6, 0.2, 0.25);
          const ds = Math.hypot(q[0] - this.start[0], q[1] - this.start[1]); if (this.lenCut > (this.tg ? this.per * 0.6 : 0.3) && ds < 0.011) this.finish();
        }
        this.setPose();
      } else { this.t += dt; const w = this.waste; if (w) { w.position.y += (this.t < 0.35 ? 0.12 : -(this.t - 0.35) * 4) * dt; w.position.x += 0.75 * dt; w.rotation.z -= 0.9 * dt; if (w.position.y < -0.9) { w.geometry.dispose(); w.removeFromParent(); this.waste = null; K.sound.knock(); } } }
      this.m.load(load); const inch = this.lenCut / IN; const pct = this.tg ? K.clamp((this.lenCut / this.per) * 100, 0, 100) : 0; if (this.tg) K.ui.tape.show({ mode: 'pct', value: this.done ? 100 : pct, target: null, text: Math.round(this.done ? 100 : pct) + '%', label: 'cut' }); else K.ui.tape.show({ mode: 'len', value: Math.min(inch, 60), max: Math.max(30, inch), target: null, text: K.frac(inch), label: 'inches' });
    },
    finish() {
      const p = this.p; let P = this.path.filter((_, i) => i % 1 === 0); // soften hand wobble a little, like a quick pass with a rasp
      P = P.map((a, i) => { const n = P.length, b = P[(i + n - 1) % n], c = P[(i + 1) % n]; return [(a[0] * 2 + b[0] + c[0]) / 4, (a[1] * 2 + b[1] + c[1]) / 4]; });
      const rect = new T.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new T.Vector2((x * p.len) / 2, (y * p.w) / 2))); rect.holes.push(new T.Path(P.map((a) => new T.Vector2(a[0], -a[1])))); const wg = new T.ExtrudeGeometry(rect, { depth: p.t, bevelEnabled: false }); wg.translate(0, 0, -p.t / 2); wg.rotateX(-PI / 2); p.dress(wg, p.cx); this.waste = mesh(wg, p.mat); this.g.updateMatrixWorld(); this.waste.applyMatrix4(this.g.matrixWorld); K.scene.add(this.waste);
      p.poly = P.map((a) => [a[0], a[1]]); p.cut = true; p.build(); this.ov.visible = false; this.done = true; this.t = 0; K.sound.knock(); G().changed(); this.ui(); if (this.tg) { const f = K.fit(p, G().job); K.ui.toast(f.q > 0.94 ? (show.mode === 'line' ? 'Right on the line.' : 'You remembered it perfectly.') : `${f.text.charAt(0).toUpperCase() + f.text.slice(1)}.`); } else K.ui.toast('That\u2019s a shape nobody has made before.');
    },
    leave() { this.m.stop(); this.ov.geometry.dispose(); this.tx.dispose(); this.ov.removeFromParent(); if (this.waste) { this.waste.removeFromParent(); this.waste = null; } this.g.remove(this.p.obj); this.g.removeFromParent(); if (!this.done && this.path.length > 4) K.ui.toast('You backed the blade out. The board is still whole.'); },
  };

  /* =============== sanding and finishing bench =============== */
  const FB = v3(5.38, 0.926, -0.3), enough = () => (K.tut.on ? 0.8 : 0.9);
  S.bench = {
    focus: v3(5.35, 1.0, -0.3), mark: v3(5.3, 1.38, -0.3), reach: 1.95, fov: 44, view(p) { return p.len < 0.3 ? { cam: v3(4.95, 1.4, -0.3), look: v3(5.36, 0.94, -0.3) } : p.len < 0.5 ? { cam: v3(4.8, 1.55, -0.3), look: v3(5.36, 0.93, -0.3) } : { cam: v3(4.62, 1.66, -0.3), look: v3(5.4, 0.9, -0.3) }; },
    prompt() { const p = G().piece; if (!p) return { text: 'Finishing bench. Bring a piece to sand and finish.' }; if (p.fin > 0.95) return { text: 'This piece is finished' }; if (p.isBuild) return { text: 'Finish the piece', ok: true }; const jp = G().job && K.prod(G().job.prod); if (jp && jp.part && p.species === G().job.species && G().partState().made) return { text: 'This is a part. Set it on the joinery bench.' }; if (!p.turned && !p.cut && !p.edge && !p.burn && !p.lam) return { text: p.round ? 'Turn this blank on the lathe first' : 'Cut this board first' }; const b4 = jp && (jp.edge || jp.words || jp.thick) && G().before('bench'); if (b4) return { text: `First: ${b4.charAt(0).toLowerCase() + b4.slice(1)}` }; return { text: p.sand > 0.95 ? 'Finish the piece' : 'Sand the piece', ok: true }; },
    enter(p) {
      this.p = p; K.scene.add(p.obj); p.obj.scale.setScalar(1); p.obj.visible = true; this.h = p.half; this.y = p.round ? FB.y + 0.03 + this.h : FB.y + p.t / 2 + 0.001; p.obj.position.set(FB.x, this.y, FB.z); p.obj.rotation.set(0, -PI / 2, 0); if (p.round) p.obj.rotation.order = 'YXZ'; K.dyn.cradle.visible = p.round; K.dyn.cradle.scale.x = Math.min(1, p.len / 0.42); this.last = null; this.sp = v3(FB.x, this.y + 0.1, FB.z); this.tm = 0; this.m = null; this.tool = p.sand > 0.95 ? this.jobFinish() : 'sand'; this.roll = 0; this.open(); this.ui();
    },
    jobFinish() { return this.p.finish || (G().job ? G().job.finish : 'oil'); },
    open() { if (this.m) this.m.stop(); this.m = this.tool === 'sand' ? (this.p.round ? K.sound.brush() : K.sound.machine('sander')) : K.sound.brush(); const d = K.dyn; d.sander.visible = this.tool === 'sand' && !this.p.round; d.block.visible = this.tool === 'sand' && this.p.round; d.brush.visible = this.tool !== 'sand'; if (this.tool !== 'sand') d.bristle.color.set(K.FINISHES[this.tool].can); },
    pick(t) { this.tool = t; this.open(); K.sound.click(); this.ui(); },
    ui() {
      const p = this.p, st = p.fin > 0.02; const done = p.fin > 0.95; K.ui.tools({
        hint: done ? 'Beautiful. Take it to the counter.' : this.tool === 'sand' ? 'Hold the button and rub over the whole surface.' : 'Hold the button and brush the finish on. Watch the grain wake up.',
        tools: [{ name: p.round ? 'Sanding block' : 'Sander', on: this.tool === 'sand', off: st || p.sand > 0.95, pick: () => this.pick('sand') }, ...Object.keys(K.FINISHES).filter((f) => !K.FINISHES[f].chapter || !K.isLocked(K.FINISHES[f])).map((f) => ({ name: K.FINISHES[f].tool, swatch: K.FINISHES[f].can, on: this.tool === f, off: (st && p.finish !== f) || p.sand < 0.95, pick: () => this.pick(f) }))],
        acts: [{ key: 'E', name: done ? 'Take the piece' : 'Step away', main: done, pick: () => G().leave() }, ...K.markAct(p, () => this.ui())],
      });
    },
    update(dt) {
      const p = this.p, d = K.dyn; const h = onPlane(UP, v3(0, this.y + this.h * 0.9, 0)); const loc = h ? { x: h.z - FB.z, z: -(h.x - FB.x) } : null; let load = 0; const tool = this.tool === 'sand' ? (p.round ? d.block : d.sander) : d.brush; const on = K.down && loc && !(this.tool !== 'sand' && p.fin > 0.95) && !(this.tool === 'sand' && p.sand > 0.95);
      if (p.round) { this.roll += dt * (on ? 2.6 : 0.35); p.obj.rotation.set(this.roll, -PI / 2, 0); }
      if (loc) {
        const lx = K.clamp(loc.x, -p.len / 2 - 0.05, p.len / 2 + 0.05), lz = p.round ? 0 : K.clamp(loc.z, -p.w / 2 - 0.05, p.w / 2 + 0.05); let top = this.y + p.half; if (p.round) { const i = K.clamp(Math.round((lx / p.len + 0.5) * K.LN), 0, K.LN); top = this.y + Math.min(p.R[i], p.S); }
        const orb = on && this.tool === 'sand' && !p.round ? 0.0025 : 0; const g = v3(FB.x - lz + Math.cos(performance.now() * 0.05) * orb, top + (on ? 0 : 0.03), FB.z + lx + Math.sin(performance.now() * 0.05) * orb); if (p.round && this.tool === 'sand') g.y -= 0.045 - 0.001; this.sp.lerp(g, 1 - Math.exp(-24 * dt)); tool.position.copy(this.sp); tool.rotation.set(0, PI / 2, 0); if (this.tool !== 'sand') { tool.rotation.set(0, PI / 2, 0); tool.rotateX(0.65); }
        if (on) {
          const mv = this.last ? Math.hypot(lx - this.last[0], lz - this.last[1]) / dt : 0; load = K.clamp(0.25 + mv * 1.6, 0, 1); const ch = this.tool === 'sand' ? 0 : 1; if (ch === 1 && p.finish !== this.tool) p.setFinish(this.tool); const wd = K.has('pads') ? 1.4 : 1, rate = (ch ? 1500 : 620) * dt * (0.35 + load); const steps = this.last ? Math.min(8, 1 + Math.floor((mv * dt) / 0.02)) : 1;
          for (let k = 1; k <= steps; k++) { const t = k / steps, ax = this.last ? this.last[0] + (lx - this.last[0]) * t : lx, az = this.last ? this.last[1] + (lz - this.last[1]) * t : lz; if (p.round) { const an = -this.roll; p.rub(ax / p.len + 0.5, (((an / (2 * PI)) % 1) + 1) % 1, (0.034 * wd) / p.len, 0.2, ch, rate); } else p.rub(ax / p.len + 0.5, az / p.w + 0.5, ((ch ? 0.036 : 0.058) * wd) / p.len, ((ch ? 0.036 : 0.058) * wd) / p.w, ch, rate); }
          if (ch === 0) K.fx.dust(p.species, tool.position.x + rnd(-0.04, 0.04), top + 0.005, tool.position.z + rnd(-0.05, 0.05), 1, rnd(-0.3, 0.3), 0.15, rnd(-0.3, 0.3), 0.15);
        }
        this.last = on ? [lx, lz] : null;
      }
      this.m && this.m.load(load); this.tm -= dt; if (this.tm <= 0) {
        this.tm = 0.12; if (p.sand < 0.95) { p.sand = Math.min(0.94, p.coverage(0)); if (p.sand > enough()) { p.sand = 1; p.fill(0); K.ui.toast('Smooth. Now pick a finish.'); K.sound.knock(); if (p.fin < 0.02) this.pick(this.jobFinish()); G().changed(); } }
        else if (this.tool !== 'sand' && p.fin < 0.95) { p.fin = Math.min(0.94, p.coverage(1)); if (p.fin > enough()) { p.fin = 1; p.fill(1); K.ui.toast('Look at that grain.'); K.sound.cash(); this.ui(); G().changed(); } else if (p.fin > 0.02 && !this.locked) { this.locked = true; this.ui(); } }
      }
      const pc = (this.tool === 'sand' ? Math.min(1, p.sand / enough()) : Math.min(1, p.fin / enough())) * 100; K.ui.tape.show({ mode: 'pct', value: pc, target: null, text: Math.round(pc) + '%', label: this.tool === 'sand' ? 'sanded' : 'finished' });
    },
    leave() { this.m && this.m.stop(); this.m = null; this.locked = false; const d = K.dyn; d.sander.visible = d.block.visible = d.brush.visible = d.cradle.visible = false; this.p.obj.rotation.order = 'XYZ'; },
  };

  /* =============== places that open a panel or do one thing =============== */
  S.rack = { focus: v3(1.3, 1.3, -4.0), mark: v3(1.3, 1.75, -3.55), reach: 2.6, prompt() { return G().piece ? { text: 'Hands full. Shelve or scrap this piece first.' } : { text: 'Take some wood', ok: true }; }, use() { G().openLumber(); } };
  S.book = { focus: v3(0.28, 1.12, 3.95), mark: v3(0.28, 1.42, 3.8), reach: 2.0, prompt() { const g = G(), j = g.job; return { text: j && j.quest && g.ready() ? 'Compare it with the drawing' : 'Open the old book', ok: true }; }, use() { const g = G(); if (g.job && g.job.quest && g.ready()) g.deliver(); else g.openBook(); } };
  S.door = { focus: v3(2.9, 1.3, 4.4), mark: v3(2.9, 1.6, 4.1), reach: 1.9, prompt() { const n = G().works.length; return { text: n ? `Go to your gallery (${n})` : 'Go to your gallery', ok: true }; }, use() { G().travel('gallery'); } };
  S.counter = { focus: v3(5.5, 1.5, 2.6), mark: v3(5.1, 1.4, 2.6), reach: 2.4, prompt() { const g = G(); return { text: g.job ? (g.ready() && !g.job.quest ? (g.job.build ? 'Sell it' : 'Deliver the job') : 'Look at your job') : 'Look at the job board', ok: true }; }, use() { G().openJobs(); } };
  S.barrel = { focus: v3(1.1, 0.65, 3.75), mark: v3(1.1, 1.05, 3.75), reach: 1.8, prompt() { return G().piece ? { text: 'Scrap this piece', ok: true } : { text: 'Scrap barrel' }; }, use() { G().scrap(); } };
  S.shelf = { focus: v3(-1.9, 1.4, 4.25), mark: v3(-1.9, 1.5, 3.9), reach: 2.2, prompt() { const p = G().piece; return !p ? { text: 'Your shelf' } : p.fin > 0.95 ? { text: 'Put this piece in your gallery', ok: true } : { text: 'Finish the piece before you shelve it' }; }, use() { G().shelve(); } };
  S.radio = { focus: v3(-5.45, 1.03, -1.13), reach: 1.9, tight: 0.94, prompt() { return { text: K.sound.radioOn() ? 'Turn the radio off' : 'Turn the radio on', ok: true }; }, use() { K.sound.radio(!K.sound.radioOn()); } };
  S.light = { focus: v3(5.96, 1.35, 1.35), reach: 1.9, tight: 0.95, prompt() { return { text: K.night ? 'Let the daylight in' : 'Make it night', ok: true }; }, use() { G().setNight(!K.night); } };
  K.jobKind = jobKind; K.isBoard = isBoard;
})();
