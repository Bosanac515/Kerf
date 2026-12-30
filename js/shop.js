/* Kerf: the building, machines, props and lights. Units are metres. Room is 12 x 9, centred on 0,0. */
(function () {
  const T = THREE, K = window.K, rnd = K.rnd;
  const PI = Math.PI;

  /* ---------- geometry helpers ---------- */
  // Box with small chamfered edges. Shared face normals make the chamfer catch light like a rounded edge.
  function cbox(w, h, d, c = 0.004) {
    c = Math.min(c, w * 0.45, h * 0.45, d * 0.45);
    const H = [w / 2, h / 2, d / 2], P = [], N = [], U = [];
    const v = (ax, s) => { // s = [sx,sy,sz], vertex belonging to face on axis ax
      const p = [0, 1, 2].map((i) => s[i] * (i === ax ? H[i] : H[i] - c));
      const n = [0, 0, 0]; n[ax] = s[ax]; return { p, n };
    };
    const tri = (a, b, d2) => {
      const e1 = b.p.map((x, i) => x - a.p[i]), e2 = d2.p.map((x, i) => x - a.p[i]);
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const s = cr[0] * (a.n[0] + b.n[0] + d2.n[0]) + cr[1] * (a.n[1] + b.n[1] + d2.n[1]) + cr[2] * (a.n[2] + b.n[2] + d2.n[2]);
      for (const q of s >= 0 ? [a, b, d2] : [a, d2, b]) {
        P.push(...q.p); N.push(...q.n);
        const ax = Math.abs(q.n[0]) ? 0 : Math.abs(q.n[1]) ? 1 : 2;
        U.push(ax === 0 ? q.p[2] : q.p[0], ax === 1 ? q.p[2] : q.p[1]);
      }
    };
    const quad = (a, b, c2, d2) => { tri(a, b, c2); tri(a, c2, d2); };
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3, w2 = (ax + 2) % 3;
      for (const s of [-1, 1]) {
        const m = (a, b) => { const k = [0, 0, 0]; k[ax] = s; k[u] = a; k[w2] = b; return v(ax, k); };
        quad(m(-1, -1), m(1, -1), m(1, 1), m(-1, 1));
      }
      // edges parallel to axis ax, between faces u and w2
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const k = (t) => { const q = [0, 0, 0]; q[ax] = t; q[u] = a; q[w2] = b; return q; };
        quad(v(u, k(-1)), v(u, k(1)), v(w2, k(1)), v(w2, k(-1)));
      }
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(v(0, [x, y, z]), v(1, [x, y, z]), v(2, [x, y, z]));
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    return g;
  }
  const newSeed = () => [rnd(18), rnd(0.03, 0.13) * (Math.random() < 0.5 ? -1 : 1), rnd(-0.1, 0.1)];
  // grain: which local axis the grain runs along
  function addWp(g, seed = newSeed(), grain = 'x') {
    const p = g.attributes.position, a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (grain === 'y') [x, y] = [y, x]; else if (grain === 'z') [x, z] = [z, x];
      a[i * 3] = x + seed[0]; a[i * 3 + 1] = y + seed[1]; a[i * 3 + 2] = z + seed[2];
    }
    g.setAttribute('wp', new T.BufferAttribute(a, 3)); return g;
  }
  K.cbox = cbox; K.addWp = addWp; K.newSeed = newSeed;

  /* ---------- static builder: everything is merged per material ---------- */
  const buckets = new Map(); const stack = [new T.Matrix4()];
  const top = () => stack[stack.length - 1];
  function at(x, y, z, ry, fn) {
    const m = new T.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z);
    stack.push(top().clone().multiply(m)); fn(); stack.pop();
  }
  const E = new T.Euler(), Q = new T.Quaternion(), V1 = new T.Vector3(1, 1, 1);
  function put(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'wp'].includes(k)) g.deleteAttribute(k);
    const isWood = !!mat.userData.u;
    if (isWood && !g.attributes.wp) addWp(g); if (!isWood && g.attributes.wp) g.deleteAttribute('wp');
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), V1);
    g.applyMatrix4(m.premultiply(top()));
    if (!buckets.has(mat)) buckets.set(mat, []); buckets.get(mat).push(g); return g;
  }
  const box = (m, w, h, d, x, y, z, rx, ry, rz, c) => put(m, cbox(w, h, d, c), x, y, z, rx, ry, rz);
  // wood board: size along x, y, z; the grain follows the longest side
  function bd(m, w, h, d, x, y, z, rx, ry, rz) {
    const L = Math.max(w, h, d), ax = L === w ? 'x' : L === h ? 'y' : 'z';
    return put(m, addWp(cbox(w, h, d, 0.003), undefined, ax), x, y, z, rx, ry, rz);
  }
  const cyl = (m, r1, r2, h, x, y, z, rx, ry, rz, seg = 28, open) => put(m, new T.CylinderGeometry(r1, r2, h, seg, 1, !!open), x, y, z, rx, ry, rz);
  const tor = (m, R, r, x, y, z, rx, ry, rz) => put(m, new T.TorusGeometry(R, r, 10, 36), x, y, z, rx, ry, rz);
  const sph = (m, r, x, y, z) => put(m, new T.SphereGeometry(r, 18, 12), x, y, z);
  const lathe = (m, pts, x, y, z, rx, ry, rz, seg = 32) => put(m, new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), seg), x, y, z, rx, ry, rz);
  function ext(m, pts, depth, x, y, z, rx, ry, rz, bevel = 0.0015) {
    const s = new T.Shape(pts.map((p) => new T.Vector2(p[0], p[1])));
    return put(m, new T.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 16 }), x, y, z, rx, ry, rz);
  }
  const blob = (x, z, w, d) => { const g = new T.PlaneGeometry(w, d); g.rotateX(-PI / 2); put(K.M.blob, g, x, 0.004, z); };

  /* ---------- hand tools ---------- */
  function handsaw(x, y, z, len = 0.55, rz = 0) {
    const M = K.M;
    at(x, y, z, 0, () => {
      const c = Math.cos(rz), s = Math.sin(rz), R = (p) => p.map(([a, b]) => [a * c - b * s, a * s + b * c]);
      ext(M.steel, R([[0, 0.05], [len, 0.02], [len, -0.02], [0, -0.075]]), 0.001, 0, 0, 0.012, 0, 0, 0, 0);
      ext(M.handle, R([[0.02, 0.06], [-0.06, 0.065], [-0.12, 0.03], [-0.1, 0.0], [-0.115, -0.05], [-0.09, -0.085], [-0.02, -0.08], [0.02, -0.07]]), 0.018, 0, 0, 0.003, 0, 0, 0, 0.004);
      [[0, 0.03], [0, -0.04]].forEach((p) => { const q = R([p])[0]; cyl(M.brass, 0.007, 0.007, 0.03, q[0], q[1], 0.012, PI / 2); });
    });
  }
  function chisel(x, y, z, s = 1, w = 0.016) {
    const M = K.M;
    box(M.steel, w * s, 0.13 * s, 0.004, x, y - 0.1 * s, z, 0, 0, 0, 0.001);
    cyl(M.brass, 0.009 * s, 0.008 * s, 0.014, x, y - 0.03 * s, z);
    lathe(M.handle, [[0, 0], [0.009, 0], [0.013, 0.02], [0.012, 0.06], [0.015, 0.09], [0.011, 0.105], [0, 0.108]].map((p) => [p[0] * s, p[1] * s]), x, y - 0.025 * s, z, 0, 0, 0, 14);
  }
  function mallet(x, y, z) { const M = K.M; cyl(M.legs, 0.013, 0.015, 0.28, x, y, z); bd(M.bench, 0.15, 0.085, 0.075, x, y + 0.14, z); }
  function clamp(x, y, z, h) {
    const M = K.M; box(M.steel, 0.022, h, 0.007, x, y, z, 0, 0, 0, 0.001);
    box(M.red, 0.03, 0.03, 0.12, x, y + h / 2 - 0.02, z + 0.05); box(M.red, 0.03, 0.035, 0.12, x, y - h * 0.18, z + 0.05);
    cyl(M.steel, 0.006, 0.006, 0.12, x, y - h * 0.18, z + 0.1); lathe(M.handle, [[0, 0], [0.013, 0.004], [0.015, 0.05], [0.012, 0.1], [0, 0.104]], x, y - h * 0.18 - 0.16, z + 0.1, 0, 0, 0, 12);
  }
  function plane(x, y, z, ry) {
    const M = K.M; at(x, y, z, ry, () => {
      box(M.ironDark, 0.24, 0.012, 0.06, 0, 0.006, 0); box(M.ironDark, 0.2, 0.03, 0.006, 0, 0.025, 0.026); box(M.ironDark, 0.2, 0.03, 0.006, 0, 0.025, -0.026);
      box(M.steel, 0.1, 0.004, 0.048, -0.005, 0.055, 0, 0, 0, 0.8, 0.001);
      lathe(M.handle, [[0, 0], [0.012, 0], [0.01, 0.02], [0.018, 0.036], [0.013, 0.05], [0, 0.054]], 0.075, 0.012, 0, 0, 0, 0, 14);
      box(M.handle, 0.026, 0.1, 0.02, -0.07, 0.06, 0, 0, 0, 0.25, 0.008);
    });
  }
  function can(x, y, z, color, r = 0.05, h = 0.12) {
    const M = K.M; cyl(M.galv, r, r, h, x, y + h / 2, z);
    const lab = (K._cans = K._cans || {}); const m = lab[color] || (lab[color] = new T.MeshStandardMaterial({ color, roughness: 0.5 }));
    cyl(m, r + 0.001, r + 0.001, h * 0.68, x, y + h * 0.48, z); tor(M.galv, r, 0.004, x, y + h, z, PI / 2);
  }
  function jar(x, y, z) { cyl(K.M.black, 0.032, 0.036, 0.1, x, y + 0.05, z); for (let i = 0; i < 5; i++) { const a = i * 1.3; cyl(i % 2 ? K.M.yellow : K.M.handle, 0.004, 0.004, 0.17, x + Math.cos(a) * 0.014, y + 0.13, z + Math.sin(a) * 0.014, Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14, 6); } }

  // merge everything built so far, one mesh per material
  function flush(each) { for (const [mat, list] of buckets) each(T.mergeGeometries(list, false), mat); buckets.clear(); }
  K.build = { at, put, box, bd, cyl, tor, sph, lathe, ext, flush, blob, clamp, can, jar };

  /* ---------- the shop ---------- */
  K.buildShop = function (scene) {
    const M = K.M; const dyn = (K.dyn = {}); const room = (K.room = new T.Group()); scene.add(room);
    // lights stay in the scene itself, so hiding the shop never changes how many lights there are
    const add = (o) => ((o.isLight || o.type === 'Object3D' ? scene : room).add(o), o);
    const HX = 6, HZ = 4.5, HY = 3.8;
    K.windows = [-2.75, 0.15, 3.05].map((z) => ({ z, w: 2.0, y0: 1.0, y1: 3.2 }));

    // floor planks run front to back
    for (let x = -HX, i = 0; x < HX; x += 0.2, i++) {
      let z = -HZ - rnd(1.6);
      while (z < HZ) { const l = rnd(1.6, 2.8); const a = Math.max(z, -HZ), b = Math.min(z + l, HZ); if (b - a > 0.02) bd(M.floor, 0.197, 0.04, b - a - 0.003, x + 0.1, -0.02 + rnd(-0.0008, 0.0008), (a + b) / 2); z += l; }
    }
    box(M.shell, 12, 0.02, 9, 0, -0.045, 0);

    // back wall: brick
    { const g = new T.PlaneGeometry(12.4, HY); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 12.4) / 1.2, (uv.getY(i) * HY) / 0.9); put(M.brick, g, 0, HY / 2, -HZ); }
    box(M.black, 12.4, HY, 0.2, 0, HY / 2, -HZ - 0.11);
    // board walls: painted tongue-and-groove, green to waist height
    const pl = 0.16;
    for (let z = -HZ; z < HZ; z += pl) {
      const zc = z + pl / 2;
      bd(M.dado, 0.04, 1.0, pl - 0.003, HX, 0.5, zc); bd(M.wall, 0.04, HY - 1, pl - 0.003, HX + 0.004, 1 + (HY - 1) / 2, zc);
      bd(M.dado, 0.04, 1.0, pl - 0.003, -HX, 0.5, zc);
      const w = K.windows.find((q) => Math.abs(zc - q.z) < q.w / 2);
      if (w) bd(M.wall, 0.04, HY - w.y1, pl - 0.003, -HX - 0.004, (HY + w.y1) / 2, zc);
      else bd(M.wall, 0.04, HY - 1, pl - 0.003, -HX - 0.004, 1 + (HY - 1) / 2, zc);
    }
    for (let x = -HX; x < HX; x += pl) { bd(M.dado, pl - 0.003, 1.0, 0.04, x + pl / 2, 0.5, HZ); bd(M.wall, pl - 0.003, HY - 1, 0.04, x + pl / 2, 1 + (HY - 1) / 2, HZ + 0.004); }
    bd(M.dado, 0.05, 0.06, 9, HX - 0.03, 1.0, 0); bd(M.dado, 0.05, 0.06, 9, -HX + 0.03, 0.99, 0); bd(M.dado, 12, 0.06, 0.05, 0, 1.0, HZ - 0.03);
    // light-tight shell so the sun only enters through the windows
    box(M.shell, 0.1, HY, 9.4, HX + 0.09, HY / 2, 0); box(M.shell, 12.4, HY, 0.1, 0, HY / 2, HZ + 0.09); box(M.shell, 12.6, 0.1, 9.6, 0, HY + 0.2, 0);
    { let z0 = -4.7; for (const w of K.windows) { box(M.shell, 0.1, HY, w.z - w.w / 2 - z0, -HX - 0.09, HY / 2, (z0 + w.z - w.w / 2) / 2); z0 = w.z + w.w / 2; box(M.shell, 0.1, 1.0, w.w, -HX - 0.09, 0.5, w.z); box(M.shell, 0.1, HY - w.y1, w.w, -HX - 0.09, (HY + w.y1) / 2, w.z); } box(M.shell, 0.1, HY, 4.7 - z0, -HX - 0.09, HY / 2, (4.7 + z0) / 2); }

    // steel windows
    for (const w of K.windows) {
      const cy = (w.y0 + w.y1) / 2, h = w.y1 - w.y0;
      bd(M.beam, 0.26, 0.05, w.w + 0.16, -HX + 0.02, w.y0, w.z);
      for (const s of [-1, 1]) { bd(M.dado, 0.09, h, 0.08, -HX, cy, w.z + (s * w.w) / 2); }
      bd(M.dado, 0.09, 0.1, w.w + 0.16, -HX, w.y1 + 0.02, w.z);
      for (let i = 1; i < 5; i++) box(M.black, 0.035, h, 0.024, -HX, cy, w.z - w.w / 2 + (i * w.w) / 5);
      for (let i = 1; i < 5; i++) box(M.black, 0.035, 0.024, w.w, -HX, w.y0 + (i * h) / 5, w.z);
    }

    // ceiling and beams
    for (let z = -HZ; z < HZ; z += 0.24) bd(M.ceil, 12, 0.03, 0.236, 0, HY, z + 0.12);
    for (let x = -5.2; x < 6; x += 1.3) bd(M.beam, 0.09, 0.22, 9, x, HY - 0.12, 0);
    for (const z of [-1.7, 1.7]) bd(M.beam, 12, 0.26, 0.17, 0, HY - 0.34, z);

    /* dust-collection pipe */
    const duct = (x1, y1, z1, x2, y2, z2, r) => {
      const a = new T.Vector3(x1, y1, z1), b = new T.Vector3(x2, y2, z2), d = b.clone().sub(a), L = d.length(); const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
      const e = new T.Euler().setFromQuaternion(q), m = a.clone().add(b).multiplyScalar(0.5); cyl(M.galv, r, r, L, m.x, m.y, m.z, e.x, e.y, e.z, 24);
      for (let t = 0.3; t < L; t += 0.62) { const p = a.clone().addScaledVector(d, t); put(M.galv, new T.TorusGeometry(r, 0.008, 6, 24).rotateX(PI / 2), p.x, p.y, p.z, e.x, e.y, e.z); }
    };
    duct(-3.4, 3.2, -1.2, 5.6, 3.2, -1.2, 0.13); sph(M.galv, 0.132, -3.4, 3.2, -1.2); sph(M.galv, 0.132, 5.6, 3.2, -1.2);
    duct(-3.4, 3.2, -1.2, -3.4, 3.2, -3.9, 0.09); sph(M.galv, 0.092, -3.4, 3.2, -3.9); duct(-3.4, 3.2, -3.9, -3.4, 1.3, -3.98, 0.07);
    duct(4.75, 3.2, -1.2, 4.75, 3.2, -3.7, 0.09); sph(M.galv, 0.092, 4.75, 3.2, -3.7); duct(4.75, 3.2, -3.7, 4.75, 0.55, -3.7, 0.06);
    duct(0.2, 3.2, -1.2, 0.2, 2.6, -1.2, 0.09); lathe(M.galv, [[0.09, 0.25], [0.12, 0.2], [0.34, 0], [0.33, -0.01]], 0.2, 2.35, -1.2, 0, 0, 0, 24);

    /* ---------- table saw: blade at (0, *, 0.3) ---------- */
    at(0, 0, 0.3, 0, () => {
      blob(0, 0, 2.2, 1.7);
      box(M.black, 0.62, 0.09, 0.62, -0.1, 0.045, 0); box(M.enamel, 0.6, 0.72, 0.62, -0.1, 0.45, 0, 0, 0, 0, 0.02);
      box(M.enamelDark, 0.42, 0.3, 0.012, -0.1, 0.34, 0.312); for (let i = 0; i < 6; i++) box(M.black, 0.3, 0.014, 0.004, -0.1, 0.25 + i * 0.035, 0.32);
      box(M.iron, 0.62, 0.04, 0.9, -0.0, 0.865, 0, 0, 0, 0, 0.005); box(M.iron, 0.4, 0.036, 0.9, -0.514, 0.8665, 0, 0, 0, 0, 0.005); box(M.iron, 0.4, 0.036, 0.9, 0.514, 0.8665, 0, 0, 0, 0, 0.005);
      for (const x of [-0.15, 0.13]) box(M.ironDark, 0.02, 0.002, 0.9, x, 0.8852, 0, 0, 0, 0, 0.0005);
      box(M.red, 0.075, 0.002, 0.34, 0, 0.8853, 0, 0, 0, 0, 0.001); box(M.black, 0.007, 0.0022, 0.29, 0, 0.8857, 0, 0, 0, 0, 0.0005);
      cyl(M.steel, 0.022, 0.022, 1.75, 0.1, 0.83, 0.49, 0, 0, PI / 2); cyl(M.steel, 0.016, 0.016, 1.75, 0.1, 0.84, -0.48, 0, 0, PI / 2);
      for (const x of [-0.6, 0.9]) for (const z of [0.42, -0.42]) cyl(M.black, 0.018, 0.018, 0.82, x, 0.41, z);
      box(M.red, 0.17, 0.018, 0.2, 0.62, 0.9, 0.42, 0, 0, 0, 0.008); box(M.enamel, 0.06, 0.07, 0.96, 0.62, 0.925, 0, 0, 0, 0, 0.008); // rip fence, parked
      for (const s of [[-0.26, 0.42, 0.1], [0.06, 0.6, 0.075]]) { tor(M.chrome, s[2], 0.01, s[0], s[1], 0.36); box(M.chrome, s[2] * 1.9, 0.014, 0.008, s[0], s[1], 0.352); cyl(M.chrome, 0.018, 0.018, 0.06, s[0], s[1], 0.34, PI / 2); cyl(M.black, 0.011, 0.011, 0.05, s[0] + s[2] * 0.8, s[1] + s[2] * 0.4, 0.385, PI / 2); }
      box(M.black, 0.11, 0.17, 0.05, -0.36, 0.72, 0.43); box(M.red, 0.08, 0.075, 0.03, -0.36, 0.69, 0.46, 0, 0, 0, 0.01); cyl(new T.MeshStandardMaterial({ color: '#2f9e54', roughness: 0.4 }), 0.016, 0.016, 0.02, -0.36, 0.772, 0.457, PI / 2);
      cyl(M.galv, 0.05, 0.05, 0.3, -0.1, 0.14, -0.44, PI / 2);
    });
    { // blade
      const s = new T.Shape(), n = 40, R = 0.127; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 0.72) / n) * 2 * PI, c = ((i + 0.86) / n) * 2 * PI; const f = i ? 'lineTo' : 'moveTo'; s[f](Math.cos(a) * R, Math.sin(a) * R); s.lineTo(Math.cos(b) * (R - 0.003), Math.sin(b) * (R - 0.003)); s.lineTo(Math.cos(c) * (R - 0.013), Math.sin(c) * (R - 0.013)); }
      const g = new T.ExtrudeGeometry(s, { depth: 0.0026, bevelEnabled: false }); g.translate(0, 0, -0.0013); g.rotateY(PI / 2);
      dyn.blade = add(new T.Mesh(g, M.steel)); dyn.blade.position.set(0, 0.83, 0.3); dyn.blade.castShadow = true;
      // crosscut sled fence that carries the board
      dyn.sled = add(new T.Group()); const sg = addWp(cbox(1.1, 0.075, 0.03, 0.003)); const sm = new T.Mesh(sg, M.bench); sm.castShadow = sm.receiveShadow = true; dyn.sled.add(sm); dyn.sled.position.set(-0.12, 0.9235, 0.73);
      const h = new T.Mesh(addWp(cbox(0.2, 0.05, 0.035, 0.01)), M.handle); h.position.set(-0.3, 0.02, 0.032); h.castShadow = true; dyn.sled.add(h);
    }

    /* ---------- lathe: centres on z -3.65, y 1.12, blank from x -2.83 to -2.37 ---------- */
    at(-2.6, 0, -3.65, 0, () => {
      blob(0.05, 0.05, 2.7, 1.1);
      for (const x of [-0.72, 0.78]) { box(M.enamel, 0.34, 0.78, 0.4, x, 0.41, 0, 0, 0, 0, 0.02); box(M.black, 0.4, 0.05, 0.48, x, 0.025, 0); box(M.enamelDark, 0.24, 0.5, 0.01, x, 0.42, 0.202); }
      bd(M.legs, 1.3, 0.04, 0.34, 0.03, 0.3, 0); for (let i = 0; i < 6; i++) cyl(M['w_' + ['maple', 'cherry', 'walnut', 'oak', 'maple', 'padauk'][i]], 0.035, 0.035, 0.6, -0.22 + i * 0.08, 0.355, 0, PI / 2 + 0.0, 0, 0, 16);
      for (const z of [-0.075, 0.075]) box(M.iron, 1.95, 0.07, 0.055, 0.03, 0.835, z, 0, 0, 0, 0.006); for (const x of [-0.5, 0.1, 0.6]) box(M.ironDark, 0.05, 0.05, 0.1, x, 0.83, 0);
      box(M.enamel, 0.42, 0.34, 0.27, -0.66, 1.04, 0, 0, 0, 0, 0.05); cyl(M.enamel, 0.135, 0.135, 0.42, -0.66, 1.2, 0, 0, 0, PI / 2, 32); box(M.enamelDark, 0.02, 0.4, 0.24, -0.88, 1.08, 0, 0, 0, 0, 0.01);
      cyl(M.chrome, 0.026, 0.036, 0.09, -0.41, 1.12, 0, 0, 0, PI / 2); cyl(M.steel, 0.016, 0.016, 0.12, -0.315, 1.12, 0, 0, 0, PI / 2); tor(M.chrome, 0.075, 0.011, -0.93, 1.12, 0, 0, PI / 2);
      box(M.black, 0.15, 0.1, 0.02, -0.66, 1.06, 0.142); cyl(M.red, 0.02, 0.02, 0.025, -0.7, 1.065, 0.16, PI / 2); cyl(M.chrome, 0.016, 0.016, 0.03, -0.63, 1.065, 0.16, PI / 2);
      box(M.enamel, 0.24, 0.14, 0.2, 0.5, 0.94, 0, 0, 0, 0, 0.02); cyl(M.enamel, 0.062, 0.07, 0.3, 0.48, 1.12, 0, 0, 0, PI / 2); box(M.enamel, 0.16, 0.16, 0.09, 0.49, 1.03, 0, 0, 0, 0, 0.02);
      cyl(M.chrome, 0.018, 0.018, 0.08, 0.3, 1.12, 0, 0, 0, PI / 2); cyl(M.chrome, 0.016, 0.002, 0.04, 0.247, 1.12, 0, 0, 0, -PI / 2 + PI); tor(M.chrome, 0.08, 0.01, 0.67, 1.12, 0, 0, PI / 2); box(M.chrome, 0.01, 0.15, 0.012, 0.67, 1.12, 0);
      box(M.ironDark, 0.09, 0.06, 0.3, 0.0, 0.9, 0.09); cyl(M.steel, 0.013, 0.013, 0.12, 0.0, 0.97, 0.12); box(M.iron, 0.52, 0.026, 0.016, 0, 1.032, 0.12, -0.3, 0, 0, 0.004);
    });
    { dyn.lathe = add(new T.Group()); dyn.lathe.position.set(-2.6, 1.12, -3.65); const sp = new T.Mesh(new T.CylinderGeometry(0.02, 0.014, 0.045, 4), M.steel); sp.rotation.z = -PI / 2; sp.position.x = -0.248; dyn.lathe.add(sp); dyn.spur = sp; }

    // tool wall over the lathe
    at(-2.6, 2.05, -HZ + 0.03, 0, () => {
      for (let i = 0; i < 6; i++) bd(M.board, 2.7, 0.178, 0.022, 0, -0.45 + i * 0.18, 0);
      for (const y of [-0.56, 0.56]) bd(M.beam, 2.8, 0.05, 0.045, 0, y, 0.008); for (const x of [-1.38, 1.38]) bd(M.beam, 0.05, 1.15, 0.045, x, 0, 0.008);
      at(0, 0, 0.016, 0, () => {
        handsaw(-1.1, 0.35, 0, 0.55); handsaw(-1.1, 0.14, 0, 0.48); handsaw(-1.1, -0.06, 0, 0.38);
        bd(M.legs, 0.62, 0.022, 0.06, 0.0, 0.31, 0.03); for (let i = 0; i < 9; i++) chisel(-0.26 + i * 0.065, 0.36, 0.035, 0.85 + (i % 3) * 0.1, 0.008 + i * 0.0025);
        bd(M.legs, 0.62, 0.022, 0.06, 0.0, -0.06, 0.03); for (let i = 0; i < 7; i++) chisel(-0.24 + i * 0.08, 0.02, 0.035, 1.35, 0.012);
        for (let i = 0; i < 6; i++) clamp(0.5 + i * 0.075, 0.14 - i * 0.02, 0.01, 0.62 - i * 0.05);
        mallet(1.05, 0.2, 0.05); mallet(1.22, 0.16, 0.05);
        ext(M.steel, [[0, 0], [0.22, 0], [0.22, 0.03], [0.03, 0.03], [0.03, 0.18], [0, 0.18]], 0.002, 0.99, -0.22, 0.01, 0, 0, 0, 0); bd(M.handle, 0.02, 0.2, 0.02, 1.0, -0.13, 0.014);
        tor(M.yellow, 0.05, 0.02, -1.15, -0.32, 0.02); for (let i = 0; i < 5; i++) { const s = 0.7 + i * 0.13; box(M.chrome, 0.016 * s, 0.15 * s, 0.006, -0.93 + i * 0.09, -0.34, 0.006, 0, 0, 0, 0.002); tor(M.chrome, 0.013 * s, 0.005 * s, -0.93 + i * 0.09, -0.34 + 0.083 * s, 0.006); tor(M.chrome, 0.013 * s, 0.005 * s, -0.93 + i * 0.09, -0.34 - 0.083 * s, 0.006); }
        handsaw(0.62, -0.42, 0, 0.6, 0.04);
      });
    });

    /* ---------- lumber rack ---------- */
    at(1.3, 0, -HZ + 0.35, 0, () => {
      blob(0, 0.05, 3.4, 1.2);
      const names = Object.keys(K.SPECIES);
      for (const x of [-1.15, 0, 1.15]) { box(M.ironDark, 0.07, 2.4, 0.06, x, 1.2, -0.24); box(M.ironDark, 0.09, 0.06, 0.7, x, 0.03, 0.05); for (let l = 0; l < 4; l++) box(M.ironDark, 0.045, 0.04, 0.6, x, 0.42 + l * 0.52, 0.06, 0.05); }
      for (let l = 0; l < 4; l++) { let z = -0.18; const y0 = 0.445 + l * 0.52; for (let s = 0; s < 3; s++) { const w = rnd(0.13, 0.17), sp = names[(l * 2 + s) % 6]; for (let k = 0; k < 4 + ((l * 2 + s) % 3); k++) bd(M['w_' + sp], rnd(2.3, 3.0), 0.032, w, rnd(-0.12, 0.12), y0 + 0.02 + k * 0.034 + (z + 0.2) * -0.05, z + w / 2 + rnd(-0.01, 0.01), 0, rnd(-0.01, 0.01), 0); z += w + 0.02; } }
      for (let i = 0; i < 5; i++) { const h = rnd(1.7, 2.6); bd(M['w_' + names[(i * 5 + 3) % 6]], 0.16, h, 0.035, 1.55 + i * 0.11, h / 2, -0.1 - i * 0.012, -0.09, rnd(-0.1, 0.1), rnd(-0.03, 0.03)); }
    });

    /* ---------- bandsaw: blade at (4.3, *, -3.1) ---------- */
    at(4.3, 0, -3.1, 0, () => {
      blob(-0.15, -0.1, 1.5, 1.3);
      box(M.black, 0.72, 0.06, 0.55, -0.2, 0.03, -0.12); box(M.enamel, 0.68, 0.82, 0.36, -0.22, 0.47, -0.14, 0, 0, 0, 0.05);
      box(M.enamel, 0.17, 1.1, 0.26, -0.56, 1.3, -0.14, 0, 0, 0, 0.03);
      box(M.enamel, 0.68, 0.36, 0.34, -0.22, 1.72, -0.14, 0, 0, 0, 0.06); cyl(M.enamel, 0.3, 0.3, 0.33, -0.22, 1.86, -0.14, PI / 2, 0, 0, 40);
      cyl(M.enamelDark, 0.235, 0.235, 0.02, -0.22, 1.84, 0.028, PI / 2, 0, 0, 40); tor(M.chrome, 0.235, 0.006, -0.22, 1.84, 0.038); cyl(M.chrome, 0.03, 0.03, 0.03, -0.22, 1.84, 0.045, PI / 2);
      cyl(M.enamelDark, 0.235, 0.235, 0.02, -0.22, 0.48, 0.045, PI / 2, 0, 0, 40); tor(M.chrome, 0.235, 0.006, -0.22, 0.48, 0.055); cyl(M.chrome, 0.03, 0.03, 0.03, -0.22, 0.48, 0.06, PI / 2);
      box(M.ironDark, 0.14, 0.12, 0.3, 0, 0.94, 0); box(M.iron, 0.58, 0.035, 0.56, 0.02, 1.0025, 0.0, 0, 0, 0, 0.005); box(M.black, 0.004, 0.001, 0.28, 0, 1.0205, 0.14, 0, 0, 0, 0.0002); cyl(M.red, 0.03, 0.03, 0.001, 0, 1.0205, 0);
      box(M.steel, 0.02, 0.26, 0.02, 0.0, 1.47, -0.035); box(M.black, 0.05, 0.035, 0.05, 0, 1.33, -0.03, 0, 0, 0, 0.006); cyl(M.brass, 0.011, 0.011, 0.02, 0.018, 1.33, -0.01, 0, 0, PI / 2); cyl(M.brass, 0.011, 0.011, 0.02, -0.018, 1.33, -0.01, 0, 0, PI / 2);
      box(M.black, 0.07, 0.12, 0.03, -0.56, 1.35, 0.0); cyl(M.red, 0.019, 0.019, 0.02, -0.56, 1.325, 0.02, PI / 2);
      tor(M.chrome, 0.06, 0.008, 0.12, 2.18, -0.14, PI / 2); cyl(M.chrome, 0.01, 0.01, 0.1, 0.12, 2.14, -0.14);
    });
    { const g = new T.PlaneGeometry(0.011, 0.6); g.rotateY(PI / 2); dyn.band = add(new T.Mesh(g, new T.MeshStandardMaterial({ color: '#dfe3e6', metalness: 1, roughness: 0.3, side: T.DoubleSide }))); dyn.band.position.set(4.3, 1.3, -3.1); }

    /* ---------- workbench under the windows ---------- */
    at(-5.35, 0, 0.35, 0, () => {
      blob(0.05, 0, 1.4, 4.2);
      for (let i = 0; i < 6; i++) bd(M.bench, 0.123, 0.085, 3.6, -0.31 + i * 0.125, 0.88, 0); bd(M.legs, 0.05, 0.13, 3.4, 0.33, 0.77, 0);
      for (const z of [-1.65, 0, 1.65]) for (const x of [-0.28, 0.3]) bd(M.legs, 0.1, 0.84, 0.1, x, 0.42, z); bd(M.legs, 0.6, 0.035, 3.4, 0, 0.24, 0);
      box(M.enamel, 0.16, 0.13, 0.22, 0.4, 0.85, 1.1, 0, 0, 0, 0.02); bd(M.legs, 0.05, 0.16, 0.26, 0.5, 0.86, 1.1); cyl(M.chrome, 0.013, 0.013, 0.16, 0.56, 0.84, 1.1, 0, 0, PI / 2); cyl(M.steel, 0.008, 0.008, 0.24, 0.63, 0.84, 1.1);
      plane(0.05, 0.923, 0.65, 0.5); plane(-0.12, 0.923, 0.4, 1.2); mallet(0.0, 1.07, 1.75);
      jar(-0.2, 0.923, 0.05); jar(-0.22, 0.923, -0.1); can(-0.2, 0.923, 1.35, '#2c5f86'); can(-0.18, 0.923, 1.5, '#a92a1c', 0.04, 0.09);
      for (let i = 0; i < 4; i++) bd(M['w_' + ['walnut', 'maple', 'cherry', 'oak'][i]], 0.12, 0.03, rnd(0.35, 0.6), -0.05 + rnd(-0.05, 0.05), 0.94 + i * 0.031, -0.55, 0, rnd(-0.2, 0.2), 0);
      { const g = new T.PlaneGeometry(0.42, 0.3); g.rotateX(-PI / 2); put(new T.MeshStandardMaterial({ roughness: 0.95, map: K.tex(K.canvas(512, 366, (c, w, h) => { c.fillStyle = '#efe6cf'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3f5d78'; c.lineWidth = 2; c.strokeRect(14, 14, w - 28, h - 28); c.beginPath(); c.moveTo(80, 250); c.bezierCurveTo(130, 120, 190, 210, 250, 150); c.bezierCurveTo(300, 110, 360, 190, 430, 140); c.stroke(); c.beginPath(); c.moveTo(80, 250); c.bezierCurveTo(130, 300, 190, 260, 250, 290); c.bezierCurveTo(300, 310, 360, 250, 430, 290); c.lineTo(430, 140); c.stroke(); c.lineWidth = 1; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(80 + i * 44, 320); c.lineTo(80 + i * 44, 332); c.stroke(); } c.beginPath(); c.moveTo(80, 326); c.lineTo(430, 326); c.stroke(); }), true) }), g, 0.12, 0.925, -1.1, 0, 1.4, 0); }
      for (let i = 0; i < 7; i++) bd(M['w_' + Object.keys(K.SPECIES)[i % 6]], rnd(0.1, 0.18), rnd(0.04, 0.09), rnd(0.3, 0.8), rnd(-0.15, 0.15), 0.3 + (i % 2) * 0.07, -1.3 + i * 0.42, 0, rnd(-0.15, 0.15), 0);
      // radio
      at(-0.12, 0.923, -1.48, PI / 2 - 0.25, () => { box(M.handle, 0.32, 0.19, 0.13, 0, 0.1, 0, 0, 0, 0, 0.022); box(M.kraft, 0.17, 0.13, 0.006, -0.055, 0.1, 0.066); for (let i = 0; i < 6; i++) box(M.black, 0.16, 0.004, 0.004, -0.055, 0.052 + i * 0.019, 0.07); cyl(M.brass, 0.024, 0.024, 0.02, 0.093, 0.135, 0.07, PI / 2); cyl(M.brass, 0.016, 0.016, 0.02, 0.093, 0.07, 0.07, PI / 2); cyl(M.chrome, 0.002, 0.002, 0.34, 0.13, 0.35, -0.03, 0, 0, -0.3, 6); });
    });
    dyn.radioPos = new T.Vector3(-5.45, 1.05, -1.13);

    /* wood stove */
    at(-5.15, 0, -3.75, 0.5, () => {
      blob(0, 0, 1.3, 1.3); box(M.ironDark, 0.9, 0.02, 0.8, 0, 0.012, 0.02); cyl(M.ironDark, 0.25, 0.27, 0.62, 0, 0.5, 0, 0, 0, 0, 36); cyl(M.ironDark, 0.29, 0.29, 0.03, 0, 0.82, 0, 0, 0, 0, 36); cyl(M.ironDark, 0.3, 0.3, 0.03, 0, 0.19, 0, 0, 0, 0, 36);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.78; cyl(M.ironDark, 0.018, 0.026, 0.18, Math.cos(a) * 0.2, 0.09, Math.sin(a) * 0.2); }
      box(M.ironDark, 0.3, 0.26, 0.03, 0, 0.52, 0.255, 0, 0, 0, 0.01); box(M.glow, 0.22, 0.17, 0.01, 0, 0.53, 0.268); for (let i = 0; i < 4; i++) box(M.ironDark, 0.012, 0.18, 0.012, -0.075 + i * 0.05, 0.53, 0.277); cyl(M.brass, 0.012, 0.012, 0.05, 0.13, 0.5, 0.29, PI / 2);
      cyl(M.ironDark, 0.075, 0.075, 3.0, 0, 2.3, -0.06); tor(M.ironDark, 0.078, 0.01, 0, 1.6, -0.06, PI / 2);
      lathe(M.enamel, [[0, 0], [0.09, 0], [0.1, 0.03], [0.09, 0.1], [0.04, 0.13], [0, 0.14]], 0.08, 0.835, 0.06, 0, 0, 0);
    });
    for (let i = 0; i < 11; i++) cyl(M['w_' + ['oak', 'pine', 'cherry'][i % 3]], 0.055, 0.055, 0.36, -4.35 + (i % 4) * 0.115 + (i > 3 && i < 8 ? 0.055 : 0), 0.06 + Math.floor(i / 4) * 0.1, -4.2, PI / 2, 0, 0, 14);

    /* ---------- finishing bench, right wall, centre z -0.3 ---------- */
    at(5.4, 0, -0.3, -PI / 2, () => {
      blob(0, 0, 2.7, 1.4);
      for (let i = 0; i < 6; i++) bd(M.bench, 2.3, 0.07, 0.133, 0, 0.885, -0.34 + i * 0.136); for (const x of [-1, 1]) for (const z of [-0.3, 0.32]) bd(M.legs, 0.1, 0.85, 0.1, x, 0.425, z); bd(M.legs, 2.1, 0.035, 0.7, 0, 0.26, 0); bd(M.legs, 2.1, 0.12, 0.04, 0, 0.78, 0.34);
      box(M.black, 1.0, 0.006, 0.52, 0, 0.923, 0.06, 0, 0, 0, 0.002);
      for (const y of [1.62, 2.02]) { bd(M.beam, 2.3, 0.035, 0.22, 0, y, -0.46); for (const x of [-0.95, 0, 0.95]) box(M.ironDark, 0.025, 0.16, 0.16, x, y - 0.09, -0.48); }
      const cs = ['#a92a1c', '#2c5f86', '#d9a441', '#4a2a17', '#e9e3d2', '#2b5a4c', '#7c7a72', '#c96f2b'];
      for (let i = 0; i < 14; i++) can(-1.02 + i * 0.155, i % 2 ? 1.638 : 1.638, -0.46, cs[(i * 3) % 8], 0.045 + (i % 3) * 0.008, 0.1 + (i % 4) * 0.02);
      for (let i = 0; i < 11; i++) can(-1.0 + i * 0.19, 2.038, -0.46, cs[(i * 5 + 2) % 8], 0.06, 0.15);
      jar(0.95, 0.92, -0.25); jar(0.82, 0.92, -0.3); can(-0.95, 0.92, -0.22, '#d9a441', 0.07, 0.16); can(-0.76, 0.92, -0.27, '#4a2a17', 0.06, 0.13); can(-0.92, 0.92, -0.02, '#2c5f86', 0.05, 0.1); can(-0.78, 0.92, -0.07, '#a92a1c', 0.05, 0.1);
      for (let i = 0; i < 4; i++) cyl(M.kraft, 0.055, 0.055, 0.025, 0.75, 0.935 + i * 0.026, 0.05 + 0.004 * i);
      box(M.white, 0.26, 0.03, 0.2, -0.93, 0.94, 0.25, 0, 0.3, 0, 0.012);
    });

    /* ---------- job counter, right wall, centre z 2.6 ---------- */
    at(5.62, 0, 2.6, -PI / 2, () => {
      blob(0, 0.05, 2.0, 1.1);
      bd(M.legs, 1.5, 0.05, 0.62, 0, 0.98, 0.03); for (let i = 0; i < 10; i++) bd(M.dado, 0.145, 0.92, 0.03, -0.655 + i * 0.1455, 0.48, 0.27); box(M.black, 1.44, 0.92, 0.5, 0, 0.48, 0);
      cyl(M.kraft, 0.055, 0.055, 0.5, 0.42, 1.08, -0.1, 0, 0, PI / 2); box(M.ironDark, 0.03, 0.15, 0.14, 0.15, 1.07, -0.1); box(M.ironDark, 0.03, 0.15, 0.14, 0.69, 1.07, -0.1);
      lathe(M.brass, [[0, 0.045], [0.02, 0.043], [0.038, 0.028], [0.044, 0.008], [0.046, 0]], -0.05, 1.012, 0.14); cyl(M.black, 0.05, 0.05, 0.01, -0.05, 1.009, 0.14); sph(M.brass, 0.006, -0.05, 1.063, 0.14);
      box(M.enamel, 0.26, 0.2, 0.24, -0.5, 1.1, -0.05, 0, 0, 0, 0.02); box(M.enamelDark, 0.22, 0.02, 0.12, -0.5, 1.2, 0.05, 0.5); box(M.brass, 0.2, 0.09, 0.05, -0.5, 1.25, -0.12, 0, 0, 0, 0.01);
      at(0, 1.85, -0.3, 0, () => {
        box(M.cork, 1.5, 0.95, 0.02, 0, 0, 0); for (const y of [-0.49, 0.49]) bd(M.beam, 1.6, 0.05, 0.04, 0, y, 0.005); for (const x of [-0.775, 0.775]) bd(M.beam, 0.05, 1.03, 0.04, x, 0, 0.005);
        const notes = K.canvas(256, 320, (c, w, h) => { c.fillStyle = '#efddb0'; c.fillRect(0, 0, w, h); c.fillStyle = '#c62d1c'; c.fillRect(0, 0, w, 34); c.strokeStyle = '#57503f'; c.lineWidth = 5; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(26, 90 + i * 36); c.lineTo(100 + ((i * 53) % 120), 90 + i * 36); c.stroke(); } });
        const nm = new T.MeshStandardMaterial({ map: K.tex(notes, true), roughness: 0.9 }); [[-0.5, 0.14, 0.06], [-0.13, 0.16, -0.05], [0.24, 0.12, 0.03], [0.56, 0.17, -0.07], [-0.36, -0.25, -0.04], [0.06, -0.24, 0.05], [0.45, -0.24, -0.02]].forEach(([x, y, r], i) => { put(nm, new T.PlaneGeometry(0.24, 0.3), x, y, 0.014 + i * 0.0006, 0, 0, r); sph(i % 2 ? M.red : M.yellow, 0.009, x, y + 0.13, 0.02); });
      });
    });
    { // light switch
      box(M.steel, 0.012, 0.13, 0.085, HX - 0.028, 1.35, 1.35); dyn.switch = add(new T.Mesh(cbox(0.03, 0.03, 0.014, 0.004), M.black)); dyn.switch.position.set(HX - 0.04, 1.355, 1.35); dyn.switch.rotation.z = 0.5;
      cyl(M.galv, 0.01, 0.01, 2.3, HX - 0.03, 2.55, 1.35, 0, 0, 0, 10);
    }

    /* ---------- display shelf and door on the front wall ---------- */
    at(-1.9, 0, HZ - 0.17, PI, () => {
      for (const y of [0.98, 1.5, 2.02]) bd(M.bench, 3.2, 0.035, 0.27, 0, y, 0); for (const x of [-1.58, 0, 1.58]) bd(M.beam, 0.035, 1.5, 0.27, x, 1.45, 0); bd(M.beam, 3.24, 0.04, 0.29, 0, 2.38, 0);
      box(M.enamel, 3.2, 0.9, 0.26, 0, 0.47, 0, 0, 0, 0, 0.01); for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) { box(M.enamelDark, 0.36, 0.25, 0.012, -1.4 + c * 0.4, 0.2 + r * 0.28, 0.134); box(M.brass, 0.07, 0.025, 0.02, -1.4 + c * 0.4, 0.2 + r * 0.28, 0.145, 0, 0, 0, 0.004); }
    });
    K.shelfSlot = (i) => { const n = 6; const c = i % n, r = Math.floor(i / n) % 3; const x = -1.9 + 1.32 - c * 0.528 - (c > 2 ? 0 : 0); return { x, y: [1.5, 0.98, 2.02][r] + 0.0185, z: HZ - 0.17 }; };
    at(2.9, 0, HZ - 0.05, PI, () => {
      for (let i = 0; i < 12; i++) bd(M.legs, 0.178, 2.5, 0.045, -0.99 + i * 0.18, 1.27, 0); for (const y of [0.3, 1.27, 2.3]) bd(M.beam, 2.16, 0.16, 0.035, 0, y, 0.035); bd(M.beam, 2.25, 0.16, 0.035, 0, 0.78, 0.035, 0, 0, 0.4); bd(M.beam, 2.25, 0.16, 0.035, 0, 1.78, 0.035, 0, 0, 0.4);
      box(M.ironDark, 3.2, 0.06, 0.03, -0.3, 2.66, 0.04); for (const x of [-0.7, 0.7]) { cyl(M.ironDark, 0.07, 0.07, 0.03, x, 2.71, 0.05, PI / 2); box(M.ironDark, 0.05, 0.4, 0.012, x, 2.5, 0.06); } box(M.ironDark, 0.03, 0.3, 0.05, 0.9, 1.2, 0.07);
    });
    // the old book of drawings, on a stand by the door
    at(0.28, 0, 3.98, PI, () => {
      blob(0, 0, 0.8, 0.7); bd(M.beam, 0.09, 1.0, 0.09, 0, 0.5, 0); bd(M.beam, 0.46, 0.05, 0.09, 0, 0.03, 0); bd(M.beam, 0.09, 0.05, 0.42, 0, 0.03, 0);
      bd(M.legs, 0.66, 0.03, 0.46, 0, 1.06, 0, 0.42); bd(M.beam, 0.66, 0.045, 0.03, 0, 0.985, 0.22, 0.42);
      const page = (flip) => K.tex(K.canvas(400, 512, (c, w, h) => { c.fillStyle = '#1b4a7c'; c.fillRect(0, 0, w, h); const q = c.createLinearGradient(flip ? 0 : w, 0, flip ? 70 : w - 70, 0); q.addColorStop(0, 'rgba(0,10,30,.55)'); q.addColorStop(1, 'rgba(0,10,30,0)'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.strokeStyle = '#eaf3ff'; c.lineWidth = 5; c.strokeRect(24, 24, w - 48, h - 48); c.save(); c.translate(w / 2, h / 2 - 20); c.beginPath(); const p = flip ? [[0, -190], [46, -170], [60, -120], [38, -78], [24, -60], [52, -10], [70, 60], [66, 150], [40, 176], [0, 176]] : [[0, -190], [20, -180], [22, -60], [34, -30], [30, 10], [26, 80], [62, 110], [66, 150], [30, 176], [0, 176]]; p.forEach((a, i) => c[i ? 'lineTo' : 'moveTo'](a[0], a[1])); p.slice().reverse().forEach((a) => c.lineTo(-a[0], a[1])); c.stroke(); c.restore(); c.lineWidth = 3; c.beginPath(); c.moveTo(90, h - 58); c.lineTo(w - 90, h - 58); c.stroke(); }), true);
      at(0, 1.092, 0.0, 0, () => { box(M.leather, 0.6, 0.012, 0.4, 0, -0.004, 0, 0.42); for (const s of [-1, 1]) { box(M.paper, 0.275, 0.026, 0.37, s * 0.143, 0.013, 0.006, 0.42); const g = new T.PlaneGeometry(0.27, 0.36); g.rotateX(-PI / 2); put(new T.MeshStandardMaterial({ map: page(s > 0), roughness: 0.85 }), g, s * 0.143, 0.0275, 0.012, 0.42); } });
    });
    // scrap barrel, stool, broom, sawhorses
    at(1.1, 0, 3.75, 0, () => { blob(0, 0, 0.9, 0.9); lathe(M.legs, [[0, 0.02], [0.24, 0.02], [0.29, 0.38], [0.25, 0.76], [0.235, 0.76], [0.27, 0.38], [0.22, 0.05]], 0, 0, 0); for (const y of [0.16, 0.6]) tor(M.ironDark, 0.268, 0.012, 0, y, 0, PI / 2); for (let i = 0; i < 12; i++) bd(M['w_' + Object.keys(K.SPECIES)[i % 6]], 0.06, rnd(0.4, 0.75), 0.025, rnd(-0.13, 0.13), rnd(0.55, 0.72), rnd(-0.13, 0.13), rnd(-0.25, 0.25), rnd(3), rnd(-0.25, 0.25)); });
    at(-4.35, 0, 0.9, 0.3, () => { blob(0, 0, 0.7, 0.7); cyl(M.handle, 0.17, 0.165, 0.035, 0, 0.62, 0, 0, 0, 0, 32); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.78; cyl(M.legs, 0.016, 0.02, 0.62, Math.cos(a) * 0.15, 0.31, Math.sin(a) * 0.15, -Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12, 12); } tor(M.steel, 0.15, 0.007, 0, 0.25, 0, PI / 2); });
    at(3.35, 0, -HZ + 0.18, 0, () => { cyl(M.legs, 0.013, 0.013, 1.5, 0, 0.95, 0, 0.09); box(M.kraft, 0.34, 0.2, 0.05, 0, 0.12, 0.075, 0.09); bd(M.beam, 0.3, 0.05, 0.06, 0, 0.24, 0.065); });
/* ---------- joinery bench: you stand on the +x side, looking at the windows ---------- */
    K.join = new T.Vector3(-2.6, 0.9, 2.6);
    at(-2.6, 0, 2.6, PI / 2, () => {
      blob(0, 0, 2.2, 1.3); for (let i = 0; i < 5; i++) bd(M.bench, 1.75, 0.08, 0.148, 0, 0.86, -0.3 + i * 0.15); for (const x of [-0.75, 0.75]) for (const z of [-0.28, 0.28]) bd(M.legs, 0.09, 0.82, 0.09, x, 0.41, z); bd(M.legs, 1.5, 0.035, 0.6, 0, 0.22, 0); bd(M.legs, 1.6, 0.11, 0.035, 0, 0.76, 0.3);
      for (let i = 0; i < 5; i++) bd(M['w_' + ['walnut', 'maple', 'cherry', 'oak', 'pine'][i]], 0.9 - i * 0.12, 0.035, 0.16, -0.1 + i * 0.04, 0.26 + i * 0.036, 0.02 * i, 0, 0.05 * i, 0);
      // vise on the left
      box(M.enamel, 0.3, 0.12, 0.05, -0.55, 0.85, 0.4, 0, 0, 0, 0.014); bd(M.legs, 0.3, 0.13, 0.025, -0.55, 0.86, 0.366); cyl(M.chrome, 0.013, 0.013, 0.12, -0.55, 0.82, 0.46, PI / 2); cyl(M.steel, 0.008, 0.008, 0.2, -0.55, 0.82, 0.52, 0, 0, PI / 2);
      // bench drill press: the bit is at 0, *, 0
      box(M.enamelDark, 0.3, 0.03, 0.4, 0, 0.916, -0.08, 0, 0, 0, 0.006); cyl(M.ironDark, 0.03, 0.03, 0.62, 0, 1.23, -0.22); box(M.enamel, 0.2, 0.17, 0.42, 0, 1.52, -0.09, 0, 0, 0, 0.045); cyl(M.enamel, 0.075, 0.075, 0.16, 0, 1.65, -0.17); box(M.enamelDark, 0.15, 0.05, 0.36, 0, 1.63, -0.07, 0, 0, 0, 0.02); cyl(M.chrome, 0.026, 0.026, 0.09, 0, 1.4, 0); box(M.black, 0.05, 0.05, 0.012, -0.05, 1.53, 0.122); cyl(M.red, 0.012, 0.012, 0.02, -0.05, 1.53, 0.13, PI / 2);
      jar(0.78, 0.9, -0.28); can(0.66, 0.9, -0.27, '#e9e3d2', 0.04, 0.1);
    });
    { dyn.quill = add(new T.Group()); dyn.quill.position.set(-2.6, 1.34, 2.6); const m = (g, mt, y) => { const o = new T.Mesh(g, mt); o.position.y = y; o.castShadow = o.receiveShadow = true; dyn.quill.add(o); return o; }; m(new T.CylinderGeometry(0.018, 0.018, 0.16, 20), M.chrome, 0.08); m(new T.CylinderGeometry(0.024, 0.017, 0.05, 20), M.ironDark, -0.01); dyn.bit = new T.Group(); const bt = new T.Mesh(new T.CylinderGeometry(0.0095, 0.0095, 0.09, 6, 14), M.steel); { const p = bt.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getY(i) * 95, x = p.getX(i), z = p.getZ(i); p.setX(i, x * Math.cos(a) - z * Math.sin(a) * 0.55); p.setZ(i, x * Math.sin(a) + z * Math.cos(a) * 0.55); } bt.geometry.computeVertexNormals(); } bt.position.y = -0.08; const tip = new T.Mesh(new T.ConeGeometry(0.004, 0.012, 8), M.chrome); tip.rotation.x = PI; tip.position.y = -0.131; dyn.bit.add(bt, tip); dyn.quill.add(dyn.bit);
      dyn.lever = add(new T.Group()); dyn.lever.position.set(-2.52, 1.5, 2.48); for (let i = 0; i < 3; i++) { const a = new T.Group(), r = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.17, 10), M.chrome), k = new T.Mesh(new T.SphereGeometry(0.017, 14, 10), M.black); r.position.y = 0.085; k.position.y = 0.175; a.add(r, k); a.rotation.z = (i * 2 * PI) / 3; dyn.lever.add(a); } }
    // chalkboard with today's challenge, on the wall beside the door
    at(4.95, 1.62, HZ - 0.05, PI, () => { bd(M.beam, 1.5, 0.06, 0.05, 0, 0.53, 0.01); bd(M.beam, 1.5, 0.06, 0.09, 0, -0.53, 0.03); for (const x of [-0.72, 0.72]) bd(M.beam, 0.06, 1.12, 0.05, x, 0, 0.01); for (let i = 0; i < 3; i++) cyl(i ? M.white : M.yellow, 0.006, 0.006, 0.07, -0.4 + i * 0.13, -0.49, 0.055, 0, 0.3 * i, PI / 2); });
    { dyn.chalk = K.tex(K.canvas(1024, 768, (c, w, h) => { c.fillStyle = '#22302b'; c.fillRect(0, 0, w, h); }), true); const m = add(new T.Mesh(new T.PlaneGeometry(1.4, 1.05), new T.MeshStandardMaterial({ map: dyn.chalk, roughness: 0.95 }))); m.position.set(4.95, 1.62, HZ - 0.04); m.rotation.y = PI; m.receiveShadow = true; }

    /* ---------- pendant lamps ---------- */
    K.lampPos = [[0, 2.35, 0.35], [-2.6, 2.5, -2.95], [4.3, 2.75, -2.3], [4.75, 2.3, -0.3], [4.8, 2.6, 2.5], [-1.9, 2.75, 3.3]];
    for (const [x, y, z] of K.lampPos) { cyl(M.black, 0.005, 0.005, HY - y - 0.2, x, (HY + y + 0.15) / 2, z, 0, 0, 0, 6); lathe(M.enamel, [[0.022, 0.2], [0.03, 0.14], [0.07, 0.115], [0.16, 0.055], [0.215, 0], [0.22, -0.012]], x, y, z); lathe(M.shadeIn, [[0.03, 0.125], [0.068, 0.108], [0.156, 0.05], [0.212, -0.004]], x, y, z); sph(M.bulb, 0.038, x, y + 0.045, z); }

    /* ---------- neon sign ---------- */
    const neon = (dyn.neon = add(new T.Group())); neon.position.set(0.55, 3.02, -HZ + 0.1);
    const tube = (pts, col, r = 0.016, closed) => {
      const path = new T.CurvePath(); const v = pts.map((p) => new T.Vector3(p[0], p[1], 0)); if (closed) v.push(v[0]);
      for (let i = 0; i < v.length - 1; i++) path.add(new T.LineCurve3(v[i], v[i + 1]));
      const m = new T.Mesh(new T.TubeGeometry(path, (v.length - 1) * 5, r, 8), col); neon.add(m); v.forEach((q) => { const s = new T.Mesh(new T.SphereGeometry(r, 8, 6), col); s.position.copy(q); neon.add(s); }); return m;
    };
    M.neonA = new T.MeshBasicMaterial({ color: '#ff4a24' }); M.neonB = new T.MeshBasicMaterial({ color: '#35ffd0' });
    const L = (x, segs) => segs.forEach((s) => tube(s.map((p) => [p[0] * 0.3 + x, p[1] * 0.44 - 0.22]), M.neonA));
    L(-0.42, [[[0, 0], [0, 1]], [[1, 1], [0.05, 0.45], [1, 0]]]); L(0.04, [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.52], [0.8, 0.52]]]);
    L(0.5, [[[0, 0], [0, 1], [0.7, 1], [0.95, 0.88], [0.95, 0.62], [0.7, 0.5], [0, 0.5]], [[0.5, 0.5], [1, 0]]]); L(0.96, [[[0, 0], [0, 1], [1, 1]], [[0, 0.52], [0.8, 0.52]]]);
    { const p = [], n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 0.75) / n) * 2 * PI; p.push([Math.cos(a) * 0.3 - 0.9, Math.sin(a) * 0.3], [Math.cos(b) * 0.25 - 0.9, Math.sin(b) * 0.25]); } tube(p, M.neonB, 0.011, true); const q = []; for (let i = 0; i < 16; i++) q.push([Math.cos((i / 16) * 2 * PI) * 0.07 - 0.9, Math.sin((i / 16) * 2 * PI) * 0.07]); tube(q, M.neonB, 0.009, true); }
    at(0.65, 3.02, -HZ + 0.045, 0, () => box(M.black, 2.85, 0.76, 0.05, 0, 0, 0, 0, 0, 0, 0.02));

    K.buildMachines(dyn, add); // machines.js: glue-up bench, planer, router and laser

    /* ---------- merge ---------- */
    flush((g, mat) => {
      const m = new T.Mesh(g, mat), flat = mat === M.blob; m.castShadow = !flat && mat !== M.bulb && mat !== M.shadeIn; m.receiveShadow = true;
      if (flat) { m.renderOrder = 2; m.userData.noAO = true; } else if (mat === M.shell) m.renderOrder = 0.6; else if ([M.floor, M.ceil, M.wall, M.dado, M.brick].includes(mat)) m.renderOrder = 0.5; // big surfaces last, so what stands in front of them hides them
      m.matrixAutoUpdate = false; room.add(m);
    });

    /* ---------- outside ---------- */
    const back = (night) => K.canvas(1024, 512, (g, w, h) => {
      const s = g.createLinearGradient(0, 0, 0, h); (night ? [[0, '#060b1c'], [0.6, '#142a4c'], [1, '#27466b']] : [[0, '#7fb4d6'], [0.45, '#ffe0a3'], [0.75, '#ffc163'], [1, '#e08a3a']]).forEach((c) => s.addColorStop(...c)); g.fillStyle = s; g.fillRect(0, 0, w, h);
      if (night) { g.fillStyle = '#fff'; for (let i = 0; i < 160; i++) { g.globalAlpha = rnd(0.7); g.fillRect(rnd(w), rnd(h * 0.6), 2, 2); } g.globalAlpha = 1; g.beginPath(); g.arc(690, 110, 26, 0, 7); g.fill(); }
      for (let l = 0; l < 3; l++) { g.fillStyle = (night ? ['#0f2036', '#0a1728', '#060e1a'] : ['#b98d55', '#7d6a3f', '#4a4a2c'])[l]; g.filter = `blur(${5 - l}px)`; for (let i = 0; i < 46; i++) { const x = rnd(w), t = h * (0.62 + l * 0.1) - rnd(70); g.beginPath(); g.ellipse(x, t + 90, rnd(18, 46), rnd(80, 130), 0, 0, 7); g.fill(); } g.fillRect(0, h * (0.78 + l * 0.07), w, h); }
    });
    const bt = { day: K.tex(back(false), true), night: K.tex(back(true), true) };
    dyn.sky = add(new T.Mesh(new T.PlaneGeometry(26, 11), new T.MeshBasicMaterial({ map: bt.day }))); dyn.sky.position.set(-12, 2.6, 0); dyn.sky.rotation.y = PI / 2; dyn.sky.userData = bt;

    /* ---------- lights ---------- */
    const Lg = (K.lights = {});
    const sunDir = (K.sunDir = new T.Vector3(1, -0.5, -0.13).normalize());
    Lg.sun = add(new T.DirectionalLight('#ffc78a', 7)); Lg.sun.position.copy(sunDir).multiplyScalar(-15).add(new T.Vector3(-1, 1.6, 0)); Lg.sun.target.position.set(-1, 1.6, 0); add(Lg.sun.target); Lg.sun.castShadow = true; Lg.sun.shadow.autoUpdate = false; // shadows are redrawn only when something in their light moves
    Object.assign(Lg.sun.shadow.camera, { left: -6.4, right: 6.4, top: 5.75, bottom: -5, near: 1, far: 30 }); Lg.sun.shadow.mapSize.set(3072, 2048); Lg.sun.shadow.bias = -0.0004; Lg.sun.shadow.normalBias = 0.012; Lg.sun.shadow.radius = 2.5;
    Lg.hemi = add(new T.HemisphereLight('#ffe9cf', '#7a5a3c', 0.7));
    Lg.spots = K.lampPos.map(([x, y, z], i) => { const s = add(new T.SpotLight('#ffd6a4', 12, 6, 1.02, 0.75, 1.6)); s.position.set(x, y + 0.02, z); s.target.position.set(x, 0, z); add(s.target); if (i === 0) { s.castShadow = true; s.shadow.autoUpdate = false; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0006; s.shadow.camera.near = 0.2; } return s; });
    Lg.fire = add(new T.PointLight('#ff7a2a', 3, 4, 1.8)); Lg.fire.position.set(-4.95, 0.6, -3.3);
    Lg.neon = add(new T.PointLight('#ff5a36', 0, 7, 1.5)); Lg.neon.position.set(0.8, 2.95, -4.0); Lg.neon2 = add(new T.PointLight('#35ffd0', 0, 4, 1.6)); Lg.neon2.position.set(-0.4, 2.95, -4.0);

    /* ---------- light shafts ---------- */
    const shaftMat = (dyn.shaft = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uC: { value: new T.Color('#ffbe78') }, uK: { value: 0.05 }, uT: { value: 0 } },
      vertexShader: `uniform float uT; varying vec2 vU; varying float vS;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5);} float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vU=uv; vec4 m=modelViewMatrix*vec4(position,1.); vS=(.6+.7*n(vec2(position.x*.7-uT*.05,position.y*1.6+position.z+uT*.03)))*smoothstep(.3,4.5,length(m.xyz)); /* thins out as you walk into it */ gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform vec3 uC; uniform float uK; varying vec2 vU; varying float vS;
        void main(){ vec2 u=clamp(vU,0.,1.); /* edge smoothing can push vU just past 1, and pow() of a negative number is not a number */ float q=fract(u.y*5.); float e=smoothstep(0.,.14,u.y)*(1.-smoothstep(.86,1.,u.y))*(.55+.45*smoothstep(0.,.25,q)*(1.-smoothstep(.75,1.,q)));
        gl_FragColor=vec4(uC*(uK*e*smoothstep(0.,.03,u.x)*pow(1.-u.x,1.3)*vS),1.); }`,
    }));
    const sg = []; const len = 6.6;
    for (const w of K.windows) {
      const quad = (a, b) => { const g = new T.BufferGeometry(), P = [], U = [], NU = 18, NV = 6, put = (i, j) => { const u = i / NU, v = j / NV, q = a.clone().lerp(b, v).addScaledVector(K.sunDir, len * u); P.push(q.x, q.y, q.z); U.push(u, v); }; for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) for (const [x, y] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) put(i + x, j + y); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); sg.push(g); };
      for (let i = 0; i < 9; i++) { const z = w.z - w.w / 2 + ((i + 0.5) / 9) * w.w; quad(new T.Vector3(-HX, w.y0, z), new T.Vector3(-HX, w.y1, z)); }
      for (let i = 0; i < 9; i++) { const y = w.y0 + ((i + 0.5) / 9) * (w.y1 - w.y0); quad(new T.Vector3(-HX, y, w.z - w.w / 2), new T.Vector3(-HX, y, w.z + w.w / 2)); }
    }
    dyn.shafts = add(new T.Mesh(T.mergeGeometries(sg), shaftMat)); dyn.shafts.renderOrder = 5; dyn.shafts.userData.noAO = true; dyn.shafts.frustumCulled = false;

    /* ---------- flat stand-ins for the board walls, floor and ceiling ----------
       Only the contact-shadow pass sees these. Without them it picks up the 3 mm gaps between boards as dotted lines. */
    { const g = [], quad = (w, h, x, y, z, rx, ry) => { const q = new T.PlaneGeometry(w, h); q.rotateX(rx); q.rotateY(ry); q.translate(x, y, z); g.push(q); }, e = 0.0015, H2 = PI / 2;
      quad(12, 9, 0, 0.001 + e, 0, -H2, 0); quad(12, 9, 0, HY - 0.015 - e, 0, H2, 0);
      quad(9, HY, HX - 0.02 - e, HY / 2, 0, 0, -H2); quad(12, HY, 0, HY / 2, HZ - 0.02 - e, 0, PI);
      let z0 = -HZ; const left = (za, zb, ya, yb) => { if (zb - za > 0.01 && yb - ya > 0.01) quad(zb - za, yb - ya, -HX + 0.02 + e, (ya + yb) / 2, (za + zb) / 2, 0, H2); };
      for (const w of [...K.windows].sort((a, b) => a.z - b.z)) { left(z0, w.z - w.w / 2, 0, HY); left(w.z - w.w / 2, w.z + w.w / 2, 0, Math.min(1, w.y0)); left(w.z - w.w / 2, w.z + w.w / 2, w.y1, HY); z0 = w.z + w.w / 2; } left(z0, HZ, 0, HY);
      const m = (K.aoFlats = new T.Mesh(T.mergeGeometries(g), new T.MeshBasicMaterial())); m.visible = false; m.frustumCulled = false; room.add(m); }

    /* ---------- floating dust ---------- */
    { const n = 900, p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = rnd(-5.8, 4); p[i * 3 + 1] = rnd(0.1, 3.4); p[i * 3 + 2] = rnd(-4.3, 4.3); s[i] = rnd(100); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('s', new T.BufferAttribute(s, 1));
      dyn.motes = add(new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: { value: 0 }, uK: { value: 1 }, uD: { value: K.sunDir } , uH: { value: 800 } },
        vertexShader: `attribute float s; uniform float uT,uH; uniform vec3 uD; varying float vA; void main(){ vec3 p=position; p+=vec3(sin(uT*.11+s),sin(uT*.17+s*1.7)*.6,cos(uT*.13+s*2.1))*.35;
          float t=(p.x+6.)/uD.x; vec3 q=p-uD*t; float inY=smoothstep(.95,1.1,q.y)*smoothstep(3.25,3.1,q.y); float z=q.z; float inZ=0.; inZ=max(inZ,smoothstep(1.02,.95,abs(z+2.75))); inZ=max(inZ,smoothstep(1.02,.95,abs(z-.15))); inZ=max(inZ,smoothstep(1.02,.95,abs(z-3.05)));
          vA=(.08+inY*inZ)*(.5+.5*sin(uT*.9+s*3.)); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(uH*.0052/-m.z,1.,7.); }`,
        fragmentShader: 'uniform float uK; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.8,.5)*vA*uK*(1.-smoothstep(.1,.5,d)),1.); }' }))); dyn.motes.frustumCulled = false; }

    /* ---------- walk-around collision boxes: x0, z0, x1, z1 ---------- */
    K.solids = [[-0.75, -0.2, 0.95, 0.83], [-3.65, -4.5, -1.7, -3.35], [-0.2, -4.5, 3.4, -3.7], [3.55, -4.5, 4.65, -2.8], [-6, -1.55, -4.85, 2.25], [-5.6, -4.5, -4.6, -3.3], [-4.6, -4.5, -3.8, -3.95], [4.85, -1.5, 6, 0.9], [5.2, 1.8, 6, 3.4], [-3.6, 4.15, -0.2, 4.5], [0.02, 3.72, 0.55, 4.3], [0.8, 3.45, 1.4, 4.1], [-3.0, 1.72, -2.2, 3.48], [-4.52, 0.73, -4.18, 1.07], ...K.machineSolids];
  };

  /* ---------- time of day ---------- */
  K.setTime = function (night, renderer, scene) {
    K.night = night; const L = K.lights, d = K.dyn, M = K.M;
    L.sun.color.set(night ? '#6f93d8' : '#ffd8a8'); L.sun.intensity = night ? 0.7 : 11;
    L.hemi.intensity = night ? 0.18 : 1.0; L.hemi.color.set(night ? '#6a86c0' : '#d5e2ee'); L.hemi.groundColor.set(night ? '#2a1c12' : '#a5947e');
    L.spots.forEach((s, i) => { const [x, y, z] = K.lampPos[i]; s.position.set(x, y + 0.02, z); s.target.position.set(x, 0, z); s.angle = 1.02; s.color.set('#ffd6a4'); s.intensity = (night ? 26 : i === 0 ? 9 : 14) * (i === 3 ? 0.62 : 1); }); M.bulb.color.set('#ffd9a0').multiplyScalar(night ? 7 : 4); M.shadeIn.emissiveIntensity = night ? 1.1 : 0.55;
    L.neon.color.set(K.neonColor || '#ff5a36'); L.neon.intensity = night ? 13 : 1.0; L.neon2.intensity = night ? 5 : 0.4; M.neonA.color.set(K.neonColor || '#ff3f1c').multiplyScalar(night ? 3.4 : 1.7); M.neonB.color.set('#22f5c0').multiplyScalar(night ? 2.4 : 1.3);
    L.fire.intensity = night ? 7 : 2.5; d.sky.material.map = night ? d.sky.userData.night : d.sky.userData.day; d.sky.material.color.setScalar(night ? 1.2 : 3.2); d.sky.material.needsUpdate = true;
    d.shaft.uniforms.uC.value.set(night ? '#5f86d8' : '#ffbe78'); d.shaft.uniforms.uK.value = night ? 0.012 : 0.044; d.motes.material.uniforms.uK.value = night ? 0.12 : 0.9; if (d.switch) d.switch.rotation.z = night ? -0.5 : 0.5;
    K.capture(renderer, scene, new T.Vector3(0.2, 1.75, 1.0), `shop ${night} ${JSON.stringify(K.game.look)}`); scene.environmentIntensity = night ? 0.8 : 0.95;
  };

  // photograph the room from inside and use it for reflections and bounce light
  const photos = new Map(); let pm, dark; K.forgetPhotos = () => { photos.clear(); pm = dark = null; }; // key says what the room looked like: the same room isn't photographed twice
  K.capture = function (renderer, scene, pos, key) {
    const d = K.dyn; if (K.shadowReset) K.shadowReset(); renderer.shadowMap.needsUpdate = true; K.lights.sun.shadow.needsUpdate = K.lights.spots[0].shadow.needsUpdate = true;
    if (key && photos.has(key)) { scene.environment = photos.get(key).texture; return; }
    const tm = renderer.toneMapping, rt = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType }); renderer.toneMapping = T.NoToneMapping; pm = pm || new T.PMREMGenerator(renderer);
    if (!dark) { rt.clear(renderer, true, true, true); dark = pm.fromCubemap(rt.texture); } // start from darkness: with no reflections at all, every material would have to be built a second time
    scene.environment = dark.texture; const cam = new T.CubeCamera(0.05, 40, rt); cam.position.copy(pos); d.shafts.visible = d.motes.visible = false;
    let env; for (let i = 0; i < 2; i++) { cam.update(renderer, scene); const n = pm.fromCubemap(rt.texture); if (env) env.dispose(); env = n; scene.environment = env.texture; }
    rt.dispose(); renderer.toneMapping = tm; d.shafts.visible = d.motes.visible = true;
    if (photos.size > 5) { const [k, v] = photos.entries().next().value; v.dispose(); photos.delete(k); } photos.set(key || 'last', env);
  };
})();
