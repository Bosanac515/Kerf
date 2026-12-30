/* Kerf: furniture and other things made from several parts. Sizes in inches. */
(function () {
  const T = THREE, K = window.K, IN = K.IN, PI = Math.PI;
  const up = (pts) => pts.map(([x, y]) => [x, -y]); const ring = (r, n = 14) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 2 * PI) * r, Math.sin((i / n) * 2 * PI) * r]);
  const V = (x, y, z) => new T.Vector3(x * IN, y * IN, z * IN), AX = new T.Vector3(1, 0, 0);

  // how a part sits in the finished piece: where, which way it points, and which way it slides in
  const flat = (x, y, z, slide) => ({ p: V(x, y, z), q: new T.Quaternion(), out: slide });
  const basis = (ex, ez) => { const X = new T.Vector3(...ex), Z = new T.Vector3(...ez), Y = Z.clone().cross(X); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z)); };
  // a turned leg or peg whose left end sits at point a and which points along d
  const stick = (a, d, len) => { const n = d.clone().normalize(); return { p: a.clone().addScaledVector(n, (len / 2) * IN), q: new T.Quaternion().setFromUnitVectors(AX, n), out: n.clone() }; };
  const leg = (h, top, len, splay) => { const r = Math.hypot(h[0], h[1]) || 1, s = Math.sin(splay), c = Math.cos(splay); return stick(V(h[0], top, h[1]), new T.Vector3((h[0] / r) * s, -c, (h[1] / r) * s), len); };

  /* dovetails: board 5 in wide, 3/4 in thick. Each cut = [offset across the board at the end, lean direction] */
  const DT = (K.DOVETAIL = { w: 5, t: 0.75, slope: 1 / 7, cuts: [[-2.2, 1], [-1.47, -1], [-1.03, 1], [1.03, -1], [1.47, 1], [2.2, -1]] });
  // outline of a tail board. off = how far each saw cut missed the line, in inches
  function tails(L, off) {
    const h = DT.w / 2, X = L / 2, B = X - DT.t, run = DT.t * DT.slope, c = DT.cuts.map(([z, s], i) => [z + ((off && off[i]) || 0), s]); const end = (sx) => { const p = [[sx * B, -h]]; c.forEach(([z, s], i) => { const inner = [sx * B, z + s * run], outer = [sx * X, z]; if (i % 2 === 0) p.push(inner, outer); else p.push(outer, inner); }); p.push([sx * B, h]); return p; };
    return end(1).concat(end(-1).reverse()).map(([x, z]) => [x * IN, z * IN]);
  }
  function pins(L) {
    const h = DT.w / 2, X = L / 2 - 0.012, B = L / 2 - DT.t, run = DT.t * DT.slope, c = DT.cuts, g = [[-h, c[0][0] + run], [c[1][0] - run, c[2][0] + run], [c[3][0] - run, c[4][0] + run], [c[5][0] - run, h]]; const end = (sx) => { const p = []; g.forEach(([a, b]) => p.push([sx * B, a], [sx * X, a], [sx * X, b], [sx * B, b])); return p; };
    return end(1).concat(end(-1).reverse()).map(([x, z]) => [x * IN, z * IN]);
  }

  const LEG = [[0, 0.5], [1.3, 0.5], [1.6, 0.66], [4.2, 1.02], [6.4, 1.08], [9, 0.8], [10.4, 0.66], [11, 0.58]];
  K.PROJECTS = [
    { id: 'rack', name: 'Coat rack', jobs: 1, pay: 48, look: 'Four turned pegs in a narrow board. A good first joint.',
      parts: [{ key: 'board', name: 'Back board', kind: 'saw', stock: 'strip', inches: 24, qty: 1 }, { key: 'peg', name: 'Peg', kind: 'turn', len: 6, qty: 4, prof: [[0, 0.4], [0.8, 0.4], [0.9, 0.72], [1.15, 0.74], [1.5, 0.46], [3.2, 0.36], [4.3, 0.48], [5, 0.84], [5.4, 0.9], [5.8, 0.62], [6, 0.3]] }],
      joint: { type: 'drill', on: 'board', dia: 0.8, holes: [[-9, 0], [-3, 0], [3, 0], [9, 0]] },
      place: (h) => [['board', { p: V(0, 2.5, 0), q: basis([1, 0, 0], [0, -1, 0]), out: null }], ...h.map(([x, z]) => ['peg', stick(V(x, 2.5 - z, -0.37), new T.Vector3(0, 0.12, 1), 6)])] },
    { id: 'car', name: 'Toy car', jobs: 1, pay: 34, look: 'One shape, four wheels, two axle holes. Built to be raced across a kitchen floor.',
      parts: [{ key: 'body', name: 'Body', kind: 'shape', qty: 1, pts: up([[6.5, -0.9], [6.2, 0.4], [4.6, 0.95], [2.9, 1.2], [1.5, 2.9], [-1.7, 3.1], [-3.7, 1.5], [-5.8, 1.1], [-6.5, -0.4], [-6.0, -1.6], [0, -1.75], [5.8, -1.7]]) }, { key: 'wheel', name: 'Wheel', kind: 'turn', len: 1.4, qty: 4, prof: [[0, 1.1], [0.25, 1.45], [0.7, 1.52], [1.15, 1.45], [1.4, 1.1]] }],
      joint: { type: 'drill', on: 'body', dia: 0.5, holes: [[-3.9, 0.9], [3.9, 0.9]] },
      place: (h) => [['body', { p: V(0, 3.2, 0), q: basis([1, 0, 0], [0, -1, 0]), out: null }], ...h.flatMap(([x, z]) => [1, -1].map((s) => ['wheel', stick(V(x, 3.2 - z, s * 0.66), new T.Vector3(0, 0, s), 1.4)]))] },
    { id: 'stool', name: 'Milking stool', jobs: 2, pay: 70, look: 'Three legs, so it never rocks, even on a barn floor.',
      parts: [{ key: 'seat', name: 'Seat', kind: 'shape', qty: 1, pts: ring(4.7) }, { key: 'leg', name: 'Leg', kind: 'turn', len: 11, qty: 3, prof: LEG }],
      joint: { type: 'drill', on: 'seat', dia: 1, holes: [[0, -3], [-2.6, 1.5], [2.6, 1.5]] },
      place: (h) => [['seat', flat(0, 10.1, 0, null)], ...h.map((q) => ['leg', leg(q, 10.74, 11, 0.21)])] },
    { id: 'shelf', name: 'Bracket shelf', jobs: 3, pay: 62, look: 'A deep shelf on two sawn brackets.',
      parts: [{ key: 'board', name: 'Shelf', kind: 'saw', inches: 22, qty: 1 }, { key: 'bracket', name: 'Bracket', kind: 'shape', qty: 2, pts: up([[4.1, 3.1], [3.9, 3.7], [0, 3.75], [-3.7, 3.75], [-4.1, 3.4], [-4.1, 0], [-4.1, -3.4], [-3.6, -3.8], [-2.7, -3.4], [-2.2, -1.4], [-0.5, 0.9], [2.0, 2.0], [3.8, 2.4]]) }],
      joint: { type: 'drill', on: 'board', dia: 0.5, holes: [[-7.5, -2.4], [-7.5, 1.6], [7.5, -2.4], [7.5, 1.6]] },
      place: (h) => [['board', flat(0, 8.15, 0, null)], ...[[0, 1], [2, 3]].map(([a, b]) => ['bracket', { p: V((h[a][0] + h[b][0]) / 2, 3.78, -0.8), q: basis([0, 0, 1], [0, -1, 0]), out: new T.Vector3(0, -1, 0) }])] },
    { id: 'table', name: 'Side table', jobs: 4, pay: 95, look: 'Four splayed legs wedged straight through the top.',
      parts: [{ key: 'top', name: 'Top', kind: 'saw', inches: 16, qty: 1 }, { key: 'leg', name: 'Leg', kind: 'turn', qty: 4, prof: [[0, 0.5], [1.4, 0.5], [1.7, 0.7], [3.4, 0.55], [3.8, 0.85], [4.2, 0.85], [4.6, 0.6], [8.5, 1.05], [13, 0.78], [16.6, 0.5], [17.3, 0.62], [18, 0.5]] }],
      joint: { type: 'drill', on: 'top', dia: 1, holes: [[-5.9, -3.2], [5.9, -3.2], [-5.9, 3.2], [5.9, 3.2]] },
      place: (h) => [['top', flat(0, 17.05, 0, null)], ...h.map((q) => ['leg', leg(q, 17.69, 18, 0.14)])] },
    { id: 'box', name: 'Dovetail box', jobs: 5, pay: 105, look: 'Six careful saw cuts. The joint that shows everyone how good you are.',
      parts: [{ key: 'side', name: 'Long side', kind: 'saw', stock: 'strip', inches: 14, qty: 2 }, { key: 'end', name: 'Short side', kind: 'saw', stock: 'strip', inches: 8, qty: 2 }],
      joint: { type: 'dovetail', on: 'side' }, floor: true,
      place: () => [['side', { p: V(0, 2.5, 3.625), q: basis([1, 0, 0], [0, -1, 0]), out: new T.Vector3(0, 0, 1) }], ['end', { p: V(6.625, 2.5, 0), q: basis([0, 0, 1], [0, -1, 0]), out: null }], ['end', { p: V(-6.625, 2.5, 0), q: basis([0, 0, 1], [0, -1, 0]), out: null }], ['side', { p: V(0, 2.5, -3.625), q: basis([-1, 0, 0], [0, -1, 0]), out: new T.Vector3(0, 0, -1) }]] },
  ];
  K.PARTS = {}; for (const b of K.PROJECTS) for (const p of b.parts) { p.id = `p-${b.id}-${p.key}`; p.part = true; p.of = b.id; K.PARTS[p.id] = p; }
  for (const b of K.PROJECTS) K.PARTS['b-' + b.id] = { id: 'b-' + b.id, kind: 'build', name: b.name, of: b.id };
  K.project = (id) => K.PROJECTS.find((b) => b.id === id);
  K.stockFor = (pr) => pr.stock || K.formFor(pr.kind);
  // several small turnings come out of one blank, and two short boards out of one long one
  K.stockCount = (pr) => { if (!pr.part) return 1; const per = pr.kind === 'turn' ? Math.max(1, Math.floor(17.5 / ((pr.len || 18) + 0.3))) : pr.kind === 'saw' ? Math.max(1, Math.floor(27.6 / pr.inches)) : 1; return Math.ceil(pr.qty / per); };
  K.woodCost = (b, species) => b.parts.reduce((a, p) => a + K.stockCount(p) * K.price(species, K.stockFor(p)), 0);
  K.buildPay = (b, species) => Math.round(b.pay + K.woodCost(b, species) * 1.6);

  /* ---------- a finished build: several pieces moving as one ---------- */
  class Build {
    constructor(j) {
      this.isBuild = true; this.round = false; this.poly = null; this.species = j.species; this.pid = j.pid; this.data = j; this.cost = j.cost || 0; this.finish = null; this.sand = 1; this.fin = 0; this.cut = this.turned = true; this.obj = new T.Group(); this.items = [];
      const b = K.project(j.pid), off = (j.joint && j.joint.off) || [], holes = b.joint.holes ? b.joint.holes.map((h, i) => [h[0] + (off[i] ? off[i][0] : 0), h[1] + (off[i] ? off[i][1] : 0)]) : null;
      b.place(holes).forEach(([key, at], i) => {
        const d = Object.assign({}, j.parts[key], { sand: 1, fin: 0, finish: null, mark: null }); d.seed = [d.seed[0] + i * 1.37, d.seed[1] * (i % 2 ? 1 : 0.8), d.seed[2] + (i % 3) * 0.013];
        if (b.joint.type === 'dovetail') { d.w = DT.w * IN; delete d.edge; delete d.burn; const pr = b.parts.find((p) => p.key === key); d.poly = key === 'side' ? tails(pr.inches, off) : pins(pr.inches); d.len = pr.inches * IN; }
        const p = K.Piece.from(d); p.obj.position.copy(at.p); p.obj.quaternion.copy(at.q); this.obj.add(p.obj); this.items.push({ p, key, home: at.p.clone(), out: at.out });
      });
      if (b.floor) { const m = new T.Mesh(K.addWp(K.cbox(12.9 * IN, 0.25 * IN, 6.9 * IN, 0.001)), K.M.w_pine); m.position.y = 0.6 * IN; m.castShadow = m.receiveShadow = true; this.obj.add(m); this.floor = m; }
      const bx = new T.Box3().setFromObject(this.obj), s = bx.getSize(new T.Vector3()), c = bx.getCenter(new T.Vector3()); this.tall = s.y; this.wide = Math.max(s.x, s.z); this.len = s.x; this.w = s.z; this.t = s.y; this.low = bx.min.y; this.mid = c;
      if (j.finish) { this.setFinish(j.finish); if (j.fin > 0.5) { this.fin = 1; this.fill(1); } } if (j.mark) this.setMark(j.mark);
    }
    get half() { return this.tall / 2; }
    get mark() { return this.data.mark; }
    fill(ch, v) { for (const i of this.items) i.p.fill(ch, v); }
    coverage(ch) { return this.items.reduce((a, i) => a + i.p.coverage(ch), 0) / this.items.length; }
    setFinish(id) { this.finish = id; for (const i of this.items) i.p.setFinish(id); }
    setMark(t) { this.data.mark = t; const i = this.items.find((q) => !q.p.round) || this.items[0]; i.p.setMark(t); }
    toJSON() { return Object.assign({}, this.data, { build: true, finish: this.finish, fin: this.fin, cost: this.cost, cut: true }); }
    dispose() { this.obj.removeFromParent(); for (const i of this.items) i.p.dispose(); if (this.floor) this.floor.geometry.dispose(); }
  }
  K.Build = Build;
  K.revive = (d) => (d.build ? new Build(d) : K.Piece.from(d)); // any saved thing, back into 3D

  // a perfect part, and a perfect build, for pictures
  K.samplePart = function (pr, species) { const p = new K.Piece(K.stockFor(pr), species); if (pr.kind === 'saw') p.len = pr.inches * IN; if (pr.kind === 'shape') p.poly = K.outline(pr, 120); if (pr.kind === 'turn') { p.R = Float32Array.from(K.profile(pr)); p.len = (pr.len || 18) * IN; } p.cut = p.turned = true; const j = p.toJSON(); p.dispose(); return j; };
  K.sampleBuild = function (b, species, finish) { const parts = {}; b.parts.forEach((p) => (parts[p.key] = K.samplePart(p, species))); return new Build({ build: true, pid: b.id, species, parts, joint: { off: [] }, finish, fin: 1 }); };
})();
