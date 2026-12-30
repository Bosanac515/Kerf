/* Kerf: the joinery bench. Drill holes or saw dovetails, then knock the parts together. */
(function () {
  const T = THREE, K = window.K, IN = K.IN, PI = Math.PI, rnd = K.rnd, S = K.stations, G = () => K.game; const v3 = (x, y, z) => new T.Vector3(x, y, z);
  const O = v3(-2.6, 0, 2.6), TOP = 0.932, UP = v3(0, 1, 0); // bench centre, and the height of the drill's base plate
  const W = (x, y, z) => v3(O.x + z, y, O.z - x); // bench coordinates: x to your right, z towards you
  const ray = new T.Raycaster(), pl = new T.Plane(), hit = v3(); const onPlane = (n, p) => { pl.setFromNormalAndCoplanarPoint(n, p); ray.setFromCamera(K.mouse, K.camera); return ray.ray.intersectPlane(pl, hit); };
  const mesh = (g, m) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };
  const FACE = PI / 2; // turn a board so its length runs left to right in front of you
  const job = () => { const j = G().job; return j && j.build ? j : null; };

  /* a Japanese dozuki, the thin-bladed saw made for dovetails. Its straight handle leaves the line in view */
  let saw; function getSaw() {
    if (saw) return saw; saw = new T.Group(); const M = K.M, sh = new T.Shape([[-0.17, 0], [0.06, 0], [0.075, 0.02], [0.06, 0.046], [-0.17, 0.038]].map((p) => new T.Vector2(...p))), g = new T.ExtrudeGeometry(sh, { depth: 0.0008, bevelEnabled: false }); g.translate(0, 0, -0.0004); g.rotateY(-PI / 2); const b = mesh(g, M.steel), back = mesh(new T.BoxGeometry(0.004, 0.008, 0.235), M.brass); back.position.set(0, 0.044, -0.055); back.rotation.x = -0.035;
    const hg = new T.CylinderGeometry(0.0085, 0.0105, 0.24, 18); K.addWp(hg, undefined, 'y'); const h = mesh(hg, M.handle); h.rotation.x = PI / 2 - 0.22; h.position.set(0, 0.052, 0.185); const wrap = mesh(new T.CylinderGeometry(0.0098, 0.0102, 0.05, 18), M.black); wrap.rotation.x = h.rotation.x; wrap.position.set(0, 0.036, 0.1); saw.add(b, back, h, wrap); K.scene.add(saw); saw.visible = false; return saw;
  }

  S.join = {
    focus: v3(-2.45, 0.98, 2.6), mark: v3(-2.45, 1.95, 2.6), reach: 1.9, shadow: 'sun', fov: 42,
    next() { const j = job(); if (!j) return null; const b = K.project(j.build), pt = b.parts.find((p) => !j.parts[p.key]); return pt ? { part: pt } : !j.joint ? { joint: b.joint } : { glue: true }; },
    prompt() {
      const j = job(), p = G().piece, n = this.next(); if (!j) return p ? { text: p.isBuild ? 'This is already glued up' : 'Joinery bench. Put that piece away to start a project.' } : { text: 'Plan a furniture project', ok: true };
      if (p && p.isBuild) return { text: p.fin > 0.95 ? 'Take it to the counter' : 'Take it to the finishing bench' };
      if (n.part) { const st = G().partState(); return st.made ? { text: `Set down the ${n.part.name.toLowerCase()}`, ok: true } : { text: `Next part: ${n.part.name.toLowerCase()}. See your ticket.` }; }
      return p ? { text: 'Your hands are full' } : { text: n.joint ? (n.joint.type === 'drill' ? 'Drill the holes' : 'Saw the dovetails') : 'Glue it together', ok: true };
    },
    use() { const j = job(), n = this.next(); if (!j) return G().openProjects(); if (n.part) return G().setPart(); G().go(S.joint, 'joint'); },
  };

  S.joint = {
    reach: 0, focus: S.join.focus, mark: S.join.mark, shadow: 'sun', fov: 40,
    view() { const n = S.join.next(), b = K.project(job().build); if (n.glue) { const h = { table: 0.46, stool: 0.28, box: 0.14, rack: 0.14, car: 0.17, shelf: 0.22 }[b.id] || 0.3, d = 0.62 + h * 1.5; return { cam: W(0.1 + d * 0.3, 0.94 + h * 0.8 + d * 0.42, d), look: W(0, 0.92 + h * 0.45, 0), fov: 42 }; } return n.joint.type === 'drill' ? { cam: W(0.24, 1.44, 0.66), look: W(0.02, 0.95, 0.0), fov: 40 } : { cam: W(-0.3, 1.52, 0.98), look: W(-0.52, 1.14, 0.34), fov: 28 }; },
    enter() { const n = S.join.next(); this.b = K.project(job().build); this.mode = n.glue ? 'glue' : n.joint.type; this.off = []; this.t = 0; K.dyn.shafts.visible = false; this.sun = K.lights.sun.intensity; K.lights.sun.intensity *= 0.6; // the haze gets in the way of close work
      this.ready = false; this.m = null; this.load = 0; this.obj = null; this[this.mode + 'In'](); this.ui(); },
    ui() {
      const done = this.ready, tip = { drill: 'Slide the board until a blue cross sits right under the bit. Hold the button to drill.', dovetail: 'Line the saw up with a blue line, then hold the button. Let go at the baseline.', glue: 'Click to knock each part home.' }[this.mode];
      K.ui.tools({ hint: done ? { drill: 'Holes done. Next, glue it together.', dovetail: 'You saw the other corners to match. Next, glue it together.', glue: 'Solid. Take it to the finishing bench.' }[this.mode] : tip, acts: [{ key: 'E', name: done ? (this.mode === 'glue' ? 'Pick it up' : 'Next') : 'Step away', main: done, pick: () => G().leave() }] });
    },

    /* ----- drilling ----- */
    drillIn() {
      const jt = this.b.joint, d = Object.assign({}, job().parts[jt.on]); this.p = K.Piece.from(d); this.g = new T.Group(); K.scene.add(this.g); this.g.rotation.y = FACE; this.g.add(this.p.obj); this.m = K.sound.machine('band'); this.k = 0; this.z = 0; this.spin = 0;
      const Wd = 1024, H = Math.round((Wd * this.p.w) / this.p.len); this.px = Wd / this.p.len; this.tx = K.tex(K.canvas(Wd, H, () => {}), true); this.ov = new T.Mesh(new T.PlaneGeometry(this.p.len, this.p.w).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: this.tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); this.ov.userData.noAO = true; this.ov.position.y = this.p.t / 2 + 0.0004; this.g.add(this.ov); this.pos = v3(0, 0, 0); this.last = null; this.aimHole(); this.paint();
    },
    aimHole() { const h = this.b.joint.holes[this.k]; this.pos.set(-h[0] * IN + rnd(0.03, 0.055) * (Math.random() < 0.5 ? -1 : 1), 0, -h[1] * IN + rnd(0.018, 0.035) * (Math.random() < 0.5 ? -1 : 1)); },
    paint() { const c = this.tx.image.getContext('2d'), px = this.px; c.clearRect(0, 0, this.tx.image.width, this.tx.image.height); const at = (x, z) => [(x * IN + this.p.len / 2) * px, (z * IN + this.p.w / 2) * px], r = (this.b.joint.dia / 2) * IN * px; this.b.joint.holes.forEach((h, i) => { const [x, y] = at(...h); if (i >= this.k) { c.strokeStyle = 'rgba(255,255,255,.6)'; for (const [col, w] of [['rgba(255,255,255,.85)', px * 0.0038], ['#0a2fd6', px * 0.0019]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x - r * 1.5, y); c.lineTo(x + r * 1.5, y); c.moveTo(x, y - r * 1.5); c.lineTo(x, y + r * 1.5); c.stroke(); } } else { const o = this.off[i], [a, b] = at(h[0] + o[0], h[1] + o[1]); const gr = c.createRadialGradient(a, b, r * 0.4, a, b, r); gr.addColorStop(0, '#0b0603'); gr.addColorStop(1, '#2a170b'); c.fillStyle = gr; c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); } }); this.tx.needsUpdate = true; },
    drillUp(dt) {
      const d = K.dyn, p = this.p, h = this.b.joint.holes[this.k]; this.spin += dt * 30; d.bit.rotation.y = this.spin; const m = onPlane(UP, v3(0, TOP + p.t, 0)); let load = 0; const go = K.down && !this.ready && !this.wait;
      if (m) { const now = v3(-(m.z - O.z), 0, m.x - O.x); if (this.last && this.z < 0.04 && !K.down && !this.ready) this.pos.addScaledVector(now.clone().sub(this.last), 0.55); this.last = now; } const lx = p.len / 2 + 0.02, lz = p.w / 2 + 0.02; this.pos.x = K.clamp(this.pos.x, -lx, lx); this.pos.z = K.clamp(this.pos.z, -lz, lz);
      this.g.position.copy(W(this.pos.x, TOP + p.t / 2, this.pos.z)); const gap = 0.05, travel = gap + p.t + 0.004; // the bit hovers just above the board
      this.z = go ? Math.min(1, this.z + dt / (this.z > gap / travel ? 1.7 : 0.55)) : K.damp(this.z, 0, 9, dt); const tip = TOP + p.t + gap - this.z * travel, touch = tip < TOP + p.t; d.quill.position.y = tip + 0.137; d.lever.rotation.z = -this.z * 2.4;
      if (go && touch) { load = 0.8; K.fx.dust(p.species, O.x + rnd(-0.01, 0.01), TOP + p.t + 0.004, O.z + rnd(-0.01, 0.01), 3, 0, 0.35, 0, 0.35); if (Math.random() < dt * 14) K.fx.curl(p.species, O.x, TOP + p.t + 0.01, O.z, rnd(-0.4, 0.4), rnd(0.4, 0.9), rnd(-0.4, 0.4), 0.45); }
      if (go && this.z >= 1) { const off = [-this.pos.x / IN - h[0], -this.pos.z / IN - h[1]]; this.off.push(off); this.k++; this.wait = true; this.paint(); K.sound.knock(); const e = Math.hypot(...off); K.ui.toast(e < 0.05 ? 'Dead centre.' : `${K.frac(Math.max(1 / 16, e))} in off.`, 1500); if (this.k >= this.b.joint.holes.length) this.finish(this.off.reduce((a, o) => a + K.clamp(1 - Math.max(0, Math.hypot(...o) - 0.05) / 0.75, 0, 1), 0) / this.k); }
      if (this.wait && !K.down && this.z < 0.05) { this.wait = false; if (!this.ready) this.aimHole(); }
      this.m.load(load); const e = this.ready ? 0 : Math.hypot(this.pos.x / IN + h[0], this.pos.z / IN + h[1]); K.ui.tape.show({ mode: 'pct', value: (this.k / this.b.joint.holes.length) * 100, target: null, text: this.ready ? 'Done' : `${this.k} of ${this.b.joint.holes.length}`, label: 'holes' }); this.near = e;
    },

    /* ----- dovetails ----- */
    dovetailIn() {
      const D = K.DOVETAIL; this.p = K.Piece.from(job().parts.side); const p = this.p; this.g = new T.Group(); K.scene.add(this.g); this.g.add(p.obj); // board stands on end in the vise
      const X = v3(0, 1, 0), Z = v3(0, 0, -1), Y = Z.clone().cross(X); p.obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z)); this.topY = 1.2; this.fz = 0.352 + p.t / 2; this.g.position.copy(W(-0.55, this.topY - p.len / 2, 0.352)); this.saw = getSaw(); this.saw.visible = true; this.saw.rotation.set(0, FACE, 0); this.m = K.sound.brush(); this.k = 0; this.dep = 0; this.x = 0; this.st = 0;
      this.tx = K.tex(K.canvas(1000, 440, () => {}), true); this.ov = new T.Mesh(new T.PlaneGeometry(5 * IN, 2.2 * IN), new T.MeshBasicMaterial({ map: this.tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); this.ov.userData.noAO = true; this.ov.rotation.y = FACE; this.ov.position.copy(W(-0.55, this.topY - 1.1 * IN, this.fz + 0.0004)); K.scene.add(this.ov); this.cuts = []; this.paintTails(); D.cuts.forEach(() => {});
    },
    paintTails() {
      const c = this.tx.image.getContext('2d'), D = K.DOVETAIL, X = (x) => (x + 2.5) * 200, Y = (y) => y * 200; c.clearRect(0, 0, 1000, 440); const line = (a, b, e, f, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(X(a), Y(b)); c.lineTo(X(e), Y(f)); c.stroke(); };
      const ln = (a, b, e, f) => { line(a, b, e, f, 'rgba(255,255,255,.8)', 16); line(a, b, e, f, '#0a2fd6', 8); }; ln(-2.5, D.t, 2.5, D.t); D.cuts.forEach(([x, s], i) => { if (i >= this.k || !this.cuts[i]) ln(x, 0, x + s * D.t * D.slope, D.t); }); this.cuts.forEach((q, i) => { const s = D.cuts[i][1]; line(q.x, 0, q.x + s * q.d * D.slope, q.d, '#0b0503', 9); }); this.tx.needsUpdate = true;
    },
    dovetailUp(dt) {
      const D = K.DOVETAIL, cut = D.cuts[this.k]; let load = 0; if (this.ready || !cut) { this.saw.visible = false; this.m.load(0); this.t += dt; return; } const m = onPlane(v3(1, 0, 0), W(0, 0, this.fz)); const goal = m ? K.clamp((-(m.z - O.z) + 0.55) / IN, -2.45, 2.45) : this.x; if (!this.dep) this.x = K.damp(this.x, goal, 16, dt);
      if (K.down && !this.hold) { this.st += dt * 11; this.dep += dt * 0.42; load = 0.55 + 0.45 * Math.abs(Math.cos(this.st)); K.fx.dust(this.p.species, O.x + this.fz + 0.01, this.topY - this.dep * IN, O.z + 0.55 - this.x * IN, 2, 0.2, 0.1, 0, 0.15); this.cuts[this.k] = { x: this.x, d: Math.min(this.dep, 1.6) }; this.paintTails(); if (this.dep > 1.6) this.hold = true; }
      if (!K.down) { this.hold = false; if (this.dep > 0.35) { const e = Math.abs(this.x - cut[0]), dv = this.dep - D.t; this.off.push([this.x - cut[0], dv]); K.sound.click(); K.ui.toast(e < 0.04 && Math.abs(dv) < 0.06 ? 'Right on the line.' : Math.abs(dv) > e ? (dv > 0 ? 'A little too deep.' : 'A little short of the baseline.') : `${K.frac(Math.max(1 / 16, e))} in off the line.`, 1300); this.k++; this.dep = 0; this.paintTails(); if (this.k >= D.cuts.length) { const q = this.off.reduce((a, o) => a + K.clamp(1 - Math.max(0, Math.abs(o[0]) - 0.03) / 0.4 - Math.max(0, Math.abs(o[1]) - 0.05) / 0.9, 0, 1), 0) / this.k; this.finish(q); return; } } }
      const lean = cut[1] * Math.atan(D.slope); this.saw.position.copy(W(-0.55 + this.x * IN + cut[1] * this.dep * D.slope * IN, this.topY - this.dep * IN + (this.dep ? 0 : 0.012), 0.36 + Math.sin(this.st) * 0.05)); this.saw.rotation.set(0, FACE, 0); this.saw.rotateZ(lean); this.m.load(load);
      K.ui.tape.show({ mode: 'dia', max: 1.7, value: Math.min(this.dep, 1.6), target: D.t, text: `${this.k + 1} of 6`, label: 'cuts' });
    },
    finish(q) { const j = job(); j.joint = { q, off: this.mode === 'dovetail' ? this.off.map((o) => o[0]) : this.off }; this.ready = true; K.sound.cash(); if (this.mode === 'dovetail') { K.sound.knock(); const d = Object.assign({}, j.parts.side); const b = new K.Build({ build: true, pid: 'box', species: j.species, parts: j.parts, joint: j.joint }); const it = b.items.find((i) => i.key === 'side'); this.p.poly = it.p.poly; this.p.build(); this.ov.visible = false; b.dispose(); } K.ui.toast(q > 0.93 ? 'Tight joints. Lovely.' : q > 0.7 ? 'Good joints.' : 'Loose, but the glue will hold.'); G().changed(); this.ui(); },

    /* ----- glue-up ----- */
    glueIn() { const j = job(); this.build = new K.Build({ build: true, pid: j.build, species: j.species, parts: j.parts, joint: j.joint, cost: j.cost }); const o = this.build.obj; K.scene.add(o); o.position.copy(W(0, 0.902 - this.build.low, 0.12)); o.rotation.y = FACE; if (this.b.id !== 'box' && this.b.id !== 'car') o.rotation.y += 0.0; this.todo = this.build.items.filter((i) => i.out); this.gap = { table: 0.16, stool: 0.12 }[this.b.id] || 0.1; this.todo.forEach((i) => { i.s = 1; i.to = 1; }); this.was = false; this.tap = 0; K.dyn.quill.visible = K.dyn.lever.visible = false; },
    glueUp(dt) {
      const it = this.todo[0]; if (K.down && !this.was && it && !this.ready) { it.to = it.to > 0.6 ? 0.4 : 0; K.sound.knock(); this.tap = 1; K.fx.dust(this.build.species, ...it.p.obj.getWorldPosition(v3()).toArray(), 6, 0, 0.2, 0, 0.25); } this.was = K.down;
      let left = 0; for (const i of this.build.items) if (i.out) { i.s = K.damp(i.s, i.to, 26, dt); const wob = i === it && i.to === 1 ? Math.sin(performance.now() / 260) * 0.05 : 0; const dir = i.p.round ? 1 : 1; i.p.obj.position.copy(i.home).addScaledVector(i.out, (i.s + wob) * this.gap * dir); if (i.to > 0) left++; }
      if (it && it.to === 0) this.todo.shift(); if (!left && !this.ready) { this.ready = true; const g = G(), j = job(); g.piece = this.build; this.build.mean = 0; j.glued = true; K.sound.cash(); K.ui.toast('Glued and clamped.'); g.changed(); this.ui(); } const n = this.build.items.filter((i) => i.out).length; K.ui.tape.show({ mode: 'pct', value: ((n - left) / n) * 100, target: null, text: `${n - left} of ${n}`, label: 'parts' });
    },
    update(dt) { this[this.mode + 'Up'](dt); },
    busy() { return this.mode === 'drill' && this.z > 0.3 && K.down; },
    leave() {
      if (this.m) this.m.stop(); const d = K.dyn; d.shafts.visible = true; K.lights.sun.intensity = this.sun; d.quill.position.y = 1.34; d.quill.visible = d.lever.visible = true; d.lever.rotation.z = 0; if (this.saw) this.saw.visible = false; if (this.ov) { this.ov.removeFromParent(); this.ov.geometry.dispose(); this.tx.dispose(); this.ov = null; } if (this.p) { this.p.dispose(); this.p = null; } if (this.g) { this.g.removeFromParent(); this.g = null; }
      if (this.mode === 'glue') { if (!this.ready) this.build.dispose(); this.build = null; } else if (this.ready) this.again = true; else if (this.off.length) K.ui.toast('Unfinished holes and cuts start over next time.');
    },
  };

  /* ---------- finishing something with several parts: it turns while you brush ---------- */
  const FB = v3(5.38, 0.926, -0.3);
  S.bench.forBuild = {
    focus: S.bench.focus, mark: S.bench.mark, reach: 0, fov: 44,
    view(p) { const s = Math.max(p.tall, p.wide * 0.62), d = 0.42 + s * 1.7; return { cam: v3(FB.x - d, FB.y + p.tall * 0.62 + d * 0.38, FB.z), look: v3(FB.x, FB.y + p.tall * 0.46, FB.z), fov: 42 }; },
    enter(p) { this.p = p; K.scene.add(p.obj); p.obj.scale.setScalar(1); p.obj.visible = true; p.obj.rotation.set(0, -PI / 2, 0); p.obj.position.set(FB.x, FB.y - p.low, FB.z); this.ang = -PI / 2; this.tool = p.finish || G().job.finish; this.m = K.sound.brush(); this.sp = v3(FB.x - 0.2, FB.y + 0.3, FB.z); this.tm = 0; K.dyn.brush.visible = true; this.meshes = p.items.map((i) => { i.p.obj.userData.item = i.p; return i.p.obj; }); this.pick(this.tool); },
    pick(t) { this.tool = t; K.dyn.bristle.color.set(K.FINISHES[t].can); this.ui(); },
    ui() { const p = this.p, st = p.fin > 0.02, done = p.fin > 0.95; K.ui.tools({ hint: done ? 'Beautiful. Take it to the counter.' : 'Hold the button and brush. It turns so you can reach every side.', tools: Object.keys(K.FINISHES).filter((f) => !K.FINISHES[f].chapter || !K.isLocked(K.FINISHES[f])).map((f) => ({ name: K.FINISHES[f].tool, swatch: K.FINISHES[f].can, on: this.tool === f, off: st && p.finish !== f, pick: () => this.pick(f) })), acts: [{ key: 'E', name: done ? 'Take it' : 'Step away', main: done, pick: () => G().leave() }, ...K.markAct(p, () => this.ui())] }); },
    update(dt) {
      const p = this.p, done = p.fin > 0.95; this.ang += dt * (K.down && !done ? 0.75 : 0.3); p.obj.rotation.y = this.ang; p.obj.updateMatrixWorld(); ray.setFromCamera(K.mouse, K.camera); const h = ray.intersectObjects(this.meshes, false)[0]; let load = 0;
      if (h) { this.sp.lerp(h.point.clone().addScaledVector(ray.ray.direction, K.down ? -0.004 : -0.03), 1 - Math.exp(-22 * dt)); if (K.down && !done) { load = 0.7; const q = h.object.userData.item, l = h.object.worldToLocal(h.point.clone()); if (p.finish !== this.tool) p.setFinish(this.tool); const r = 0.055 * (K.has('pads') ? 1.4 : 1), a = 2400 * dt; if (q.round) q.rub(l.x / q.len + 0.5, (((Math.atan2(l.z, l.y) / (2 * PI)) % 1) + 1) % 1, r / q.len, 0.3, 1, a); else q.rub(l.x / q.len + 0.5, l.z / q.w + 0.5, r / q.len, r / q.w, 1, a); } }
      const b = K.dyn.brush; b.position.copy(this.sp); b.rotation.set(0, PI / 2, 0); b.rotateX(0.95); this.m.load(load); this.tm -= dt; if (this.tm <= 0 && !done) { this.tm = 0.15; const was = p.fin; p.fin = p.coverage(1); if (p.fin > 0.8) { p.fin = 1; p.fill(1); K.ui.toast('Look at that.'); K.sound.cash(); this.ui(); G().changed(); } else if (was < 0.02 && p.fin >= 0.02) this.ui(); }
      const pc = Math.min(1, p.fin / 0.8) * 100; K.ui.tape.show({ mode: 'pct', value: pc, target: null, text: Math.round(pc) + '%', label: 'finished' });
    },
    leave() { this.m.stop(); K.dyn.brush.visible = false; },
  };
})();
