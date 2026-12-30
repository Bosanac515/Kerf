/* Kerf: the piece of wood you are working on, and the jobs that ask for it. */
(function () {
  const T = THREE, K = window.K, IN = K.IN, PI = Math.PI;
  const MW = 128, MH = 64, N = 176, M = 64;
  K.LN = N;
  // angles never change, so work them out once. FLAT is how far the square blank reaches at each angle.
  const TH = Array.from({ length: M + 1 }, (_, j) => (j / M) * 2 * PI), flat = (t) => 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)), 1e-4);
  const COS = TH.map(Math.cos), SIN = TH.map(Math.sin), FLAT = TH.map(flat), FLAT0 = TH.map((t) => flat(t - 0.04)), FLAT2 = TH.map((t) => flat(t + 0.04));

  class Piece {
    constructor(form, species, lam) {
      this.lam = lam || null; this.edge = null; this.burn = null; this.form = form; this.species = species; this.seed = K.newSeed(); this.finish = null; this.sand = 0; this.fin = 0; this.turned = false; this.cut = false; this.cost = 0;
      if (form === 'blank') { this.len = 18 * IN; this.S = 1.625 * IN; this.R = new Float32Array(N + 1).fill(this.S * 1.4143); this.seed[1] = 0.05; this.seed[2] = 0.02; }
      else { this.len = (form === 'short' ? 16 : 28) * IN; this.w = (form === 'strip' ? 5 : 10) * IN; this.t = (form === 'strip' ? 0.75 : 1.25) * IN; this.cx = 0; this.poly = null; }
      this.maskData = new Uint8Array(MW * MH * 4); this.mask = new T.DataTexture(this.maskData, MW, MH, T.RGBAFormat); this.mask.magFilter = this.mask.minFilter = T.LinearFilter; this.mask.wrapT = form === 'blank' ? T.RepeatWrapping : T.ClampToEdgeWrapping; this.mask.needsUpdate = true;
      this.mat = K.pieceMat(species, this.mask, form === 'blank' ? 1 : 0, this.lam);
      this.obj = new T.Mesh(new T.BufferGeometry(), this.mat); this.obj.castShadow = this.obj.receiveShadow = true;
      this.build();
    }
    get round() { return this.form === 'blank'; }
    get half() { return this.round ? Math.max(...this.R.map((r) => Math.min(r, this.S))) : this.t / 2; }
    build() {
      const old = this.obj.geometry; if (this.lam) this.mat.userData.u.uSd.value.fromArray(this.seed);
      if (this.round) this.obj.geometry = this.latheGeo();
      else if (this.edge) this.obj.geometry = K.edgeGeo(this, this.edge.type).geo;
      else if (this.poly) this.obj.geometry = this.polyGeo();
      else this.obj.geometry = this.boardGeo(this.len, this.cx);
      old.dispose(); this.inside = null; if (this.mark) this.setMark(this.mark); if (this.burn) this.setBurn(this.burn);
    }
    // words, pictures and lines from the laser
    setBurn(b) { if (this.burnMesh) { const m = this.burnMesh; m.removeFromParent(); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); this.burnMesh = null; } this.burn = b; if (b) { this.burnMesh = K.burnMesh(this, b); this.obj.add(this.burnMesh); } }
    // burn the maker's mark into the surface
    setMark(t) { if (this.markMesh) { this.markMesh.removeFromParent(); this.markMesh.geometry.dispose(); this.markMesh = null; } this.mark = t; if (t) { this.markMesh = K.markMesh(this, t); this.obj.add(this.markMesh); } }
    // give any board-shaped geometry its grain coordinates and mask coordinates
    dress(g, cx) {
      const p = g.attributes.position, n = p.count, wp = new Float32Array(n * 3), mk = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); wp[i * 3] = x + cx + this.seed[0]; wp[i * 3 + 1] = y + this.seed[1]; wp[i * 3 + 2] = z + this.seed[2]; mk[i * 2] = x / this.len + 0.5; mk[i * 2 + 1] = z / this.w + 0.5; }
      g.setAttribute('wp', new T.BufferAttribute(wp, 3)); g.setAttribute('mk', new T.BufferAttribute(mk, 2)); return g;
    }
    boardGeo(len, cx, w = this.w) { return this.dress(K.cbox(len, this.t, w, 0.0016), cx); }
    polyGeo() {
      const s = new T.Shape(this.poly.map((p) => new T.Vector2(p[0], -p[1])));
      const b = 0.0022, g = new T.ExtrudeGeometry(s, { depth: this.t - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2 });
      g.translate(0, 0, -(this.t - 2 * b) / 2); g.rotateX(-PI / 2); return this.dress(g, this.cx);
    }
    latheGeo() {
      const g = new T.BufferGeometry(), side = (N + 1) * (M + 1), cap = M + 2, n = side + cap * 2, ix = [];
      for (const [k, s] of [['position', 3], ['normal', 3], ['wp', 3], ['mk', 2]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s));
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
      for (let e = 0; e < 2; e++) { const c = side + e * cap; for (let j = 0; j < M; j++) e ? ix.push(c, c + 1 + j, c + 2 + j) : ix.push(c, c + 2 + j, c + 1 + j); }
      g.setIndex(ix); this.obj.geometry = g; this.updateLathe(g); return g;
    }
    // Rebuild the turned surface. Pass a range of rings to touch only the part under the chisel.
    updateLathe(g = this.obj.geometry, from = 0, to = N) {
      const at = g.attributes, P = at.position.array, Q = at.normal.array, W = at.wp.array, U = at.mk.array, L = this.len, sd = this.seed, side = (N + 1) * (M + 1), dx = L / N, R = this.R, S = this.S;
      const i0 = Math.max(0, from), i1 = Math.min(N, to), all = i0 === 0 && i1 === N;
      for (let i = i0; i <= i1; i++) {
        const x = (i / N - 0.5) * L, ra = R[i], rb = R[Math.min(N, i + 1)], rc = R[Math.max(0, i - 1)], span = dx * (i === 0 || i === N ? 1 : 2);
        for (let j = 0; j <= M; j++) {
          const k = (i * (M + 1) + j) * 3, c = COS[j], s = SIN[j], f = S * FLAT[j], r = ra < f ? ra : f, y = r * c, z = r * s;
          P[k] = x; P[k + 1] = y; P[k + 2] = z; W[k] = x + sd[0]; W[k + 1] = y + sd[1]; W[k + 2] = z + sd[2]; if (all) { const u = (k / 3) * 2; U[u] = i / N; U[u + 1] = j / M; }
          const slope = (Math.min(rb, f) - Math.min(rc, f)) / span, dt = (Math.min(ra, S * FLAT2[j]) - Math.min(ra, S * FLAT0[j])) / (0.08 * r);
          const nx = -slope, ny = c + dt * s, nz = s - dt * c, q = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); Q[k] = nx * q; Q[k + 1] = ny * q; Q[k + 2] = nz * q;
        }
      }
      for (let e = 0; e < 2; e++) {
        const i = e ? N : 0; if (i < i0 || i > i1) continue; const c = side + e * (M + 2), x = (e ? 0.5 : -0.5) * L;
        for (let j = -1; j <= M; j++) { const k = c + 1 + j, src = i * (M + 1) + Math.max(j, 0); const y = j < 0 ? 0 : P[src * 3 + 1], z = j < 0 ? 0 : P[src * 3 + 2]; P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; Q[k * 3] = e ? 1 : -1; W[k * 3] = x + sd[0]; W[k * 3 + 1] = y + sd[1]; W[k * 3 + 2] = z + sd[2]; U[k * 2] = e; U[k * 2 + 1] = Math.max(j, 0) / M; }
      }
      for (const a of all ? ['position', 'normal', 'wp', 'mk'] : ['position', 'normal', 'wp']) { const b = at[a]; if (!all) { b.addUpdateRange(i0 * (M + 1) * 3, (i1 - i0 + 1) * (M + 1) * 3); if (i0 === 0) b.addUpdateRange(side * 3, (M + 2) * 3); if (i1 === N) b.addUpdateRange((side + M + 2) * 3, (M + 2) * 3); } else b.clearUpdateRanges(); b.needsUpdate = true; }
      if (all) g.computeBoundingSphere();
    }
    // part the finished shape off the blank. a and b are inches from the left end
    trim(a, b) {
      const old = this.R, R = new Float32Array(N + 1), len = this.len / IN; for (let i = 0; i <= N; i++) { const q = ((a + (i / N) * (b - a)) / len) * N, k = Math.min(N - 1, Math.floor(q)), t = q - k; R[i] = Math.min(old[k], this.S * 1.4143) * (1 - t) + Math.min(old[k + 1], this.S * 1.4143) * t; }
      this.seed[0] += ((a + b) / 2 - len / 2) * IN; this.R = R; this.len = (b - a) * IN; this.build();
    }
    /* rub at mask position u,v. ch 0 = sanding, 1 = finish */
    rub(u, v, ru, rv, ch, amt) {
      const d = this.maskData; const i0 = Math.floor((u - ru) * MW), i1 = Math.ceil((u + ru) * MW), j0 = Math.floor((v - rv) * MH), j1 = Math.ceil((v + rv) * MH);
      for (let j = j0; j <= j1; j++) { let jj = j; if (this.round) jj = ((j % MH) + MH) % MH; else if (j < 0 || j >= MH) continue;
        for (let i = Math.max(0, i0); i <= Math.min(MW - 1, i1); i++) { const q = ((i + 0.5) / MW - u) / ru, w = ((j + 0.5) / MH - v) / rv, r = q * q + w * w; if (r > 1) continue; const k = (jj * MW + i) * 4 + ch; d[k] = Math.min(255, d[k] + amt * (1 - r * 0.7)); if (ch === 0 && d[k + 2] > 70) d[k + 2] = Math.max(70, d[k + 2] - amt * 0.5); } }
      this.mask.needsUpdate = true;
    }
    fill(ch, val = 255) { for (let i = ch; i < this.maskData.length; i += 4) this.maskData[i] = val; this.mask.needsUpdate = true; }
    coverage(ch) {
      if (!this.inside) { const a = (this.inside = new Uint8Array(MW * MH)).fill(1); if (this.poly) for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) a[j * MW + i] = K.inPoly(this.poly, ((i + 0.5) / MW - 0.5) * this.len, ((j + 0.5) / MH - 0.5) * this.w) ? 1 : 0; }
      let n = 0, s = 0; for (let i = 0; i < MW * MH; i++) if (this.inside[i]) { n++; s += Math.min(1, this.maskData[i * 4 + ch] / 215); } return s / n;
    }
    setFinish(id) { const f = K.FINISHES[id]; this.finish = id; const u = this.mat.userData.u; u.uFin.value.set(f.color); u.uMode.value = f.mode; }
    toJSON() { const r = (x) => Math.round(x * 1e5) / 1e5; return { form: this.form, species: this.species, seed: this.seed.map(r), len: r(this.len), cx: this.cx, poly: this.poly && this.poly.map((p) => p.map(r)), R: this.R && Array.from(this.R, r), finish: this.finish, sand: this.sand, fin: this.fin, turned: this.turned, cut: this.cut, cost: this.cost, mark: this.mark || undefined, w: this.w && r(this.w), t: this.t && r(this.t), lam: this.lam || undefined, edge: this.edge || undefined, burn: this.burn || undefined }; }
    static from(j) {
      const p = new Piece(j.form, j.species, j.lam); p.seed = j.seed; p.len = j.len; p.cx = j.cx; p.poly = j.poly; if (j.R) p.R = Float32Array.from(j.R); p.turned = j.turned; p.cut = j.cut; p.cost = j.cost || 0; if (j.w) p.w = j.w; if (j.t) p.t = j.t; if (j.edge) p.edge = { ...j.edge }; if (j.burn && !p.round) p.burn = j.burn; p.sand = j.sand; p.fin = j.fin; p.build();
      if (j.edge) K.scorch(p); if (j.sand > 0.5) p.fill(0); if (j.finish) p.setFinish(j.finish); if (j.fin > 0.5) p.fill(1); if (j.mark) p.setMark(j.mark); return p;
    }
    dispose() { this.setBurn(null); if (this.markMesh) this.markMesh.geometry.dispose(); this.obj.removeFromParent(); this.obj.geometry.dispose(); this.mat.dispose(); this.mask.dispose(); }
  }
  K.Piece = Piece;

  K.inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

  /* ---------- things people order. Sizes in inches ---------- */
  const mirror = (h) => h.concat(h.slice(1, -1).reverse().map(([x, y]) => [x, -y]));
  K.PRODUCTS = [
    { id: 'cutting', kind: 'saw', name: 'Cutting board', inches: 14, pay: 36 },
    { id: 'bread', kind: 'saw', name: 'Bread board', inches: 11.5, pay: 34 },
    { id: 'shelf', kind: 'saw', name: 'Wall shelf', inches: 22.5, pay: 30 },
    { id: 'sign', kind: 'saw', name: 'Sign blank', inches: 19.75, pay: 30 },
    // these use the newer machines. lam: glued-up pattern. thick: planed to this. edge: router shape. words: engraved, chosen per customer
    { id: 'ledge', kind: 'saw', name: 'Picture ledge', inches: 20, pay: 44, jobs: 1, thick: 0.75, edge: 'cove' },
    { id: 'tray', kind: 'shape', name: 'Serving tray', pay: 62, jobs: 1, edge: 'round', pts: [[7.3, 0], [6.9, 2.4], [5.2, 3.8], [0, 4.0], [-5.2, 3.8], [-6.9, 2.4], [-7.3, 0], [-6.9, -2.4], [-5.2, -3.8], [0, -4.0], [5.2, -3.8], [6.9, -2.4]] },
    { id: 'shopsign', kind: 'saw', name: 'Hanging sign', inches: 22, pay: 68, jobs: 1, edge: 'chamfer', words: true },
    { id: 'plaque', kind: 'shape', name: 'Name plaque', pay: 66, jobs: 2, edge: 'ogee', words: true, pts: [[7.2, 0], [6.3, 1.0], [6.6, 2.4], [5.2, 3.2], [2.6, 2.9], [0, 3.7], [-2.6, 2.9], [-5.2, 3.2], [-6.6, 2.4], [-6.3, 1.0], [-7.2, 0], [-6.3, -1.0], [-6.6, -2.4], [-5.2, -3.2], [-2.6, -2.9], [0, -3.7], [2.6, -2.9], [5.2, -3.2], [6.6, -2.4], [6.3, -1.0]] },
    { id: 'striped', kind: 'saw', name: 'Striped cutting board', inches: 15, pay: 74, jobs: 1, lam: 'stripe', thick: 1, edge: 'round' },
    { id: 'inlaid', kind: 'saw', name: 'Cheese board', inches: 12, pay: 78, jobs: 2, lam: 'inlay', thick: 0.875, edge: 'chamfer' },
    { id: 'chess', kind: 'saw', name: 'Chessboard', inches: 10, pay: 96, jobs: 3, lam: 'check', thick: 1, edge: 'ogee' },
    { id: 'candle', kind: 'turn', name: 'Candlestick', pay: 42, prof: [[0, 1.5], [1, 1.5], [1.4, 1.05], [2.1, 1.35], [3, 0.62], [5, 0.52], [9, 0.78], [12, 0.52], [13, 0.92], [13.9, 0.55], [14.8, 1.2], [16, 1.32], [18, 1.25]] },
    { id: 'pin', kind: 'turn', name: 'Rolling pin', pay: 40, prof: [[0, 0.45], [0.6, 0.6], [2.4, 0.55], [2.9, 0.45], [3.3, 1.38], [3.8, 1.5], [14.2, 1.5], [14.7, 1.38], [15.1, 0.45], [15.6, 0.55], [17.4, 0.6], [18, 0.45]] },
    { id: 'leg', kind: 'turn', name: 'Table leg', pay: 28, prof: [[0, 1.55], [4, 1.55], [4.5, 1.05], [5.2, 1.42], [5.9, 1.0], [6.6, 1.3], [9, 1.25], [15, 0.75], [15.6, 1.05], [16.2, 0.7], [17.2, 1.0], [18, 0.8]] },
    { id: 'vase', kind: 'turn', name: 'Bud vase', pay: 44, prof: [[0, 1.2], [1, 1.35], [3.5, 1.55], [7, 1.3], [11, 0.65], [14.5, 0.6], [17, 0.95], [18, 1.15]] },
    { id: 'club', kind: 'turn', name: 'Juggling club', pay: 38, prof: [[0, 0.55], [0.7, 0.72], [1.6, 0.45], [5, 0.5], [8, 0.8], [12, 1.45], [14, 1.5], [16.5, 1.1], [18, 0.7]] },
    { id: 'mill', kind: 'turn', name: 'Pepper mill', pay: 56, prof: [[0, 1.5], [2, 1.5], [4, 1.1], [8, 0.85], [11, 1.1], [12, 1.22], [12.5, 0.8], [13.1, 1.2], [14.8, 1.38], [16.3, 1.0], [16.8, 0.55], [17.4, 0.62], [18, 0.4]] },
    { id: 'fish', kind: 'shape', name: 'Fish serving board', pay: 46, pts: mirror([[7.1, 0], [5.2, 2.1], [1.5, 3.4], [-2.4, 2.3], [-4.5, 1.05], [-6.9, 3.0], [-6.2, 0]]) },
    { id: 'leaf', kind: 'shape', name: 'Leaf tray', pay: 48, pts: [[7.2, 0.3], [4.4, 2.3], [0.5, 3.9], [-3.2, 3.3], [-5.3, 1.2], [-7.2, 0.5], [-7.2, -0.45], [-5.3, -1], [-3.2, -3.2], [0.5, -3.9], [4.4, -2.2]] },
    { id: 'cloud', kind: 'shape', name: 'Cloud shelf', pay: 40, pts: [[-6.6, -1.8], [-6.9, 0.5], [-4.9, 1.4], [-3.7, 3.2], [-1.2, 3.6], [0.5, 2.7], [2.5, 3.2], [4.4, 2], [5, 0.7], [6.9, -0.2], [6.5, -2.2], [3.5, -2.7], [0, -2.6], [-4, -2.8]] },
    { id: 'paddle', kind: 'shape', name: 'Pizza paddle', pay: 44, pts: mirror([[7.3, 0], [6.8, 0.85], [4.6, 0.8], [3.2, 1.2], [1.8, 3.2], [-1, 3.9], [-5, 3.8], [-7, 2.4], [-7.4, 0]]) },
  ];
  const DC = window.KerfDaily, radiusAt = DC.radiusAt; // drawing curves live in daily-core.js, shared with the score server
  // the drawing, end to end
  K.profile = function (prod) { const a = new Float32Array(N + 1), L = prod.len || 18; for (let i = 0; i <= N; i++) a[i] = radiusAt(prod, (i / N) * L); return a; };
  // the drawing laid on an 18 inch blank. Waste at each end is null
  K.onBlank = function (prod) { const L = prod.len || 18, a = []; for (let i = 0; i <= N; i++) { const x = (i / N) * 18 - (18 - L) / 2; a.push(x < -0.001 || x > L + 0.001 ? null : radiusAt(prod, x)); } return a; };
  K.outline = (prod, n = 240) => DC.outline(prod, n);

  const PEOPLE = [
    ['Rosa', 'For my sister. She just moved into her first place.'], ['Walt', 'Nothing fancy. Just needs to last.'], ['June', 'Please make it look like it came from my grandfather\u2019s shop.'], ['Theo', 'It\u2019s a surprise, so don\u2019t call the house.'],
    ['Hana', 'We open the bakery on Friday!'], ['Mr. Delgado', 'The last one was plastic. Never again.'], ['Priya', 'My kitchen is very blue, if that helps.'], ['Otis', 'My dog ate the old one.'], ['Marguerite', 'I will notice if it\u2019s crooked.'],
    ['Sam', 'Show me that grain.'], ['Bea', 'For the cabin. It gets a lot of use.'], ['Nils', 'I tried to make it myself. We won\u2019t discuss it.'],
  ];
  const WORDS = { shopsign: ['Fresh bread', 'Open late', 'Honey for sale', 'The Rusty Nail', 'Beware of dog', 'Bait and coffee', 'Gone fishing', 'Piano lessons'], plaque: ['Welcome', 'Bea\u2019s cabin', 'Number 42', 'The Okafors', 'Theo\u2019s room', 'Home', 'Rosa\u2019s kitchen'] };
  let lastPeople = [];
  K.payFor = (prod, species, woods) => Math.round(prod.pay + (prod.lam && woods ? K.lamPrice(woods) : K.price(species, K.stockFor(prod))) * 1.6); // your time, plus wood with a fair markup
  K.makeJob = function (woods, avoid = [], kind) {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const sp = woods;
    let pool = K.PRODUCTS.filter((p) => !avoid.includes(p.id) && (p.jobs || 0) <= K.game.done && (!kind || (kind === 'new' ? p.jobs : p.kind === kind))); const prod = pick(pool);
    let species = Math.random() < 0.5 ? sp[sp.length - 1] : pick(sp), two;
    // a pattern needs one pale and one dark wood, or it wouldn't show
    if (prod.lam) { const all = Object.keys(K.SPECIES), pale = all.filter((k) => ['pine', 'maple', 'oak', 'zebra'].includes(k) && sp.includes(k)), dark = all.filter((k) => ['cherry', 'walnut', 'padauk', 'purple', 'bog'].includes(k) && sp.includes(k)); two = [pick(pale), dark.length ? pick(dark) : 'cherry']; species = two[0]; }
    const finish = prod.lam || Math.random() < 0.55 ? 'oil' : pick(prod.words ? ['red', 'blue'] : ['stain', 'red', 'blue', 'green']);
    if (prod.words) { const pale = sp.filter((k) => ['pine', 'maple', 'cherry', 'oak'].includes(k)); species = pick(pale.length ? pale : ['pine']); } // burned letters need pale wood to stand out
    let who; do who = pick(PEOPLE); while (lastPeople.includes(who[0])); lastPeople = [...lastPeople, who[0]].slice(-6);
    return { prod: prod.id, species, finish, who: who[0], note: who[1], pay: K.payFor(prod, species, two), ...(two && { woods: two }), ...(prod.words && { words: pick(WORDS[prod.id]) }) };
  };
  K.prod = (id) => K.PRODUCTS.find((p) => p.id === id) || K.QUESTS.find((p) => p.id === id) || DC.ITEMS.find((p) => p.id === id) || K.PARTS[id] || (K.friend && K.friend.id === id ? K.friend : null);
  // how the drawing is shown while you work: always, only at first, or never
  K.modeOf = (j) => { const p = j && K.prod(j.prod); return !p ? 'line' : j.daily ? { memory: 'memory', eye: 'eye' }[j.rule] || 'line' : p.mode || 'line'; };
  K.formFor = (kind) => ({ saw: 'long', shape: 'short', turn: 'blank' })[kind];
  K.FORMS = { long: ['Long board', '28 \u00d7 10 in'], short: ['Short board', '16 \u00d7 10 in'], strip: ['Narrow board', '28 \u00d7 5 in, \u00be thick'], blank: ['Turning blank', '18 \u00d7 3\u00bc in'] };

  // a perfect example of the job, used for the ticket pictures
  K.samplePiece = function (job) {
    const pr = K.prod(job.prod), p = new Piece(K.stockFor(pr), job.species, pr.lam && { p: pr.lam, w: job.woods || ['maple', 'walnut'], q: 1 });
    if (pr.kind === 'saw') { p.len = pr.inches * IN; } if (pr.kind === 'shape') p.poly = K.outline(pr); if (pr.kind === 'turn') { p.R = K.profile(pr); p.len = (pr.len || 18) * IN; }
    if (pr.thick) p.t = pr.thick * IN; if (pr.edge) p.edge = { type: pr.edge, to: 1, q: 1, m: '' }; if (pr.words) p.burn = { l: [K.wordItem(p, job.words || 'Welcome')] };
    p.build(); p.fill(0); p.setFinish(job.finish); p.fill(1); return p;
  };

  // how close the piece is to the drawing, 0 to 1. Working from memory or by eye is judged more kindly.
  K.fit = function (piece, job) {
    const pr = K.prod(job.prod), ease = { memory: 1.4, eye: 2 }[pr.mode] || 1;
    if (pr.kind === 'saw') { const e = Math.abs(piece.len / IN - pr.inches); return { q: K.clamp(1 - Math.max(0, e - 0.04) / 1.1, 0, 1), text: e < 0.04 ? 'Dead on' : `${K.frac(e)} in ${piece.len / IN > pr.inches ? 'long' : 'short'}` }; }
    if (pr.kind === 'turn') { const t = piece.len < 17.9 * IN ? K.profile(pr) : K.onBlank(pr); let s = 0, n = 0; for (let i = 0; i <= N; i++) if (t[i] !== null) { s += Math.abs(Math.min(piece.R[i], piece.S * 1.2) - t[i]); n++; } const e = (s / n) * 1000; return { q: K.clamp(1 - Math.max(0, e - 0.5 * ease) / (9 * ease), 0, 1), text: `${e.toFixed(1)} mm off the drawing` }; }
    const P = piece.poly; if (!P) return { q: 0, text: 'Not shaped' };
    const e = Math.max(DC.gap(P, K.outline(pr, 300)), DC.gap(K.outline(pr, 160), P)) * 1000; return { q: K.clamp(1 - Math.max(0, e - 0.6 * ease) / (10 * ease), 0, 1), text: `${e.toFixed(1)} mm off the line` };
  };
  // the jobs beyond the outline: thickness, edge, engraving and glue-up, each 0 to 1
  K.extras = function (p, job) {
    const pr = K.prod(job.prod), out = [];
    if (pr.lam) { const q = p.lam ? p.lam.q : 0; out.push({ name: 'Glue-up', q, text: q > 0.93 ? 'Tight' : q > 0.7 ? 'Good' : 'Small gaps' }); }
    if (pr.thick) { const e = p.t / IN - pr.thick; out.push({ name: 'Thickness', q: K.clamp(1 - Math.max(0, Math.abs(e) - 0.035) / 0.4, 0, 1), text: Math.abs(e) < 0.035 ? 'Dead on' : `${K.frac(Math.abs(e))} in ${e > 0 ? 'thick' : 'thin'}` }); }
    if (pr.edge) { const e = p.edge, right = e && e.type === pr.edge, q = e ? e.q * (right ? 1 : 0.5) : 0; out.push({ name: 'Edge', q, text: !e ? 'Left square' : !right ? 'Not the shape they asked for' : q > 0.93 ? 'Clean' : e.slow > e.fast ? 'Scorched' : 'Chipped' }); }
    if (pr.words) { const w = p.burn && p.burn.l.find((i) => i.k === 't' && i.s === job.words), d = w ? Math.hypot(w.x, w.z) : 9; out.push({ name: 'Engraving', q: K.clamp(1 - Math.max(0, d - 0.25) / 4, 0, 1), text: !w ? 'Missing' : d < 0.25 ? 'Centered' : `${K.frac(d)} in off center` }); }
    return out;
  };
  K.fitAll = function (p, job) { const f = K.fit(p, job), x = K.extras(p, job); return x.length ? { q: (f.q * 2 + x.reduce((a, b) => a + b.q, 0)) / (2 + x.length), text: f.text, base: f, extras: x } : { ...f, base: f, extras: x }; };
  // striped boards: where the seams fall across a 10 inch board, and what they cost
  K.LAMS = { stripe: { name: 'Stripes', say: 'stripes', cuts: [-3.75, -2.5, -1.25, 0, 1.25, 2.5, 3.75] }, inlay: { name: 'Thin lines', say: 'thin lines', cuts: [-2.45, -2.05, -1.05, -0.65, 0.65, 1.05, 2.05, 2.45] }, check: { name: 'Checkerboard', say: 'a checkerboard', cuts: [-3.75, -2.5, -1.25, 0, 1.25, 2.5, 3.75] } };
  K.lamCuts = (p) => (K.LAMS[p] || K.LAMS.stripe).cuts;
  K.lamPrice = (w) => Math.round((K.price(w[0], 'long') + K.price(w[1], 'long')) / 2);
  // what to call the wood in a piece, a job or a saved record
  K.woodName = (o) => { const w = o.woods || (o.lam && o.lam.w); return w ? `${K.SPECIES[w[0]].name} and ${K.SPECIES[w[1]].name.toLowerCase()}` : K.SPECIES[o.species].name; };
  const F = { 1: '1/16', 2: '1/8', 3: '3/16', 4: '1/4', 5: '5/16', 6: '3/8', 7: '7/16', 8: '1/2', 9: '9/16', 10: '5/8', 11: '11/16', 12: '3/4', 13: '13/16', 14: '7/8', 15: '15/16' };
  K.frac = (v) => { let s = Math.round(v * 16), w = Math.floor(s / 16), r = s % 16; return r ? (w ? w + ' ' : '') + F[r] : String(w); };
})();
