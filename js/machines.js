/* Kerf: the second row of machines. Glue-up bench, planer, router and laser engraver. */
(function () {
  const T = THREE, K = window.K, IN = K.IN, PI = Math.PI, rnd = K.rnd, S = K.stations, TOUCH = !!window.KERF_TOUCH; const G = () => K.game;
  const v3 = (x, y, z) => new T.Vector3(x, y, z), UP = v3(0, 1, 0), ray = new T.Raycaster(), pl = new T.Plane(), hit = v3();
  const onPlane = (y) => { pl.setFromNormalAndCoplanarPoint(UP, hit.set(0, y, 0)); ray.setFromCamera(K.mouse, K.camera); return ray.ray.intersectPlane(pl, hit); };
  const mesh = (g, m) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };
  const jobProd = () => (G().job ? K.prod(G().job.prod) : null);
  const by = (mouse, touch) => (TOUCH ? touch : mouse);

  /* =============== routed edges =============== */
  // each shape runs from the top face to the side of the board: [inches in from the edge, inches down]
  const arc = (n, f) => Array.from({ length: n + 1 }, (_, i) => f((i / n) * (PI / 2)));
  K.EDGES = {
    round: { name: 'Round over', say: 'a rounded edge', p: arc(8, (a) => [0.5 * (1 - Math.sin(a)), 0.5 * (1 - Math.cos(a))]) },
    chamfer: { name: 'Chamfer', say: 'a chamfered edge', p: [[0.42, 0], [0, 0.42]] },
    cove: { name: 'Cove', say: 'a cove edge', p: [[0.5, 0], [0.5, 0.06], ...arc(8, (a) => [0.42 * Math.cos(a) + 0.03, 0.06 + 0.4 * Math.sin(a)]), [0, 0.46]] },
    ogee: { name: 'Ogee', say: 'an ogee edge', p: [[0.6, 0], [0.6, 0.06], ...arc(6, (a) => [0.6 - 0.27 * Math.sin(a), 0.06 + 0.2 * (1 - Math.cos(a))]), ...arc(6, (a) => [0.33 - 0.27 * (1 - Math.cos(a)), 0.26 + 0.2 * Math.sin(a)]).slice(1), [0, 0.46]] },
  };
  const profile = (type, t) => { const p = K.EDGES[type].p, h = p[p.length - 1][1], k = Math.min(1, (t / IN) * 0.7 / h); return p.map(([d, y]) => [d * k * IN, -y * k * IN]); };
  K.edgeInset = (p) => (p.edge ? profile(p.edge.type, p.t)[0][0] : 0);
  function outline(p) {
    let P; if (p.poly) { // even spacing, so the edge is smooth however the shape was cut
      const Q = p.poly, L = []; let s = 0; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length]; L.push(s); s += Math.hypot(b[0] - a[0], b[1] - a[1]); }); const n = Math.max(24, Math.round(s / 0.0042)); P = []; let k = 0; for (let i = 0; i < n; i++) { const d = (i / n) * s; while (k < Q.length - 1 && L[k + 1] <= d) k++; const a = Q[k], b = Q[(k + 1) % Q.length], l = (k + 1 < Q.length ? L[k + 1] : s) - L[k], t = l ? (d - L[k]) / l : 0; P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    } else { const x = p.len / 2, z = p.w / 2, c = [[0, z], [x, z], [x, -z], [-x, -z], [-x, z]]; P = []; c.forEach((a, i) => { const b = c[(i + 1) % 5], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.009)); for (let k = 0; k < n; k++) P.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }); }
    let A = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; }); if (A < 0) P = [P[0], ...P.slice(1).reverse()]; return P;
  }
  const near = (P, x, z) => { let m = 9; for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], t = K.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), q = (a[0] + dx * t - x) ** 2 + (a[1] + dz * t - z) ** 2; if (q < m) m = q; } return Math.sqrt(m); };
  /* The board with a shaped top edge. set(at) moves the finished part of the edge along, in metres around the outline. */
  K.edgeGeo = function (p, type) {
    const P = outline(p), n = P.length, t = p.t, pr = profile(type, t), N = [], U = [0], b = 0.0016;
    for (let i = 0; i < n; i++) { const a = P[i], c = P[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1e-6; N.push([(c[1] - a[1]) / l, -(c[0] - a[0]) / l]); U.push(U[i] + l); }
    const per = U[n], V = P.map((q, i) => { const a = N[(i + n - 1) % n], c = N[i], k = 1 / Math.max(0.35, 1 + a[0] * c[0] + a[1] * c[1]); return { m: [(a[0] + c[0]) * k, (a[1] + c[1]) * k], sharp: a[0] * c[0] + a[1] * c[1] < 0.8, a, c }; });
    // where the shape is narrow or curls tightly, the cut can't reach as far in
    const D = pr[0][0]; let lim = P.map((q, i) => { if (!p.poly) return 1; let lo = 0.1, hi = 1; const ok = (k) => near(P, q[0] - V[i].m[0] * D * k, q[1] - V[i].m[1] * D * k) > D * k * 0.93; if (ok(1)) return 1; for (let s = 0; s < 5; s++) { const k = (lo + hi) / 2; ok(k) ? (lo = k) : (hi = k); } return lo; });
    if (p.poly) for (let s = 0; s < 3; s++) lim = lim.map((v, i) => Math.min(v, (lim[(i + n - 1) % n] + v + lim[(i + 1) % n]) / 3 + 0.02));
    const C = []; for (let i = 0; i <= n; i++) { const k = i % n, v = V[k]; const push = (q) => C.push({ i: k, u: U[i], nx: q[0], nz: q[1], gap: false }); if (v.sharp) { if (i > 0) push(v.a); if (i > 0 && i < n) C[C.length - 1].gap = true; if (i < n) push(v.c); } else { const h = Math.hypot(v.a[0] + v.c[0], v.a[1] + v.c[1]) || 1; push([(v.a[0] + v.c[0]) / h, (v.a[1] + v.c[1]) / h]); } }
    // rows of points down the side, doubled where there is a crease
    const line = [...pr.map(([d, y]) => [d, y]), [0, -(t - b)], [b, -t]], sn = []; for (let j = 0; j < line.length - 1; j++) { const a = line[j][0] - line[j + 1][0], dy = line[j + 1][1] - line[j][1], l = Math.hypot(a, dy) || 1; sn.push([-dy / l, a / l]); }
    const R = [], Q = []; for (let j = 0; j < sn.length; j++) { const s = sn[j], a = sn[j - 1], c = sn[j + 1], mix = (x, y) => { const h = Math.hypot(x[0] + y[0], x[1] + y[1]) || 1; return [(x[0] + y[0]) / h, (x[1] + y[1]) / h]; }, soft = (x, y) => x && y && x[0] * y[0] + x[1] * y[1] > 0.75; const top = R.length && soft(a, s) ? R.length - 1 : R.push({ d: line[j][0], y: line[j][1], n: s, cut: j < pr.length }) - 1; if (soft(a, s)) R[top].n = mix(a, s); const bot = R.push({ d: line[j + 1][0], y: line[j + 1][1], n: s, cut: j + 1 < pr.length }) - 1; Q.push([top, bot]); }
    const nc = C.length, side = R.length * nc, tot = side + n * 2, pos = new Float32Array(tot * 3), nor = new Float32Array(tot * 3), wp = new Float32Array(tot * 3), mk = new Float32Array(tot * 2), ix = [];
    for (const [a, c] of Q) for (let k = 0; k < nc - 1; k++) { if (C[k].gap) continue; const A = a * nc + k, B = c * nc + k; ix.push(A, A + 1, B, A + 1, B + 1, B); }
    for (const f of T.ShapeUtils.triangulateShape(P.map((q) => new T.Vector2(q[0], q[1])), [])) { const [a, c, d] = f, s = (P[c][0] - P[a][0]) * (P[d][1] - P[a][1]) - (P[c][1] - P[a][1]) * (P[d][0] - P[a][0]); const [x, y, z] = s > 0 ? [a, d, c] : [a, c, d]; ix.push(side + x, side + y, side + z, side + n + x, side + n + z, side + n + y); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('wp', new T.BufferAttribute(wp, 3)); g.setAttribute('mk', new T.BufferAttribute(mk, 2)); g.setIndex(ix);
    const sd = p.seed, put = (k, x, y, z, a, c, d) => { pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; nor[k * 3] = a; nor[k * 3 + 1] = c; nor[k * 3 + 2] = d; wp[k * 3] = x + p.cx + sd[0]; wp[k * 3 + 1] = y + sd[1]; wp[k * 3 + 2] = z + sd[2]; mk[k * 2] = x / p.len + 0.5; mk[k * 2 + 1] = z / p.w + 0.5; };
    const f = (u, at) => K.clamp((at - u) / 0.01, 0, 1);
    const set = (at) => {
      R.forEach((r, j) => { for (let k = 0; k < nc; k++) { const c = C[k], q = P[c.i], m = V[c.i].m, e = r.cut ? f(c.u, at) : 1, d = r.d * e * (r.cut ? lim[c.i] : 1), o = r.cut ? 1 + (r.n[0] - 1) * e : r.n[0], w = r.cut ? r.n[1] * e : r.n[1], h = 1 / Math.hypot(o, w); put(j * nc + k, q[0] - m[0] * d, t / 2 + r.y, q[1] - m[1] * d, c.nx * o * h, w * h, c.nz * o * h); } });
      for (let i = 0; i < n; i++) { const d = D * f(U[i], at) * lim[i], q = P[i], m = V[i].m; put(side + i, q[0] - m[0] * d, t / 2, q[1] - m[1] * d, 0, 1, 0); put(side + n + i, q[0] - m[0] * b, -t / 2, q[1] - m[1] * b, 0, -1, 0); }
      for (const a of ['position', 'normal', 'wp', 'mk']) g.attributes[a].needsUpdate = true;
    }; set(per + 1); g.computeBoundingSphere();
    // a point on the outline and which way it faces, eased around corners
    const where = (u) => { u = ((u % per) + per) % per; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; U[m] <= u ? (lo = m) : (hi = m); } const a = P[lo], c = P[(lo + 1) % n], q = (u - U[lo]) / (U[lo + 1] - U[lo] || 1); return [a[0] + (c[0] - a[0]) * q, a[1] + (c[1] - a[1]) * q, N[lo]]; };
    const face = (u) => { let x = 0, z = 0; for (let k = -5; k <= 5; k++) { const q = where(u + k * 0.0035)[2]; x += q[0]; z += q[1]; } const h = Math.hypot(x, z) || 1; return [x / h, z / h]; };
    return { geo: g, set, per, where, face };
  };
  // paint back the scorch marks a slow feed left. m holds one digit for each 64th of the way round
  K.scorch = function (p) { if (!p.edge.m || !/[1-9]/.test(p.edge.m)) return; const e = K.edgeGeo(p, p.edge.type); [...p.edge.m].forEach((c, i) => { if (+c) mark(p, e.where(((i + 0.5) / 64) * e.per), +c * 26); }); e.geo.dispose(); };
  const mark = (p, q, amt) => p.rub((q[0] - q[2][0] * 0.004) / p.len + 0.5, (q[1] - q[2][1] * 0.004) / p.w + 0.5, 0.014 / p.len, 0.014 / p.w, 2, amt);

  /* =============== what the laser can burn =============== */
  // pictures live in a box from -1 to 1, y down
  const line = (c, P, close) => { c.beginPath(); P.forEach((a, i) => c[i ? 'lineTo' : 'moveTo'](...a)); if (close) c.closePath(); c.stroke(); };
  const fillP = (c, P) => { c.beginPath(); P.forEach((a, i) => c[i ? 'lineTo' : 'moveTo'](...a)); c.closePath(); c.fill(); };
  K.PICS = [
    ['Pines', (c) => { for (const [x, h, w] of [[-0.55, 1.15, 0.36], [0.02, 1.65, 0.46], [0.62, 1.0, 0.33]]) { for (let i = 0; i < 4; i++) { const y = 0.7 - h * (0.12 + i * 0.22), k = w * (1 - i * 0.21); fillP(c, [[x - k, y], [x, y - h * 0.34], [x + k, y], [x + k * 0.45, y - h * 0.045], [x, y - h * 0.01], [x - k * 0.45, y - h * 0.045]]); } c.fillRect(x - 0.035, 0.55, 0.07, 0.17); } line(c, [[-1, 0.74], [-0.3, 0.7], [0.35, 0.76], [1, 0.72]]); }],
    ['Mountains', (c) => { line(c, [[-1, 0.6], [-0.55, -0.1], [-0.35, 0.16], [0.08, -0.65], [0.5, 0.1], [0.66, -0.12], [1, 0.6]]); fillP(c, [[0.08, -0.65], [0.31, -0.24], [0.17, -0.3], [0.1, -0.12], [-0.02, -0.28], [-0.13, -0.22]]); fillP(c, [[-0.55, -0.1], [-0.43, 0.06], [-0.55, 0.05], [-0.67, 0.1]]); c.beginPath(); c.arc(0.66, -0.62, 0.17, 0, 7); c.stroke(); for (let i = 0; i < 3; i++) line(c, [[-0.7 + i * 0.12, 0.72 + i * 0.1], [0.7 - i * 0.16, 0.72 + i * 0.1]]); }],
    ['Wave', (c) => { c.beginPath(); c.moveTo(-1, 0.55); c.bezierCurveTo(-0.6, 0.5, -0.5, -0.62, 0.18, -0.62); c.bezierCurveTo(0.68, -0.62, 0.78, -0.12, 0.5, 0.02); c.bezierCurveTo(0.6, -0.26, 0.3, -0.36, 0.14, -0.2); c.bezierCurveTo(-0.14, 0.08, 0.2, 0.56, 1, 0.52); c.stroke(); c.beginPath(); c.moveTo(-0.55, 0.42); c.bezierCurveTo(-0.3, 0.1, -0.26, -0.3, 0.08, -0.42); c.stroke(); c.beginPath(); c.moveTo(-0.26, 0.5); c.bezierCurveTo(-0.16, 0.3, -0.22, 0, -0.06, -0.2); c.stroke(); for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(-0.8 + i * 0.2, 0.74 + i * 0.14); c.bezierCurveTo(-0.3, 0.6 + i * 0.14, 0.2, 0.86 + i * 0.12, 0.8 - i * 0.2, 0.7 + i * 0.14); c.stroke(); } }],
    ['Leaves', (c) => { c.beginPath(); c.moveTo(-0.95, 0.4); c.quadraticCurveTo(0, 0.3, 0.9, -0.42); c.stroke(); const lf = (x, y, a, s) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.24, -0.24, 0.62, 0); c.quadraticCurveTo(0.24, 0.24, 0, 0); c.fill(); c.restore(); }; for (let i = 0; i < 5; i++) { const t = i / 4.4, x = -0.72 + t * 1.45, y = 0.37 - t * t * 0.62; lf(x, y, -1.15 - t * 0.3, 1 - t * 0.3); lf(x + 0.1, y, 0.42 - t * 0.5, 1 - t * 0.3); } lf(0.86, -0.4, -0.7, 0.55); }],
    ['Compass', (c) => { c.beginPath(); c.arc(0, 0, 0.72, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 0.6, 0, 7); c.stroke(); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4, r = i % 2 ? 0.52 : 0.96, w = 0.13, q = (an, d) => [Math.sin(an) * d, -Math.cos(an) * d]; fillP(c, [[0, 0], q(a - 0.785 / 2, w), q(a, r)]); line(c, [q(a, r), q(a + 0.785 / 2, w), [0, 0]]); } }],
    ['Heart', (c) => { const h = () => { c.beginPath(); c.moveTo(0, 0.78); c.bezierCurveTo(-1.3, -0.1, -0.72, -0.98, 0, -0.38); c.bezierCurveTo(0.72, -0.98, 1.3, -0.1, 0, 0.78); }; h(); c.stroke(); c.save(); c.scale(0.76, 0.76); h(); c.fill(); c.restore(); }],
    ['Coffee', (c) => { line(c, [[-0.55, -0.1], [-0.46, 0.55], [-0.3, 0.7], [0.3, 0.7], [0.46, 0.55], [0.55, -0.1]], true); c.beginPath(); c.ellipse(0.62, 0.2, 0.2, 0.22, 0, -1.7, 1.75); c.stroke(); fillP(c, [[-0.47, 0.08], [0.47, 0.08], [0.4, 0.5], [0.27, 0.61], [-0.27, 0.61], [-0.4, 0.5]]); for (const x of [-0.25, 0, 0.25]) { c.beginPath(); c.moveTo(x, -0.25); c.bezierCurveTo(x - 0.18, -0.45, x + 0.18, -0.6, x, -0.82); c.stroke(); } line(c, [[-0.75, 0.84], [0.75, 0.84]]); }],
    ['Bee', (c) => { c.beginPath(); c.ellipse(0, 0.2, 0.3, 0.52, 0, 0, 7); c.stroke(); for (const y of [0.0, 0.26, 0.5]) { const w = 0.29 * Math.sqrt(Math.max(0.05, 1 - ((y + 0.05 - 0.2) / 0.52) ** 2)); c.fillRect(-w, y, w * 2, 0.12); } c.beginPath(); c.arc(0, -0.42, 0.18, 0, 7); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.56, -0.14, 0.42, 0.19, s * 0.42, 0, 7); c.stroke(); c.beginPath(); c.ellipse(s * 0.44, 0.22, 0.26, 0.12, s * -0.3, 0, 7); c.stroke(); c.beginPath(); c.moveTo(s * 0.06, -0.56); c.quadraticCurveTo(s * 0.12, -0.8, s * 0.3, -0.82); c.stroke(); } }],
  ];
  const FONT = [(h) => `900 ${h}px "Big Shoulders Display"`, (h) => `400 ${h}px "Covered By Your Grace"`];
  let ruler; const wide = (s, f) => { ruler = ruler || document.createElement('canvas').getContext('2d'); ruler.font = FONT[f](100); return ruler.measureText(s).width / 100; };
  // lettering sized to suit the board. Positions and heights are in inches from the middle
  K.wordItem = (p, s, f = 0) => ({ k: 't', s, x: 0, z: 0, f, h: Math.min((p.w / IN) * (p.poly ? 0.3 : 0.4), ((p.len / IN) * (p.poly ? 0.62 : 0.74)) / Math.max(0.5, wide(s, f))) });
  function ink(c, i, px, W, H, color) {
    c.save(); c.translate(W / 2, H / 2); c.fillStyle = c.strokeStyle = color; c.lineCap = c.lineJoin = 'round';
    if (i.k === 't') { c.translate(i.x * px, i.z * px); c.font = FONT[i.f || 0](i.h * px); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i.s, 0, i.h * px * 0.05); }
    else if (i.k === 'a') { const s = (i.h * px) / 2; c.translate(i.x * px, i.z * px); c.scale(s, s); c.lineWidth = Math.max(0.045, 0.05 / (i.h / 2)); (K.PICS[i.id] || K.PICS[0])[1](c); }
    else { c.lineWidth = 0.12 * px; const q = i.p; c.beginPath(); c.moveTo((q[0] / 100) * px, (q[1] / 100) * px); if (q.length === 2) c.lineTo((q[0] / 100) * px + 0.1, (q[1] / 100) * px); for (let k = 2; k < q.length; k += 2) c.lineTo((q[k] / 100) * px, (q[k + 1] / 100) * px); c.stroke(); }
    c.restore();
  }
  const sheet = (p) => { const L = p.len / IN, W = Math.round(Math.min(1536, L * 80)); return { W, H: Math.round((W * p.w) / p.len), px: W / L }; };
  // nothing burns past the edge of the wood
  function trim(c, p, W, H, px) {
    const P = p.poly ? p.poly.map((a) => [(a[0] / IN) * px + W / 2, (a[1] / IN) * px + H / 2]) : [[0, 0], [W, 0], [W, H], [0, H]], path = () => { c.beginPath(); P.forEach((a, i) => c[i ? 'lineTo' : 'moveTo'](...a)); c.closePath(); };
    c.save(); c.globalCompositeOperation = 'destination-in'; c.fillStyle = '#000'; path(); c.fill(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = ((K.edgeInset(p) || 0.002) / IN) * px * 2; c.strokeStyle = '#000'; c.lineJoin = 'round'; path(); c.stroke(); c.restore();
  }
  function burnt(p, list) { const { W, H, px } = sheet(p); return K.canvas(W, H, (c) => { c.shadowColor = 'rgba(70,28,4,.75)'; c.shadowBlur = px * 0.09; list.forEach((i) => ink(c, i, px, W, H, '#1a0b03')); c.shadowBlur = 0; c.shadowColor = 'transparent'; trim(c, p, W, H, px); }); }
  const flatOn = (p, map, lift) => { const g = new T.PlaneGeometry(p.len, p.w); g.rotateX(-PI / 2); const m = new T.Mesh(g, new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3 })); m.position.y = p.t / 2 + lift; m.receiveShadow = true; m.renderOrder = 3; m.userData.noAO = true; return m; };
  K.burnMesh = (p, b) => flatOn(p, K.tex(burnt(p, b.l), true), 0.0003);

  /* =============== the machines themselves =============== */
  const GB = v3(-0.95, 0.915, -4.06), PL = v3(-2.7, 0.87, -0.9), RT = v3(2.85, 0.93, -0.7), LZ = v3(-5.3, 0.93, 3.42);
  K.machineSolids = [[-1.6, -4.5, -0.3, -3.68], [-3.3, -1.22, -2.1, -0.64], [2.4, -1.72, 3.3, -0.38], [-6, 2.78, -4.88, 4.06]];
  const BR = 0.2 * IN; // radius of the router bit where it rides the board
  K.buildMachines = function (dyn, add) {
    const M = K.M, { at, box, bd, cyl, tor, sph, lathe, ext, blob, clamp, can, jar } = K.build;
    /* glue-up bench, against the brick wall */
    at(GB.x, 0, GB.z, 0, () => {
      blob(0, 0, 1.7, 1.2); for (let i = 0; i < 5; i++) bd(M.bench, 1.2, 0.07, 0.133, 0, 0.85, -0.28 + i * 0.136); for (const x of [-0.52, 0.52]) for (const z of [-0.26, 0.28]) bd(M.legs, 0.085, 0.82, 0.085, x, 0.41, z); bd(M.legs, 1.05, 0.035, 0.58, 0, 0.24, 0); bd(M.legs, 1.1, 0.1, 0.035, 0, 0.76, 0.31);
      const w = ['walnut', 'maple', 'cherry', 'padauk', 'oak', 'maple', 'walnut']; for (let i = 0; i < 7; i++) for (let k = 0; k < 2 + (i % 3); k++) bd(M['w_' + w[(i + k) % 7]], 0.9 + (i % 3) * 0.05, 0.032, 0.034, 0, 0.275 + k * 0.035, -0.2 + i * 0.066);
      can(0.5, 0.886, -0.24, '#e8b73a', 0.036, 0.15); cyl(M.red, 0.004, 0.012, 0.04, 0.5, 1.055, -0.24); jar(-0.5, 0.886, -0.25);
      bd(M.beam, 1.25, 0.09, 0.04, 0, 1.98, -0.4); for (let i = 0; i < 6; i++) clamp(-0.5 + i * 0.2, 1.62, -0.38, 0.66);
    });
    dyn.clamps = [-0.24, 0, 0.24].map((x) => { const g = add(new T.Group()); g.position.set(GB.x + x, GB.y, GB.z); const put = (ge, m, X, y, z) => { const o = mesh(ge, m); o.position.set(X, y, z); g.add(o); return o; }; put(K.cbox(0.022, 0.01, 0.62, 0.002), M.steel, 0, -0.016, 0.02); g.userData.back = put(K.cbox(0.045, 0.06, 0.022, 0.004), M.enamel, 0, 0.012, -0.16); g.userData.jaw = put(K.cbox(0.045, 0.06, 0.022, 0.004), M.enamel, 0, 0.012, 0.16); put(K.cbox(0.045, 0.06, 0.03, 0.005), M.enamel, 0, 0.012, 0.31); const s = put(new T.CylinderGeometry(0.007, 0.007, 0.2, 10), M.chrome, 0, 0.012, 0.26); s.rotation.x = PI / 2; const h = new T.Group(); h.position.set(0, 0.012, 0.37); const hb = mesh(new T.CylinderGeometry(0.005, 0.005, 0.1, 8), M.chrome); h.add(hb); for (const y of [-0.05, 0.05]) { const k = mesh(new T.SphereGeometry(0.009, 10, 8), M.red); k.position.y = y; h.add(k); } g.add(h); g.userData.turn = h; g.userData.screw = s; return g; });

    /* planer: boards go in on the left and come out on the right */
    at(PL.x, 0, PL.z, 0, () => {
      blob(0, 0, 1.9, 1.2); box(M.black, 0.56, 0.07, 0.5, 0, 0.035, 0); box(M.enamel, 0.52, 0.74, 0.44, 0, 0.44, 0, 0, 0, 0, 0.025); box(M.enamelDark, 0.36, 0.3, 0.012, 0, 0.34, 0.222); for (let i = 0; i < 6; i++) box(M.black, 0.26, 0.013, 0.004, 0, 0.25 + i * 0.034, 0.23);
      box(M.iron, 1.2, 0.03, 0.37, 0, 0.855, 0, 0, 0, 0, 0.005); for (const x of [-0.56, 0.56]) { cyl(M.chrome, 0.017, 0.017, 0.35, x, 0.853, 0, PI / 2); cyl(M.black, 0.012, 0.012, 0.8, x * 0.9, 0.44, 0.12, 0, 0, x > 0 ? -0.13 : 0.13); }
      for (const z of [-0.205, 0.205]) box(M.enamel, 0.4, 0.33, 0.045, 0, 1.03, z, 0, 0, 0, 0.012); box(M.enamel, 0.42, 0.24, 0.46, 0, 1.045, 0, 0, 0, 0, 0.05); box(M.enamelDark, 0.44, 0.035, 0.37, 0, 0.93, 0, 0, 0, 0, 0.004); for (const x of [-0.215, 0.215]) cyl(M.rubber, 0.013, 0.013, 0.35, x, 0.922, 0, PI / 2);
      tor(M.chrome, 0.07, 0.008, 0.06, 1.2, 0.06, PI / 2); cyl(M.chrome, 0.008, 0.008, 0.05, 0.06, 1.18, 0.06); cyl(M.black, 0.01, 0.01, 0.05, 0.13, 1.225, 0.06); box(M.yellow, 0.02, 0.15, 0.004, -0.15, 1.05, 0.231, 0, 0, 0, 0.001); for (let i = 0; i < 9; i++) box(M.black, i % 4 ? 0.007 : 0.013, 0.0016, 0.002, -0.15, 0.985 + i * 0.016, 0.2335, 0, 0, 0, 0.0004);
      box(M.black, 0.075, 0.11, 0.025, 0.13, 1.05, 0.238); cyl(M.red, 0.021, 0.021, 0.018, 0.13, 1.03, 0.255, PI / 2);
      box(M.galv, 0.3, 0.13, 0.12, 0, 1.08, -0.27, 0.3, 0, 0, 0.02); cyl(M.galv, 0.055, 0.075, 0.14, 0, 1.22, -0.3); cyl(M.galv, 0.055, 0.055, 1.92, 0, 2.22, -0.3); for (let i = 0; i < 3; i++) tor(M.galv, 0.056, 0.007, 0, 1.5 + i * 0.6, -0.3, PI / 2);
    });

    /* overarm router: the cutter comes down from above so you can watch it */
    at(RT.x, 0, RT.z, 0, () => {
      blob(0, -0.25, 1.5, 2.0); box(M.black, 0.5, 0.06, 1.2, 0, 0.03, -0.35, 0, 0, 0, 0.01); box(M.enamel, 0.32, 0.8, 0.34, 0, 0.46, -0.02, 0, 0, 0, 0.03); box(M.enamelDark, 0.2, 0.34, 0.012, 0, 0.44, 0.152); cyl(M.chrome, 0.016, 0.016, 0.05, 0.07, 0.72, 0.16, PI / 2);
      box(M.iron, 0.88, 0.036, 0.6, 0, 0.912, 0, 0, 0, 0, 0.006); for (const x of [-0.25, 0.25]) box(M.ironDark, 0.016, 0.002, 0.6, x, 0.9302, 0, 0, 0, 0, 0.0004); cyl(M.ironDark, 0.03, 0.03, 0.002, 0, 0.9302, 0);
      box(M.enamel, 0.2, 1.62, 0.2, 0, 0.87, -0.84, 0, 0, 0, 0.03); box(M.enamel, 0.17, 0.17, 0.92, 0, 1.6, -0.42, 0, 0, 0, 0.04); box(M.enamelDark, 0.06, 0.1, 0.5, 0, 1.49, -0.6, 0.35, 0, 0, 0.012);
      cyl(M.enamel, 0.085, 0.075, 0.26, 0, 1.52, 0, 0, 0, 0, 32); cyl(M.black, 0.07, 0.07, 0.05, 0, 1.68, 0); tor(M.chrome, 0.08, 0.005, 0, 1.4, 0, PI / 2); cyl(M.ironDark, 0.045, 0.032, 0.07, 0, 1.355, 0); for (const s of [-1, 1]) { cyl(M.chrome, 0.007, 0.007, 0.13, s * 0.13, 1.47, 0, 0, 0, PI / 2); sph(M.black, 0.018, s * 0.2, 1.47, 0); }
      box(M.black, 0.08, 0.12, 0.02, 0, 0.8, 0.156); cyl(M.red, 0.019, 0.019, 0.02, 0, 0.78, 0.17, PI / 2); box(M.black, 0.02, 0.3, 0.03, -0.1, 1.28, 0.06, 0, 0, 0, 0.004);
    });
    dyn.routerBit = add(new T.Group()); dyn.routerBit.position.set(RT.x, RT.y + 0.12, RT.z); { const s = mesh(new T.CylinderGeometry(0.0075, 0.0075, 0.07, 16), M.chrome), c = mesh(new T.CylinderGeometry(0.02, 0.012, 0.03, 6), M.ironDark), q = mesh(new T.CylinderGeometry(0.026, 0.026, 1, 24), M.chrome); s.position.y = 0.045; c.position.y = 0.09; dyn.routerShank = q; dyn.routerBit.add(s, c, q); }
    dyn.bits = {}; for (const k in K.EDGES) { const p = K.EDGES[k].p, q = [[0.0075, 0.014], [BR + p[0][0] * IN, 0.006], ...p.map(([d, y]) => [BR + d * IN, -y * IN]), [BR, -p[p.length - 1][1] * IN - 0.004], [0, -p[p.length - 1][1] * IN - 0.004]].map((a) => new T.Vector2(...a)); const m = mesh(new T.LatheGeometry(q, 40), new T.MeshStandardMaterial({ color: '#e2e6e9', metalness: 1, roughness: 0.28, side: T.DoubleSide })); const fl = mesh(K.cbox(0.004, 0.014, BR * 2 + p[0][0] * IN * 1.4, 0.001), M.red); fl.position.y = 0.012; const g = new T.Group(); g.add(m, fl); g.visible = k === 'round'; dyn.bits[k] = g; dyn.routerBit.add(g); } dyn.routerShank.scale.y = 0.2; dyn.routerShank.position.y = 0.205;

    /* laser engraver under the front window */
    at(LZ.x, 0, LZ.z, PI / 2, () => {
      blob(0, 0, 1.7, 1.3); box(M.black, 1.24, 0.32, 0.8, 0, 0.72, 0, 0, 0, 0, 0.02); for (const x of [-0.55, 0.55]) for (const z of [-0.33, 0.33]) box(M.ironDark, 0.05, 0.56, 0.05, x, 0.28, z); box(M.ironDark, 1.1, 0.03, 0.7, 0, 0.16, 0);
      box(M.enamel, 1.24, 0.1, 0.06, 0, 0.93, 0.37, 0, 0, 0, 0.012); box(M.enamel, 1.24, 0.1, 0.06, 0, 0.93, -0.37, 0, 0, 0, 0.012); for (const x of [-0.55, 0.55]) box(M.enamel, 0.14, 0.1, 0.8, x, 0.93, 0, 0, 0, 0, 0.012);
      box(M.iron, 0.98, 0.012, 0.7, 0, 0.915, 0, 0, 0, 0, 0.002); for (let i = 0; i < 30; i++) box(M.ironDark, 0.006, 0.006, 0.68, -0.47 + i * 0.0324, 0.924, 0, 0, 0, 0, 0.001);
      box(M.black, 0.11, 0.012, 0.2, 0.555, 0.985, 0.22, 0, 0, 0, 0.004); box(new T.MeshBasicMaterial({ color: new T.Color('#4affc8').multiplyScalar(1.2) }), 0.08, 0.004, 0.07, 0.555, 0.992, 0.17, 0, 0, 0, 0.001); for (let i = 0; i < 3; i++) cyl(i ? M.galv : M.red, 0.011, 0.011, 0.012, 0.53 + i * 0.027, 0.994, 0.27);
      for (let i = 0; i < 9; i++) tor(M.galv, 0.052, 0.011, 0.42, 0.72 + i * 0.022, -0.44, PI / 2); box(M.yellow, 0.1, 0.09, 0.004, -0.42, 0.74, 0.402, 0, 0, 0, 0.001); ext(M.black, [[-0.03, -0.022], [0.03, -0.022], [0, 0.03]], 0.002, -0.42, 0.738, 0.404, 0, 0, 0, 0);
    });
    { const l = add(new T.Group()); l.position.set(LZ.x - 0.4, 0.98, LZ.z); l.rotation.y = PI / 2; const f = new T.Group(); f.rotation.x = -PI / 2 + 0.22; l.add(f); const glass = new T.Mesh(new T.PlaneGeometry(1.0, 0.6).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: '#ff6a14', emissive: '#ff5a08', emissiveIntensity: 0.12, transparent: true, opacity: 0.5, roughness: 0.15, side: T.DoubleSide, depthWrite: false })); glass.position.set(0, 0, 0.38); glass.userData.noAO = true; f.add(glass); for (const [w, d, x, z] of [[1.16, 0.07, 0, 0.05], [1.16, 0.07, 0, 0.71], [0.08, 0.6, -0.54, 0.38], [0.08, 0.6, 0.54, 0.38]]) { const b = mesh(K.cbox(w, 0.03, d, 0.008), M.enamel); b.position.set(x, 0, z); f.add(b); } const h = mesh(K.cbox(0.2, 0.02, 0.03, 0.006), M.black); h.position.set(0, 0.025, 0.73); f.add(h); }
    { const g = (dyn.gantry = add(new T.Group())); g.position.copy(LZ); g.rotation.y = PI / 2; const r = (dyn.rail = new T.Group()); r.add(mesh(K.cbox(0.98, 0.022, 0.03, 0.004), M.galv)); r.position.set(0, 0.105, -0.3); g.add(r); const h = (dyn.laserHead = new T.Group()); const a = mesh(K.cbox(0.06, 0.06, 0.05, 0.008), M.black), n = mesh(new T.CylinderGeometry(0.012, 0.004, 0.03, 16), M.brass); a.position.z = 0.03; n.position.set(0, -0.043, 0.03); h.add(a, n); r.add(h);
      const hot = new T.MeshBasicMaterial({ color: new T.Color('#ff5a2a').multiplyScalar(9) }); const b = (dyn.beam = new T.Group()), bm = new T.Mesh(new T.CylinderGeometry(0.0007, 0.0007, 1, 6), hot), sp = new T.Mesh(new T.SphereGeometry(0.0032, 10, 8), hot); bm.position.set(0, 0.5, 0); b.add(bm, sp); b.position.z = 0.03; b.visible = false; b.traverse((o) => { o.userData.noAO = true; }); h.add(b); }
  };

  /* what every machine here says when the piece in your hands doesn't suit it */
  const wrong = (p, none) => (!p ? none : p.isBuild ? 'This is already glued up' : p.round ? 'This blank belongs on the lathe' : p.fin > 0.02 ? 'This piece already has a finish on it' : null);
  const step = (name, main) => ({ key: 'E', name, main, pick: () => G().leave() });

  /* =============== glue-up bench =============== */
  const choice = { p: 'stripe', w: ['maple', 'cherry'], job: null };
  S.glue = {
    shadow: null, focus: v3(GB.x, 1.05, GB.z + 0.1), mark: v3(GB.x, 1.35, GB.z + 0.25), reach: 2.0, fov: 44, cam: v3(GB.x, 1.72, GB.z + 0.92), look: v3(GB.x, 0.9, GB.z + 0.03), holdName: 'Squeeze',
    prompt() { return G().piece ? { text: 'Glue-up bench. Put this piece down first.' } : { text: 'Glue up a striped board', ok: true }; },
    use() { K.openGlue(); },
    enter(p) {
      this.p = p; this.i = 0; this.pr = 0; this.qs = []; this.at = [0, 0, 0]; this.done = false; this.held = false; this.t = 0; const cuts = K.lamCuts(p.lam.p), z = [-5, ...cuts, 5]; p.obj.visible = false; K.dyn.clamps.forEach((c) => (c.visible = true));
      this.strips = z.slice(0, -1).map((a, i) => { const w = (z[i + 1] - a) * IN, g = K.cbox(p.len, p.t, w - 0.0003, 0.0012); g.translate(0, 0, ((a + z[i + 1]) / 2) * IN); const m = mesh(p.dress(g, 0), p.mat); K.scene.add(m); return m; }); this.seams = cuts.map((c) => c * IN);
      this.beads = new T.InstancedMesh(new T.SphereGeometry(0.0026, 8, 6), new T.MeshStandardMaterial({ color: '#fff1cf', roughness: 0.25 }), cuts.length * 30); this.beads.count = 0; this.beads.userData.noAO = true; K.scene.add(this.beads); this.pose(); this.ui();
    },
    ui() { K.ui.tools({ hint: this.done ? 'The glue is dry and scraped clean. Take the board.' : by('Hold the button to tighten the clamp. Let go when the tape reaches the red mark.', 'Hold anywhere to tighten the clamp. Let go when the tape reaches the red mark.'), acts: this.done ? [step('Take the board', true)] : [] }); },
    pose() { const m = (this.at[0] + this.at[1] + this.at[2]) / 3, n = this.strips.length, gap = 0.0075 * (1 - m); this.strips.forEach((s, i) => s.position.set(GB.x, GB.y + this.p.t / 2 - 0.01, GB.z + (i - (n - 1) / 2) * gap)); K.dyn.clamps.forEach((c, i) => { const o = 0.127 + ((n - 1) / 2) * gap + 0.012 + (i > this.i || (i === this.i && !this.pr && !this.done) ? 0.018 : 0) * (1 - this.at[i]); c.userData.jaw.position.z = o; c.userData.back.position.z = -(0.127 + ((n - 1) / 2) * gap + 0.012); c.userData.screw.position.z = o + 0.1; c.userData.turn.position.z = o + 0.21; c.userData.turn.rotation.z = this.at[i] * 14; }); },
    squeeze(i, q) { const m = new T.Matrix4(), x0 = K.dyn.clamps[i].position.x; for (const z of this.seams) for (let k = 0; k < Math.round(4 + q * 6); k++) if (this.beads.count < this.beads.instanceMatrix.count) { m.makeScale(rnd(0.6, 1.4), rnd(0.4, 0.9), rnd(0.5, 1)); m.setPosition(x0 + rnd(-0.12, 0.12), GB.y + this.p.t - 0.0095, GB.z + z + rnd(-0.0006, 0.0006)); this.beads.setMatrixAt(this.beads.count++, m); } this.beads.instanceMatrix.needsUpdate = true; },
    update(dt) {
      const p = this.p; if (this.done) { this.t += dt; if (this.t > 0.5) this.beads.count = Math.max(0, this.beads.count - Math.ceil(dt * 260)); K.ui.tape.show({ mode: 'pct', value: 100, target: null, text: 'Dry', label: 'glue' }); return; }
      if (K.down) { this.held = true; this.pr = Math.min(100, this.pr + (30 + this.pr * 0.45) * dt); this.at[this.i] = Math.min(1, this.pr / 62); if (Math.random() < dt * 9) K.sound.click(); this.pose(); }
      if (this.held && (!K.down || this.pr >= 100)) {
        this.held = false; if (this.pr < 14) this.pr = 0;
        else { const e = Math.abs(this.pr - 70), q = K.clamp(1 - Math.max(0, e - 6) / 45, 0.2, 1); this.qs.push(q); this.squeeze(this.i, this.pr / 100); K.ui.toast(e < 7 ? 'Perfect. An even bead of glue all along.' : this.pr < 70 ? 'A little loose. There may be a gap.' : 'Too tight. That squeezed the glue out.'); K.sound.knock(); this.i++; this.pr = 0; K.down = false; if (this.i > 2) { p.lam = { ...p.lam, q: Math.round((this.qs.reduce((a, b) => a + b, 0) / 3) * 100) / 100 }; this.at = [1, 1, 1]; this.done = true; this.ui(); G().changed(); } }
        this.pose();
      }
      if (!this.done) K.ui.tape.show({ mode: 'pct', value: this.pr, target: 70, targetText: 'Let go here', text: `${this.i + 1} of 3`, label: 'clamps' });
    },
    busy() { return !this.done; }, busyText: 'Tighten all three clamps first.',
    leave() { this.strips.forEach((m) => { m.geometry.dispose(); m.removeFromParent(); }); this.beads.removeFromParent(); this.beads.geometry.dispose(); this.beads.material.dispose(); this.p.obj.visible = true; K.dyn.clamps.forEach((c) => { c.userData.jaw.position.z = 0.16; }); },
  };
  K.openGlue = function () {
    const g = G(), el = K.ui.el, btn = K.ui.btn, jp = jobProd(), job = jp && jp.lam ? g.job : null; if (job && choice.job !== job) { choice.job = job; choice.p = jp.lam; choice.w = job.woods.slice(); }
    const woods = Object.keys(K.SPECIES).filter((k) => K.SPECIES[k].chapter === undefined || !K.isLocked(K.SPECIES[k]) || (job && job.woods.includes(k)));
    g.openPanel((c) => {
      c.append(el('h1', '', 'Glue-up bench'), el('p', 'lead', job ? `The ticket asks for ${K.woodName(job).toLowerCase()}, in ${K.LAMS[jp.lam].say}. It\u2019s picked for you.` : 'Pick a pattern and two woods. You glue the strips into one 28 \u00d7 10 in board.')); const w = el('div', 'one'), im = el('img', 'hero'); im.alt = `${K.LAMS[choice.p].name} in ${K.woodName({ woods: choice.w })}`; im.src = K.ui.thumb(`lam-${choice.p}-${choice.w}`, () => { const p = new K.Piece('long', choice.w[0], { p: choice.p, w: choice.w, q: 1 }); p.len = 15 * IN; p.seed = [4, 0.05, 0.01]; p.build(); p.fill(0); p.setFinish('oil'); p.fill(1); return p; }); const s = el('div', 'side');
      const pat = el('div', 'seg small'); for (const k in K.LAMS) { const b = btn(K.LAMS[k].name, k === choice.p ? 'on' : '', () => { choice.p = k; K.sound.click(); K.openGlue(); }); b.setAttribute('aria-pressed', k === choice.p); pat.append(b); } s.append(pat);
      ['First wood', 'Second wood'].forEach((t, i) => { s.append(el('b', '', t)); const r = el('div', 'chips'); woods.forEach((k) => { const b = btn('', 'chip' + (choice.w[i] === k ? ' on' : ''), () => { if (choice.w[1 - i] === k) choice.w[1 - i] = choice.w[i]; choice.w[i] = k; K.sound.click(); K.openGlue(); }); const o = el('i'); o.style.background = `linear-gradient(135deg,${K.SPECIES[k].a} 45%,${K.SPECIES[k].b})`; b.append(o, el('span', '', K.SPECIES[k].name)); b.setAttribute('aria-pressed', choice.w[i] === k); r.append(b); }); s.append(r); });
      const right = !job || (choice.p === jp.lam && choice.w.slice().sort().join() === job.woods.slice().sort().join()); if (!right) s.append(el('p', 'new', 'This isn\u2019t what the ticket asks for.')); const full = K.lamPrice(choice.w), cost = job && right ? Math.min(full, g.money) : full, f = el('div', 'foot'), go = btn(cost > g.money ? `$${cost}, not enough cash` : `Glue it up, $${cost}`, 'main', () => { g.money -= cost; K.ui.money(g.money, g.done); const p = new K.Piece('long', choice.w[0], { p: choice.p, w: choice.w.slice(), q: 0.5 }); p.cost = cost; g.closePanel(); g.piece = p; g.go(S.glue, 'glue'); K.sound.knock(); }); go.disabled = cost > g.money; f.append(go, btn('Never mind', 'plain', g.closePanel)); s.append(f); w.append(im, s); c.append(w);
    }, 'glue');
  };

  /* =============== planer =============== */
  S.planer = {
    shadow: 'sun', focus: v3(PL.x, 1.0, PL.z), mark: v3(PL.x, 1.42, PL.z + 0.1), reach: 2.0, fov: 46, cam: v3(PL.x - 0.12, 1.62, PL.z + 1.24), look: v3(PL.x - 0.04, 0.9, PL.z), holdName: 'Feed',
    aim: () => true, sizes() { return this.phase === 'set'; },
    prompt() { const p = G().piece, w = wrong(p, 'Planer. Bring it a board to make thinner.'), jp = jobProd(); if (w) return { text: w }; if (p.poly || p.edge || p.burn) return { text: 'Plane a board before you shape it' }; if (jp && jp.part) return { text: 'Project boards are already the right thickness' }; if (p.t < 0.53 * IN) return { text: 'This board can\u2019t go any thinner' }; return { text: 'Use the planer', ok: true }; },
    enter(p) { this.p = p; K.scene.add(p.obj); p.obj.scale.setScalar(1); p.obj.rotation.set(0, 0, 0); p.obj.visible = true; this.phase = 'set'; this.rest = true; this.m = K.sound.machine('planer'); this.mx = null; this.nudged = 0; this.passes = 0; this.s = -0.24; this.first(); this.x(); this.ui(); },
    target() { const j = jobProd(); return j && j.thick ? j.thick : null; },
    first() { const t = Math.round((this.p.t / IN) * 16); this.lo = Math.max(8, t - 4); this.hi = t; const g = this.target(); this.goal = g ? K.clamp(Math.round(g * 16), this.lo, this.hi) : Math.max(8, t - 2); this.mx = null; },
    ui() { const g = this.target(), ok = g && Math.abs(this.p.t / IN - g) < 0.04; K.ui.tools({ hint: this.phase !== 'set' ? 'Keep feeding. The planer pulls the board through.' : ok ? 'That\u2019s the thickness on the ticket. Take the board.' : by('Move the mouse to set the thickness, up to 1/4 inch a pass. Then hold the button to feed the board.', 'Drag left or right to set the thickness, up to 1/4 inch a pass. Then hold Feed.'), acts: [step(this.passes ? 'Take the board' : 'Step away', !!ok || (!g && this.passes > 0))] }); },
    x() { const p = this.p; p.obj.position.set(PL.x + this.s - p.len / 2, PL.y + p.t / 2 + 0.0005, PL.z); },
    parts() { // thick wood still to go in, thin wood coming out
      const p = this.p, cut = K.clamp(this.s, 0, p.len), mk = (len, c, t) => { const keep = p.t; p.t = t; const g = p.boardGeo(len, p.cx + c); p.t = keep; const m = mesh(g, p.mat); m.position.set(PL.x + this.s - p.len / 2 + c, PL.y + t / 2 + 0.0005, PL.z); K.scene.add(m); return m; }; this.clear(); this.ms = []; if (p.len - cut > 0.004) this.ms.push(mk(p.len - cut, -cut / 2, p.t)); if (cut > 0.004) this.ms.push(mk(cut, p.len / 2 - cut / 2, this.to));
    },
    clear() { (this.ms || []).forEach((m) => { m.geometry.dispose(); m.removeFromParent(); }); this.ms = []; },
    update(dt) {
      const p = this.p; let load = 0;
      if (this.phase === 'set') {
        if (this.mx === null) this.mx = K.mouse.x; if (Math.abs(K.mouse.x - this.mx) > 0.004) { this.mx = K.mouse.x; const g = Math.round(T.MathUtils.lerp(this.lo, this.hi, K.clamp((K.mouse.x + 0.6) / 1.2, 0, 1))); if (g !== this.goal) K.sound.click(); this.goal = g; } if (K.wheel) { this.goal = K.clamp(this.goal + Math.sign(K.wheel), this.lo, this.hi); K.wheel = 0; K.sound.click(); }
        if (!K.down) this.rest = true; if (K.down && this.rest) { if (this.goal >= this.hi) { if (!this.nag) K.ui.toast('Set it thinner than the board first.'); this.nag = true; } else { this.s += 0.3 * dt; this.x(); if (this.s >= 0) { this.to = (this.goal / 16) * IN; this.phase = 'pass'; p.obj.visible = false; this.ui(); } } } else { this.nag = false; this.s = K.damp(this.s, -0.24, 6, dt); this.x(); }
      } else if (this.phase === 'pass') {
        const bite = (p.t - this.to) / IN; if (K.down) { this.s += (0.2 - bite * 0.36) * dt; load = this.s < p.len ? 0.45 + bite * 2 : 0.1; if (this.s < p.len) { K.fx.dust(p.species, PL.x + rnd(-0.1, 0.1), 1.17, PL.z - 0.2, 2, 0, 1.1, -0.3, 0.4); if (Math.random() < (14 + bite * 90) * dt) K.fx.curl(p.lam && Math.random() < 0.5 ? p.lam.w[1] : p.species, PL.x + 0.22, PL.y + this.to + 0.03, PL.z + rnd(-0.13, 0.13), rnd(0.5, 1.3), rnd(0.8, 1.6), rnd(0.1, 0.9), 1.15); } } this.parts();
        if (this.s >= p.len + 0.23) { this.clear(); p.t = this.to; p.fill(0, 150); p.sand = p.coverage(0); p.build(); p.obj.visible = true; this.passes++; this.phase = 'back'; this.t = 0; this.x(); K.sound.knock(); G().changed(); const g = this.target(), e = g ? p.t / IN - g : 0; K.ui.toast(g && Math.abs(e) < 0.04 ? 'Dead on.' : g && e < 0 ? 'Too thin. Wood doesn\u2019t grow back.' : `${K.frac(p.t / IN)} in thick now.`); }
      } else { this.t += dt; const k = K.ease(Math.min(1, this.t / 0.9)), a = p.len + 0.23; this.s = a + (-0.24 - a) * k; this.x(); p.obj.position.y += Math.sin(k * PI) * 0.42; p.obj.position.z += Math.sin(k * PI) * 0.12; if (this.t > 0.9) { this.phase = 'set'; this.rest = false; this.first(); this.ui(); } }
      this.m.load(Math.min(1, load)); const v = this.phase === 'set' ? this.goal / 16 : this.phase === 'pass' ? this.to / IN : p.t / IN; K.ui.tape.show({ mode: 'dia', value: v, max: 1.5, target: this.target(), text: K.frac(v), label: 'thick' });
    },
    busy() { return this.phase === 'pass'; }, busyText: by('Finish the pass first. Hold the button.', 'Finish the pass first. Keep holding Feed.'),
    leave() { this.m.stop(); this.clear(); this.p.obj.visible = true; },
  };

  /* =============== router =============== */
  const IDEAL = 0.125, v2 = new T.Vector3();
  S.router = {
    shadow: 'sun', focus: v3(RT.x, 1.05, RT.z), mark: v3(RT.x, 1.95, RT.z + 0.05), reach: 2.0, fov: 36, cam: v3(RT.x + 0.2, 1.47, RT.z + 0.6), look: v3(RT.x + 0.015, 0.945, RT.z - 0.035),
    prompt() { const p = G().piece, w = wrong(p, 'Router. Bring it a board to shape the edge.'); const b4 = !w && G().before('router'); return w ? { text: w } : p.edge ? { text: 'The edge on this one is done' } : b4 ? { text: `First: ${b4.charAt(0).toLowerCase() + b4.slice(1)}` } : { text: 'Shape the edge on the router', ok: true }; },
    enter(p) { this.p = p; K.scene.add(p.obj); p.obj.scale.setScalar(1); p.obj.visible = true; this.m = K.sound.machine('router'); this.at = 0; this.on = false; this.done = false; this.v = 0; this.seg = new Array(64).fill(0); this.k = 0; this.t = 0; const j = jobProd(); this.type = this.type || 'round'; if (j && j.edge) this.type = j.edge; this.load(); this.ui(); },
    load() { const p = this.p; this.e = K.edgeGeo(p, this.type); p.obj.geometry.dispose(); p.obj.geometry = this.e.geo; this.e.set(0); for (const k in K.dyn.bits) K.dyn.bits[k].visible = k === this.type; K.dyn.routerBit.position.y = RT.y + p.t + 0.0006; const s = K.dyn.routerShank, h = 1.35 - K.dyn.routerBit.position.y - 0.105; s.scale.y = h; s.position.y = h / 2 + 0.105; this.pose(1); },
    ui() { const j = jobProd(); K.ui.tools({ hint: this.done ? 'That edge catches the light nicely. Take the board.' : by('Hold the button and pull the mouse to the right to feed the board. Keep the tape near the red mark.', 'Hold your finger to the right of the cutter to feed the board. Further right is faster. Keep the tape near the red mark.'), tools: Object.keys(K.EDGES).map((k) => ({ name: K.EDGES[k].name, on: k === this.type, off: this.on || this.done, pick: () => { this.type = k; K.sound.click(); this.load(); this.ui(); if (j && j.edge && j.edge !== k) K.ui.toast(`The ticket asks for ${K.EDGES[j.edge].say}.`); } })), acts: [step(this.done ? 'Take the board' : 'Step away', this.done)] }); },
    pose(k) { const q = this.e.where(this.at), n = this.e.face(this.at), th = Math.atan2(-n[0], n[1]); let d = th - (this.th ?? th); while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; this.th = k === 1 ? th : this.th + d * k; const c = Math.cos(this.th), s = Math.sin(this.th), o = this.p.obj; o.rotation.set(0, this.th, 0); o.position.set(RT.x - (q[0] * c + q[1] * s), RT.y + this.p.t / 2 + 0.0006, RT.z - BR - (-q[0] * s + q[1] * c)); return q; },
    update(dt) {
      const p = this.p, d = K.dyn, e = this.e; d.routerBit.rotation.y += dt * 55; let load = 0; v2.set(RT.x, RT.y + p.t, RT.z).project(K.camera); const want = K.down && !this.done ? K.clamp((K.mouse.x - v2.x) / 0.8, 0, 1) : 0; this.v = K.damp(this.v, want, 9, dt);
      if (K.down && !this.done) {
        if (!this.on) { this.on = true; this.ui(); } const sp = 0.02 + this.v * 0.19, k = Math.min(63, Math.floor((this.at / e.per) * 64)); this.seg[k] += dt; this.at += sp * dt; e.set(this.at); const q = this.pose(Math.min(1, dt * 30)); load = 0.35 + this.v * 0.6; const lag = this.seg[k] / (e.per / 64 / IDEAL);
        if (lag > 1.7) { mark(p, q, 420 * dt); if (Math.random() < dt * 30) K.fx.dust('#8a8580', RT.x, RT.y + p.t + 0.02, RT.z, 2, 0, 0.9, 0.1, 0.15); } else K.fx.dust(p.species, RT.x + 0.01, RT.y + p.t + 0.004, RT.z + 0.01, 2, 0.5, 0.5, 0.7, 0.4); if (Math.random() < dt * 14) K.fx.curl(p.species, RT.x, RT.y + p.t, RT.z + 0.01, rnd(0, 0.8), rnd(0.4, 1), rnd(0.3, 1), 0.5);
        this.t -= dt; if (this.t < 0) { this.t = 0.25; const w = `${Math.round(Math.min(1, this.at / e.per) * 100)}% of the way around.`; K.ui.hint(this.v < 0.33 ? `Too slow, it\u2019s scorching. Pull further right. ${w}` : this.v > 0.78 ? `Too fast, it\u2019s chipping. Ease back left. ${w}` : `Just right. ${w}`); }
        if (this.at >= e.per + 0.011) { const r = this.seg.map((s) => s / (e.per / 64 / IDEAL)), slow = r.filter((x) => x > 1.5).length, fast = r.filter((x) => x < 0.72).length; p.edge = { type: this.type, to: 1, q: Math.round(K.clamp(1.03 - (slow + fast) / 64 * 0.85, 0.15, 1) * 100) / 100, slow, fast, m: r.map((x) => Math.min(9, Math.max(0, Math.round((x - 1.6) * 3)))).join('') }; this.done = true; K.down = false; p.build(); this.at = 0; K.sound.knock(); K.ui.toast(p.edge.q > 0.93 ? 'Clean all the way around.' : slow > fast ? 'Done, with a few scorch marks. Sanding lightens them.' : 'Done, but it chipped where you rushed.'); G().changed(); this.ui(); if (p.burn) p.setBurn(p.burn); }
      }
      this.m.load(load); K.ui.tape.show({ mode: 'pct', value: this.done ? 100 : this.v * 100, target: this.done ? null : 55, targetText: 'Just right', text: this.done ? 'Done' : !K.down ? 'Ready' : this.v < 0.33 ? 'Slow' : this.v > 0.78 ? 'Fast' : 'Good', label: 'feed' });
    },
    busy() { return this.on && !this.done; }, busyText: by('Finish the edge first. Hold the button.', 'Finish the edge first. Keep feeding.'),
    leave() { this.m.stop(); if (!this.done) { this.e.set(0); this.p.build(); } const d = K.dyn; d.routerBit.position.y = RT.y + 0.12; d.routerShank.scale.y = 0.2; d.routerShank.position.y = 0.205; },
  };

  /* =============== laser engraver =============== */
  S.laser = {
    shadow: null, focus: v3(LZ.x + 0.1, 1.0, LZ.z), mark: v3(LZ.x + 0.15, 1.45, LZ.z), reach: 2.1, fov: 40, view(p) { const k = K.clamp(p.len / 0.6, 0.62, 1.1); return { cam: v3(LZ.x + 0.06 + 0.52 * k, 0.95 + 0.92 * k, LZ.z), look: v3(LZ.x + 0.01, 0.95, LZ.z), fov: 40 }; },
    prompt() { const p = G().piece; if (!p) return { text: 'Laser engraver. Bring it a board to draw or write on.' }; if (p.isBuild) return { text: 'This is already glued up' }; if (p.round) return { text: 'The laser needs something flat' }; const b4 = G().before('laser'); if (b4) return { text: `First: ${b4.charAt(0).toLowerCase() + b4.slice(1)}` }; return { text: 'Engrave this board', ok: true }; },
    enter(p) {
      this.p = p; K.scene.add(p.obj); p.obj.scale.setScalar(1); p.obj.visible = true; p.obj.rotation.set(0, PI / 2, 0); p.obj.position.set(LZ.x, LZ.y + p.t / 2 + 0.0005, LZ.z); K.dyn.shafts.visible = false; const s = (this.sh = sheet(p)); this.cv = K.canvas(s.W, s.H, () => {}); this.tx = K.tex(this.cv, true); this.ov = flatOn(p, this.tx, 0.0007); this.ov.renderOrder = 4; p.obj.add(this.ov); this.lines = []; this.pts = 0; this.word = null; this.pic = null; this.cur = null; this.phase = 'edit'; this.last = null; this.m = K.sound.machine('laser'); this.drag = null;
      const j = G().job, w = j && j.words; this.need = w && !(p.burn && p.burn.l.some((i) => i.s === w)) ? w : null; if (this.need) { this.word = K.wordItem(p, w); this.word.x = Math.round(p.len / IN) * 0.12; this.word.z = -(p.w / IN) * 0.14; this.tool = 'word'; } else this.tool = 'draw'; this.paint(); this.ui();
    },
    items() { return [...this.lines, ...(this.pic ? [this.pic] : []), ...(this.word && this.word.s.trim() ? [this.word] : [])]; },
    paint() { const c = this.cv.getContext('2d'), { W, H, px } = this.sh; c.clearRect(0, 0, W, H); this.items().forEach((i) => ink(c, i, px, W, H, '#b40a00')); trim(c, this.p, W, H, px); if (this.need) { c.strokeStyle = 'rgba(30,90,200,.85)'; c.lineWidth = Math.max(1.5, px * 0.03); c.setLineDash([px * 0.25, px * 0.18]); c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke(); c.setLineDash([]); } this.tx.needsUpdate = true; },
    share() { const w = this.p.w / IN; Object.assign(this.pic, { z: -w * 0.15, h: w * 0.46 }); this.word.z = w * 0.26; this.word.h = Math.min(this.word.h, w * 0.26); },
    set(t) {
      K.sound.click(); if (t === 'pic') { const id = this.pic ? (this.tool === 'pic' ? (this.pic.id + 1) % K.PICS.length : this.pic.id) : 0; if (this.pic) this.pic = { ...this.pic, id }; else { this.pic = { k: 'a', id, x: 0, z: 0, h: (this.p.w / IN) * 0.6 }; if (this.word && !this.need) { this.share(); } } }
      if (t === 'word') { if (!this.word) { this.word = K.wordItem(this.p, 'Kerf'); if (this.pic) this.share(); } else if (this.tool === 'word') { const f = this.word.f ? 0 : 1, n = K.wordItem(this.p, this.word.s, f); this.word = { ...this.word, f, h: n.h }; } }
      if (t === 'clear') { this.lines = []; this.pts = 0; this.pic = null; this.word = this.need ? K.wordItem(this.p, this.need) : null; t = this.need ? 'word' : 'draw'; } this.tool = t; this.paint(); this.ui();
    },
    ui() {
      const ed = this.phase === 'edit', n = this.items().length; let extra = null; if (ed && this.tool === 'word' && !this.need) { extra = K.ui.el('input'); extra.type = 'text'; extra.id = 'laser-word'; extra.maxLength = 24; extra.value = this.word.s; extra.setAttribute('aria-label', 'Words to engrave'); extra.oninput = () => { const w = K.wordItem(this.p, extra.value || ' ', this.word.f); this.word = { ...this.word, s: extra.value, h: w.h }; this.paint(); }; extra.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); extra.blur(); } }; }
      K.ui.tools({
        hint: !ed ? 'Stand back and watch the smoke.' : this.tool === 'draw' ? (n ? 'Keep drawing, or burn it in.' : by('Hold the button and draw on the board. Your lines show in red until you burn them.', 'Draw on the board with your finger. Your lines show in red until you burn them.')) : this.need ? by('Drag the words to where the blue lines cross. Then burn them in.', 'Drag the words to where the blue lines cross. Then tap Burn it.') : this.tool === 'pic' ? by('Drag the picture into place and scroll to size it. Pick Picture again for the next one.', 'Drag the picture into place. \u2212 and + change the size. Tap Picture again for the next one.') : by('Type your words, then drag them into place. Scroll to size them. Pick Words again for the other lettering.', 'Tap the box to type. Drag the words into place. \u2212 and + change the size. Tap Words again for the other lettering.'),
        tools: ed ? [['Draw', 'draw'], ['Words', 'word'], [this.pic ? `Picture: ${K.PICS[this.pic.id][0].toLowerCase()}` : 'Picture', 'pic'], ['Clear', 'clear']].map(([name, k]) => ({ name, on: this.tool === k, off: k === 'clear' && !n, pick: () => this.set(k) })) : [], extra,
        acts: ed ? [step(this.did ? 'Take the board' : 'Step away', this.did && !n), ...(n ? [{ key: 'F', name: 'Burn it', main: true, pick: () => this.fire() }] : [])] : [],
      });
    },
    fire() {
      if (this.phase !== 'edit' || !this.items().length) return; const { W, H } = this.sh, list = this.items(); this.full = burnt(this.p, list); this.need && (this.need = null); this.paint(); const d = this.full.getContext('2d').getImageData(0, 0, W, H).data; let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < x0) { K.ui.toast('Nothing on the wood to burn.'); return; } Object.assign(this, { bb: [x0, x1, y0, y1], y: y0, list, phase: 'burn', sp: (y1 - y0 + 8) / K.clamp(((y1 - y0) / this.sh.px) * 0.85, 2.2, 6), th: 0 }); K.sound.sizzle(); this.ui();
    },
    sizes() { return this.phase === 'edit' && this.tool !== 'draw' && this.tool !== 'clear'; },
    update(dt) {
      const p = this.p, d = K.dyn, { W, H, px } = this.sh; let load = 0;
      if (this.phase === 'edit') {
        const h = onPlane(LZ.y + p.t), x = h ? -(h.z - LZ.z) / IN : 0, z = h ? (h.x - LZ.x) / IN : 0, inside = h && Math.abs(x) < p.len / IN / 2 + 1 && Math.abs(z) < p.w / IN / 2 + 1; const it = this.tool === 'word' ? this.word : this.tool === 'pic' ? this.pic : null;
        if (K.wheel) { if (it) { it.h = K.clamp(it.h * Math.pow(1.07, K.wheel), 0.5, (p.w / IN) * 1.4); this.paint(); } K.wheel = 0; }
        if (K.down && this.tool === 'draw' && inside) { const q = [Math.round(x * 100), Math.round(z * 100)]; if (!this.cur) { if (this.pts < 1600) { this.cur = { k: 'd', p: q }; this.lines.push(this.cur); this.fresh = this.lines.length === 1; } } else { const l = this.cur.p, n = l.length; if (Math.hypot(q[0] - l[n - 2], q[1] - l[n - 1]) > 7) { if (this.pts < 1600) { l.push(...q); this.pts++; } else if (!this.full1) { this.full1 = true; K.ui.toast('That\u2019s all the drawing one board can hold.'); } } } this.paint(); }
        else if (K.down && it && h) { if (!this.drag) this.drag = [it.x - x, it.z - z]; it.x = K.clamp(x + this.drag[0], -p.len / IN / 2, p.len / IN / 2); it.z = K.clamp(z + this.drag[1], -p.w / IN / 2, p.w / IN / 2); if (this.need && Math.hypot(it.x, it.z) < 0.22) { it.x = it.z = 0; } this.paint(); }
        if (!K.down) { this.drag = null; if (this.cur) { this.cur = null; if (this.fresh) { this.fresh = false; this.ui(); } } }
        d.rail.position.z = K.damp(d.rail.position.z, -0.3, 4, dt); d.beam.visible = false;
      } else {
        const [x0, x1] = this.bb, c = this.cv.getContext('2d'), was = Math.floor(this.y); this.y += this.sp * dt; const y = Math.min(this.bb[3] + 6, this.y), n = Math.ceil(y) - was; if (n > 0) { c.clearRect(0, was, W, n); c.drawImage(this.full, 0, was, W, n, 0, was, W, n); this.tx.needsUpdate = true; } this.th += dt * 8.5; const f = Math.abs((this.th % 2) - 1), hx = ((x0 + (x1 - x0) * f) / px - p.len / IN / 2) * IN, hz = (y / px - p.w / IN / 2) * IN; d.laserHead.position.x = hx; d.rail.position.z = hz - 0.03; d.beam.visible = true; const drop = 0.105 - p.t; d.beam.position.y = -drop; d.beam.children[0].scale.y = drop - 0.055; d.beam.children[0].position.y = (drop - 0.055) / 2; load = 1;
        if (Math.random() < dt * 40) K.fx.dust('#b9b4ad', LZ.x + hz, LZ.y + p.t + 0.01, LZ.z - hx, 2, -0.12, 1.25, 0, 0.12); if (Math.random() < dt * 5) K.sound.sizzle();
        if (this.y >= this.bb[3] + 6) { p.setBurn({ l: [...(p.burn ? p.burn.l : []), ...this.list] }); this.lines = []; this.pts = 0; this.pic = this.word = null; this.tool = 'draw'; this.phase = 'edit'; this.did = true; this.paint(); d.beam.visible = false; K.sound.cash(); const w = G().job && G().job.words, i = w && this.list.find((q) => q.s === w); K.ui.toast(i ? (Math.hypot(i.x, i.z) < 0.3 ? 'Right in the middle.' : 'Burned in, a little off center.') : 'That one is yours for good.'); G().changed(); this.ui(); }
      }
      this.m.load(load); if (this.phase === 'burn') K.ui.tape.show({ mode: 'pct', value: K.clamp(((this.y - this.bb[2]) / (this.bb[3] - this.bb[2] + 6)) * 100, 0, 100), target: null, text: 'Hot', label: 'burning' }); else K.ui.tape.hide();
    },
    busy() { return this.phase === 'burn'; }, busyText: 'Let the laser finish first.',
    leave() { this.m.stop(); this.did = false; this.ov.removeFromParent(); this.ov.geometry.dispose(); this.ov.material.dispose(); this.tx.dispose(); K.dyn.beam.visible = false; K.dyn.rail.position.z = -0.3; K.dyn.shafts.visible = true; },
  };
})();
